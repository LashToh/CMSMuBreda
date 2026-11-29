import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { fail } from '../utils/response.js';

/**
 * Over-the-air updates of the Market Breda Android app (expo-updates, protocol v0/v1).
 *
 * Layout, written by MarketBredaMobile/publicar-update-app.ps1 (never touched by the deploys):
 *   server/data/app-updates/<runtimeVersion>/<updateId>/update.json      { id, createdAt }
 *   server/data/app-updates/<runtimeVersion>/<updateId>/metadata.json    output of `expo export`
 *   server/data/app-updates/<runtimeVersion>/<updateId>/expoConfig.json  optional, `expo config --json`
 *   server/data/app-updates/<runtimeVersion>/<updateId>/_expo/..., assets/...
 *
 * GET /api/market-app/updates/manifest   the newest update of the runtime the app asks for
 * GET /api/market-app/updates/assets     ?runtime=&update=&file= one file listed in metadata.json
 *
 * Code signing is not enabled yet. To enable it: generate a key pair and certificate
 * (`npx expo-updates codesigning:generate`), put the certificate in the app config
 * (updates.codeSigningCertificate + codeSigningMetadata { keyid, alg: 'rsa-v1_5-sha256' }), and when the
 * request carries `expo-expect-signature`, add to the manifest part an `expo-signature` header:
 * sig="<base64 RSA-SHA256 of the manifest JSON>", keyid="<keyid>".
 */
const router = Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPDATES_ROOT = path.resolve(process.env.MARKET_APP_UPDATES_DIR || path.resolve(__dirname, '../data/app-updates'));
const RUNTIME_PATTERN = /^[0-9A-Za-z][0-9A-Za-z._-]{0,63}$/;
const UPDATE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILE_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_./-]{0,255}$/;
const MIME = {
  bundle: 'application/javascript', js: 'application/javascript', hbc: 'application/javascript',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
  ttf: 'font/ttf', otf: 'font/otf', wav: 'audio/wav', mp3: 'audio/mpeg', json: 'application/json',
};

/** Resolves a path below the root, or null when it would leave it. */
function inside(root, ...parts) {
  const resolved = path.resolve(root, ...parts);
  return resolved === root || resolved.startsWith(root + path.sep) ? resolved : null;
}

async function readJson(file) {
  const raw = await readFile(file, 'utf8');
  return JSON.parse(raw.replace(/^﻿/, ''));
}

async function latestUpdate(runtime) {
  const runtimeDir = inside(UPDATES_ROOT, runtime);
  if (!runtimeDir) return null;
  let entries;
  try {
    entries = await readdir(runtimeDir, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  let newest = null;
  for (const entry of entries) {
    if (!entry.isDirectory() || !UPDATE_ID_PATTERN.test(entry.name)) continue;
    const dir = inside(runtimeDir, entry.name);
    try {
      const info = await readJson(path.join(dir, 'update.json'));
      const createdAt = new Date(info.createdAt);
      if (String(info.id).toLowerCase() !== entry.name.toLowerCase() || Number.isNaN(createdAt.getTime())) continue;
      if (!newest || createdAt > newest.createdAt) newest = { id: entry.name.toLowerCase(), createdAt, dir };
    } catch {
      // An update that is still being uploaded (no update.json yet) is skipped.
    }
  }
  return newest;
}

async function assetDescription(update, runtime, file, ext, baseUrl, isLaunchAsset) {
  const target = inside(update.dir, file);
  if (!target || !FILE_PATTERN.test(file)) throw new Error(`Invalid asset path ${file}`);
  const content = await readFile(target);
  const extension = isLaunchAsset ? 'bundle' : String(ext || path.extname(file).slice(1) || '').toLowerCase();
  const query = new URLSearchParams({ runtime, update: update.id, file });
  return {
    hash: createHash('sha256').update(content).digest('base64url'),
    key: createHash('md5').update(content).digest('hex'),
    contentType: MIME[extension] || 'application/octet-stream',
    ...(isLaunchAsset ? {} : { fileExtension: `.${extension}` }),
    url: `${baseUrl}/api/market-app/updates/assets?${query}`,
  };
}

function publicBaseUrl(req) {
  const configured = String(process.env.MARKET_APP_UPDATES_BASE_URL || '').replace(/\/$/, '');
  return configured || `${req.protocol}://${req.get('host')}`;
}

function sendMultipart(res, protocolVersion, name, body) {
  const boundary = `breda-${randomUUID()}`;
  const payload = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="${name}"`,
    'Content-Type: application/json; charset=utf-8',
    '',
    JSON.stringify(body),
    `--${boundary}`,
    'Content-Disposition: form-data; name="extensions"',
    'Content-Type: application/json',
    '',
    JSON.stringify({ assetRequestHeaders: {} }),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  res.status(200);
  res.set({
    'expo-protocol-version': String(protocolVersion),
    'expo-sfv-version': '0',
    'cache-control': 'private, max-age=0',
    'content-type': `multipart/mixed; boundary=${boundary}`,
  });
  return res.send(Buffer.from(payload, 'utf8'));
}

router.get('/updates/manifest', async (req, res) => {
  const protocolVersion = Number(req.get('expo-protocol-version') ?? 0);
  const platform = String(req.get('expo-platform') || req.query.platform || '');
  const runtime = String(req.get('expo-runtime-version') || req.query['runtime-version'] || '');
  if (protocolVersion !== 0 && protocolVersion !== 1) {
    return fail(res, 400, 'VALIDATION_ERROR', 'Unsupported expo-protocol-version.');
  }
  if (platform !== 'android') {
    return fail(res, 400, 'VALIDATION_ERROR', 'Only the android platform has updates.');
  }
  if (!RUNTIME_PATTERN.test(runtime)) {
    return fail(res, 400, 'VALIDATION_ERROR', 'Invalid expo-runtime-version.');
  }

  try {
    const update = await latestUpdate(runtime);
    const currentId = String(req.get('expo-current-update-id') || '').toLowerCase();
    if (!update || (currentId && currentId === update.id)) {
      // Protocol 1 has a directive for "nothing new"; protocol 0 only understands an empty answer.
      if (protocolVersion === 1) return sendMultipart(res, 1, 'directive', { type: 'noUpdateAvailable' });
      res.set('cache-control', 'private, max-age=0');
      return res.status(204).end();
    }

    const metadata = await readJson(path.join(update.dir, 'metadata.json'));
    const files = metadata?.fileMetadata?.android;
    if (!files?.bundle) throw new Error(`Update ${update.id} has no android bundle in metadata.json`);
    const baseUrl = publicBaseUrl(req);
    const launchAsset = await assetDescription(update, runtime, files.bundle, null, baseUrl, true);
    const assets = await Promise.all((files.assets || []).map((asset) =>
      assetDescription(update, runtime, asset.path, asset.ext, baseUrl, false)));
    let expoClient = null;
    try {
      expoClient = await readJson(path.join(update.dir, 'expoConfig.json'));
    } catch {
      // Optional.
    }

    return sendMultipart(res, protocolVersion, 'manifest', {
      id: update.id,
      createdAt: update.createdAt.toISOString(),
      runtimeVersion: runtime,
      launchAsset,
      assets,
      metadata: {},
      extra: expoClient ? { expoClient } : {},
    });
  } catch (err) {
    console.error('[market-app/updates/manifest]', err.message);
    return fail(res, 500, 'SERVER_ERROR', 'The app update could not be read.');
  }
});

router.get('/updates/assets', async (req, res) => {
  const runtime = String(req.query.runtime || '');
  const updateId = String(req.query.update || '').toLowerCase();
  const file = String(req.query.file || '');
  if (!RUNTIME_PATTERN.test(runtime) || !UPDATE_ID_PATTERN.test(updateId) || !FILE_PATTERN.test(file) || file.includes('..')) {
    return fail(res, 400, 'VALIDATION_ERROR', 'Invalid asset request.');
  }
  const updateDir = inside(UPDATES_ROOT, runtime, updateId);
  const target = updateDir && inside(updateDir, file);
  if (!target) return fail(res, 400, 'VALIDATION_ERROR', 'Invalid asset request.');

  try {
    // Only files that the update lists are served.
    const metadata = await readJson(path.join(updateDir, 'metadata.json'));
    const files = metadata?.fileMetadata?.android || {};
    const asset = (files.assets || []).find((entry) => entry.path === file);
    if (files.bundle !== file && !asset) return fail(res, 404, 'NOT_FOUND', 'Asset not found.');
    if (!(await stat(target)).isFile()) return fail(res, 404, 'NOT_FOUND', 'Asset not found.');
    const extension = files.bundle === file ? 'bundle' : String(asset.ext || '').toLowerCase();
    res.set({
      'content-type': MIME[extension] || 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    });
    return res.send(await readFile(target));
  } catch (err) {
    if (err.code === 'ENOENT') return fail(res, 404, 'NOT_FOUND', 'Asset not found.');
    console.error('[market-app/updates/assets]', err.message);
    return fail(res, 500, 'SERVER_ERROR', 'The asset could not be read.');
  }
});

export default router;
