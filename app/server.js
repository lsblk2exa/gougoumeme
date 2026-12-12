const express = require('express');
const crypto = require('crypto');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool, migrate } = require('./db');

const PORT = Number(process.env.PORT || 3000);
const INVITE_CODE = process.env.INVITE_CODE || '';
const SESSION_DAYS = 30;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const COOKIE = 'sid';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL manquant');
  process.exit(1);
}
if (!INVITE_CODE) console.warn('INVITE_CODE vide : les inscriptions sont fermées.');

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; font-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
  });
  next();
});

app.use(express.json({ limit: '12mb' }));

// ---------- helpers ----------
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setSessionCookie(req, res, token, maxAgeSec) {
  const secure = req.secure || req.get('x-forwarded-proto') === 'https';
  res.set(
    'Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure ? '; Secure' : ''}`
  );
}

function decodeImage(dataUrl) {
  const m = /^data:(image\/(png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) return null;
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length === 0 || buf.length > MAX_IMAGE_BYTES) return null;
  const sig = buf.subarray(0, 12);
  const ok =
    (m[1] === 'image/png' && sig.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
    (m[1] === 'image/jpeg' && sig[0] === 0xff && sig[1] === 0xd8) ||
    (m[1] === 'image/gif' && sig.subarray(0, 4).toString() === 'GIF8') ||
    (m[1] === 'image/webp' && sig.subarray(0, 4).toString() === 'RIFF' && sig.subarray(8, 12).toString() === 'WEBP');
  return ok ? { mime: m[1], buf } : null;
}

const toInt = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n > 0 && n < 100000 ? n : null;
};

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// petit rate-limit mémoire pour login/register
const hits = new Map();
function rateLimit(max, windowMs) {
  return (req, res, next) => {
    const key = `${req.path}:${req.ip}`;
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    hits.set(key, arr);
    if (arr.length > max) return res.status(429).json({ error: 'Trop de tentatives, réessaie dans quelques minutes.' });
    next();
  };
}
setInterval(() => hits.clear(), 60 * 60 * 1000).unref();

// ---------- auth ----------
const auth = wrap(async (req, res, next) => {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.is_admin FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)]
    );
    if (rows[0]) {
      req.user = rows[0];
      return next();
    }
  }
  res.status(401).json({ error: 'Non connecté' });
});

async function openSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`,
    [sha256(token), userId]
  );
  setSessionCookie(req, res, token, SESSION_DAYS * 86400);
}

app.post(
  '/api/register',
  rateLimit(10, 15 * 60 * 1000),
  wrap(async (req, res) => {
    const { username, password, invite } = req.body || {};
    if (!INVITE_CODE) return res.status(403).json({ error: 'Inscriptions fermées.' });
    const a = Buffer.from(sha256(String(invite || '')));
    const b = Buffer.from(sha256(INVITE_CODE));
    if (!crypto.timingSafeEqual(a, b)) return res.status(403).json({ error: "Code d'invitation invalide." });
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username || ''))
      return res.status(400).json({ error: 'Pseudo : 3 à 24 caractères (lettres, chiffres, _ . -).' });
    if (typeof password !== 'string' || password.length < 8 || password.length > 200)
      return res.status(400).json({ error: 'Mot de passe : 8 caractères minimum.' });
    const hash = await bcrypt.hash(password, 12);
    const { rows: c } = await pool.query('SELECT count(*)::int AS n FROM users');
    try {
      const { rows } = await pool.query(
        'INSERT INTO users (username, password_hash, is_admin) VALUES ($1, $2, $3) RETURNING id',
        [username, hash, c[0].n === 0]
      );
      await openSession(req, res, rows[0].id);
      res.json({ ok: true });
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'Pseudo déjà pris.' });
      throw e;
    }
  })
);

app.post(
  '/api/login',
  rateLimit(10, 15 * 60 * 1000),
  wrap(async (req, res) => {
    const { username, password } = req.body || {};
    const { rows } = await pool.query('SELECT id, password_hash FROM users WHERE lower(username) = lower($1)', [
      String(username || ''),
    ]);
    const ok = rows[0] && (await bcrypt.compare(String(password || ''), rows[0].password_hash));
    if (!ok) return res.status(401).json({ error: 'Pseudo ou mot de passe incorrect.' });
    await openSession(req, res, rows[0].id);
    res.json({ ok: true });
  })
);

app.post(
  '/api/logout',
  wrap(async (req, res) => {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
    setSessionCookie(req, res, '', 0);
    res.json({ ok: true });
  })
);

app.get('/api/me', auth, (req, res) => res.json(req.user));

app.post(
  '/api/password',
  auth,
  wrap(async (req, res) => {
    const { current, next: nw } = req.body || {};
    if (typeof nw !== 'string' || nw.length < 8) return res.status(400).json({ error: 'Nouveau mot de passe : 8 caractères minimum.' });
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!(await bcrypt.compare(String(current || ''), rows[0].password_hash)))
      return res.status(401).json({ error: 'Mot de passe actuel incorrect.' });
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(nw, 12), req.user.id]);
    res.json({ ok: true });
  })
);

// ---------- templates ----------
let imgflipCache = { at: 0, data: [] };
app.get(
  '/api/templates',
  auth,
  wrap(async (req, res) => {
    if (Date.now() - imgflipCache.at > 24 * 3600 * 1000) {
      try {
        const r = await fetch('https://api.imgflip.com/get_memes', { signal: AbortSignal.timeout(8000) });
        const j = await r.json();
        if (j.success) {
          imgflipCache = {
            at: Date.now(),
            data: j.data.memes.map((m) => ({
              source: 'imgflip',
              name: m.name,
              width: m.width,
              height: m.height,
              url: `/api/proxy?u=${encodeURIComponent(m.url)}`,
            })),
          };
        }
      } catch (e) {
        console.warn('imgflip indisponible:', e.message);
      }
    }
    const { rows } = await pool.query(
      `SELECT t.id, t.name, t.width, t.height, u.username AS author
       FROM templates t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.id DESC`
    );
    const custom = rows.map((t) => ({ source: 'custom', ...t, url: `/t/${t.id}` }));
    res.json([...custom, ...imgflipCache.data]);
  })
);

// proxy imgflip pour pouvoir dessiner sur le canvas sans le "tainter"
const proxyCache = new Map();
app.get(
  '/api/proxy',
  auth,
  wrap(async (req, res) => {
    let u;
    try {
      u = new URL(String(req.query.u || ''));
    } catch {
      return res.status(400).end();
    }
    if (u.protocol !== 'https:' || u.hostname !== 'i.imgflip.com') return res.status(400).end();
    let hit = proxyCache.get(u.href);
    if (!hit) {
      const r = await fetch(u.href, { signal: AbortSignal.timeout(10000) });
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !type.startsWith('image/')) return res.status(502).end();
      hit = { type, buf: Buffer.from(await r.arrayBuffer()) };
      if (proxyCache.size > 200) proxyCache.clear();
      proxyCache.set(u.href, hit);
    }
    res.set({ 'Content-Type': hit.type, 'Cache-Control': 'private, max-age=604800' }).send(hit.buf);
  })
);

app.post(
  '/api/templates',
  auth,
  wrap(async (req, res) => {
    const img = decodeImage(req.body?.data);
    if (!img) return res.status(400).json({ error: 'Image invalide (png/jpeg/webp/gif, 8 Mo max).' });
    const name = String(req.body?.name || 'Sans nom').slice(0, 80);
    const { rows } = await pool.query(
      'INSERT INTO templates (name, mime, image, width, height, user_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [name, img.mime, img.buf, toInt(req.body?.width), toInt(req.body?.height), req.user.id]
    );
    res.json({ id: rows[0].id, url: `/t/${rows[0].id}` });
  })
);

app.delete(
  '/api/templates/:id',
  auth,
  wrap(async (req, res) => {
    const { rowCount } = await pool.query('DELETE FROM templates WHERE id = $1 AND (user_id = $2 OR $3)', [
      toInt(req.params.id),
      req.user.id,
      req.user.is_admin,
    ]);
    res.status(rowCount ? 200 : 404).json({ ok: !!rowCount });
  })
);

// ---------- memes ----------
app.get(
  '/api/memes',
  auth,
  wrap(async (req, res) => {
    const before = toInt(req.query.before) || 2147483647;
    const mine = req.query.mine === '1';
    const q = String(req.query.q || '').slice(0, 80);
    const { rows } = await pool.query(
      `SELECT m.id, m.title, m.template_name, m.width, m.height, m.created_at, m.user_id, u.username AS author,
              (SELECT count(*)::int FROM likes l WHERE l.meme_id = m.id) AS likes,
              EXISTS (SELECT 1 FROM likes l WHERE l.meme_id = m.id AND l.user_id = $1) AS liked
       FROM memes m LEFT JOIN users u ON u.id = m.user_id
       WHERE m.id < $2 AND (NOT $3 OR m.user_id = $1)
         AND ($4 = '' OR m.title ILIKE '%' || $4 || '%' OR m.template_name ILIKE '%' || $4 || '%' OR u.username ILIKE '%' || $4 || '%')
       ORDER BY m.id DESC LIMIT 30`,
      [req.user.id, before, mine, q]
    );
    res.json(rows);
  })
);

app.post(
  '/api/memes',
  auth,
  wrap(async (req, res) => {
    const img = decodeImage(req.body?.data);
    if (!img) return res.status(400).json({ error: 'Image invalide (8 Mo max).' });
    const { rows } = await pool.query(
      `INSERT INTO memes (title, template_name, mime, image, width, height, user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [
        String(req.body?.title || '').slice(0, 140),
        String(req.body?.template_name || '').slice(0, 140),
        img.mime,
        img.buf,
        toInt(req.body?.width),
        toInt(req.body?.height),
        req.user.id,
      ]
    );
    res.json({ id: rows[0].id });
  })
);

app.delete(
  '/api/memes/:id',
  auth,
  wrap(async (req, res) => {
    const { rowCount } = await pool.query('DELETE FROM memes WHERE id = $1 AND (user_id = $2 OR $3)', [
      toInt(req.params.id),
      req.user.id,
      req.user.is_admin,
    ]);
    res.status(rowCount ? 200 : 404).json({ ok: !!rowCount });
  })
);

app.post(
  '/api/memes/:id/like',
  auth,
  wrap(async (req, res) => {
    const id = toInt(req.params.id);
    const del = await pool.query('DELETE FROM likes WHERE meme_id = $1 AND user_id = $2', [id, req.user.id]);
    if (!del.rowCount)
      await pool.query('INSERT INTO likes (meme_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, req.user.id]);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM likes WHERE meme_id = $1', [id]);
    res.json({ liked: !del.rowCount, likes: rows[0].n });
  })
);

// ---------- images (privées, derrière auth) ----------
function serveImage(table) {
  return wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT mime, image FROM ${table} WHERE id = $1`, [toInt(req.params.id)]);
    if (!rows[0]) return res.status(404).end();
    const ext = rows[0].mime.split('/')[1].replace('jpeg', 'jpg');
    if (req.query.dl === '1') res.attachment(`meme-${req.params.id}.${ext}`);
    res.set({ 'Content-Type': rows[0].mime, 'Cache-Control': 'private, max-age=31536000, immutable' }).send(rows[0].image);
  });
}
app.get('/m/:id', auth, serveImage('memes'));
app.get('/t/:id', auth, serveImage('templates'));

app.get('/healthz', wrap(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
}));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Image trop lourde.' });
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

migrate()
  .then(() => app.listen(PORT, () => console.log(`memes écoute sur :${PORT}`)))
  .catch((e) => {
    console.error('Migration impossible', e);
    process.exit(1);
  });
