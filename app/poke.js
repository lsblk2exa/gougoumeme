// PokéClicker : copie du jeu servie sous /poke/, dans son propre onglet, et une sauvegarde
// par pseudo. Le jeu vient de son dépôt officiel au moment du build (voir Dockerfile) ;
// il refuse d'être affiché dans une autre page, et on respecte ce choix.
const crypto = require('crypto');
const express = require('express');
const fs = require('fs');
const path = require('path');

const DIR = process.env.POKE_DIR || path.join(__dirname, 'poke');
const KEEP_DAYS = 14;
const MAX_SAVE = 4 * 1024 * 1024;

module.exports = function setupPoke(app, { pool, auth, wrap, userFromCookie, version, prod, host }) {
  let page = '';
  try {
    page = fs
      .readFileSync(path.join(DIR, 'index.html'), 'utf8')
      .replace('<head>', `<head>\n    <link href="/poke.css?v=${version}" rel="stylesheet">\n    <script src="/poke-avant.js?v=${version}"></script>`)
      .replace('</body>', `<script src="/poke-pilote.js?v=${version}"></script>\n</body>`);
  } catch {
    console.error('PokéClicker absent :', DIR);
  }

  // Le jeu charge des centaines d'images : la session est relue au plus une fois par minute.
  const seen = new Map(); // cookie -> { ok, until }
  setInterval(() => seen.clear(), 10 * 60 * 1000).unref();
  const member = wrap(async (req, res, next) => {
    const cookie = req.headers.cookie || '';
    let entry = seen.get(cookie);
    if (!entry || entry.until < Date.now()) {
      entry = { ok: !!(await userFromCookie(cookie)), until: Date.now() + 60000 };
      if (entry.ok) seen.set(cookie, entry);
    }
    if (entry.ok) return next();
    if (req.path === '/') return res.redirect('/#jeu');
    res.status(401).end();
  });

  // Le jeu a besoin de scripts en ligne et d'eval (Knockout). En échange, il ne peut parler
  // qu'à ses propres fichiers et à sa sauvegarde, pas au reste de l'API de gougou.
  const policy = (req) => {
    const site = prod ? `https://${host}` : `http://${req.headers.host}`;
    return (
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; worker-src blob:; " +
      "style-src 'self' 'unsafe-inline' https://bootswatch.com https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; " +
      `img-src 'self' data: blob:; media-src 'self'; connect-src ${site}/poke/ ${site}/api/poke/; ` +
      "object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'"
    );
  };
  // Express confond /poke et /poke/ : on regarde l'adresse exacte.
  app.use('/poke', (req, res, next) => (req.originalUrl.split('?')[0] === '/poke' ? res.redirect('/poke/') : next()));
  app.use('/poke/', member, (req, res, next) => {
    if (req.path !== '/' && req.path !== '/index.html') return next();
    if (!page) return res.status(503).type('text').send('PokéClicker n’est pas installé sur ce serveur.');
    res.set({ 'Content-Security-Policy': policy(req), 'Cache-Control': 'no-cache' }).type('html').send(page);
  });
  // « private » : gardé par le navigateur, jamais par Cloudflare.
  app.use('/poke/', express.static(DIR, { index: false, setHeaders: (res) => res.set('Cache-Control', 'private, max-age=604800') }));

  // ---------- sauvegardes ----------
  app.get('/api/poke', auth, wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT saved_at, resume FROM poke_saves WHERE user_id = $1 AND data IS NOT NULL', [req.user.id]);
    res.json({ ready: !!page, save: rows[0] || null });
  }));

  // Ouvrir la partie donne la main à cet onglet ; l'ancien l'apprend à sa sauvegarde suivante.
  app.post('/api/poke/open', auth, wrap(async (req, res) => {
    const holder = crypto.randomBytes(12).toString('base64url');
    const { rows } = await pool.query(
      `INSERT INTO poke_saves (user_id, holder) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET holder = EXCLUDED.holder RETURNING rev, data`,
      [req.user.id, holder]
    );
    res.json({ id: req.user.id, name: req.user.username, holder, rev: rows[0].rev, data: rows[0].data?.toString('base64') || null });
  }));

  function readResume(text) {
    try {
      const r = JSON.parse(text);
      const whole = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
      return { caught: whole(r.caught), badges: whole(r.badges) };
    } catch {
      return { caught: 0, badges: 0 };
    }
  }
  app.put('/api/poke/save', auth, express.raw({ type: 'application/octet-stream', limit: MAX_SAVE }), wrap(async (req, res) => {
    const data = req.body;
    if (!Buffer.isBuffer(data) || data.length < 20 || data[0] !== 0x1f || data[1] !== 0x8b) return res.status(400).json({ error: 'Sauvegarde invalide. Vérifie le fichier.' });
    // La première sauvegarde de chaque jour est gardée à part : le pseudo n'a pas de mot de passe.
    const { rows } = await pool.query(
      `WITH old AS (SELECT user_id, data FROM poke_saves WHERE user_id = $1 AND holder = $2 FOR UPDATE),
            kept AS (INSERT INTO poke_history (user_id, day, data)
                     SELECT user_id, current_date, data FROM old WHERE data IS NOT NULL ON CONFLICT DO NOTHING)
       UPDATE poke_saves p SET data = $3, resume = $4, rev = p.rev + 1, saved_at = now() FROM old WHERE p.user_id = old.user_id
       RETURNING p.rev`,
      [req.user.id, String(req.headers['x-poke-holder'] || ''), data, readResume(req.headers['x-poke-resume'])]
    );
    if (!rows[0]) return res.status(409).json({ error: 'Partie ouverte ailleurs. Recharge pour reprendre.' });
    res.json({ rev: rows[0].rev });
  }));

  const prune = () => pool.query('DELETE FROM poke_history WHERE day < current_date - $1::int', [KEEP_DAYS]).catch((e) => console.error('poke', e.message));
  setInterval(prune, 24 * 60 * 60 * 1000).unref();
};
