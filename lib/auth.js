import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './db.js';

const scryptAsync = promisify(scrypt);
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const DAYS = 90;
const COOKIE = 'ml_session';

export const sha = s => createHash('sha256').update(s).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64, PARAMS);
  return `${salt.toString('base64')}.${key.toString('base64')}`;
}

// Sem usuário, calcula do mesmo jeito para o tempo de resposta não revelar quem tem conta.
export async function checkPassword(password, stored) {
  const [salt, key] = (stored || `${'A'.repeat(22)}==.${'A'.repeat(86)}==`).split('.').map(x => Buffer.from(x, 'base64'));
  const got = await scryptAsync(password, salt, 64, PARAMS);
  return timingSafeEqual(got, key) && !!stored;
}

const cookie = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

function readToken(req) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)ml_session=([\w-]{43})(?:;|$)/);
  return m && m[1];
}

export async function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  await query('delete from sessions where expires_at < now()');
  await query(`insert into sessions values ($1, $2, now() + interval '${DAYS} days')`, [sha(token), userId]);
  res.setHeader('Set-Cookie', cookie(token, DAYS * 86400));
}

export async function endSession(req, res) {
  const token = readToken(req);
  if (token) await query('delete from sessions where token_hash = $1', [sha(token)]);
  res.setHeader('Set-Cookie', cookie('', 0));
}

export async function currentUser(req) {
  const token = readToken(req);
  if (!token) return null;
  const { rows } = await query(
    'select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()',
    [sha(token)]
  );
  return rows[0] || null;
}

export const cleanName = v => String(v || '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40).trim();

export const clientIp = req =>
  String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'local').split(',')[0].trim();

// Conta a tentativa e diz se ainda está dentro do limite na janela de 15 minutos.
export async function allow(key, max) {
  const { rows } = await query(
    `insert into attempts values ($1, 1, now() + interval '15 minutes')
     on conflict (key) do update set
       count = case when attempts.reset_at < now() then 1 else attempts.count + 1 end,
       reset_at = case when attempts.reset_at < now() then excluded.reset_at else attempts.reset_at end
     returning count`,
    [sha(key)]
  );
  return rows[0].count <= max;
}

export const clearAttempts = key => query('delete from attempts where key = $1 or reset_at < now()', [sha(key)]);
