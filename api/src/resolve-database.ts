import { Client } from 'pg';
import { existsSync, readFileSync } from 'node:fs';
import { parse as parseEnv } from 'dotenv';

export async function resolveDatabase() {
  const env = process.env;
  const local = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
  const mode = env.NODE_ENV || local.NODE_ENV || 'development';
  const fallback = env.LOCAL_DATABASE_URL || local.LOCAL_DATABASE_URL;

  if (mode !== 'development' || !fallback) return;
  const target = new URL(fallback);
  if (target.hostname !== '127.0.0.1' || target.port !== '1000') {
    throw new Error('LOCAL_DATABASE_URL must point to 127.0.0.1:1000');
  }
  const config = existsSync('.env.neon') ? parseEnv(readFileSync('.env.neon', 'utf8')) : local;
  const pooled = env.NEON_DATABASE_URL ?? config.NEON_DATABASE_URL;
  const direct = env.NEON_DIRECT_URL ?? config.NEON_DIRECT_URL;
  let url: string | undefined = pooled;
  if (pooled) {
    const client = new Client({ connectionString: pooled, connectionTimeoutMillis: 8000 });
    try {
      await client.connect();
      await client.query('SELECT 1');
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      const code = 'code' in error ? String(error.code) : '';
      const transient = [
        'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN',
        'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', '57P03',
      ];
      if (!transient.includes(code) && !/timeout|connection terminated unexpectedly/i.test(error.message)) {
        throw error;
      }
      url = undefined;
      console.warn('Neon unavailable. Using local PostgreSQL on port 1000 for this startup.');
    } finally {
      await client.end();
    }
  }
  env.NEON_DATABASE_URL = url || '';
  env.NEON_DIRECT_URL = url ? direct || url : '';
  env.DATABASE_URL = url || fallback;
  env.DIRECT_URL = url ? direct || url : fallback;
  env.DATABASE_URL_UNPOOLED = env.DIRECT_URL;
  env.DB_SSL = String(Boolean(url));
}
