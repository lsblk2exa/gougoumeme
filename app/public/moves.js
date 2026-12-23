'use strict';
/* global Atelier, Show, Chess */
(() => {
  const { rect, film, sprite, ease, range, mix, arc, oval, poly, ink, gold, cyan, pink } = Atelier;
  const board = () => document.querySelector('#duel-stage .chess');
  // Deux armées se déplient depuis leur propre bord sous les volets du VS.
  Show.enter.echecs = ({ scene }) => {
    board().querySelectorAll('.chess-piece').forEach((piece, i) => {
      const a = piece.animate([
        { transform: `translateY(${i < 16 ? -28 : 28}%) scale(.7,0)` },
        { transform: 'scale(.9,1.18)', offset: .62 }, { transform: 'scale(1.09,.92)', offset: .8 }, { transform: 'none' },
      ], { duration: 355, fill: 'backwards', delay: 48 * Math.abs(3.5 - i % 8) + (i < 8 || i >= 24 ? 0 : 78) });
      scene.defer(() => a.cancel());
    });
  };
  const letter = (n) => ' PNBRQK  pnbrqk'[n];
  const side = (p) => Math.sign(p) || 1;
  Show.play.echecs = async (c, { dropped } = {}) => {
    const pos = new Chess.Position(c.old.fen), last = c.s.moves.at(-1);
    const m = pos.find(last.uci);
    if (!m) return;
    const { piece: kind, taken, promo, flag, from, to } = m;
    const victim = flag === 'ep' ? to + (pos.turn ? -16 : 16) : to;
    const castle = flag === 'court' || flag === 'long';
    const [a, z] = flag === 'court' ? [to + 1, to - 1] : [to - 2, to + 1];
    const seat = pos.turn ? 1 - c.s.white : c.s.white;
    const white = c.s.white === c.you;
    const moving = letter(pos.b[from]);
    const grid = board(), box = rect(grid);
    const point = (at) => {
      const col = at & 7, row = at >> 4;
      return white ? [col + .5, row + .5] : [7.5 - col, 7.5 - row];
    };
    const [fx, fy] = point(from), [x, y] = point(to), [vx, vy] = point(victim);
    const dx = x - fx, dy = y - fy;
    const length = Math.hypot(dx, dy), dir = side(dx);
    pos.make(m);
    const check = pos.inCheck(), mate = last.san.endsWith('#');
    const king = pos.kings[pos.turn], [kx, ky] = point(king);
    const shots = [];
    if (check) {
      pos.turn ^= 1;
      for (const move of pos.pseudo(true)) if (move.to === king) shots.push(point(move.from));
      pos.turn ^= 1;
    }
    // Le DOM reste dans l'ancienne position (historique compris) jusqu'à l'impact.
    const hidden = [from];
    if (taken) hidden.push(victim);
    if (castle) hidden.push(a);
    if (check) hidden.push(king);
    for (const at of hidden) {
      const node = grid.querySelector(`[data-k="${Chess.name(at)}"] .chess-piece`);
      if (node) { node.style.visibility = 'hidden'; c.scene.defer(() => node.style.visibility = ''); }
    }
    grid.classList.add('moving');
    c.scene.defer(() => grid.classList.remove('moving'));
    const hit = dropped ? .035 : castle ? .49 : Math.min(.34, .18 + .025 * length + (kind === 2 ? .1 : 0));
    const alert = hit + (promo ? .55 : .13);
    const duration = mate ? alert + 2.06 : check ? Math.min(alert + .62, promo ? 1.6 : 1.2) : promo ? hit + .85 : taken ? hit + .59 : castle ? .77 : hit + .13;
    let told = false;
    await film(c.scene, box, duration, (g, t, w) => {
      g.translate(3, 3); g.scale((w - 6) / 8, (w - 6) / 8);
      const u = t - hit, v = t - alert;
      if (!told && u >= 0 && !mate && !promo && (!check || v > .14)) {
        told = true; c.tell();
        if (taken || check) { c.react(seat, 'joie'); c.react(1 - seat, 'triste'); }
      }
      if (mate && v > .09) {
        prison(g, v, pos, point, king, kx, ky, shots);
        return;
      }
      if (castle) {
        const [start] = point(a), [end] = point(z), hop = arc(t, .12, .61);
        sprite(g, letter(pos.b[z]), mix(start, end, ease(t, .12, .61)), y + (y < 4 ? .89 : -.89) * hop, .009 + hop * .002, .13 * hop * dir);
      }
      if (taken) capture(g, letter(taken), flag === 'ep' ? 0 : kind, vx, vy, u, dir);
      const p = dropped ? 1 : range(t, 0, hit);
      const stretch = arc(p, .16, 1), brace = arc(p, 0, .28);
      const travel = [0, ease(p, .14, 1), p * p, ease(p, .03, .86), p ** 3, ease(p, 0, 1), ease(p, .19, 1)][kind];
      const px = mix(fx, x, travel), py = mix(fy, y, travel);
      const jump = [0, .22, 1.04, 0, 0, .26, .08][kind] * stretch;
      const turn = [0, -.2 * brace, -.39 * stretch + .19 * arc(p, .73, 1), .31 * stretch, -.06 * brace, .17 * Math.sin(p * 6.28), .14 * Math.sin(p * 12.56)][kind];
      if (kind >= 3 && kind <= 5 && stretch) {
        g.save(); g.translate(px, py); g.rotate(Math.atan2(dy, dx));
        for (const r of [-1, 1]) {
          const l = Math.min(1.65, length * travel) * stretch;
          poly(g, [null,null,null,cyan,ink,gold][kind], 0,r*.11, -l,r*.18, 0,r*.32);
        }
        g.restore();
      }
      if (jump) oval(g, px, py + .31, .23, .052, '#42205f60');
      g.save(); g.translate(px, py - jump);
      const press = arc(u, 0, .13) * (kind === 4 ? .32 : .15) + .09 * brace;
      g.scale(1 + press, 1 - press);
      const lift = promo ? ease(u, .13, .57) : 0;
      if (promo && lift > 0 && lift < 1) {
        const h = Math.sin(lift * Math.PI);
        poly(g, gold, -.42*h,-1.7, .42*h,-1.7, .27*h,1.7, -.27*h,1.7);
        g.scale(Math.abs(Math.cos(lift * Math.PI)), 1 + .3*h);
      }
      sprite(g, lift > .5 ? letter(pos.b[to]) : moving, 0, 0, .009 * (1 + jump * .38), turn * dir);
      g.restore();
      if (check) {
        if (v >= 0) attack(g, shots, kx, ky, v);
        sprite(g, letter(pos.b[king]), kx, ky, .009, .18 * Math.sin(v * 37) * arc(v, 0, .56));
      }
    });
    c.reveal();
    if (!told) c.tell();
  };

  // Sept disparitions : prise en passant, esquive, écrasement, taille en biais,
  // étau, éventail de facettes, révérence. Le contact reste immobile 65 ms.
  function capture(g, piece, style, x, y, time, dir) {
    const q = range(time, .065, .54);
    if (q === 1) return;
    g.save(); g.translate(x, y);
    if (time >= 0 && q < .3) {
      const r = .39 + q * .83;
      poly(g, '#fff', -r,0, 0,-r, r,0, 0,r);
    }
    const k = .009 * (1 - q * q);
    if ([3,4,5].includes(style)) {
      const count = style === 5 ? 6 : 2;
      for (let i = 0; i < count; i++) {
        const angle = i * 2 * Math.PI / count + (style === 3 ? -.75 : 0);
        g.save(); g.rotate(angle); g.translate((style === 4 ? .58 : .97) * q, 0);
        g.rotate(q * (style === 4 ? 0 : 1));
        g.beginPath(); g.moveTo(0,0); g.arc(0,0,.7,-Math.PI/count, Math.PI/count); g.clip();
        g.rotate(-angle); sprite(g, piece, 0, 0, k); g.restore();
      }
    } else {
      if (style === 0) { g.beginPath(); g.rect(-.5,-.55,1,.95); g.clip(); g.translate(0,q); }
      if (style === 1) g.translate(dir * q, 1.3*q*q - q);
      if (style === 2) {
        if (time >= 0) for (const s of [-1, 1]) {
          const a = s * (.38 + q * .74), b = .3 - arc(q, 0, .92) * .46;
          poly(g, ink, a,b, a+s*.23*(1-q),b-.22*(1-q), a+s*.23*(1-q),b-.05*(1-q));
          oval(g, a*1.14, .32, .14*(1-q), .06*(1-q), '#fff');
        }
        g.translate(0, .37*q); g.scale(1 + .7*q, (1 - q) ** 4);
      }
      if (style === 6) g.translate(-dir * .75*q, .31*q);
      sprite(g, piece, 0, 0, k, dir*q*(style === 6 ? -1.6 : 3.2));
    }
    g.restore();
  }
  function attack(g, shots, x, y, t) {
    const p = ease(t, 0, .18);
    for (const [a,b] of shots) {
      g.save(); g.translate(a,b); g.rotate(Math.atan2(y-b,x-a));
      const d = Math.hypot(x-a,y-b) * p;
      poly(g, '#de2267', 0,0, d,-.13, d+.13,0, d,.13);
      poly(g, '#fff', 0,0,d,-.046,d,.046); g.restore();
    }
  }
  function prison(g, t, pos, point, king, x, y, shots) {
    // On centre la case, pas seulement le zoom : même en a8 les pointes
    // parcourent toute la moitié supérieure du champ avant l'impact.
    const zoom = ease(t,.09,.65) - ease(t,1.58,2.06), z = 1 + 1.08 * zoom;
    const slam = range(t,.49,.93) ** 2, fall = ease(t,1.01,1.36), lift = ease(t,1.47,1.92);
    const shake = arc(t,.93,1.13) * Math.sin(72 * t);
    const cx = mix(x,4,zoom), cy = mix(y,4.35,zoom) + .13*shake;
    const left = x - cx/z, top = y - cy/z, right = left + 8/z, bottom = top + 8/z;
    if (left < 0 || top < 0 || right > 8 || bottom > 8) {
      g.fillStyle = '#494080'; g.fillRect(-1,-1,10,10);
      sprite(g, 'moon', 6.8, .97, .017, -.21);
      for (let i = 0; i < 26; i++) sprite(g, 'shine', i*17%23*.36, i*13%19*.32, .002 + .001*Math.sin(i+6*t));
      for (let i = 0; i < 8; i++) {
        const roof = 2.7 + .33 * Math.cos(i * 3) - .56 * zoom;
        sprite(g, 'tower', .15 + i*1.13, roof, .013);
        if (bottom > 8 || left < 0 || right > 8) sprite(g, 'tower', i*1.31, roof + 3.08, .022);
      }
    }
    g.translate(cx, cy);
    g.scale(z,z); g.translate(-x,-y);
    g.fillStyle = ink; g.fillRect(-.12,-.12,8.24,8.24);
    g.fillStyle = gold; g.fillRect(-.07,-.07,8.14,8.14);
    for (let i = 0; i < 128; i++) {
      if (i & 8) continue;
      const [a,b] = point(i);
      if (a < left-.6 || a > right+.6 || b < top-.6 || b > bottom+.6) continue;
      g.fillStyle = i === king ? pink : ((i + (i>>4)) & 1) ? Atelier.paint['square-alt'] : Atelier.paint.square;
      g.fillRect(a-.503,b-.503,1.006,1.006);
      if (i !== king && pos.b[i]) sprite(g, letter(pos.b[i]), a, b, .009);
    }
    g.fillStyle = `rgba(42,27,71,${.58 * zoom})`; g.fillRect(0,0,8,8);
    attack(g, shots, x, y, t);
    g.translate(x, y);
    const dir = x > 4 ? -1 : 1;
    sprite(g, letter(pos.b[king]), 0, 0, .009, 1.61*fall);
    const gate = 2.72 * (slam - 1) - .11 * arc(t,.93,1.09) - 5 * lift;
    if (t > .48) sprite(g, 'gate', 0, gate, .011);
    if (t > .93) {
      const dust = range(t,.94,1.32);
      for (const s of [-1,1]) for (let i = 0; i < 5; i++) {
        sprite(g, 'chips', s*(.48 + (.32+.15*i)*dust), .46 - (.26+.08*i)*arc(dust,0,1), .005*(1-dust), s*dust*8);
      }
      const p = range(t,1,1.81);
      sprite(g, 'crown', dir*(.12+1.6*p), -.21-arc(p,0,.65)*.98-.24*arc(p,.65,1), .006*(1-p**4), dir*p*5.7);
    }
  }
})();
