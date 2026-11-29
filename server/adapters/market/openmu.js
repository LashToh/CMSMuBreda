import { randomUUID } from 'node:crypto';
import { excellentFilters, excellentOptionKeys } from '../../../shared/marketExcellentOptions.js';
import { config } from '../../config/index.js';
import { AppError } from '../../utils/errors.js';
import { getPgLockPool, pgQuery } from '../../db/pgPool.js';

function isConfigured() {
  return Boolean(config.market.openMuWebsiteApiUrl && config.market.openMuWebsiteApiKey);
}

async function request(path, options = {}) {
  if (!isConfigured()) throw new Error('OpenMU website API is not configured.');

  let response;
  try {
    response = await fetch(`${config.market.openMuWebsiteApiUrl}${path}`, {
      method: options.method || 'GET',
      headers: { 'X-Api-Key': config.market.openMuWebsiteApiKey, Accept: 'application/json', ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      signal: AbortSignal.timeout(config.market.requestTimeoutMs),
    });
  } catch {
    throw new AppError('MU Breda no respondió a la solicitud del mercado.', { status: 503, code: 'OPENMU_UNAVAILABLE' });
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const fallbackMessage = response.status === 404 ? 'MU Breda no encontró un objeto transferible en el baúl de origen o la cuenta no es elegible para el mercado. Las cuentas Game Master no pueden transferir objetos.' : response.status === 403 ? 'MU Breda rechazó la transferencia. Revisá que la clave tenga el permiso Website Market Vault.' : `MU Breda respondió con HTTP ${response.status}.`;
    const status = response.status >= 500 ? 503 : response.status;
    const code = response.status === 404 ? 'MARKET_ITEM_OR_ACCOUNT_NOT_ELIGIBLE' : response.status === 403 ? 'OPENMU_PERMISSION_REQUIRED' : 'OPENMU_API_ERROR';
    const upstreamMessage = [result?.error, result?.message, result?.detail].find((value) => typeof value === 'string' && value.trim());
    const message = response.status < 500 && upstreamMessage ? upstreamMessage.replace(/\bOpenMU\b/gi, 'MU Breda') : fallbackMessage;
    throw new AppError(message, { status, code });
  }
  return result;
}

function emptyStatus(previewOnly = config.isMock) {
  return {
    connected: false,
    previewOnly,
    stats: null,
    capabilities: {
      inventory: false,
      transfer: false,
      publish: false,
      cancel: false,
      buy: false,
      offer: false,
      wallet: false,
      withdraw: false,
      history: false,
      mixedCurrency: false,
    },
  };
}

function itemCategory(item) {
  const group = Number(item.group);
  const name = String(item.name || '').toLowerCase();
  if (group === 6 || (group === 5 && /\bbooks?\b/i.test(name))) return 'shieldBook';
  if ((group === 2 || group === 5) && /\b(scepter|sceptre)s?\b/i.test(name)) return 'scepter';
  if (group === 4) return 'bowCrossbow';
  if (group === 5) return 'staffStick';
  if (group >= 0 && group <= 3) return 'bladeSword';
  if (/(jewel|bless|soul|chaos|life|creation)/i.test(name)) return 'jewel';
  if (group === 12) return 'wings';
  if (group === 7) return 'helm';
  if (group === 8) return 'armor';
  if (group === 9) return 'pants';
  if (group === 10) return 'gloves';
  if (group === 11) return 'boots';
  if (/(pet|angel|dinorant|fenrir|imp|uniria)/i.test(name)) return 'pet';
  return 'accessory';
}

function formatOption(option) {
  if (typeof option === 'string') return option;
  const label = [option.type, option.attribute].filter(Boolean).join(' · ');
  const value = option.value == null ? '' : ` ${option.value}${option.aggregate === 'Multiplicate' ? '%' : ''}`;
  return `${label || 'Opción'}${value}`;
}

function formatItem(item) {
  const category = itemCategory(item);
  const options = (item.options || []).map(formatOption);
  const name = `${item.name}${item.level > 0 ? ` +${item.level}` : ''}`;
  const classes = Array.isArray(item.qualifiedCharacters) ? item.qualifiedCharacters : [];
  return {
    gameItemId: item.gameItemId,
    itemType: `${item.group}-${item.number}`,
    group: item.group,
    number: item.number,
    name,
    optionDetails: item.options || [],
    soulLuckBonus: item.soulLuckBonus,
    baseName: item.name,
    level: item.level,
    category,
    subcategory: category,
    type: category,
    character: classes.length ? classes.join(', ') : 'Todos',
    qualifiedCharacters: classes,
    source: item.source === 'site' ? 'site' : 'game',
    slot: item.slot,
    width: item.width,
    height: item.height,
    durability: item.durability,
    maximumDurability: item.maximumDurability,
    defense: item.defense,
    weaponStats: item.weaponStats,
    skillName: item.skillName,
    requirements: item.requirements,
    hasSkill: item.hasSkill,
    excellent: item.isExcellent,
    ancient: item.isAncient,
    ancientSetName: item.ancientSetName,
    socketCount: item.sockets,
    options,
    qualities: [item.isExcellent && 'excellent', item.isAncient && 'ancient', item.hasSkill && 'skill', item.sockets > 0 && 'socket'].filter(Boolean),
    tradable: item.isTradable && !item.isBoundToCharacter && !item.isQuestItem,
    icon: '',
  };
}

function marketError(message, status = 409, code = 'MARKET_CONFLICT') {
  return new AppError(message, { status, code });
}

async function withItemLock(itemId, operation) {
  const client = await getPgLockPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [itemId]);
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function listingRecord(row) {
  const item = row.item_json || {};
  const category = item.group == null ? item.category : itemCategory(item);
  const components = row.price_components || [];
  const isExcellent = Boolean(item.excellent || excellentOptionKeys(item).length);
  const name = isExcellent && item.name && !/^Excellent\s/i.test(item.name) ? `Excellent ${item.name}` : item.name;
  const first = components[0] || { currency: 'wcoinc', amount: 0 };
  const currency = first.currency === 'jewels' ? 'Jewel' : first.currency === 'wcoinc' ? 'WCoinC' : 'Zen';
  return {
    id: row.id,
    gameItemId: row.item_id,
    itemType: `${item.group}-${item.number}`,
    group: item.group,
    number: item.number,
    name,
    baseName: item.baseName || item.name,
    level: item.level || 0,
    category,
    subcategory: category,
    type: category,
    character: item.character,
    className: item.character || 'Todos',
    qualifiedCharacters: item.qualifiedCharacters || [],
    source: 'site',
    slot: item.slot,
    width: item.width,
    height: item.height,
    durability: item.durability,
    maximumDurability: item.maximumDurability,
    defense: item.defense,
    weaponStats: item.weaponStats,
    skillName: item.skillName,
    requirements: item.requirements,
    hasSkill: item.hasSkill,
    excellent: item.excellent,
    ancient: item.ancient,
    ancientSetName: item.ancientSetName,
    socketCount: item.socketCount,
    options: item.options || [],
    optionDetails: item.optionDetails || [],
    excellentOptionKeys: excellentOptionKeys(item),
    soulLuckBonus: item.soulLuckBonus,
    qualities: item.qualities || [],
    tradable: item.tradable,
    icon: item.icon || '',
    price: first.amount,
    currency,
    priceComponents: components,
    offerCurrencies: row.offer_currencies || [],
    acceptOffers: row.accept_offers,
    age: new Intl.RelativeTimeFormat('es', { numeric: 'auto' }).format(-Math.max(0, Math.floor((Date.now() - new Date(row.created_at).getTime()) / 60000)), 'minute'),
    createdAt: row.created_at,
    status: row.status,
    expiresAt: row.expires_at,
  };
}

async function loadVault(username) {
  const vault = await request(`/api/website/accounts/${encodeURIComponent(username)}/vault?webOnly=true`);
  return (vault?.items || []).map((item) => ({ ...item, soulLuckBonus: vault.soulLuckBonus }));
}

async function hasMarketSchema() {
  const rows = await pgQuery("SELECT to_regclass('breda_web.market_listing') IS NOT NULL AS ready");
  return rows[0]?.ready === true;
}

async function hasListingRules() {
  const [row] = await pgQuery("SELECT to_regprocedure('breda_web.market_expire_listings()') IS NOT NULL AS ready");
  return row?.ready === true;
}

async function expireListings() {
  if (!isConfigured() || !(await hasListingRules())) return false;
  await pgQuery('SELECT breda_web.market_expire_listings()');
  return true;
}

async function maintainListing(username, operation, listingId, input, key) {
  validMarketId(listingId);
  if (!(await hasListingRules())) throw marketError('Listing management is temporarily unavailable.', 503);
  await expireListings();
  try {
    await pgQuery('SELECT breda_web.market_maintain_listing($1, $2, $3::jsonb, $4)',
      [username, operation, JSON.stringify({ listingId, ...input }), key]);
  } catch (error) {
    if (error.code === 'P0001') throw marketError(error.message, 409);
    throw error;
  }
  const [row] = await pgQuery('SELECT * FROM breda_web.market_listing WHERE id = $1 AND lower(account) = lower($2)', [listingId, username]);
  return listingRecord(row);
}

function requestMarketCommand(username, operation, body = {}, idempotencyKey) {
  return request(`/api/website/accounts/${encodeURIComponent(username)}/market/${operation}`, { method: 'POST', body, idempotencyKey });
}

function validMarketId(id) {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    throw marketError('Invalid market identifier.', 400, 'INVALID_MARKET_ID');
  }
  return id;
}

async function isSettlementReady() {
  return Boolean((await request('/api/website/market/settlement').catch(() => null))?.ready);
}

export const openMuMarketAdapter = Object.freeze({
  expireListings,
  async getStatus() {
    if (!isConfigured()) return emptyStatus(false);
    try {
      const status = await request('/api/website/status');
      const marketReady = await hasMarketSchema().catch(() => false);
      const settlementReady = marketReady && await isSettlementReady();
      const listingRules = settlementReady && await hasListingRules();
      return {
        connected: true,
        previewOnly: false,
        stats: { onlinePlayers: status.players ?? 0 },
        capabilities: {
          inventory: true,
          transfer: true,
          publish: listingRules,
          cancel: settlementReady,
          listingRules,
          buy: settlementReady,
          offer: settlementReady,
          wallet: settlementReady,
          withdraw: settlementReady,
          deposit: settlementReady,
          history: settlementReady,
          mixedCurrency: listingRules,
        },
      };
    } catch {
      return emptyStatus(false);
    }
  },
  async listListings(filters = {}) {
    if (!(await hasMarketSchema())) return { items: [], total: 0 };
    const values = [];
    const listingRules = await expireListings();
    const conditions = ["status = 'active'"];
    if (listingRules) conditions.push('expires_at > clock_timestamp()');
    if (filters.q) {
      values.push(`%${filters.q}%`);
      conditions.push(`item_json->>'name' ILIKE $${values.length}`);
    }
    if (filters.category) {
      values.push(filters.category);
      // Reclassify saved weapon snapshots before pagination, including listings created before the category fix.
      conditions.push(`(CASE
        WHEN item_json->>'group' = '6' OR (item_json->>'group' = '5' AND item_json->>'name' ~* '[[:<:]]books?[[:>:]]') THEN 'shieldBook'
        WHEN item_json->>'group' IN ('2','5') AND item_json->>'name' ~* '[[:<:]](scepter|sceptre)s?[[:>:]]' THEN 'scepter'
        WHEN item_json->>'group' = '4' THEN 'bowCrossbow'
        WHEN item_json->>'group' = '5' THEN 'staffStick'
        WHEN item_json->>'group' IN ('0','1','2','3') THEN 'bladeSword'
        ELSE item_json->>'category'
      END) = $${values.length}`);
    }
    if (filters.class) {
      values.push(filters.class);
      conditions.push(`item_json->'qualifiedCharacters' ? $${values.length}`);
    }
    if (filters.currency) {
      values.push(filters.currency.toLowerCase());
      conditions.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(price_components) p WHERE p->>'currency' = $${values.length} OR lower(p->>'denomination') = $${values.length})`);
    }
    for (const key of new Set(filters.excellentOptions || [])) {
      const option = excellentFilters.find((entry) => entry.key === key);
      if (!option) continue;
      values.push(option.attributes);
      const parameter = `$${values.length}::text[]`;
      conditions.push(`(
        EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(item_json->'optionDetails','[]'::jsonb)) detail
          WHERE detail->>'type' = 'Excellent Option' AND detail->>'attribute' = ANY(${parameter}))
        OR (coalesce(jsonb_array_length(item_json->'optionDetails'),0) = 0 AND EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(coalesce(item_json->'options','[]'::jsonb)) legacy
          WHERE substring(legacy FROM '^Excellent Option · (.*) [-]?[0-9]+([.][0-9]+)?%?$') = ANY(${parameter})))
      )`);
    }
    const where = conditions.join(' AND ');
    const count = await pgQuery(`SELECT COUNT(*)::int AS total FROM breda_web.market_listing WHERE ${where}`, values);
    const order = filters.sort === 'price_asc' ? "(price_components->0->>'amount')::numeric ASC" : filters.sort === 'price_desc' ? "(price_components->0->>'amount')::numeric DESC" : 'created_at DESC';
    const pageSize = Math.min(Number(filters.pageSize) || 24, 60);
    const offset = ((Number(filters.page) || 1) - 1) * pageSize;
    const rows = await pgQuery(`SELECT * FROM breda_web.market_listing WHERE ${where} ORDER BY ${order}, id LIMIT $${values.length + 1} OFFSET $${values.length + 2}`, [...values, pageSize, offset]);
    const items = rows.map(listingRecord).map(({ gameItemId, slot, ...listing }) => listing);
    return { items, total: count[0]?.total || 0 };
  },
  async getInventory(username, webOnly = false) {
    await expireListings();
    const vault = await request(`/api/website/accounts/${encodeURIComponent(username)}/vault?${webOnly ? "webOnly=true" : "allowWebOnly=true"}`);
    const listedItems = (await hasMarketSchema())
      ? await pgQuery("SELECT item_id FROM breda_web.market_listing WHERE lower(account) = lower($1) AND status IN ('active', 'processing')", [username])
      : [];
    const listedIds = new Set(listedItems.map(({ item_id }) => item_id));
    const items = (vault?.items || [])
      .filter((item) => item.source !== 'site' || !listedIds.has(item.gameItemId))
      .map((item) => formatItem({ ...item, soulLuckBonus: vault.soulLuckBonus }));
    return { items, total: items.length, gameVaultAvailable: vault?.gameVaultAvailable !== false };
  },
  async transferInventoryItem(username, gameItemId, destination, idempotencyKey) {
    try {
      await expireListings();
      return await withItemLock(gameItemId, async (client) => {
        const schema = await client.query("SELECT to_regclass('breda_web.market_listing') IS NOT NULL AS ready");
        if (schema.rows[0].ready && destination === 'game') {
          const active = await client.query("SELECT 1 FROM breda_web.market_listing WHERE item_id = $1 AND status IN ('active', 'processing')", [gameItemId]);
          if (active.rowCount) throw marketError('Cancelá la publicación antes de devolver el objeto al baúl del juego.');
        }
        return request(`/api/website/accounts/${encodeURIComponent(username)}/market-vault/transfer`, {
          method: 'POST',
          body: { gameItemId, destination },
          idempotencyKey,
        });
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('El puente del mercado no pudo guardar la transferencia. Revisá el estado de la base local.', { status: 503, code: 'MARKET_TRANSFER_UNAVAILABLE' });
    }
  },
  async getAccountMarket(username) {
    if (!(await hasMarketSchema())) return { listings: [] };
    const listingRules = await expireListings();
    const rows = await pgQuery(`SELECT * FROM breda_web.market_listing WHERE lower(account) = lower($1) AND status = 'active' ${listingRules ? 'AND expires_at > clock_timestamp()' : ''} ORDER BY created_at DESC`, [username]);
    const expired = listingRules ? await pgQuery(
      "SELECT * FROM breda_web.market_listing WHERE lower(account) = lower($1) AND status = 'expired' AND expires_at >= now() - interval '72 hours' ORDER BY expires_at DESC LIMIT 5",
      [username],
    ) : [];
    return { listings: rows.map(listingRecord), expiredListings: expired.map(listingRecord) };
  },
  async getOffers(username) {
    await expireListings();
    const result = await requestMarketCommand(username, 'offers');
    return { items: (result.items || []).map(({ id, listingId, itemName, price, status, createdAt, outgoing }) =>
      ({ id, listingId, itemName, price, status, createdAt, outgoing })) };
  },
  getWallet: (username) => requestMarketCommand(username, 'wallet'),
  getHistory: (username, filters) => requestMarketCommand(username, 'history', {
    limit: Math.min(100, Math.max(1, Number.parseInt(filters?.limit, 10) || 50)),
  }),
  async publishListing(username, input, idempotencyKey) {
    await expireListings();
    if (!(await hasListingRules())) throw marketError('Publishing is temporarily unavailable.', 503);
    const itemId = input.gameItemId;
    return withItemLock(itemId, async (client) => {
      const existing = await client.query('SELECT * FROM breda_web.market_listing WHERE account = $1 AND idempotency_key = $2', [username, idempotencyKey]);
      if (existing.rowCount) return listingRecord(existing.rows[0]);
      const current = (await loadVault(username)).find((item) => item.gameItemId === itemId);
      if (!current || current.source !== 'site' || !current.isTradable || current.isBoundToCharacter || current.isQuestItem) {
        throw marketError('El objeto debe estar en el baúl web y ser intercambiable.', 400, 'MARKET_ITEM_UNAVAILABLE');
      }
      const item = formatItem(current);
      const components = input.priceComponents;
      try {
        const result = await client.query(
          `INSERT INTO breda_web.market_listing (id, account, item_id, item_json, price_components, accept_offers, offer_currencies, status, idempotency_key)
           VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, 'active', $8) RETURNING *`,
          [randomUUID(), username, itemId, JSON.stringify(item), JSON.stringify(components), Boolean(input.acceptOffers), input.acceptOffers ? input.offerCurrencies : [], idempotencyKey],
        );
        return listingRecord(result.rows[0]);
      } catch (error) {
        if (error.code === 'P0001' && error.message === 'MARKET_LISTING_LIMIT') {
          throw marketError('You can have up to 5 active listings per account.', 409, 'MARKET_LISTING_LIMIT');
        }
        if (error.code === 'P0001') throw marketError(error.message === 'MARKET_ITEM_UNAVAILABLE' ? 'El objeto debe estar en el baúl web y ser intercambiable.' : error.message, 400, 'MARKET_INVALID_LISTING');
        if (error.code === '23505') throw marketError('Este objeto ya tiene una publicación activa.', 409, 'MARKET_ITEM_ALREADY_LISTED');
        throw error;
      }
    });
  },
  async cancelListing(username, listingId, idempotencyKey) {
    validMarketId(listingId);
    await expireListings();
    if (!(await isSettlementReady())) {
      throw marketError('Market settlement is temporarily unavailable.', 503, 'MARKET_SETTLEMENT_UNAVAILABLE');
    }
    return requestMarketCommand(username, 'cancel', { listingId }, idempotencyKey);
  },
  editListingPrice: (username, listingId, input, key) =>
    maintainListing(username, 'edit_price', listingId, input, key),
  extendListing: (username, listingId, key) =>
    maintainListing(username, 'extend', listingId, {}, key),
  buyListing: (username, listingId, input, key) =>
    requestMarketCommand(username, 'buy', { listingId: validMarketId(listingId), ...input }, key),
  makeOffer: (username, listingId, input, key) =>
    requestMarketCommand(username, 'offer', {
      listingId: validMarketId(listingId),
      priceComponents: input.priceComponents ?? [{ currency: input.currency, amount: input.amount }],
      message: input.message,
    }, key),
  decideOffer: (username, offerId, input, key) =>
    requestMarketCommand(username, 'decide', { offerId: validMarketId(offerId), decision: input.decision }, key),
  depositBalance: (username, input, key) => requestMarketCommand(username, 'deposit', input, key),
  withdrawBalance: (username, input, key) => requestMarketCommand(username, 'withdraw', input, key),
});
