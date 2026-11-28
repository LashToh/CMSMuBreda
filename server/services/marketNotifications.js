import { readFile } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { pgQuery } from '../db/pgPool.js';
import { AppError } from '../utils/errors.js';

const channelId = 'market-jewel-v1';
const oauthUrl = 'https://oauth2.googleapis.com/token';
const pushTitles = { offer_received: 'Nueva oferta', sold: 'Vendiste un objeto', expired: 'Tu publicación venció' };
let auth;

function isAvailable() {
  return config.features.playerMarket && !config.isMock && config.muBackend === 'openmu';
}

function pushConfigured() {
  return Boolean(process.env.MARKET_FCM_CREDENTIALS_FILE);
}

export async function getNotifications(username) {
  if (!isAvailable()) return { items: [], unread: 0, pushEnabled: false };
  const [row] = await pgQuery('SELECT breda_web.market_notification_feed($1) AS feed', [username]);
  return { ...row.feed, pushEnabled: pushConfigured() };
}

export async function readNotifications(username, id) {
  if (isAvailable()) await pgQuery('SELECT breda_web.market_notification_read($1,$2::bigint)', [username, id]);
  return getNotifications(username);
}

export async function registerDevice(username, { installation, token }) {
  if (!isAvailable() || (token && !pushConfigured())) return { enabled: false };
  await pgQuery('SELECT breda_web.market_register_push($1,$2::uuid,$3)', [username, installation, token]);
  return { enabled: Boolean(token) };
}

export async function auditSales({ account, currency, minimum, days, limit }) {
  if (!isAvailable()) throw new AppError('La auditoría del mercado no está habilitada.', { status: 503 });
  const [row] = await pgQuery('SELECT breda_web.market_audit_sales($1,$2,$3::bigint,$4,$5) AS items, breda_web.market_audit_spending($1,$2,$3::bigint,$4) AS spending',
    [account ?? null, currency ?? null, minimum, days, limit]);
  return row;
}

async function fcmAuth() {
  if (auth && Date.now() < auth.validUntil) return auth;
  const credentials = JSON.parse(await readFile(process.env.MARKET_FCM_CREDENTIALS_FILE, 'utf8'));
  if (credentials.type !== 'service_account' || !/^[a-z0-9-]{3,64}$/.test(credentials.project_id || '')) {
    throw new Error('Invalid FCM service account.');
  }
  const assertion = jwt.sign({ scope: 'https://www.googleapis.com/auth/firebase.messaging' }, credentials.private_key,
    { algorithm: 'RS256', issuer: credentials.client_email, audience: oauthUrl, expiresIn: '55m' });
  const response = await fetch(oauthUrl, {
    method: 'POST', signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  const token = await response.json();
  if (!response.ok || !token.access_token) throw new Error('FCM authorization unavailable.');
  auth = { bearer: token.access_token, project: credentials.project_id, validUntil: Date.now() + (token.expires_in - 60) * 1000 };
  return auth;
}

async function deliver(job, { bearer, project }) {
  const url = `https://fcm.googleapis.com/v1/projects/${project}/messages:send`;
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: {
      token: job.token,
      notification: { title: pushTitles[job.kind], body: 'Tocá para ver el movimiento en el mercado de MU Breda.' },
      data: { type: job.kind, eventId: job.event_id },
      android: { priority: 'HIGH', ttl: '86400s', notification: { channel_id: channelId, tag: `market-${job.event_id}` } },
    } }),
  });
  let disposition;
  if (response.ok) disposition = 'sent';
  else {
    const failure = await response.json().catch(() => ({}));
    const code = failure.error?.details?.find((detail) => typeof detail.errorCode === 'string')?.errorCode;
    if (code === 'UNREGISTERED') disposition = 'unregistered';
    if (code === 'INVALID_ARGUMENT') disposition = 'invalid';
    if (response.status === 401) auth = undefined;
  }
  if (disposition) await pgQuery('SELECT breda_web.market_finish_push($1,$2)', [job.id, disposition]);
}

export function startMarketPush() {
  if (!isAvailable() || !pushConfigured()) return;
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const authorization = await fcmAuth();
      const jobs = await pgQuery('SELECT * FROM breda_web.market_claim_push()');
      const results = await Promise.allSettled(jobs.map((job) => deliver(job, authorization)));
      if (results.some((result) => result.status === 'rejected')) console.warn('[Market] A push delivery will be retried.');
    } catch {
      console.warn('[Market] Android push is temporarily unavailable.');
    } finally {
      busy = false;
    }
  }, 15_000).unref();
}
