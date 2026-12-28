import { query } from '../lib/db.js';
import { handler } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';

const MAX_ITEMS = 500;
const ID = /^[\w-]{1,40}$/;
const PERIOD = /^\d{4}(-\d{2}(-\d{2})?|-W\d{2})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function cleanItem(id, d) {
  const name = String(d.name || '').trim().slice(0, 80);
  if (!name || !['dia', 'semana', 'mes', 'ano', 'unica'].includes(d.freq)) return null;
  const day = v => (DAY.test(v) ? v : '');
  return {
    id, name, freq: d.freq,
    kind: ['habito', 'meta', 'tarefa'].includes(d.kind) ? d.kind : 'habito',
    days: Array.isArray(d.days) ? [...new Set(d.days)].filter(x => Number.isInteger(x) && x >= 0 && x <= 6) : [],
    date: day(d.date),
    created: day(d.created) || '0',
    archivedOn: day(d.archivedOn),
    order: Number.isFinite(d.order) ? d.order : 0
  };
}

function parse(op) {
  if (!op || typeof op !== 'object' || !ID.test(op.id)) return null;
  if (op.type === 'item') {
    const data = op.data && typeof op.data === 'object' ? cleanItem(op.id, op.data) : null;
    return data && { ...op, data };
  }
  if (op.type === 'delete') return op;
  if (op.type === 'check' && PERIOD.test(op.period)) return op;
  return null;
}

async function apply(user, op) {
  if (op.type === 'item') {
    await query(
      `insert into items select $1, $2, $3::jsonb
       where (select count(*) from items where user_id = $1) < ${MAX_ITEMS} or exists (select 1 from items where user_id = $1 and id = $2)
       on conflict (user_id, id) do update set data = excluded.data`,
      [user, op.id, JSON.stringify(op.data)]
    );
  } else if (op.type === 'delete') {
    await query('delete from items where user_id = $1 and id = $2', [user, op.id]);
  } else if (op.on) {
    await query(
      'insert into checks select $1, $2, $3 where exists (select 1 from items where user_id = $1 and id = $3) on conflict do nothing',
      [user, op.period, op.id]
    );
  } else {
    await query('delete from checks where user_id = $1 and period = $2 and item_id = $3', [user, op.period, op.id]);
  }
}

export default handler({
  async GET(req, res) {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'Entre na sua conta.' });
    const [items, checks] = await Promise.all([
      query('select id, data from items where user_id = $1', [user.id]),
      query('select period, item_id from checks where user_id = $1', [user.id])
    ]);
    const out = { items: {}, logs: {} };
    for (const r of items.rows) out.items[r.id] = r.data;
    for (const r of checks.rows) (out.logs[r.period] ||= { key: r.period, done: {} }).done[r.item_id] = 1;
    res.status(200).json(out);
  },

  async POST(req, res) {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'Entre na sua conta.' });
    const { ops } = req.body;
    if (!Array.isArray(ops) || ops.length > 200) return res.status(400).json({ error: 'Pedido inválido.' });
    const parsed = ops.map(parse);
    if (parsed.includes(null)) return res.status(400).json({ error: 'Pedido inválido.' });
    for (const op of parsed) await apply(user.id, op);
    res.status(200).json({ ok: true });
  }
});
