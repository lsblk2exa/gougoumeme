const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { pool, migrate } = require('./db');
const setupRealtime = require('./realtime');
const createGame = require('./game');
const createWatch = require('./watch');
const createDuel = require('./duel');
const setupPoke = require('./poke');
const { searchYouTube, captionTracks } = createWatch;

const PORT = Number(process.env.PORT || 3000);
const SESSION_DAYS = 30;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const COOKIE = 'sid';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL manquant');
  process.exit(1);
}

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

const PUBLIC_HOST = process.env.PUBLIC_HOST || 'gougou.milfhunter.mom';
const PROD = process.env.NODE_ENV === 'production';

// IP réelle du client (Cloudflare), sinon IP de la connexion
const clientIp = (req) => {
  const cf = req.headers['cf-connecting-ip'];
  return (typeof cf === 'string' && cf.length < 64 && cf) || req.socket.remoteAddress || '?';
};
const isHttps = (req) => {
  try {
    return JSON.parse(req.headers['cf-visitor'] || '{}').scheme === 'https';
  } catch {
    return false;
  }
};

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    // Images HTTPS des Notes ; seuls les scripts et cadres de Watch2gether font exception à 'self'.
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self'; font-src 'self'; " +
      "script-src 'self' https://www.youtube.com https://s.ytimg.com; frame-src https://www.youtube-nocookie.com https://www.youtube.com; " +
      "media-src 'self' https: blob:; " +
      `connect-src 'self' wss://${PUBLIC_HOST}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
  });
  // http -> https (la requête arrive en http depuis Cloudflare)
  if (PROD && req.headers['cf-visitor'] && !isHttps(req)) {
    if (req.method === 'GET' || req.method === 'HEAD') return res.redirect(301, `https://${PUBLIC_HOST}${req.originalUrl}`);
    return res.status(403).json({ error: 'Connexion non sécurisée. Ouvre gougou en HTTPS.' });
  }
  // anti-CSRF : les requêtes qui modifient quelque chose doivent venir du site
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.path !== '/_deploy') {
    const origin = req.headers.origin;
    if (origin && origin !== `https://${PUBLIC_HOST}` && !(!PROD && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)))
      return res.status(403).json({ error: 'Accès refusé depuis cette page. Ouvre gougou directement.' });
  }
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
  const secure = PROD || isHttps(req);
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
    const key = `${req.path}:${clientIp(req)}`;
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
async function userFromCookie(header) {
  const token = parseCookies(header)[COOKIE];
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT u.id, u.username, s.is_admin FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)]
  );
  return rows[0] || null;
}

const auth = wrap(async (req, res, next) => {
  const user = await userFromCookie(req.headers.cookie);
  if (user) {
    req.user = user;
    return next();
  }
  res.status(401).json({ error: 'Connexion requise. Entre ton pseudo.' });
});

async function openSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`,
    [sha256(token), userId]
  );
  setSessionCookie(req, res, token, SESSION_DAYS * 86400);
}

// Pas de compte : juste un pseudo. Pseudo existant = on reprend ses memes.
app.post(
  '/api/login',
  rateLimit(30, 15 * 60 * 1000),
  wrap(async (req, res) => {
    const username = String(req.body?.username || '').trim();
    if (!/^[\p{L}\p{N}_.\- ]{2,24}$/u.test(username))
      return res.status(400).json({ error: 'Pseudo invalide. 2 à 24 caractères : lettres, chiffres, espaces, _ . -' });
    let { rows } = await pool.query('SELECT id FROM users WHERE lower(username) = lower($1)', [username]);
    if (!rows[0]) {
      ({ rows } = await pool.query(
        `INSERT INTO users (username) VALUES ($1)
         ON CONFLICT (username) DO UPDATE SET username = EXCLUDED.username RETURNING id`,
        [username]
      ));
    }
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

// ---------- admin (mot de passe dans ADMIN_PASSWORD, jamais lié au pseudo) ----------
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const admin = (req, res, next) => (req.user?.is_admin ? next() : res.status(403).json({ error: 'Réservé à l’admin.' }));

app.post(
  '/api/admin/login',
  rateLimit(8, 15 * 60 * 1000),
  auth,
  wrap(async (req, res) => {
    const a = Buffer.from(sha256(String(req.body?.password || '')));
    const b = Buffer.from(sha256(ADMIN_PASSWORD));
    if (!ADMIN_PASSWORD || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'Mot de passe incorrect.' });
    await pool.query('UPDATE sessions SET is_admin = TRUE WHERE token_hash = $1', [sha256(parseCookies(req.headers.cookie)[COOKIE])]);
    res.json({ ok: true });
  })
);

app.post(
  '/api/admin/logout',
  auth,
  wrap(async (req, res) => {
    await pool.query('UPDATE sessions SET is_admin = FALSE WHERE token_hash = $1', [sha256(parseCookies(req.headers.cookie)[COOKIE])]);
    res.json({ ok: true });
  })
);

app.post(
  '/api/admin/memes/delete',
  auth,
  admin,
  wrap(async (req, res) => {
    const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(toInt).filter(Boolean).slice(0, 500);
    if (!ids.length) return res.status(400).json({ error: 'Aucun meme sélectionné. Choisis-en au moins un.' });
    const { rowCount } = await pool.query('DELETE FROM memes WHERE id = ANY($1::int[])', [ids]);
    res.json({ deleted: rowCount });
  })
);

app.get(
  '/api/admin/stats',
  auth,
  admin,
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT (SELECT count(*)::int FROM memes) AS memes, (SELECT count(*)::int FROM users) AS users,
              (SELECT count(*)::int FROM templates) AS templates,
              (SELECT coalesce(sum(octet_length(image)), 0)::bigint FROM memes) AS bytes`
    );
    res.json(rows[0]);
  })
);

// ---------- templates ----------
let imgflipCache = { at: 0, data: [] };
let memegenCache = { at: 0, data: [] };
async function getTemplates() {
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
    if (Date.now() - memegenCache.at > 24 * 3600 * 1000) {
      try {
        const r = await fetch('https://api.memegen.link/templates/', { signal: AbortSignal.timeout(8000) });
        const j = await r.json();
        if (Array.isArray(j)) {
          memegenCache = {
            at: Date.now(),
            data: j
              .filter((m) => typeof m.blank === 'string' && m.blank.startsWith('https://api.memegen.link/'))
              .map((m) => ({ source: 'memegen', name: m.name, url: `/api/proxy?u=${encodeURIComponent(m.blank)}` })),
          };
        }
      } catch (e) {
        console.warn('memegen indisponible:', e.message);
      }
    }
    const { rows } = await pool.query(
      `SELECT t.id, t.name, t.width, t.height, u.username AS author
       FROM templates t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.id DESC`
    );
    const custom = rows.map((t) => ({ source: 'custom', ...t, url: `/t/${t.id}` }));
    const seen = new Set(imgflipCache.data.map((m) => m.name.toLowerCase()));
    const extra = memegenCache.data.filter((m) => !seen.has(m.name.toLowerCase()));
  return [...custom, ...imgflipCache.data, ...extra];
}

app.get(
  '/api/templates',
  auth,
  wrap(async (req, res) => res.json(await getTemplates()))
);

// proxy imgflip/memegen pour pouvoir dessiner sur le canvas sans le "tainter"
const PROXY_HOSTS = new Set(['i.imgflip.com', 'api.memegen.link']);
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
    if (u.protocol !== 'https:' || !PROXY_HOSTS.has(u.hostname)) return res.status(400).end();
    let hit = proxyCache.get(u.href);
    if (!hit) {
      const r = await fetch(u.href, { signal: AbortSignal.timeout(10000), redirect: 'error' }).catch(() => null);
      const type = (r && r.headers.get('content-type')) || '';
      if (!r || !r.ok || !/^image\/(png|jpeg|gif|webp)$/.test(type.split(';')[0])) return res.status(502).end();
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 10 * 1024 * 1024) return res.status(502).end();
      hit = { type: type.split(';')[0], buf };
      if (proxyCache.size > 400) proxyCache.clear();
      proxyCache.set(u.href, hit);
    }
    res.set({ 'Content-Type': hit.type, 'Cache-Control': 'private, max-age=604800' }).send(hit.buf);
  })
);

app.post(
  '/api/templates',
  rateLimit(20, 10 * 60 * 1000),
  auth,
  wrap(async (req, res) => {
    const img = decodeImage(req.body?.data);
    if (!img) return res.status(400).json({ error: 'Image refusée. PNG, JPEG, GIF ou WebP, 8 Mo maximum.' });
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

async function saveMeme(userId, body, title) {
  const img = decodeImage(body?.data);
  if (!img) throw new Error('Image refusée. PNG, JPEG, GIF ou WebP, 8 Mo maximum.');
  const { rows } = await pool.query(
    `INSERT INTO memes (title, template_name, mime, image, width, height, user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [
      String(title ?? body?.title ?? '').slice(0, 140),
      String(body?.template_name || '').slice(0, 140),
      img.mime,
      img.buf,
      toInt(body?.width),
      toInt(body?.height),
      userId,
    ]
  );
  return rows[0].id;
}

app.post(
  '/api/memes',
  rateLimit(60, 10 * 60 * 1000),
  auth,
  wrap(async (req, res) => {
    try {
      res.json({ id: await saveMeme(req.user.id, req.body) });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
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

// ---------- Notes : un document partagé, les droits suivent la session ----------
app.get('/api/notes', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT markdown, revision, updated_at FROM notes');
  res.set('Cache-Control', 'no-store').json({ ...rows[0], canEdit: req.user.is_admin });
}));

app.put('/api/notes', auth, admin, wrap(async (req, res) => {
  const { markdown, revision } = req.body;
  if (typeof markdown !== 'string' || markdown.includes('\0') || markdown.length > 100000)
    return res.status(400).json({ error: 'Texte trop long. Raccourcis-le à 100 000 caractères maximum.' });
  if (!Number.isInteger(revision) || revision < 0 || revision > 2147483647)
    return res.status(400).json({ error: 'Version inconnue. Copie ton brouillon et recharge.' });
  // Deux onglets d'administration ne doivent pas écraser leurs modifications.
  const { rows } = await pool.query(
    `UPDATE notes SET markdown = $1, revision = revision + 1, updated_at = now()
     WHERE revision = $2 RETURNING revision, updated_at`, [markdown, revision]
  );
  if (!rows.length) return res.status(409).json({ error: 'Notes modifiées. Copie ton brouillon avant de recharger.' });
  rt.broadcast({ t: 'notes:changed', revision: rows[0].revision });
  res.json(rows[0]);
}));

app.post('/api/notes/images', auth, admin, rateLimit(20, 10 * 60 * 1000), wrap(async (req, res) => {
  const img = decodeImage(req.body?.data);
  if (!img) return res.status(400).json({ error: 'Image refusée. PNG, JPEG, GIF ou WebP, 8 Mo maximum.' });
  // Ne pas rendre les images d'un brouillon devinables à partir des précédentes.
  const id = crypto.randomBytes(12).toString('hex');
  await pool.query('INSERT INTO note_images (id, mime, image) VALUES ($1,$2,$3)', [id, img.mime, img.buf]);
  res.json({ url: `/n/${id}` });
}));

// ---------- images (privées, derrière auth) ----------
function serveImage(table, parseId = toInt) {
  return wrap(async (req, res) => {
    const { rows } = await pool.query(`SELECT mime, image FROM ${table} WHERE id = $1`, [parseId(req.params.id)]);
    if (!rows[0]) return res.status(404).end();
    const ext = rows[0].mime.split('/')[1].replace('jpeg', 'jpg');
    if (req.query.dl === '1') res.attachment(`meme-${req.params.id}.${ext}`);
    res.set({ 'Content-Type': rows[0].mime, 'Cache-Control': 'private, max-age=31536000, immutable' }).send(rows[0].image);
  });
}
// image ouverte directement dans le navigateur sans session -> accueil
const authOrHome = wrap(async (req, res, next) => {
  const user = await userFromCookie(req.headers.cookie);
  if (user) {
    req.user = user;
    return next();
  }
  if ((req.headers.accept || '').includes('text/html')) return res.redirect(302, '/');
  res.status(401).json({ error: 'Connexion requise. Entre ton pseudo.' });
});
app.get('/m/:id', authOrHome, serveImage('memes'));
app.get('/t/:id', authOrHome, serveImage('templates'));
app.get('/n/:id([a-f0-9]{24})', auth, serveImage('note_images', (id) => id));

// recherche YouTube pour le Watch2gether
app.get(
  '/api/watch/search',
  auth,
  rateLimit(60, 10 * 60 * 1000),
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 100);
    if (q.length < 2) return res.json([]);
    try {
      res.json(await searchYouTube(q));
    } catch (e) {
      console.error('recherche YouTube', e.message);
      res.status(502).json({ error: 'Recherche indisponible. Colle un lien.' });
    }
  })
);

app.get(
  '/api/watch/captions/:id([A-Za-z0-9_-]{11})',
  auth,
  rateLimit(120, 10 * 60 * 1000),
  wrap(async (req, res) => {
    try {
      res.json(await captionTracks(req.params.id));
    } catch (e) {
      console.error('sous-titres YouTube', e.message);
      res.status(502).json({ error: 'Sous-titres indisponibles. Réessaie.' });
    }
  })
);

app.get('/healthz', wrap(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
}));

// index.html avec version des assets (cache-busting à chaque démarrage/déploiement)
const ASSET_V = Date.now().toString(36);
const page = (file) => fs.readFileSync(path.join(__dirname, 'public', file), 'utf8').replaceAll('__V__', ASSET_V);
const sendPage = (html) => (req, res) => res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).send(html);
const INDEX_HTML = page('index.html');
app.get(['/', '/index.html'], sendPage(INDEX_HTML));
app.get('/credits.html', sendPage(page('credits.html')));
// panel admin caché : seulement visible via l'URL secrète ADMIN_PATH
const ADMIN_PATH = (process.env.ADMIN_PATH || '').replace(/[^a-zA-Z0-9_-]/g, '');
const ADMIN_HTML = INDEX_HTML.replace('<body>', '<body data-admin="1">');
if (ADMIN_PATH.length >= 8)
  app.get(`/${ADMIN_PATH}`, (req, res) =>
    res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }).send(ADMIN_HTML)
  );

// Deux modules navigateur uniquement, sans exposer node_modules.
app.get('/vendor/marked.js', (req, res) => res.sendFile(require.resolve('marked')));
app.get('/vendor/purify.js', (req, res) =>
  res.sendFile(path.join(path.dirname(require.resolve('dompurify')), 'purify.es.mjs'))
);
setupPoke(app, { pool, auth, wrap, userFromCookie, version: ASSET_V, prod: PROD, host: PUBLIC_HOST });
app.use('/fonts', express.static(path.join(__dirname, 'public/fonts'), { maxAge: '30d' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0 }));

// 404 : JSON pour l'API, jolie page sinon
app.use('/api', (req, res) => res.status(404).json({ error: 'Introuvable. Vérifie le lien.' }));
const NOT_FOUND_HTML = page('404.html');
app.use((req, res) => {
  if (req.method === 'GET' && req.accepts('html')) return res.status(404).set('Cache-Control', 'no-store').type('html').send(NOT_FOUND_HTML);
  res.status(404).json({ error: 'Introuvable. Vérifie le lien.' });
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Image trop lourde. Réduis sa taille.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Requête invalide. Recharge la page.' });
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur. Réessaie.' });
});

let rt;
migrate()
  .then(() => {
    const server = app.listen(PORT, () => console.log(`memes écoute sur :${PORT}`));
    rt = setupRealtime(server, { userFromCookie, PUBLIC_HOST, PROD });
    rt.use(createWatch({ sendTo: rt.sendTo, sendWs: rt.sendWs }));
    const game = createGame({ sendTo: rt.sendTo, getTemplates, saveMeme, taken: (code) => duel.has(code) });
    const duel = createDuel({ sendTo: rt.sendTo, gameHas: game.has });
    rt.use(game);
    rt.use(duel);
  })
  .catch((e) => {
    console.error('Migration impossible', e);
    process.exit(1);
  });
