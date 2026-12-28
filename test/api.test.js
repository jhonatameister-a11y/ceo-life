// Precisa de um Postgres vazio em DATABASE_URL.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { server } from './server.js';
import { closeDb, query } from '../lib/db.js';

let base;
before(async () => { await new Promise(r => server.listen(0, r)); base = 'http://localhost:' + server.address().port; });
after(async () => { server.close(); await closeDb(); });

let n = 0;
const run = Date.now();
const mail = () => `t${run}-${n++}@exemplo.com`;
async function call(path, { body, cookie, ip = 'ip' + run + n, headers = {} } = {}) {
  const res = await fetch(base + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-real-ip': ip, ...(body && { 'content-type': 'application/json' }), ...(cookie && { cookie }), ...headers },
    body: body && JSON.stringify(body)
  });
  const set = res.headers.get('set-cookie');
  return { status: res.status, json: await res.json(), set, cookie: set?.split(';')[0] };
}
const signup = async (email = mail()) => ({ email, ...(await call('session', { body: { action: 'signup', email, password: 'segredo-123' } })) });
const item = (id, extra) => ({ type: 'item', id, data: { id, name: 'Treinar', freq: 'dia', kind: 'habito', created: '2026-12-01', order: 1, ...extra } });

test('sem login não há dados', async () => {
  assert.equal((await call('data')).status, 401);
  assert.equal((await call('data', { body: { ops: [] } })).status, 401);
  assert.equal((await call('session')).json.user, null);
});

test('cadastro, sessão, saída e novo login', async () => {
  const a = await signup();
  assert.equal(a.status, 201);
  assert.match(a.set, /HttpOnly; Secure; SameSite=Lax/);
  assert.equal((await call('session', { cookie: a.cookie })).json.user.email, a.email);
  await call('session', { cookie: a.cookie, body: { action: 'logout' } });
  assert.equal((await call('session', { cookie: a.cookie })).json.user, null);
  const login = p => call('session', { body: { action: 'login', email: a.email.toUpperCase(), password: p } });
  assert.equal((await login('errada-123')).status, 401);
  assert.equal((await login('segredo-123')).status, 200);
  assert.equal((await signup(a.email)).status, 409);
});

test('senha nunca fica em texto e senha curta é recusada', async () => {
  const a = await signup();
  const { rows } = await query('select password from users where email = $1', [a.email]);
  assert.ok(!rows[0].password.includes('segredo'));
  assert.equal((await call('session', { body: { action: 'signup', email: mail(), password: 'curta' } })).status, 400);
});

test('nome entra no cadastro e pode ser trocado depois', async () => {
  const a = await signup();
  assert.equal(a.json.user.name, '');
  const set = name => call('session', { cookie: a.cookie, body: { action: 'name', name } });
  assert.equal((await set('  Ana   Maria ')).json.user.name, 'Ana Maria');
  assert.equal((await call('session', { cookie: a.cookie })).json.user.name, 'Ana Maria');
  assert.equal((await set('   ')).status, 400);
  assert.equal((await call('session', { body: { action: 'name', name: 'X' } })).status, 401);
  const b = await call('session', { body: { action: 'signup', email: mail(), password: 'segredo-123', name: 'Beto' } });
  assert.equal(b.json.user.name, 'Beto');
});

test('dados aparecem em outro aparelho e não em outra conta', async () => {
  const a = await signup(), b = await signup();
  const check = (id, on) => ({ type: 'check', id, period: '2026-12-28', on });
  const w = await call('data', { cookie: a.cookie, body: { ops: [item('x1'), item('x2'), check('x1', true), check('x2', true), check('x2', false)] } });
  assert.equal(w.status, 200);
  const other = await call('session', { body: { action: 'login', email: a.email, password: 'segredo-123' } });
  const got = (await call('data', { cookie: other.cookie })).json;
  assert.deepEqual(Object.keys(got.items).sort(), ['x1', 'x2']);
  assert.deepEqual(got.logs, { '2026-12-28': { key: '2026-12-28', done: { x1: 1 } } });
  assert.deepEqual((await call('data', { cookie: b.cookie })).json, { items: {}, logs: {} });
  await call('data', { cookie: b.cookie, body: { ops: [{ type: 'delete', id: 'x1' }] } });
  assert.ok((await call('data', { cookie: a.cookie })).json.items.x1);
});

test('recusa dados inválidos, outra origem e corpo que não é JSON', async () => {
  const a = await signup();
  const bad = ops => call('data', { cookie: a.cookie, body: { ops } });
  assert.equal((await bad([item('x', { freq: 'sempre' })])).status, 400);
  assert.equal((await bad([item('<b>')])).status, 400);
  assert.equal((await bad([{ type: 'check', id: 'x', period: 'hoje', on: true }])).status, 400);
  assert.equal((await call('data', { cookie: a.cookie, body: { ops: [] }, headers: { origin: 'https://outro.com' } })).status, 403);
  assert.equal((await call('data', { cookie: a.cookie, body: { ops: [] }, headers: { 'content-type': 'text/plain' } })).status, 415);
});

test('bloqueia depois de 10 senhas erradas', async () => {
  const a = await signup();
  const go = p => call('session', { ip: 'forca' + run, body: { action: 'login', email: a.email, password: p } });
  for (let i = 0; i < 10; i++) assert.equal((await go('errada-123')).status, 401);
  assert.equal((await go('segredo-123')).status, 429);
});
