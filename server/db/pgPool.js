import pg from 'pg';
import { config } from '../config/index.js';

/**
 * PostgreSQL pool for the OpenMU (Season 6) backend: MU_BACKEND=openmu.
 * Uses the same DB_HOST / DB_PORT / DB_USER / DB_PASSWORD as the SQL Server backend;
 * DB_DATABASE defaults to "openmu" for this backend.
 */
let pool = null;
let lockPool = null;

function createPool(max, label) {
  if (config.isMock) {
    throw new Error('Database pool requested while MU_DATABASE_MODE=mock');
  }
  const created = new pg.Pool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    max,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
  created.on('error', (err) => console.error(label, err.message));
  return created;
}

export function getPgPool() {
  if (!pool) pool = createPool(10, '[pg]');
  return pool;
}

/**
 * Separate pool for the market's long item-lock transactions, which wait on OpenMU while they
 * hold a connection. Keeping them apart stops them from exhausting the pool of regular queries.
 * Size: MARKET_LOCK_POOL_MAX (default 4).
 */
export function getPgLockPool() {
  if (!lockPool) {
    const configured = Number.parseInt(process.env.MARKET_LOCK_POOL_MAX || '', 10);
    lockPool = createPool(Number.isInteger(configured) && configured > 0 ? configured : 4, '[pg-lock]');
  }
  return lockPool;
}

export async function pgQuery(text, params = []) {
  const result = await getPgPool().query(text, params);
  return result.rows;
}
