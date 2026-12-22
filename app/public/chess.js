'use strict';

// Échecs : règles complètes et recherche de l'ordi. Le même fichier sert au serveur
// (arbitre des salons), à la page (coups possibles) et au worker (réflexion).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Chess = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const [P, N, B, R, Q, K] = [1, 2, 3, 4, 5, 6];
  const LETTERS = ' pnbrqk';
  const FRENCH = ' PCFTDR'; // pion, cavalier, fou, tour, dame, roi
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const DIAG = [-17, -15, 15, 17];
  const LINE = [-16, -1, 1, 16];
  const STEPS = { [N]: [-33, -31, -18, -14, 14, 18, 31, 33], [B]: DIAG, [R]: LINE, [Q]: [...DIAG, ...LINE], [K]: [...DIAG, ...LINE] };
  // Droits de roque perdus dès qu'une pièce quitte ou atteint ces cases (1 K, 2 Q, 4 k, 8 q).
  const CASTLE = { 0: 8, 4: 12, 7: 4, 112: 2, 116: 3, 119: 1 };

  // Plateau « 0x88 » : case = rangée * 16 + colonne, a8 = 0, h1 = 119. Pièce = type + 8 si noire.
  const name = (s) => 'abcdefgh'[s & 7] + (8 - (s >> 4));
  const square = (t) => (8 - Number(t[1])) * 16 + 'abcdefgh'.indexOf(t[0]);

  class Position {
    constructor(fen = START) {
      const [board, turn, castle, ep, half, full] = fen.split(' ');
      this.b = new Int8Array(128);
      this.kings = [0, 0];
      let s = 0;
      for (const c of board) {
        if (c === '/') s += 8;
        else if (c >= '1' && c <= '8') s += Number(c);
        else {
          const type = LETTERS.indexOf(c.toLowerCase());
          const black = c === c.toLowerCase();
          if (type === K) this.kings[black ? 1 : 0] = s;
          this.b[s++] = type + (black ? 8 : 0);
        }
      }
      this.turn = turn === 'w' ? 0 : 1;
      this.castle = [...'KQkq'].reduce((v, c, i) => v | (castle.includes(c) ? 1 << i : 0), 0);
      this.ep = ep === '-' ? -1 : square(ep);
      this.half = Number(half) || 0;
      this.full = Number(full) || 1;
      this.past = [];
    }

    // Position sans les compteurs : sert aussi à reconnaître une répétition.
    key() {
      let out = '';
      for (let r = 0; r < 8; r++) {
        let gap = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) gap++;
          else {
            out += (gap || '') + (p > 8 ? LETTERS[p - 8] : LETTERS[p].toUpperCase());
            gap = 0;
          }
        }
        out += (gap || '') + (r < 7 ? '/' : '');
      }
      const castle = [...'KQkq'].filter((_, i) => this.castle & (1 << i)).join('') || '-';
      return `${out} ${'wb'[this.turn]} ${castle} ${this.ep < 0 ? '-' : name(this.ep)}`;
    }
    fen() {
      return `${this.key()} ${this.half} ${this.full}`;
    }

    attacked(s, by) {
      const { b } = this;
      const c = by * 8;
      const d = by ? -16 : 16; // un pion attaque vers l'avant : on regarde d'où il viendrait
      for (const o of [d - 1, d + 1]) if (!((s + o) & 0x88) && b[s + o] === P + c) return true;
      for (const o of STEPS[N]) if (!((s + o) & 0x88) && b[s + o] === N + c) return true;
      for (const o of STEPS[K]) if (!((s + o) & 0x88) && b[s + o] === K + c) return true;
      for (const [dirs, type] of [[DIAG, B], [LINE, R]])
        for (const o of dirs)
          for (let t = s + o; !(t & 0x88); t += o) {
            const p = b[t];
            if (!p) continue;
            if (p === type + c || p === Q + c) return true;
            break;
          }
      return false;
    }
    inCheck(side = this.turn) {
      return this.attacked(this.kings[side], side ^ 1);
    }

    pseudo(captures) {
      const { b, turn } = this;
      const mine = turn * 8;
      const own = (p) => p && p >> 3 === turn && p !== 8;
      const list = [];
      const add = (from, to, piece, taken, flag) => {
        if (piece === P && (to < 8 || to > 111)) for (const promo of [Q, R, B, N]) list.push({ from, to, piece, taken, promo, flag });
        else list.push({ from, to, piece, taken, promo: 0, flag });
      };
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) {
          s += 7;
          continue;
        }
        if (!own(b[s])) continue;
        const piece = b[s] - mine;
        if (piece === P) {
          const d = turn ? 16 : -16;
          for (const o of [d - 1, d + 1]) {
            const t = s + o;
            if (t & 0x88) continue;
            if (b[t] && !own(b[t])) add(s, t, P, b[t], '');
            else if (t === this.ep) add(s, t, P, P + (mine ? 0 : 8), 'ep');
          }
          if (!b[s + d] && (!captures || s + d < 8 || s + d > 111)) {
            add(s, s + d, P, 0, '');
            if (!captures && s >> 4 === (turn ? 1 : 6) && !b[s + 2 * d]) add(s, s + 2 * d, P, 0, 'double');
          }
          continue;
        }
        const slides = piece === B || piece === R || piece === Q;
        for (const o of STEPS[piece])
          for (let t = s + o; !(t & 0x88); t += o) {
            if (b[t]) {
              if (!own(b[t])) add(s, t, piece, b[t], '');
              break;
            }
            if (!captures) add(s, t, piece, 0, '');
            if (!slides) break;
          }
      }
      if (!captures) {
        const k = this.kings[turn];
        const free = (...cells) => cells.every((c) => !b[c]);
        const safe = (...cells) => cells.every((c) => !this.attacked(c, turn ^ 1));
        if (this.castle & (turn ? 4 : 1) && free(k + 1, k + 2) && safe(k, k + 1, k + 2)) add(k, k + 2, K, 0, 'court');
        if (this.castle & (turn ? 8 : 2) && free(k - 1, k - 2, k - 3) && safe(k, k - 1, k - 2)) add(k, k - 2, K, 0, 'long');
      }
      return list;
    }

    // Renvoie false (et annule) si le coup laisse son propre roi en échec.
    make(m) {
      const { b, turn } = this;
      this.past.push({ m, castle: this.castle, ep: this.ep, half: this.half });
      b[m.to] = (m.promo || m.piece) + turn * 8;
      b[m.from] = 0;
      if (m.flag === 'ep') b[m.to + (turn ? -16 : 16)] = 0;
      if (m.flag === 'court' || m.flag === 'long') {
        const [a, z] = m.flag === 'court' ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1];
        b[z] = b[a];
        b[a] = 0;
      }
      if (m.piece === K) this.kings[turn] = m.to;
      this.castle &= ~((CASTLE[m.from] || 0) | (CASTLE[m.to] || 0));
      this.ep = -1;
      if (m.flag === 'double') {
        // La prise en passant n'existe que si un pion adverse est à côté : sinon deux
        // positions identiques passeraient pour différentes.
        const enemy = P + (turn ? 0 : 8);
        if ([m.to - 1, m.to + 1].some((s) => !(s & 0x88) && b[s] === enemy)) this.ep = (m.from + m.to) / 2;
      }
      this.half = m.piece === P || m.taken ? 0 : this.half + 1;
      this.full += turn;
      this.turn ^= 1;
      if (!this.inCheck(turn)) return true;
      this.unmake();
      return false;
    }
    unmake() {
      const { m, castle, ep, half } = this.past.pop();
      const { b } = this;
      this.turn ^= 1;
      const { turn } = this;
      this.full -= turn;
      Object.assign(this, { castle, ep, half });
      b[m.from] = m.piece + turn * 8;
      b[m.to] = m.flag === 'ep' ? 0 : m.taken;
      if (m.flag === 'ep') b[m.to + (turn ? -16 : 16)] = m.taken;
      if (m.flag === 'court' || m.flag === 'long') {
        const [a, z] = m.flag === 'court' ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1];
        b[a] = b[z];
        b[z] = 0;
      }
      if (m.piece === K) this.kings[turn] = m.from;
    }

    moves() {
      return this.pseudo().filter((m) => this.make(m) && (this.unmake(), true));
    }
    // « e2e4 » ou « e7e8q »
    find(uci) {
      return this.moves().find((m) => code(m) === uci);
    }

    // Notation française : Cf3, Txe5, O-O, e8=D, +, #
    san(m) {
      let out;
      if (m.flag === 'court') out = 'O-O';
      else if (m.flag === 'long') out = 'O-O-O';
      else if (m.piece === P) out = (m.taken ? `${name(m.from)[0]}x` : '') + name(m.to) + (m.promo ? `=${FRENCH[m.promo]}` : '');
      else {
        const twins = this.moves().filter((x) => x.piece === m.piece && x.to === m.to && x.from !== m.from);
        const from = name(m.from);
        let hint = '';
        if (twins.length) hint = twins.every((x) => (x.from & 7) !== (m.from & 7)) ? from[0] : twins.every((x) => x.from >> 4 !== m.from >> 4) ? from[1] : from;
        out = FRENCH[m.piece] + hint + (m.taken ? 'x' : '') + name(m.to);
      }
      this.make(m);
      if (this.inCheck()) out += this.moves().length ? '+' : '#';
      this.unmake();
      return out;
    }

    // Aucun des deux camps ne peut mater : roi seul, une pièce mineure, fous de même couleur.
    drawn() {
      const minor = [];
      for (let s = 0; s < 120; s++) {
        if (s & 0x88 || !this.b[s]) continue;
        const type = this.b[s] & 7;
        if (type === P || type === R || type === Q) return false;
        if (type !== K) minor.push({ type, shade: ((s >> 4) + s) & 1 });
      }
      return minor.length < 2 || minor.every((x) => x.type === B && x.shade === minor[0].shade);
    }
  }
  const code = (m) => name(m.from) + name(m.to) + (m.promo ? LETTERS[m.promo] : '');

  // ---------- l'ordi ----------
  const VALUE = [0, 100, 320, 330, 500, 900, 0];
  // Tables de placement de T. Michniewski, vues du côté blanc (a8 en premier).
  const PLACE = [
    null,
    [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  ];
  const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

  function evaluate(pos) {
    let score = 0;
    let heavy = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) {
        s += 7;
        continue;
      }
      const p = pos.b[s];
      if (!p) continue;
      const type = p & 7;
      const black = p > 8;
      if (type !== P && type !== K) heavy += VALUE[type];
      if (type === K) continue;
      const i = (black ? 7 - (s >> 4) : s >> 4) * 8 + (s & 7);
      score += (VALUE[type] + PLACE[type][i]) * (black ? -1 : 1);
    }
    const table = heavy < 2700 ? KING_END : PLACE[K];
    const [w, k] = pos.kings;
    score += table[(w >> 4) * 8 + (w & 7)] - table[(7 - (k >> 4)) * 8 + (k & 7)];
    return pos.turn ? -score : score;
  }

  const MATE = 100000;
  function search(pos, { depth, ms, seen = {} }) {
    const stop = Date.now() + ms;
    let nodes = 0;
    let killers = [];
    const order = (list, ply, first) => {
      for (const m of list)
        m.rank = code(m) === first ? 1e6 : m.taken ? 1e4 + 10 * VALUE[m.taken & 7] - VALUE[m.piece] : m.promo ? 9000 : killers[ply] === code(m) ? 5000 : 0;
      return list.sort((a, b) => b.rank - a.rank);
    };
    const tick = () => {
      if (!(++nodes & 1023) && Date.now() > stop) throw 'temps';
    };
    function calm(alpha, beta, ply) {
      tick();
      const checked = ply < 40 && pos.inCheck();
      let best = -MATE + ply;
      if (!checked) {
        best = evaluate(pos);
        if (best >= beta) return best;
        if (best > alpha) alpha = best;
      }
      for (const m of order(pos.pseudo(!checked), ply)) {
        if (!pos.make(m)) continue;
        const v = -calm(-beta, -alpha, ply + 1);
        pos.unmake();
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    function dive(d, alpha, beta, ply) {
      if (pos.half >= 100 || pos.drawn()) return 0;
      if (d <= 0) return calm(alpha, beta, ply);
      tick();
      const checked = pos.inCheck();
      let best = -Infinity;
      for (const m of order(pos.pseudo(), ply)) {
        if (!pos.make(m)) continue;
        const v = -dive(d - 1 + (checked ? 1 : 0), -beta, -alpha, ply + 1);
        pos.unmake();
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) {
          if (!m.taken) killers[ply] = code(m);
          break;
        }
      }
      return best === -Infinity ? (checked ? -MATE + ply : 0) : best;
    }

    let root = pos.moves().map((m) => ({ m, v: 0 }));
    const plies = pos.past.length;
    let reached = 0;
    try {
      for (let d = 1; d <= depth; d++) {
        killers = [];
        const next = [];
        let alpha = -Infinity;
        for (const { m } of root) {
          pos.make(m);
          // Rejouer une position déjà vue deux fois donne la nulle.
          const v = (seen[pos.key()] || 0) >= 2 ? 0 : -dive(d - 1, -Infinity, -alpha, 1);
          pos.unmake();
          next.push({ m, v });
          if (v > alpha) alpha = v;
        }
        root = next.sort((a, b) => b.v - a.v);
        reached = d;
        if (Math.abs(root[0].v) > MATE - 100) break;
      }
    } catch (e) {
      if (e !== 'temps') throw e;
      while (pos.past.length > plies) pos.unmake();
    }
    return { root, depth: reached, nodes };
  }

  const LEVELS = { facile: { depth: 1, noise: 260 }, normal: { depth: 2, noise: 50 }, difficile: { depth: 20, noise: 0 } };
  function think(fen, level, seen, ms = 1400) {
    const { depth, noise } = LEVELS[level] || LEVELS.normal;
    const pos = new Position(fen);
    if (noise) {
      // Il faut la vraie note de chaque coup, pas seulement celle du meilleur.
      const rated = pos.moves().map((m) => {
        pos.make(m);
        const reply = search(pos, { depth, ms, seen }).root[0];
        const v = reply ? -reply.v : pos.inCheck() ? MATE : 0;
        pos.unmake();
        return { m, v: v + (v < MATE - 100 ? Math.random() * noise : 0) };
      });
      return code(rated.sort((a, b) => b.v - a.v)[0].m);
    }
    return code(search(pos, { depth, ms, seen }).root[0].m);
  }

  return { START, Position, code, name, square, think, search };
});
