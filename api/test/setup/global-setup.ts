/**
 * Menyiapkan database test dari nol: drop schema → terapkan semua migrasi → seed.
 * Tidak butuh Prisma CLI (cukup koneksi Postgres), jadi bisa jalan di CI mana pun.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import 'dotenv/config';

export default async function globalSetup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://chibi:chibi@localhost:5432/chibi_test';
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ name: string }>('SELECT current_database() AS name');
    if (!/(^|_)test(_|$)/i.test(rows[0].name)) {
      throw new Error('Menolak reset database non-test. Periksa TEST_DATABASE_URL.');
    }
    await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
    const dir = join(__dirname, '../../prisma/migrations');
    for (const m of readdirSync(dir).filter((d) => /^\d+_/.test(d)).sort()) {
      await client.query(readFileSync(join(dir, m, 'migration.sql'), 'utf8'));
    }
  } finally {
    await client.end();
  }
  execFileSync(process.execPath, ['-r', 'ts-node/register/transpile-only', 'prisma/seed/index.ts'], {
    cwd: join(__dirname, '../..'),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
