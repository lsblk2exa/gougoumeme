// Salons à deux : échecs, bataille navale, pierre-papier-ciseaux, pile ou face.
// Les règles vivent dans public/duel-rules.js ; ici, on gère les places et les messages.
const { randomInt } = require('crypto');
const Rules = require('./public/duel-rules');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const AWAY_MS = 2 * 60 * 1000; // place gardée après une coupure
const rng = () => randomInt(2 ** 32) / 2 ** 32;

// `gameHas` : codes déjà pris par les parties de memes, pour qu'un code désigne un seul salon.
module.exports = function createDuel({ sendTo, gameHas }) {
  const rooms = new Map(); // code -> { code, kind, goal, seats: [joueur|null, joueur|null], state, first, again }
  const userRoom = new Map(); // userId -> code
  const error = (id, msg) => sendTo(id, { t: 'd:error', msg });

  function broadcast(room) {
    room.seats.forEach((p, you) => {
      if (!p) return;
      sendTo(p.id, {
        t: 'd:state',
        room: {
          code: room.code,
          kind: room.kind,
          goal: room.goal,
          you,
          seats: room.seats.map((x) => x && { name: x.name, connected: x.connected, perso: x.perso }),
          again: room.again,
          game: room.game,
          state: room.state && Rules.view(room.kind, room.state, you),
        },
      });
    });
  }

  function start(room) {
    room.first = room.first === undefined ? randomInt(2) : 1 - room.first;
    room.state = Rules.create(room.kind, room.first, room.goal);
    room.again = [false, false];
    room.game += 1;
  }

  function leave(userId) {
    const room = rooms.get(userRoom.get(userId));
    userRoom.delete(userId);
    if (!room) return;
    const seat = room.seats.findIndex((p) => p?.id === userId);
    clearTimeout(room.seats[seat].timer);
    room.seats[seat] = null;
    if (room.state) Rules.act(room.kind, room.state, seat, { resign: true });
    if (!room.seats.some(Boolean)) return rooms.delete(room.code);
    room.again = [false, false];
    broadcast(room);
  }

  function join(user, code, perso) {
    const room = rooms.get(code);
    if (!room) return error(user.id, 'Salon introuvable. Vérifie le code.');
    let p = room.seats.find((x) => x?.id === user.id);
    if (!p) {
      const seat = room.seats.indexOf(null);
      if (seat < 0) return error(user.id, 'Salon complet. Crée le tien.');
      leave(user.id);
      p = room.seats[seat] = { id: user.id, name: user.username };
      userRoom.set(user.id, code);
      if (room.seats.every(Boolean)) start(room);
    }
    clearTimeout(p.timer);
    p.connected = true;
    if (/^[a-z]{1,12}$/.test(perso)) p.perso = perso; // simple nom d'image, vérifié aussi par la page
    broadcast(room);
  }

  function create(user, { kind, goal, perso }) {
    if (!Rules.has(kind)) return;
    if (rooms.size >= 200) return error(user.id, 'Trop de salons. Réessaie plus tard.');
    let code;
    do code = Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    while (rooms.has(code) || gameHas(code));
    rooms.set(code, { code, kind, goal: Rules.GOALS.includes(goal) ? goal : 3, seats: [null, null], state: null, again: [false, false], game: 0 });
    join(user, code, perso);
  }

  return {
    prefix: 'd:',
    has: (code) => rooms.has(code),
    onOpen(user, ws) {
      const code = userRoom.get(user.id);
      ws.send(JSON.stringify({ t: 'd:hello', code: code || null }));
    },
    onMessage(user, msg) {
      const code = String(msg.code || '').toUpperCase().slice(0, 4);
      switch (msg.t) {
        case 'd:create':
          return create(user, msg);
        case 'd:join':
          return join(user, code, msg.perso);
        case 'd:find': // un seul champ « code » pour tous les jeux
          return rooms.has(code) || gameHas(code)
            ? sendTo(user.id, { t: 'd:found', code, duel: rooms.has(code) })
            : error(user.id, 'Salon introuvable. Vérifie le code.');
        case 'd:leave':
          return leave(user.id);
      }
      const room = rooms.get(userRoom.get(user.id));
      if (!room?.state) return;
      const seat = room.seats.findIndex((p) => p?.id === user.id);
      if (msg.t === 'd:act') {
        // Deux onglets ou un double clic : on renvoie l'état exact avec le refus.
        const refused = Rules.act(room.kind, room.state, seat, msg.a, rng);
        if (refused) error(user.id, refused);
        broadcast(room);
      } else if (msg.t === 'd:again' && room.state.phase === 'end' && room.seats.every(Boolean)) {
        room.again[seat] = true;
        if (room.again.every(Boolean)) start(room);
        broadcast(room);
      }
    },
    onClose(user, ws, last) {
      const room = last && rooms.get(userRoom.get(user.id));
      if (!room) return;
      const p = room.seats.find((x) => x?.id === user.id);
      p.connected = false;
      p.timer = setTimeout(leave, AWAY_MS, user.id);
      broadcast(room);
    },
  };
};
