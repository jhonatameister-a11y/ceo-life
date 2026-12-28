// Só aceita gravações em JSON vindas do próprio site.
function sameOrigin(req) {
  const { origin, host } = req.headers;
  if (!origin) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export const handler = methods => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fn = methods[req.method];
  if (!fn) return res.status(405).json({ error: 'Método não permitido.' });
  try {
    if (req.method !== 'GET') {
      if (!sameOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' });
      if (!/^application\/json/i.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'Envie JSON.' });
      let body;
      try { body = req.body; } catch { body = null; }
      if (!body || typeof body !== 'object') return res.status(400).json({ error: 'Pedido inválido.' });
    }
    await fn(req, res);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erro no servidor. Tente de novo em instantes.' });
  }
};
