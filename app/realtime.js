// Connexion temps réel unique (/ws), partagée par le jeu et le Watch2gether.
// Chaque module reçoit les messages qui le concernent (préfixe du champ "t").
const { WebSocketServer } = require('ws');

module.exports = function setupRealtime(server, { userFromCookie, PUBLIC_HOST, PROD }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 10 * 1024 * 1024 });
  const sockets = new Map(); // userId -> Set<ws>
  const modules = []; // { prefix, onOpen, onMessage, onClose }

  const sendWs = (ws, msg) => {
    if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  };
  const sendTo = (userId, msg) => {
    const set = sockets.get(userId);
    if (!set) return;
    const data = typeof msg === 'string' ? msg : JSON.stringify(msg);
    for (const ws of set) sendWs(ws, data);
  };

  const route = (t) => modules.find((m) => m.prefix && t.startsWith(m.prefix)) || modules.find((m) => !m.prefix);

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
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, user));
  });

  function onConnection(ws, user) {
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
      if (!msg || typeof msg.t !== 'string') return;
      const mod = route(msg.t);
      if (!mod) return;
      Promise.resolve()
        .then(() => mod.onMessage(user, msg, ws))
        .catch((e) => console.error('ws', msg.t, e));
    });
    ws.on('close', () => {
      const set = sockets.get(user.id);
      set?.delete(ws);
      const last = !set || set.size === 0;
      if (last) sockets.delete(user.id);
      for (const m of modules) {
        try {
          m.onClose?.(user, ws, last);
        } catch (e) {
          console.error('ws close', e);
        }
      }
    });
    for (const m of modules) m.onOpen?.(user, ws);
  }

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

  return {
    sendTo,
    sendWs,
    broadcast(msg) {
      const data = JSON.stringify(msg);
      for (const ws of wss.clients) sendWs(ws, data);
    },
    isOnline: (userId) => sockets.has(userId),
    use(mod) {
      modules.push(mod);
    },
  };
};
