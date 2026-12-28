// Servidor local que imita a Vercel: arquivos de public/ e funções de api/.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import session from '../api/session.js';
import data from '../api/data.js';

const routes = { '/api/session': session, '/api/data': data };

export const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (!routes[path]) {
    const file = { '/': 'index.html', '/intro.js': 'intro.js', '/icon.svg': 'icon.svg', '/apple-touch-icon.png': 'apple-touch-icon.png' }[path];
    if (!file) return res.writeHead(404).end();
    res.setHeader('Content-Type', { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', png: 'image/png' }[file.split('.').pop()]);
    return res.end(await readFile(new URL('../public/' + file, import.meta.url)));
  }
  let raw = '';
  for await (const c of req) raw += c;
  Object.defineProperty(req, 'body', { get: () => (raw ? JSON.parse(raw) : undefined) });
  res.status = c => ((res.statusCode = c), res);
  res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  await routes[path](req, res);
});

if (process.argv[1] === new URL(import.meta.url).pathname) {
  server.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + server.address().port));
}
