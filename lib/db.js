import pg from 'pg';

let pool;
let ready;

const SCHEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password text not null,
  created_at timestamptz not null default now()
);
alter table users add column if not exists name text not null default '';
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists attempts (
  key text primary key,
  count int not null,
  reset_at timestamptz not null
);
create table if not exists items (
  user_id uuid not null references users(id) on delete cascade,
  id text not null,
  data jsonb not null,
  primary key (user_id, id)
);
create table if not exists checks (
  user_id uuid not null references users(id) on delete cascade,
  period text not null,
  item_id text not null,
  primary key (user_id, period, item_id)
);`;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!connectionString) throw new Error('DATABASE_URL não configurada');
    pool = new pg.Pool({ connectionString, max: 3 });
    pool.on('error', e => console.error('pool', e.message));
  }
  return pool;
}

// O advisory lock evita que duas funções criem as tabelas ao mesmo tempo.
async function migrate() {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(7203141)');
    await client.query(SCHEMA);
    await client.query('commit');
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function query(text, params) {
  if (!ready) ready = migrate().catch(e => { ready = null; throw e; });
  await ready;
  return getPool().query(text, params);
}

export async function closeDb() {
  if (pool) await pool.end();
  pool = ready = undefined;
}
