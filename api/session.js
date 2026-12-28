import { query } from '../lib/db.js';
import { handler } from '../lib/http.js';
import { allow, checkPassword, cleanName, clearAttempts, clientIp, currentUser, endSession, hashPassword, startSession } from '../lib/auth.js';

const LIMITED = { error: 'Muitas tentativas. Espere 15 minutos e tente de novo.' };

export default handler({
  async GET(req, res) {
    const user = await currentUser(req);
    res.status(200).json({ user });
  },

  async POST(req, res) {
    const { action } = req.body;
    if (action === 'logout') {
      await endSession(req, res);
      return res.status(200).json({ user: null });
    }
    if (action === 'name') {
      const user = await currentUser(req);
      if (!user) return res.status(401).json({ error: 'Entre na sua conta.' });
      const name = cleanName(req.body.name);
      if (!name) return res.status(400).json({ error: 'Digite seu nome.' });
      await query('update users set name = $2 where id = $1', [user.id, name]);
      return res.status(200).json({ user: { ...user, name } });
    }
    if (action !== 'login' && action !== 'signup') return res.status(400).json({ error: 'Pedido inválido.' });

    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Digite um e-mail válido.' });
    if (password.length > 200) return res.status(400).json({ error: 'A senha pode ter no máximo 200 caracteres.' });

    const ip = clientIp(req);
    if (action === 'signup') {
      if (password.length < 8) return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });
      if (!(await allow('signup:' + ip, 10))) return res.status(429).json(LIMITED);
      const { rows } = await query(
        'insert into users (email, password, name) values ($1, $2, $3) on conflict (email) do nothing returning id, email, name',
        [email, await hashPassword(password), cleanName(req.body.name)]
      );
      if (!rows[0]) return res.status(409).json({ error: 'Já existe uma conta com esse e-mail. Use Entrar.' });
      await startSession(res, rows[0].id);
      return res.status(201).json({ user: rows[0] });
    }

    const pair = 'login:' + ip + ':' + email;
    if (!(await allow('login:' + ip, 60)) || !(await allow(pair, 10))) return res.status(429).json(LIMITED);
    const { rows } = await query('select id, email, name, password from users where email = $1', [email]);
    if (!(await checkPassword(password, rows[0]?.password))) return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    await clearAttempts(pair);
    await startSession(res, rows[0].id);
    res.status(200).json({ user: { id: rows[0].id, email: rows[0].email, name: rows[0].name } });
  }
});
