// Watch2gether : salons pour regarder des vidéos ensemble, synchronisées.
//
// Le serveur est la référence. Pour chaque salon il garde :
//   playing (lecture / pause), pos (position en s) mesurée à l'instant at (horloge serveur, ms), rate (vitesse).
// Position attendue à l'instant t : playing ? pos + (t - at) / 1000 * rate : pos.
// Chaque client recale son horloge sur celle du serveur (ping/pong façon NTP), calcule la position
// attendue et corrige en continu son lecteur : vitesse ±10 % pour les petits écarts, saut sinon.
const crypto = require('crypto');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_ROOMS = 50;
const MAX_MEMBERS = 30;
const MAX_QUEUE = 100;
const CHAT_KEEP = 100;
const EMPTY_TTL = 20 * 60 * 1000; // salon vide gardé 20 min
const LEAVE_GRACE = 8000; // un rechargement de page ne compte pas comme un départ
const START_LEAD = 1500; // ms laissées aux lecteurs pour charger une nouvelle vidéo
const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const STATES = ['play', 'pause', 'buffer', 'load', 'blocked', 'error', 'idle', 'wait'];
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

// SponsorBlock (https://sponsor.ajay.app, données CC BY-NC-SA 4.0) : passages à sauter dans les vidéos YouTube
const SB_API = 'https://sponsor.ajay.app';
const SB_CATS = ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'preview', 'filler', 'music_offtopic'];
const SB_DEFAULT = ['sponsor', 'selfpromo', 'interaction'];
const SB_LABEL = {
  sponsor: 'sponsor',
  selfpromo: 'autopromo',
  interaction: "rappel d'abonnement",
  intro: 'intro',
  outro: 'outro',
  preview: 'aperçu',
  filler: 'hors-sujet',
  music_offtopic: 'passage sans musique',
};
const SB_UA = 'gougou-watch2gether (site privé entre potes)';

const now = () => performance.timeOrigin + performance.now();
const fmtTime = (sec) => {
  const t = Math.max(0, Math.floor(sec));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const x = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
const num = (v, min, max, d = null) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};
const cleanText = (s, max) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ')
    .trim()
    .slice(0, max);
const newKey = () => crypto.randomBytes(6).toString('base64url');

// ---------- liens acceptés ----------
function parseTime(v) {
  if (!v) return 0;
  if (/^\d+$/.test(v)) return Number(v);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(v);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

function parseVideo(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s.length > 2000) return null;
  if (YT_ID.test(s)) return { kind: 'yt', id: s, start: 0 };
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    let id = null;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(u.pathname);
      if (m) id = m[1];
    }
    if (!id || !YT_ID.test(id)) return null;
    const start = Math.min(86400, parseTime(u.searchParams.get('t') || u.searchParams.get('start') || ''));
    return { kind: 'yt', id, start };
  }
  // lien direct vers un fichier vidéo / audio (le navigateur bloque le http en contenu mixte)
  if (u.protocol !== 'https:') return null;
  u.hash = '';
  return { kind: 'file', url: u.href, start: 0 };
}

// ---------- titres (oEmbed YouTube) ----------
const metaCache = new Map();
async function fetchMeta(v) {
  if (v.kind === 'file') {
    const u = new URL(v.url);
    let name = u.pathname.split('/').filter(Boolean).pop() || '';
    try {
      name = decodeURIComponent(name);
    } catch {}
    return { title: cleanText(name, 200) || u.hostname, author: u.hostname };
  }
  const hit = metaCache.get(v.id);
  if (hit) return hit;
  let meta;
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${v.id}`)}`;
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(5000) });
    if (r.status === 401 || r.status === 403)
      return { error: 'Cette vidéo ne peut pas être lue ici : intégration désactivée par son auteur, ou vidéo privée.' };
    if (r.status === 400 || r.status === 404) return { error: 'Vidéo YouTube introuvable.' };
    const j = await r.json();
    meta = { title: cleanText(j.title, 200) || `YouTube ${v.id}`, author: cleanText(j.author_name, 100) };
  } catch {
    return { title: `YouTube ${v.id}`, author: '' }; // pas mis en cache : on réessaiera
  }
  if (metaCache.size > 2000) metaCache.clear();
  metaCache.set(v.id, meta);
  return meta;
}

// ---------- SponsorBlock ----------
// On demande par préfixe de hash (comme l'extension) : le serveur SponsorBlock ne sait pas quelle vidéo on regarde.
const sbCache = new Map();
async function fetchSegments(id) {
  const hit = sbCache.get(id);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.segs;
  const prefix = crypto.createHash('sha256').update(id).digest('hex').slice(0, 4);
  const url = `${SB_API}/api/skipSegments/${prefix}?categories=${encodeURIComponent(JSON.stringify(SB_CATS))}&actionTypes=${encodeURIComponent('["skip"]')}`;
  let segs;
  try {
    const r = await fetch(url, { headers: { 'user-agent': SB_UA }, signal: AbortSignal.timeout(5000) });
    if (r.status === 404) segs = [];
    else if (!r.ok) return null;
    else {
      const all = await r.json();
      const v = Array.isArray(all) ? all.find((x) => x && x.videoID === id) : null;
      segs = (Array.isArray(v?.segments) ? v.segments : [])
        .map((x) => ({
          s: num(x?.segment?.[0], 0, 86400, null),
          e: num(x?.segment?.[1], 0, 86400, null),
          c: x?.category,
          id: String(x?.UUID || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 80),
          vd: num(x?.videoDuration, 0, 86400, 0),
        }))
        .filter((x) => x.s != null && x.e != null && x.e - x.s >= 0.5 && SB_CATS.includes(x.c) && x.id)
        .sort((a, b) => a.s - b.s)
        .slice(0, 60);
    }
  } catch {
    return null; // pas mis en cache : on réessaiera à la prochaine vidéo
  }
  if (sbCache.size > 2000) sbCache.clear();
  sbCache.set(id, { at: Date.now(), segs });
  return segs;
}
// statistique de vues pour les contributeurs SponsorBlock (comme le fait l'extension)
function reportSkip(uuid) {
  fetch(`${SB_API}/api/viewedVideoSponsorTime?UUID=${encodeURIComponent(uuid)}`, {
    method: 'POST',
    headers: { 'user-agent': SB_UA },
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
}

// ---------- recherche YouTube (sans clé d'API) ----------
const searchCache = new Map();
function collectVideos(root) {
  const items = [];
  const seen = new Set();
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || items.length >= 24 || depth > 40) return;
    const v = o.videoRenderer;
    if (v && YT_ID.test(v.videoId || '') && !seen.has(v.videoId)) {
      seen.add(v.videoId);
      items.push({
        id: v.videoId,
        title: cleanText(v.title?.runs?.map((x) => x.text).join('') || v.title?.simpleText, 200),
        author: cleanText(v.ownerText?.runs?.[0]?.text || v.longBylineText?.runs?.[0]?.text, 100),
        len: cleanText(v.lengthText?.simpleText, 12),
      });
      return;
    }
    for (const k in o) walk(o[k], depth + 1);
  };
  walk(root, 0);
  return items;
}
async function searchYouTube(q) {
  const key = q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < 15 * 60 * 1000) return hit.items;
  let items = [];
  try {
    const r = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9' },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20251201.01.00', hl: 'fr', gl: 'FR' } },
        query: q,
        params: 'EgIQAQ%3D%3D', // vidéos uniquement
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) items = collectVideos(await r.json());
  } catch {}
  if (!items.length) {
    // secours : page de résultats classique
    const r = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%253D%253D`, {
      headers: { 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9', cookie: 'SOCS=CAI' },
      signal: AbortSignal.timeout(8000),
    });
    const m = /var ytInitialData = (\{.*?\});<\/script>/s.exec(await r.text());
    if (!m) throw new Error('format de page YouTube inconnu');
    items = collectVideos(JSON.parse(m[1]));
  }
  if (searchCache.size > 500) searchCache.clear();
  searchCache.set(key, { at: Date.now(), items });
  return items;
}

// ---------- sous-titres disponibles (l'API iframe ne liste pas les pistes générées automatiquement) ----------
const ccCache = new Map();
async function captionTracks(id) {
  if (!YT_ID.test(id)) return [];
  const hit = ccCache.get(id);
  if (hit && Date.now() - hit.at < 60 * 60 * 1000) return hit.tracks;
  const r = await fetch(`https://www.youtube.com/watch?v=${id}&hl=fr`, {
    headers: { 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9', cookie: 'SOCS=CAI' },
    signal: AbortSignal.timeout(8000),
  });
  const html = await r.text();
  if (!/ytInitialPlayerResponse/.test(html)) throw new Error('format de page YouTube inconnu');
  const m = /"captionTracks":(\[.*?\])/.exec(html);
  let tracks = [];
  if (m)
    tracks = JSON.parse(m[1])
      .map((t) => ({
        languageCode: String(t.languageCode || '').slice(0, 20),
        kind: t.kind === 'asr' ? 'asr' : '',
        name: cleanText(t.name?.simpleText || t.name?.runs?.[0]?.text || t.languageCode, 80),
        translatable: t.isTranslatable !== false,
      }))
      .filter((t) => /^[A-Za-z0-9-]+$/.test(t.languageCode))
      .slice(0, 200);
  if (ccCache.size > 1000) ccCache.clear();
  ccCache.set(id, { at: Date.now(), tracks });
  return tracks;
}

// ---------- salons ----------
function createWatch({ sendTo, sendWs }) {
  const rooms = new Map(); // code -> room
  const userRoom = new Map(); // userId -> code

  const expected = (room, t = now()) => {
    let p = room.playing ? room.pos + (Math.max(0, t - room.at) / 1000) * room.rate : room.pos;
    if (room.dur) p = Math.min(p, room.dur);
    return Math.max(0, p);
  };
  // fige la position courante avant de modifier l'état
  const rebase = (room) => {
    const t = now();
    room.pos = expected(room, t);
    room.at = t;
  };
  const isIdle = (room) => !room.cur || (!room.playing && room.dur && room.pos >= room.dur - 0.5);

  const itemPublic = (it) =>
    it && { key: it.key, kind: it.kind, id: it.id, url: it.url, start: it.start, title: it.title, author: it.author, by: it.by };
  const publicState = (room) => ({
    code: room.code,
    hostId: room.hostId,
    seq: room.seq,
    cur: itemPublic(room.cur),
    playing: room.playing,
    pos: room.pos,
    at: room.at,
    rate: room.rate,
    dur: room.dur,
    queue: room.queue.map(itemPublic),
    sb: room.sb ? room.sb.filter((x) => !(room.dur && x.vd && Math.abs(x.vd - room.dur) > 3)).map(({ s, e, c, id }) => ({ s, e, c, id })) : null,
    sbCats: [...room.sbCats],
  });
  const membersPublic = (room) =>
    [...room.members.values()].map((m) => ({ id: m.id, name: m.name, st: m.connected ? m.st : 'off', drift: m.drift }));

  function toRoom(room, msg) {
    const data = JSON.stringify(msg);
    for (const id of room.members.keys()) sendTo(id, data);
  }
  const broadcast = (room, extra = {}) => toRoom(room, { t: 'w:state', room: publicState(room), ...extra });
  function sendMembers(room) {
    room.membersDirty = false;
    toRoom(room, { t: 'w:members', members: membersPublic(room), hostId: room.hostId });
  }
  setInterval(() => {
    for (const room of rooms.values()) if (room.membersDirty) sendMembers(room);
  }, 1000).unref();

  function pushChat(room, entry) {
    const m = { id: ++room.chatSeq, at: Date.now(), ...entry };
    room.chat.push(m);
    if (room.chat.length > CHAT_KEEP) room.chat.shift();
    toRoom(room, { t: 'w:chat', msg: m });
  }
  const sys = (room, text) => pushChat(room, { sys: true, text });

  // passages SponsorBlock actifs (catégories cochées, pas annulés, bonne version de la vidéo)
  const activeSegs = (room) =>
    (room.sb || []).filter(
      (x) => room.sbCats.has(x.c) && !room.sbIgnore.has(x.id) && !(room.dur && x.vd && Math.abs(x.vd - room.dur) > 3)
    );

  // Le saut est fait par le serveur pour tout le salon d'un coup : si chaque navigateur sautait
  // de son côté, la synchro le ramènerait au début du sponsor.
  function scheduleSkip(room) {
    clearTimeout(room.sbTimer);
    room.sbTimer = null;
    if (!room.cur || !room.playing || !room.sb?.length) return;
    const t = now();
    const p = expected(room, t);
    const segs = activeSegs(room);
    // le prochain passage qui commence ici ou plus loin (si on saute volontairement au milieu d'un sponsor, on le laisse)
    const next = segs.find((x) => x.s >= p - 0.35 && x.e > p + 0.3);
    if (!next) return;
    const wait = Math.max(0, room.at - t) + (Math.max(0, next.s - p) / room.rate) * 1000;
    const seq = room.seq;
    room.sbTimer = setTimeout(() => {
      if (room.seq !== seq || !room.playing) return;
      const pos = expected(room);
      if (pos < next.s - 0.3 || pos >= next.e - 0.3) return scheduleSkip(room);
      // passages qui se chevauchent ou se suivent : on saute toute la chaîne
      let end = next.e;
      for (const x of activeSegs(room)) if (x.s <= end + 0.5 && x.e > end) end = x.e;
      rebase(room);
      room.pos = room.dur ? Math.min(end, room.dur) : end;
      schedule(room);
      broadcast(room, { act: 'skip', by: 'SponsorBlock', cat: next.c, from: next.s, to: room.pos, uuid: next.id });
      sys(room, `SponsorBlock : ${SB_LABEL[next.c] || 'passage'} sauté (${fmtTime(next.s)} → ${fmtTime(room.pos)})`);
      reportSkip(next.id);
    }, wait);
  }
  const schedule = (room) => {
    scheduleEnd(room);
    scheduleSkip(room);
  };

  async function loadSegments(room) {
    const { seq, cur } = room;
    if (!cur || cur.kind !== 'yt') return;
    const segs = await fetchSegments(cur.id);
    if (room.seq !== seq || rooms.get(room.code) !== room) return;
    room.sb = segs || [];
    scheduleSkip(room);
    if (room.sb.length) broadcast(room, { act: 'sb' });
  }

  // fin de vidéo calculée par le serveur (ne dépend d'aucun client)
  function scheduleEnd(room) {
    clearTimeout(room.endTimer);
    room.endTimer = null;
    if (!room.cur || !room.playing || !room.dur) return;
    const t = now();
    const wait = Math.max(0, room.at - t) + (Math.max(0, room.dur - expected(room, t)) / room.rate) * 1000 + 1000;
    const seq = room.seq;
    room.endTimer = setTimeout(() => {
      if (room.seq !== seq || !room.playing) return;
      if (expected(room) < room.dur - 0.5) return scheduleEnd(room);
      advance(room, null);
    }, wait);
  }

  function setCurrent(room, item, byName, act = 'load') {
    room.cur = item;
    room.seq += 1;
    room.dur = null;
    room.rate = 1;
    room.pos = item.start || 0;
    room.playing = true;
    room.at = now() + START_LEAD;
    room.sb = null;
    room.sbIgnore = new Set();
    schedule(room);
    loadSegments(room).catch((e) => console.error('sponsorblock', e));
    broadcast(room, { act, by: byName });
    sys(room, byName ? `${byName} lance « ${item.title} »` : `À suivre : « ${item.title} »`);
  }

  function advance(room, byName) {
    const next = room.queue.shift();
    if (next) return setCurrent(room, next, byName, byName ? 'next' : 'auto');
    // fin de la file : on reste en pause sur la fin
    rebase(room);
    room.playing = false;
    if (room.dur) room.pos = room.dur;
    schedule(room);
    broadcast(room, { act: 'ended' });
  }

  function newRoom(code, hostId) {
    return {
      code,
      hostId,
      members: new Map(),
      cur: null,
      seq: 0,
      playing: false,
      pos: 0,
      at: now(),
      rate: 1,
      dur: null,
      queue: [],
      chat: [],
      chatSeq: 0,
      chatTimes: new Map(),
      endTimer: null,
      emptyTimer: null,
      sb: null,
      sbCats: new Set(SB_DEFAULT),
      sbIgnore: new Set(),
      sbTimer: null,
      membersDirty: false,
      errSeq: -1,
    };
  }
  function newCode() {
    let c;
    do c = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    while (rooms.has(c));
    return c;
  }
  function destroy(room) {
    clearTimeout(room.endTimer);
    clearTimeout(room.sbTimer);
    clearTimeout(room.emptyTimer);
    rooms.delete(room.code);
  }

  // Après un redémarrage du serveur (déploiement), le premier client qui revient recrée le salon
  // à partir de ce qu'il avait en mémoire. Tout est revalidé comme une saisie normale.
  function restoreItem(x, byFallback) {
    if (!x || typeof x !== 'object') return null;
    const v = parseVideo(x.kind === 'yt' ? x.id : x.url);
    if (!v || v.kind !== x.kind) return null;
    return {
      key: newKey(),
      ...v,
      start: num(x.start, 0, 86400, 0),
      title: cleanText(x.title, 200) || (v.kind === 'yt' ? `YouTube ${v.id}` : 'Vidéo'),
      author: cleanText(x.author, 100),
      by: cleanText(x.by, 24) || byFallback,
    };
  }
  function restoreRoom(code, snap, user) {
    if (!snap || typeof snap !== 'object') return null;
    const room = newRoom(code, user.id);
    room.cur = restoreItem(snap.cur, user.username);
    room.queue = (Array.isArray(snap.queue) ? snap.queue : [])
      .slice(0, MAX_QUEUE)
      .map((x) => restoreItem(x, user.username))
      .filter(Boolean);
    if (room.cur) {
      room.seq = Math.floor(num(snap.seq, 1, 1e9, 1));
      room.dur = num(snap.dur, 1, 86400, null);
      room.pos = num(snap.pos, 0, room.dur || 86400, 0);
      room.rate = RATES.includes(Number(snap.rate)) ? Number(snap.rate) : 1;
      room.playing = !!snap.playing;
      room.at = now() + (room.playing ? 1000 : 0);
    }
    // on garde aussi la fin du chat
    for (const c of (Array.isArray(snap.chat) ? snap.chat : []).slice(-40)) {
      const text = cleanText(c?.text, 400);
      if (!text) continue;
      const at = num(c.at, 0, Date.now(), Date.now());
      room.chat.push(c.sys ? { id: ++room.chatSeq, at, sys: true, text } : { id: ++room.chatSeq, at, uid: Number(c.uid) || 0, name: cleanText(c.name, 24) || '?', text });
    }
    if (Array.isArray(snap.sbCats)) room.sbCats = new Set(snap.sbCats.filter((c) => SB_CATS.includes(c)));
    rooms.set(code, room);
    schedule(room);
    loadSegments(room).catch((e) => console.error('sponsorblock', e));
    return room;
  }

  function join(user, rawCode, restore) {
    const code = String(rawCode || '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4);
    let room = rooms.get(code);
    if (!room && restore && code.length === 4 && rooms.size < MAX_ROOMS) room = restoreRoom(code, restore, user);
    if (!room) return sendTo(user.id, { t: 'w:error', msg: 'Salon introuvable.', gone: true });
    const prev = userRoom.get(user.id);
    if (prev && prev !== code) leave(user.id);
    let m = room.members.get(user.id);
    const isNew = !m;
    if (!m) {
      if (room.members.size >= MAX_MEMBERS) return sendTo(user.id, { t: 'w:error', msg: 'Salon plein.' });
      m = { id: user.id, name: user.username, st: 'load', drift: null, connected: true, leaveTimer: null };
      room.members.set(user.id, m);
    }
    m.connected = true;
    clearTimeout(m.leaveTimer);
    clearTimeout(room.emptyTimer);
    room.emptyTimer = null;
    if (!room.members.has(room.hostId)) room.hostId = user.id;
    userRoom.set(user.id, code);
    sendTo(user.id, { t: 'w:joined', room: publicState(room), chat: room.chat.slice(-60), members: membersPublic(room) });
    if (isNew) sys(room, `${user.username} a rejoint le salon`);
    room.membersDirty = true;
  }

  function leave(userId) {
    const code = userRoom.get(userId);
    userRoom.delete(userId);
    const room = rooms.get(code);
    const m = room?.members.get(userId);
    if (!m) return;
    clearTimeout(m.leaveTimer);
    room.members.delete(userId);
    if (room.hostId === userId) room.hostId = room.members.keys().next().value || null;
    room.membersDirty = true;
    if (room.members.size === 0) {
      // plus personne : on met en pause et on garde le salon un moment
      if (room.playing) {
        rebase(room);
        room.playing = false;
        schedule(room);
      }
      clearTimeout(room.emptyTimer);
      room.emptyTimer = setTimeout(() => destroy(room), EMPTY_TTL);
      return;
    }
    sys(room, `${m.name} a quitté le salon`);
  }

  const listRooms = () =>
    [...rooms.values()]
      .map((r) => ({
        code: r.code,
        n: r.members.size,
        names: [...r.members.values()].slice(0, 6).map((m) => m.name),
        title: r.cur?.title || null,
        playing: r.playing,
      }))
      .sort((a, b) => b.n - a.n);

  async function makeItem(user, url) {
    const v = parseVideo(url);
    if (!v) return { error: 'Lien non reconnu : colle un lien YouTube, ou un lien direct https vers une vidéo (.mp4, .webm…).' };
    const meta = await fetchMeta(v);
    if (meta.error) return { error: meta.error };
    return { item: { key: newKey(), ...v, title: meta.title, author: meta.author, by: user.username } };
  }

  async function onMessage(user, msg, ws) {
    const t = msg.t;
    if (t === 'w:ping') {
      const c = Number(msg.c);
      if (Number.isFinite(c)) sendWs(ws, { t: 'w:pong', c, s: now() });
      return;
    }
    if (t === 'w:list') return sendWs(ws, { t: 'w:list', rooms: listRooms() });
    if (t === 'w:create') {
      if (rooms.size >= MAX_ROOMS) return sendTo(user.id, { t: 'w:error', msg: 'Trop de salons ouverts, réessaie plus tard.' });
      const code = newCode();
      rooms.set(code, newRoom(code, user.id));
      return join(user, code);
    }
    if (t === 'w:join') return join(user, msg.code, msg.restore);
    if (t === 'w:leave') return leave(user.id);

    const room = rooms.get(userRoom.get(user.id));
    const me = room?.members.get(user.id);
    if (!me) return;
    const by = { by: me.name, uid: user.id };

    switch (t) {
      case 'w:play': {
        if (!room.cur || room.playing) return;
        rebase(room);
        if (room.dur && room.pos >= room.dur - 0.5) room.pos = 0; // relancer une vidéo finie
        room.playing = true;
        schedule(room);
        return broadcast(room, { act: 'play', ...by });
      }
      case 'w:pause': {
        if (!room.cur || !room.playing) return;
        rebase(room);
        // on fige l'image que voit celui qui a mis pause (s'il était à peu près synchro)
        const p = num(msg.pos, 0, room.dur || 86400, null);
        if (p != null && Math.abs(p - room.pos) < 3) room.pos = p;
        room.playing = false;
        schedule(room);
        return broadcast(room, { act: 'pause', ...by });
      }
      case 'w:seek': {
        const p = num(msg.pos, 0, room.dur ? Math.max(0, room.dur - 0.25) : 86400, null);
        if (!room.cur || p == null) return;
        rebase(room);
        room.pos = p;
        schedule(room);
        return broadcast(room, { act: 'seek', ...by });
      }
      case 'w:rate': {
        const r = Number(msg.rate);
        if (!room.cur || !RATES.includes(r) || r === room.rate) return;
        rebase(room);
        room.rate = r;
        schedule(room);
        return broadcast(room, { act: 'rate', ...by });
      }
      case 'w:load':
      case 'w:queue': {
        const { item, error } = await makeItem(user, msg.url);
        if (error) return sendTo(user.id, { t: 'w:error', msg: error });
        if (rooms.get(room.code) !== room) return; // salon fermé pendant la requête
        if (t === 'w:load' || isIdle(room)) return setCurrent(room, item, me.name);
        if (room.queue.length >= MAX_QUEUE) return sendTo(user.id, { t: 'w:error', msg: 'La file est pleine.' });
        room.queue.push(item);
        sys(room, `${me.name} ajoute « ${item.title} » à la file`);
        return broadcast(room, { act: 'queue', ...by });
      }
      case 'w:qplay': {
        const i = room.queue.findIndex((x) => x.key === msg.key);
        if (i < 0) return;
        const [item] = room.queue.splice(i, 1);
        return setCurrent(room, item, me.name);
      }
      case 'w:qdel': {
        const i = room.queue.findIndex((x) => x.key === msg.key);
        if (i < 0) return;
        room.queue.splice(i, 1);
        return broadcast(room, { act: 'qdel', ...by });
      }
      case 'w:qmove': {
        const i = room.queue.findIndex((x) => x.key === msg.key);
        const j = i + (Number(msg.dir) < 0 ? -1 : 1);
        if (i < 0 || j < 0 || j >= room.queue.length) return;
        [room.queue[i], room.queue[j]] = [room.queue[j], room.queue[i]];
        return broadcast(room, { act: 'qmove', ...by });
      }
      case 'w:next':
        if (!room.queue.length) return sendTo(user.id, { t: 'w:error', msg: 'La file est vide.' });
        return advance(room, me.name);
      case 'w:dur': {
        if (msg.seq !== room.seq || room.dur) return;
        const d = num(msg.d, 1, 86400, null);
        if (!d) return;
        room.dur = d;
        schedule(room);
        return broadcast(room, { act: 'dur' });
      }
      case 'w:ended': {
        if (msg.seq !== room.seq || !room.playing) return;
        // un client en avance ne coupe pas la fin aux autres
        if (room.dur && expected(room) < room.dur - 2) return;
        return advance(room, null);
      }
      case 'w:error': {
        if (msg.seq !== room.seq || room.errSeq === room.seq) return;
        room.errSeq = room.seq;
        return sys(room, `Chez ${me.name} : ${cleanText(msg.msg, 160) || 'lecture impossible'}`);
      }
      case 'w:status': {
        const st = STATES.includes(msg.st) ? msg.st : 'load';
        const raw = msg.seq === room.seq ? num(msg.drift, -86400, 86400, null) : null;
        const drift = raw == null ? null : Math.round(raw * 10) / 10;
        if (me.st !== st || me.drift !== drift) {
          me.st = st;
          me.drift = drift;
          room.membersDirty = true;
        }
        return;
      }
      case 'w:sbcats': {
        if (!Array.isArray(msg.cats)) return;
        const cats = new Set(msg.cats.filter((c) => SB_CATS.includes(c)));
        if (cats.size === room.sbCats.size && [...cats].every((c) => room.sbCats.has(c))) return;
        room.sbCats = cats;
        scheduleSkip(room);
        return broadcast(room, { act: 'sbcats', ...by });
      }
      case 'w:unskip': {
        // « Revoir » : on revient au début du passage et on ne le saute plus pour cette vidéo
        const seg = (room.sb || []).find((x) => x.id === msg.uuid);
        if (!seg || !room.cur) return;
        // tous les passages sautés d'un coup (chaîne qui se chevauche) sont gardés
        let end = seg.e;
        for (const x of activeSegs(room)) if (x.s <= end + 0.5 && x.e > end) end = x.e;
        for (const x of room.sb) if (x.s < end && x.e > seg.s) room.sbIgnore.add(x.id);
        rebase(room);
        room.pos = seg.s;
        schedule(room);
        return broadcast(room, { act: 'unskip', ...by });
      }
      case 'w:chat': {
        const text = cleanText(msg.text, 400);
        if (!text) return;
        const t0 = Date.now();
        const times = (room.chatTimes.get(user.id) || []).filter((x) => t0 - x < 10000);
        if (times.length >= 8) return sendTo(user.id, { t: 'w:error', msg: 'Doucement sur le chat.' });
        times.push(t0);
        room.chatTimes.set(user.id, times);
        return pushChat(room, { uid: user.id, name: me.name, text });
      }
    }
  }

  return {
    prefix: 'w:',
    onMessage,
    onClose(user, ws, last) {
      if (!last) return;
      const room = rooms.get(userRoom.get(user.id));
      const m = room?.members.get(user.id);
      if (!m) return;
      m.connected = false;
      room.membersDirty = true;
      clearTimeout(m.leaveTimer);
      m.leaveTimer = setTimeout(() => leave(user.id), LEAVE_GRACE);
    },
  };
}

module.exports = createWatch;
module.exports.parseVideo = parseVideo;
module.exports.searchYouTube = searchYouTube;
module.exports.captionTracks = captionTracks;
