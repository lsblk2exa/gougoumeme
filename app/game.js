// Salons de jeu façon "Make It Meme" : chacun reçoit un template au hasard,
// a X secondes pour faire son meme (avec quelques rerolls), puis tout le monde
// note les memes des autres. Etat en mémoire, temps réel via WebSocket.
const { WebSocketServer } = require('ws');

const VOTE_MS = 15000;
const REVEAL_MS = 4000;
const RESULTS_MS = 9000;
const GRACE_MS = 4000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LIMITS = { rounds: [1, 10], time: [20, 240], rerolls: [0, 5] };

const clamp = (v, [a, b], d) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d;
};
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

module.exports = function setupGame(server, { userFromCookie, getTemplates, saveMeme, PUBLIC_HOST, PROD }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 10 * 1024 * 1024 });
  const rooms = new Map(); // code -> room
  const sockets = new Map(); // userId -> Set<ws>
  const userRoom = new Map(); // userId -> code

  // ---------- envoi ----------
  const sendTo = (userId, msg) => {
    const s = sockets.get(userId);
    if (!s) return;
    const data = JSON.stringify(msg);
    for (const ws of s) if (ws.readyState === 1) ws.send(data);
  };

  function publicState(room) {
    const now = Date.now();
    const st = {
      code: room.code,
      hostId: room.hostId,
      phase: room.phase,
      settings: room.settings,
      round: room.round,
      remaining: room.deadline ? Math.max(0, room.deadline - now) : null,
      players: [...room.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        connected: p.connected,
        playing: p.playing,
        submitted: room.phase === 'create' || room.phase === 'collect' ? !!room.subs.get(p.id) : undefined,
      })),
    };
    if (room.phase === 'vote' || room.phase === 'reveal') {
      const e = room.entries[room.voteIndex];
      st.vote = {
        index: room.voteIndex,
        total: room.entries.length,
        memeId: e.memeId,
        authorId: room.phase === 'reveal' ? e.userId : undefined,
        authorName: room.phase === 'reveal' ? e.name : undefined,
        points: room.phase === 'reveal' ? e.points : undefined,
        votes: room.votes.size,
        voters: votersFor(room, e).length,
      };
    }
    if (room.phase === 'results' || room.phase === 'end') {
      st.results = room.entries
        .map((e) => ({ memeId: e.memeId, name: e.name, userId: e.userId, points: e.points }))
        .sort((a, b) => b.points - a.points);
    }
    if (room.phase === 'end') st.best = room.best;
    return st;
  }

  function broadcast(room) {
    const st = publicState(room);
    const authorId = st.vote && room.entries[room.voteIndex]?.userId;
    for (const p of room.players.values()) {
      const view = st.vote ? { ...st, vote: { ...st.vote, mine: authorId === p.id } } : st;
      sendTo(p.id, { t: 'state', room: view, you: p.id });
    }
  }

  // ---------- salons ----------
  function newCode() {
    let c;
    do c = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    while (rooms.has(c));
    return c;
  }

  function clearTimer(room) {
    clearTimeout(room.timer);
    room.timer = null;
    room.deadline = null;
  }
  function setTimer(room, ms, fn) {
    clearTimeout(room.timer);
    room.deadline = Date.now() + ms;
    room.timer = setTimeout(fn, ms);
  }

  function leave(userId) {
    const code = userRoom.get(userId);
    userRoom.delete(userId);
    const room = rooms.get(code);
    if (!room) return;
    room.players.delete(userId);
    if (room.players.size === 0) {
      clearTimer(room);
      rooms.delete(code);
      return;
    }
    if (room.hostId === userId) room.hostId = [...room.players.values()].find((p) => p.connected)?.id ?? room.players.keys().next().value;
    checkProgress(room);
    broadcast(room);
  }

  function join(user, code) {
    const room = rooms.get(code);
    if (!room) return sendTo(user.id, { t: 'error', msg: 'Salon introuvable.' });
    const prev = userRoom.get(user.id);
    if (prev && prev !== code) leave(user.id);
    let p = room.players.get(user.id);
    if (!p) {
      if (room.players.size >= 16) return sendTo(user.id, { t: 'error', msg: 'Salon plein (16 max).' });
      p = { id: user.id, name: user.username, score: 0, connected: true, playing: room.phase === 'lobby' };
      room.players.set(user.id, p);
    }
    p.connected = true;
    userRoom.set(user.id, code);
    broadcast(room);
    // reprise en cours de manche
    if (room.phase === 'create' && p.playing && room.assign.has(user.id) && !room.subs.get(user.id)) {
      const a = room.assign.get(user.id);
      sendTo(user.id, { t: 'template', tpl: a.tpl, rerolls: a.rerolls });
    }
  }

  // ---------- déroulé d'une partie ----------
  async function pickTemplates(n, exclude = new Set()) {
    const all = (await getTemplates()).filter((t) => !exclude.has(t.url));
    return shuffle(all.slice()).slice(0, n).map((t) => ({ name: t.name, url: t.url }));
  }

  async function startRound(room) {
    room.round += 1;
    room.phase = 'create';
    room.subs = new Map();
    room.assign = new Map();
    room.entries = [];
    for (const p of room.players.values()) p.playing = true;
    const players = [...room.players.values()];
    const tpls = await pickTemplates(players.length, room.usedTpl);
    players.forEach((p, i) => {
      const tpl = tpls[i % Math.max(1, tpls.length)];
      if (!tpl) return;
      room.usedTpl.add(tpl.url);
      room.assign.set(p.id, { tpl, rerolls: room.settings.rerolls });
      sendTo(p.id, { t: 'template', tpl, rerolls: room.settings.rerolls });
    });
    setTimer(room, room.settings.time * 1000, () => endCreate(room));
    broadcast(room);
  }

  function endCreate(room) {
    if (room.phase !== 'create') return;
    room.phase = 'collect';
    for (const p of room.players.values()) if (!room.subs.get(p.id)) sendTo(p.id, { t: 'timeup' });
    setTimer(room, GRACE_MS, () => startVote(room));
    broadcast(room);
  }

  function startVote(room) {
    if (room.phase !== 'collect' && room.phase !== 'create') return;
    room.entries = shuffle(
      [...room.subs.entries()]
        .filter(([, s]) => s && s.memeId)
        .map(([userId, s]) => ({ userId, name: room.players.get(userId)?.name || '?', memeId: s.memeId, points: 0 }))
    );
    if (!room.entries.length) return showResults(room);
    room.voteIndex = -1;
    nextVote(room);
  }

  const votersFor = (room, e) => [...room.players.values()].filter((p) => p.connected && p.playing && p.id !== e.userId);

  function nextVote(room) {
    room.voteIndex += 1;
    if (room.voteIndex >= room.entries.length) return showResults(room);
    room.phase = 'vote';
    room.votes = new Map();
    const e = room.entries[room.voteIndex];
    if (votersFor(room, e).length === 0) return reveal(room);
    setTimer(room, VOTE_MS, () => reveal(room));
    broadcast(room);
  }

  function reveal(room) {
    if (room.phase !== 'vote') return;
    const e = room.entries[room.voteIndex];
    e.points = [...room.votes.values()].reduce((a, b) => a + b, 0);
    const author = room.players.get(e.userId);
    if (author) author.score += e.points;
    room.phase = 'reveal';
    setTimer(room, REVEAL_MS, () => nextVote(room));
    broadcast(room);
  }

  function showResults(room) {
    room.phase = 'results';
    for (const e of room.entries) if (!room.best || e.points > room.best.points) room.best = { ...e };
    const last = room.round >= room.settings.rounds;
    setTimer(room, RESULTS_MS, () => (last ? endGame(room) : startRound(room).catch((err) => console.error(err))));
    broadcast(room);
  }

  function endGame(room) {
    clearTimer(room);
    room.phase = 'end';
    broadcast(room);
  }

  // quand tout le monde a fini avant le chrono
  function checkProgress(room) {
    if (room.phase === 'create') {
      const active = [...room.players.values()].filter((p) => p.connected && p.playing);
      if (active.length && active.every((p) => room.subs.get(p.id))) {
        clearTimer(room);
        startVote(room);
      }
    } else if (room.phase === 'vote') {
      const e = room.entries[room.voteIndex];
      const voters = votersFor(room, e);
      if (voters.every((p) => room.votes.has(p.id))) reveal(room);
    }
  }

  // ---------- messages ----------
  async function onMessage(user, msg) {
    const code = userRoom.get(user.id);
    const room = rooms.get(code);
    const isHost = room && room.hostId === user.id;

    switch (msg.t) {
      case 'create': {
        if (rooms.size >= 200) return sendTo(user.id, { t: 'error', msg: 'Trop de salons ouverts, réessaie plus tard.' });
        if (code) leave(user.id);
        const c = newCode();
        rooms.set(c, {
          code: c,
          hostId: user.id,
          phase: 'lobby',
          settings: { rounds: 3, time: 90, rerolls: 2 },
          round: 0,
          players: new Map(),
          subs: new Map(),
          assign: new Map(),
          entries: [],
          votes: new Map(),
          usedTpl: new Set(),
          best: null,
        });
        return join(user, c);
      }
      case 'join':
        return join(user, String(msg.code || '').toUpperCase().slice(0, 4));
      case 'leave':
        return leave(user.id);
    }
    if (!room) return;

    switch (msg.t) {
      case 'settings':
        if (!isHost || room.phase !== 'lobby') return;
        room.settings = {
          rounds: clamp(msg.rounds, LIMITS.rounds, room.settings.rounds),
          time: clamp(msg.time, LIMITS.time, room.settings.time),
          rerolls: clamp(msg.rerolls, LIMITS.rerolls, room.settings.rerolls),
        };
        return broadcast(room);

      case 'start':
        if (!isHost || (room.phase !== 'lobby' && room.phase !== 'end')) return;
        if ([...room.players.values()].filter((p) => p.connected).length < 2)
          return sendTo(user.id, { t: 'error', msg: 'Il faut au moins 2 joueurs.' });
        room.round = 0;
        room.best = null;
        room.usedTpl = new Set();
        for (const p of room.players.values()) p.score = 0;
        return startRound(room);

      case 'lobby':
        if (!isHost || room.phase !== 'end') return;
        room.phase = 'lobby';
        for (const p of room.players.values()) p.playing = true;
        return broadcast(room);

      case 'reroll': {
        if (room.phase !== 'create' || room.subs.get(user.id)) return;
        const a = room.assign.get(user.id);
        if (!a || a.rerolls <= 0) return;
        const [tpl] = await pickTemplates(1, room.usedTpl);
        if (!tpl) return;
        room.usedTpl.add(tpl.url);
        a.tpl = tpl;
        a.rerolls -= 1;
        return sendTo(user.id, { t: 'template', tpl, rerolls: a.rerolls });
      }

      case 'submit': {
        if (room.phase !== 'create' && room.phase !== 'collect') return;
        const p = room.players.get(user.id);
        if (!p || !p.playing || room.subs.get(user.id)) return;
        room.subs.set(user.id, { pending: true });
        try {
          const memeId = await saveMeme(user.id, msg, `Salon ${room.code} · manche ${room.round}`);
          room.subs.set(user.id, { memeId });
          sendTo(user.id, { t: 'submitted' });
        } catch (e) {
          room.subs.delete(user.id);
          return sendTo(user.id, { t: 'error', msg: e.message || 'Envoi impossible.' });
        }
        if (room.phase === 'collect') {
          const active = [...room.players.values()].filter((x) => x.connected && x.playing);
          if (active.every((x) => room.subs.get(x.id) && room.subs.get(x.id).memeId)) {
            clearTimer(room);
            startVote(room);
            return;
          }
        }
        checkProgress(room);
        return broadcast(room);
      }

      case 'vote': {
        if (room.phase !== 'vote') return;
        const e = room.entries[room.voteIndex];
        if (e.userId === user.id || Number(msg.index) !== room.voteIndex) return;
        const score = clamp(msg.score, [1, 5], null);
        if (!score) return;
        room.votes.set(user.id, score);
        checkProgress(room);
        if (room.phase === 'vote') broadcast(room);
        return;
      }
    }
  }

  // ---------- WebSocket ----------
  server.on('upgrade', async (req, socket, head) => {
    if (!req.url.startsWith('/ws')) return socket.destroy();
    // anti cross-site WebSocket hijacking
    const origin = req.headers.origin || '';
    const okOrigin = origin === `https://${PUBLIC_HOST}` || (!PROD && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin));
    if (!okOrigin) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      return socket.destroy();
    }
    let user;
    try {
      user = await userFromCookie(req.headers.cookie);
    } catch {
      user = null;
    }
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (!sockets.has(user.id)) sockets.set(user.id, new Set());
      sockets.get(user.id).add(ws);
      ws.isAlive = true;
      ws.on('pong', () => (ws.isAlive = true));
      ws.budget = 40;
      ws.on('message', (raw) => {
        // anti-flood : ~20 messages/s max par connexion
        const now = Date.now();
        ws.budget = Math.min(40, ws.budget + ((now - (ws.lastMsg || now)) / 1000) * 20);
        ws.lastMsg = now;
        if (--ws.budget < 0) return;
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          return;
        }
        onMessage(user, msg).catch((e) => console.error('game', e));
      });
      ws.on('close', () => {
        const set = sockets.get(user.id);
        set?.delete(ws);
        if (set && set.size === 0) {
          sockets.delete(user.id);
          const room = rooms.get(userRoom.get(user.id));
          if (!room) return;
          if (room.phase === 'lobby' || room.phase === 'end') return leave(user.id);
          const p = room.players.get(user.id);
          if (p) p.connected = false;
          if ([...room.players.values()].every((x) => !x.connected)) {
            clearTimer(room);
            for (const id of room.players.keys()) userRoom.delete(id);
            rooms.delete(room.code);
            return;
          }
          if (room.hostId === user.id) room.hostId = [...room.players.values()].find((x) => x.connected).id;
          checkProgress(room);
          broadcast(room);
        }
      });
      ws.send(JSON.stringify({ t: 'hello', you: user.id, room: userRoom.get(user.id) || null }));
    });
  });

  // keepalive (Cloudflare coupe les WS inactives ~100 s)
  setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000).unref();
};
