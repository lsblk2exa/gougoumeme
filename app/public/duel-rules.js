'use strict';

// Règles des jeux à deux. L'état est un simple objet JSON : le serveur le garde pour les
// salons, la page le garde pour une partie contre l'ordi. Joueurs 0 et 1.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess'));
  else root.DuelRules = factory(root.Chess);
})(typeof self !== 'undefined' ? self : this, (Chess) => {
  const SIZE = 10;
  const FLEET = [
    { id: 'porteavions', name: 'Porte-avions', n: 5 },
    { id: 'croiseur', name: 'Croiseur', n: 4 },
    { id: 'contretorpilleur', name: 'Contre-torpilleur', n: 3 },
    { id: 'sousmarin', name: 'Sous-marin', n: 3 },
    { id: 'torpilleur', name: 'Torpilleur', n: 2 },
  ];
  const SIGNS = ['Pierre', 'Feuille', 'Ciseaux'];
  const GOALS = [1, 3, 5, 10];

  const finish = (s, winner, reason) => Object.assign(s, { phase: 'end', winner, reason });

  // ---------- flotte ----------
  const cells = ({ x, y, v }, n) => Array.from({ length: n }, (_, i) => (v ? (y + i) * SIZE + x : y * SIZE + x + i));
  const inside = ({ x, y, v }, n) => x >= 0 && y >= 0 && (v ? x : x + n - 1) < SIZE && (v ? y + n - 1 : y) < SIZE;
  function validFleet(fleet) {
    if (!Array.isArray(fleet) || fleet.length !== FLEET.length) return false;
    const used = new Set();
    return fleet.every((ship, i) => {
      if (!ship || !Number.isInteger(ship.x) || !Number.isInteger(ship.y) || typeof ship.v !== 'boolean') return false;
      return inside(ship, FLEET[i].n) && cells(ship, FLEET[i].n).every((c) => !used.has(c) && used.add(c));
    });
  }
  function randomFleet(rng = Math.random) {
    for (;;) {
      const fleet = FLEET.map(() => ({ x: Math.floor(rng() * SIZE), y: Math.floor(rng() * SIZE), v: rng() < 0.5 }));
      if (validFleet(fleet)) return fleet;
    }
  }
  const sunk = (fleet, shots) => fleet.map((ship, i) => cells(ship, FLEET[i].n).every((c) => shots.includes(c)));

  const GAMES = {
    echecs: {
      create: (first) => ({ phase: 'play', white: first, fen: Chess.START, moves: [], seen: { [new Chess.Position().key()]: 1 } }),
      turn: (s) => (new Chess.Position(s.fen).turn ? 1 - s.white : s.white),
      act(s, seat, { move }) {
        if (this.turn(s) !== seat) return 'C’est au tour de ton adversaire.';
        const pos = new Chess.Position(s.fen);
        const m = pos.find(move);
        if (!m) return 'Coup impossible. Essaie une autre case.';
        s.moves.push({ uci: Chess.code(m), san: pos.san(m) });
        pos.make(m);
        s.fen = pos.fen();
        const key = pos.key();
        s.seen[key] = (s.seen[key] || 0) + 1;
        if (!pos.moves().length) pos.inCheck() ? finish(s, seat, 'mat') : finish(s, null, 'pat');
        else if (pos.drawn()) finish(s, null, 'matériel insuffisant');
        else if (s.seen[key] >= 3) finish(s, null, 'position répétée trois fois');
        else if (pos.half >= 100) finish(s, null, 'cinquante coups sans prise');
      },
      view: ({ seen, ...s }) => s,
    },

    naval: {
      create: (first) => ({ phase: 'setup', turn: first, fleets: [null, null], shots: [[], []], last: null }),
      turn: (s) => (s.phase === 'play' ? s.turn : null),
      act(s, seat, { fleet, shot }) {
        if (s.phase === 'setup') {
          if (s.fleets[seat]) return 'Flotte déjà prête. Attends ton adversaire.';
          if (!validFleet(fleet)) return 'Placement impossible. Vérifie les bords et les chevauchements.';
          s.fleets[seat] = fleet.map(({ x, y, v }) => ({ x, y, v }));
          if (s.fleets[0] && s.fleets[1]) s.phase = 'play';
          return;
        }
        if (s.turn !== seat) return 'C’est au tour de ton adversaire.';
        if (!Number.isInteger(shot) || shot < 0 || shot >= SIZE * SIZE) return 'Tir impossible. Vise une case de la grille.';
        if (s.shots[seat].includes(shot)) return 'Tu as déjà tiré ici. Vise une autre case.';
        const target = s.fleets[1 - seat];
        const before = sunk(target, s.shots[seat]);
        s.shots[seat].push(shot);
        const after = sunk(target, s.shots[seat]);
        const ship = after.findIndex((x, i) => x && !before[i]);
        const hit = target.some((t, i) => cells(t, FLEET[i].n).includes(shot));
        s.last = { seat, cell: shot, hit, sunk: ship < 0 ? null : ship };
        s.turn = 1 - seat;
        if (after.every(Boolean)) finish(s, seat, 'flotte coulée');
      },
      // La flotte adverse reste secrète : on ne transmet que les tirs et les épaves.
      view(s, seat) {
        const foe = 1 - seat;
        const theirs = s.fleets[foe];
        const down = theirs ? sunk(theirs, s.shots[seat]) : FLEET.map(() => false);
        const hits = theirs ? s.shots[seat].filter((c) => theirs.some((t, i) => cells(t, FLEET[i].n).includes(c))) : [];
        const { phase, turn, last, winner, reason } = s;
        return {
          phase, turn, last, winner, reason,
          ready: [!!s.fleets[0], !!s.fleets[1]],
          mine: { fleet: s.fleets[seat], shots: s.shots[foe], sunk: s.fleets[seat] ? sunk(s.fleets[seat], s.shots[foe]) : [] },
          foe: { shots: s.shots[seat], hits, sunk: down, fleet: theirs ? theirs.map((t, i) => (down[i] || phase === 'end' ? t : null)) : FLEET.map(() => null) },
        };
      },
    },

    chifoumi: {
      goals: true,
      create: (first, goal) => ({ phase: 'play', goal, score: [0, 0], picks: [null, null], log: [] }),
      turn: () => null,
      act(s, seat, { pick }) {
        if (![0, 1, 2].includes(pick)) return 'Main inconnue. Choisis pierre, feuille ou ciseaux.';
        if (s.picks[seat] !== null) return 'Choix reçu. Attends ton adversaire.';
        s.picks[seat] = pick;
        if (s.picks.includes(null)) return;
        const [a, b] = s.picks;
        const winner = a === b ? null : (a - b + 3) % 3 === 1 ? 0 : 1;
        s.log.push({ picks: s.picks, winner });
        s.picks = [null, null];
        if (winner !== null && ++s.score[winner] >= s.goal) finish(s, winner, `${s.score[winner]} à ${s.score[1 - winner]}`);
      },
      // On sait que l'autre a choisi, pas ce qu'il a choisi.
      view: (s, seat) => ({ ...s, picks: s.picks.map((p, i) => (i === seat || p === null ? p : 'secret')) }),
    },

    piece: {
      goals: true,
      create: (first, goal) => ({ phase: 'play', goal, score: [0, 0], turn: first, log: [] }),
      turn: (s) => s.turn,
      act(s, seat, { call }, rng) {
        if (s.turn !== seat) return 'C’est à ton adversaire d’annoncer.';
        if (call !== 'pile' && call !== 'face') return 'Annonce invalide. Choisis pile ou face.';
        const side = rng() < 0.5 ? 'pile' : 'face';
        const winner = call === side ? seat : 1 - seat;
        s.log.push({ seat, call, side, winner });
        s.turn = 1 - seat;
        if (++s.score[winner] >= s.goal) finish(s, winner, `${s.score[winner]} à ${s.score[1 - winner]}`);
      },
      view: (s) => s,
    },
  };

  return {
    SIZE, FLEET, SIGNS, GOALS, cells, inside, validFleet, randomFleet,
    has: (kind) => Object.hasOwn(GAMES, kind),
    // `first` : les Blancs, le premier tir ou la première annonce.
    create: (kind, first, goal) => GAMES[kind].create(first, GOALS.includes(goal) ? goal : 3),
    turn: (kind, s) => (s.phase === 'end' ? null : GAMES[kind].turn(s)),
    // Modifie l'état. Renvoie un message si le coup est refusé.
    act(kind, s, seat, action, rng = Math.random) {
      if (s.phase === 'end') return 'Partie finie. Demande une revanche.';
      if (action?.resign) return void finish(s, 1 - seat, 'abandon');
      return GAMES[kind].act(s, seat, action || {}, rng);
    },
    view: (kind, s, seat) => GAMES[kind].view(s, seat),
  };
});
