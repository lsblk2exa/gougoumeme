'use strict';
/* global $, el, FX, Chess, DuelRules */ // $ et el viennent de app.js, chargé après

// Mise en scène des jeux à deux. Chaque numéro reçoit `c` :
//   scene (temps, coupé par un clic), s et old (états vus de ma place), you, names, persos,
//   reveal() affiche la nouvelle scène, tell() le score et le bandeau,
//   say(texte) occupe le bandeau en attendant, react(place, pose, ms) anime un compagnon.
const Rounds = (() => {
  const { rnd, pick, clamp, out } = FX;
  const version = new URL(document.currentScript.src).search;
  const stage = document.querySelector('#duel-stage');
  const win = document.querySelector('#duel-win');
  const CAST = ['gougou', 'suzu', 'menthe', 'prune', 'miel', 'neige', 'cacao', 'lune'];
  const POSES = ['pret', 'charge', 'joie', 'joie2', 'triste']; // ordre de design/casting.py
  const PINK = '#ff84c7';
  const GOLD = '#ffe579';
  const NEON = '#99ff84';
  const CYAN = '#92f5ff';

  // ---------- compagnons ----------
  const setPose = (node, pose) => node?.style.setProperty('--pose', `${POSES.indexOf(pose) * 25}%`);
  function perso(name, pose = 'pret', cls = '') {
    const node = el('i', { className: `perso ${cls}` });
    node.style.setProperty('--img', `url("/sprites/perso-${name}.svg${version}")`);
    setPose(node, pose);
    return node;
  }
  const mine = () => window.Mascot?.cursor?.name || '';
  // Un pseudo garde toujours le même compagnon tant qu'on ne connaît pas le sien.
  const castFor = (name, known) =>
    CAST.includes(known) ? known : CAST[[...String(name)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7) % CAST.length];

  // ---------- repères ----------
  const mid = (node) => {
    const r = node.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height];
  };
  // Partie visible de la fenêtre du jeu, sous sa barre de titre et le bandeau.
  function frame() {
    const r = win.getBoundingClientRect();
    const y = Math.max(r.top + 35, $('.duel-bar').getBoundingClientRect().bottom + 4);
    return { x: r.left + 4, y, w: r.width - 8, h: Math.max(240, Math.min(r.bottom, innerHeight) - 4 - y) };
  }
  const centre = (f) => [f.x + f.w / 2, f.y + f.h / 2];

  // Le point s'envole vers le score.
  async function award(c, seat, x, y) {
    const box = document.querySelectorAll('#duel-players li')[seat === c.you ? 0 : 1]?.querySelector('.duel-score');
    if (!box) return;
    const [bx, by] = mid(box);
    if (by < 0 || by > innerHeight) return;
    const value = box.textContent;
    box.textContent = c.old.score[seat];
    let puff = 0;
    await c.scene.tween(560, (t) => {
      const k = t * t * (3 - 2 * t);
      const px = x + (bx - x) * k;
      const py = y + (by - y) * k - Math.sin(Math.PI * t) * 90;
      if (t < 1 && t > puff) {
        puff = t + 0.03;
        FX.add({ x: px, y: py, shape: 'star', color: GOLD, size: 16, life: 0.3, end: 0.9, rot: t * 9 });
        FX.add({ x: px + rnd(-9, 9), y: py + rnd(-9, 9), shape: 'spark', ink: 0, size: 9, life: 0.4 });
      }
    });
    box.textContent = value;
    box.animate([{ scale: '1' }, { scale: '2.1', rotate: '-9deg' }, { scale: '1' }], { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    FX.blast(bx, by, { n: 12, size: [5, 9], speed: [90, 260], colors: [GOLD, '#fff', PINK] });
  }

  // ===================== ÉCRAN « VS » =====================
  async function intro(c) {
    const { scene: s, you } = c;
    const f = frame();
    const [cx, cy] = centre(f);
    const half = (i, side) => el('div', { className: `vs-half ${side}` }, el('i', { className: 'vs-lines' }), perso(c.persos[i], 'charge'), el('b', { textContent: c.names[i] }));
    const [a, b] = [half(you, 'left'), half(1 - you, 'right')];
    const sub = el('p', { className: 'vs-sub', textContent: c.line });
    const box = FX.board(f, 'fx-vs', a, b, sub);
    const slide = (node, x) => s.anim(node, [{ translate: `${x}% 0` }, { translate: '0 0' }], { duration: 340 });
    for (const [node, x] of [[a, -70], [b, 70]])
      s.anim(node.querySelector('.perso'), [{ translate: `${x}% 0` }, { translate: '0 0' }], { duration: 620, easing: 'cubic-bezier(.2,1.5,.4,1)' });
    s.anim(sub, [{ translate: '0 200%' }, { translate: '0 0' }], { duration: 300, delay: 300, fill: 'backwards' });
    await Promise.all([slide(a, -104), slide(b, 104)]);
    FX.zap(f.x + f.w * 0.58, f.y, f.x + f.w * 0.42, f.y + f.h, { life: 0.5, width: 13, color: '#fff' });
    FX.title('VS', cx, cy, { size: Math.min(230, f.h * 0.46), wide: f.w * 0.56, ms: 980, tilt: -8 });
    FX.ring(cx, cy, { to: f.h * 0.6, width: 20, color: GOLD });
    FX.blast(cx, cy, { n: 30, speed: [240, 720], size: [8, 17] });
    FX.shake(box, 13, 460);
    await s.wait(1120);
    const open = enter[c.kind]?.(c);
    await Promise.all([
      s.anim(a, [{ translate: '0 0' }, { translate: '-104% 0' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }),
      s.anim(b, [{ translate: '0 0' }, { translate: '104% 0' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }),
      s.anim(sub, [{ translate: '0 0' }, { translate: '0 220%' }], { duration: 200, fill: 'forwards' }),
    ]);
    box.remove();
    await open;
  }
  // Ce qui se passe derrière les rideaux quand ils s'ouvrent.
  const enter = {
    echecs(c) {
      const all = [...stage.querySelectorAll('.sq .chess-piece')];
      setTimeout(() => FX.shake(win, 5, 420), 430);
      return Promise.all(all.map((p, i) => c.scene.anim(p, [
        { transform: 'translateY(-460%) scale(1.25)' },
        { transform: 'translateY(0) scale(1.1, .82)', offset: 0.62, easing: 'ease-out' },
        { transform: 'translateY(-16%) scale(.97, 1.05)', offset: 0.8, easing: 'ease-in' },
        { transform: 'none' },
      ], { duration: 560, delay: (i % 8) * 38 + rnd(0, 70), fill: 'backwards', easing: 'ease-in' })));
    },
    naval(c) {
      return Promise.all([...stage.querySelectorAll('.ship')].map((ship, i) =>
        c.scene.anim(ship, [{ translate: 'calc(var(--cell) * -11) 0', opacity: 0 }, { opacity: 1, offset: 0.25 }, { translate: '0 0' }], { duration: 720, delay: i * 85, fill: 'backwards' })));
    },
    chifoumi(c) {
      return Promise.all([['.left', -130], ['.right', 130]].map(([side, x]) =>
        c.scene.anim(stage.querySelector(`.fist-side${side}`), [{ translate: `${x}% 0` }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,1.5,.4,1)' })));
    },
    async piece(c) {
      const air = stage.querySelector('.coin-air');
      await c.scene.anim(air, [{ translate: '0 -260%' }, { translate: '0 0', scale: '1.12 .84' }], { duration: 380, easing: 'ease-in' });
      const [x, y, w, h] = mid(air);
      FX.shake(win, 7);
      FX.ring(x, y + h * 0.46, { to: w * 0.8, flat: 0.3 });
      FX.smoke(x, y + h * 0.46, { n: 12, angle: -Math.PI / 2, spread: 3, speed: [60, 240] });
      await c.scene.anim(air, [{ scale: '1.12 .84' }, { translate: '0 -9%', scale: '.97 1.04', offset: 0.5 }, { translate: '0 0', scale: '1' }], { duration: 300 });
    },
  };

  // ===================== ÉCHECS =====================
  const VALUE = [0, 1, 3, 3, 5, 9]; // pion, cavalier, fou, tour, dame
  const sq = (at) => stage.querySelector(`[data-k="${Chess.name(at)}"]`);
  const pieceOn = (at) => sq(at)?.querySelector('.chess-piece');
  function attackers(pos) {
    const king = pos.kings[pos.turn];
    pos.turn ^= 1;
    const list = pos.pseudo(true).filter((m) => m.to === king).map((m) => m.from);
    pos.turn ^= 1;
    return list;
  }
  async function echecs(c, { dropped } = {}) {
    const { scene: s } = c;
    const last = c.s.moves.at(-1);
    const pos = new Chess.Position(c.old.fen);
    const m = pos.find(last.uci);
    if (!m) return;
    const side = pos.turn;
    const seat = side ? 1 - c.s.white : c.s.white;
    const [fx, fy] = mid(sq(m.from));
    const victim = m.taken && pieceOn(m.flag === 'ep' ? m.to + (side ? -16 : 16) : m.to);
    const ghost = victim && FX.lift(victim);
    c.reveal();
    c.tell();
    const piece = pieceOn(m.to);
    const fallen = stage.querySelector('.fallen');
    fallen?.classList.remove('fallen'); // le roi attend le coup pour trembler ou tomber
    const alarm = stage.querySelector('.sq.check');
    alarm?.classList.remove('check');
    const [x, y, w] = mid(sq(m.to));
    const knight = m.piece === 2;
    const steps = Math.hypot(x - fx, y - fy) / w;

    let rook;
    if (m.flag === 'court' || m.flag === 'long') {
      const [a, z] = m.flag === 'court' ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1];
      const [ax, ay] = mid(sq(a));
      const [zx, zy] = mid(sq(z));
      rook = s.anim(pieceOn(z), [{ transform: `translate(${ax - zx}px, ${ay - zy}px)` }, { transform: `translate(${(ax - zx) / 2}px, ${(ay - zy) / 2 - w * 0.75}px) scale(1.2)` }, { transform: 'none' }], { duration: 400, delay: 130, fill: 'backwards' });
    }
    if (!dropped) {
      piece.classList.add('fly');
      const lift = w * (knight ? 0.85 : 0.22);
      await s.anim(piece, [
        { transform: `translate(${fx - x}px, ${fy - y}px)`, easing: 'ease-out' },
        { transform: `translate(${(fx - x) / 2}px, ${(fy - y) / 2 - lift}px) scale(${knight ? 1.4 : 1.2})`, easing: 'ease-in' },
        { transform: 'none' },
      ], { duration: Math.min(430, 190 + 38 * steps + (knight ? 70 : 0)) });
      piece.classList.remove('fly');
    }
    await rook;

    // Atterrissage : la pièce s'écrase un peu, la poussière part sur les côtés.
    piece.animate([{ scale: '1.2 .78' }, { scale: '.93 1.1' }, { scale: '1' }], { duration: 280, easing: 'ease-out' });
    if (!m.taken) {
      FX.ring(x, y + w * 0.3, { to: w * 0.62, width: 5, flat: 0.45, life: 0.3 });
      FX.smoke(x, y + w * 0.34, { n: knight ? 9 : 5, k: w / 90, angle: -Math.PI / 2, spread: 3.4 });
    } else {
      const value = VALUE[m.taken & 7];
      const angle = Math.atan2(y - fy, x - fx);
      FX.boom(x, y, w * (0.55 + value * 0.055), { bits: 8 + value * 2, colors: value > 4 ? undefined : [PINK, GOLD, '#fff'] });
      FX.shake(win, 3 + value * 1.3, 260 + value * 25);
      await s.wait(55); // l'image se fige un instant au moment du choc
      FX.fling(ghost, Math.cos(angle) * 330 + rnd(-90, 90), -460 - value * 25 + Math.sin(angle) * 130, rnd(500, 900) * (x < fx ? -1 : 1));
      c.react(seat, 'joie');
      c.react(1 - seat, 'triste');
      if (value === 9) FX.title('DAME PRISE !', ...centre(frame()), { wide: w * 7, size: 84, color: PINK });
    }
    if (rook) FX.pop('ROQUE !', x, y - w * 0.8, CYAN);
    if (m.promo) {
      FX.draw(0.75, (ctx, t) => {
        const half = w * 0.44 * Math.sin(Math.PI * Math.min(1, t * 1.1));
        ctx.fillStyle = GOLD;
        ctx.fillRect(x - half, 0, half * 2, y + w * 0.4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - half * 0.5, 0, half, y + w * 0.4);
      });
      FX.blast(x, y, { n: 34, angle: -Math.PI / 2, spread: 2, speed: [260, 820], shapes: ['star', 'spark'], colors: [GOLD, '#fff', PINK] });
      FX.ring(x, y, { to: w * 1.6, color: GOLD });
      FX.title('PROMOTION !', ...centre(frame()), { wide: w * 7, size: 84 });
      c.react(seat, 'joie');
      await s.anim(piece, [{ transform: 'translateY(-30%) scale(.2) rotate(-360deg)' }, { transform: 'translateY(-30%) scale(1.7) rotate(0deg)', offset: 0.6 }, { transform: 'none' }], { duration: 620 });
    }

    pos.make(m);
    if (!pos.inCheck()) return;
    alarm?.classList.add('check');
    const king = pieceOn(pos.kings[pos.turn]);
    const [kx, ky] = mid(king);
    for (const at of attackers(pos)) FX.zap(...mid(sq(at)).slice(0, 2), kx, ky);
    if (last.san.endsWith('#')) return mate(c, king, w);
    FX.ring(kx, ky, { to: w * 1.1, color: '#ff4f7b' });
    FX.shake(king, 9, 480);
    FX.title('ÉCHEC !', ...centre(frame()), { wide: w * 6, size: 96, color: '#ff7fae', ms: 560 });
    c.react(1 - seat, 'triste');
  }
  async function mate({ scene: s }, king, w) {
    const [kx, ky] = mid(king);
    king.classList.add('fallen');
    const falling = s.anim(king, [{ transform: 'none' }, { transform: 'rotate(-16deg)', offset: 0.3 }, { transform: 'rotate(-10deg)', offset: 0.45, easing: 'ease-in' }, { transform: 'rotate(104deg) translate(-8%, -4%)', offset: 0.72 }, { transform: 'rotate(84deg) translate(-4%, -4%)', offset: 0.86 }, {}], { duration: 900 });
    await s.wait(560);
    FX.boom(kx, ky, w * 1.05, { bits: 26 });
    for (const [delay, k] of [[0, 2.4], [0.12, 4], [0.24, 6]]) FX.ring(kx, ky, { to: w * k, width: 16, life: 0.7, delay, color: delay ? PINK : '#fff' });
    FX.shake(win, 16, 700);
    // L'onde de choc fait sauter les autres pièces en passant.
    for (const p of stage.querySelectorAll('.sq .chess-piece')) {
      if (p === king) continue;
      const [x, y] = mid(p);
      s.anim(p, [{ transform: 'none' }, { transform: `translateY(-55%) rotate(${rnd(-22, 22)}deg)`, offset: 0.4 }, { transform: 'scale(1.1, .85)', offset: 0.8 }, { transform: 'none' }], { duration: 460, delay: Math.hypot(x - kx, y - ky) * 0.9 });
    }
    FX.title('ÉCHEC ET MAT', ...centre(frame()), { wide: w * 7.6, size: 120, ms: 1250 });
    await falling;
    await s.wait(850);
  }

  // ===================== BATAILLE NAVALE =====================
  const { FLEET, cells } = DuelRules;
  async function naval(c) {
    const { scene: s, s: now, old, you } = c;
    if (old.phase === 'setup') {
      c.reveal();
      c.tell();
      if (now.phase !== 'play') return;
      const f = frame();
      FX.title('À L’ABORDAGE !', ...centre(f), { wide: f.w * 0.9, size: 104, ms: 950 });
      FX.rays(f, ...centre(f), { life: 0.55 });
      const boxes = [...stage.querySelectorAll('.sea-box')];
      await Promise.all(boxes.map((box, i) => s.anim(box, [{ translate: `${i ? 70 : -70}% 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,1.25,.4,1)' })));
      return s.wait(420);
    }
    const { seat, cell, hit, sunk } = now.last;
    const mineShot = seat === you;
    const seas = () => [...stage.querySelectorAll('.sea')]; // la sienne, puis la mienne
    const target = seas()[mineShot ? 0 : 1].children[cell];
    const [x, y, w] = mid(target);
    const f = frame();
    if (y < f.y || y > innerHeight) {
      // Sur téléphone, ma mer peut être hors de l'écran : on annonce le tir sans le montrer.
      c.reveal();
      c.tell();
      FX.title(sunk !== null ? `${FLEET[sunk].name.toUpperCase()} PERDU` : hit ? 'TOUCHÉ !' : 'RATÉ', f.x + f.w / 2, innerHeight - 90, { wide: f.w * 0.8, size: 46, color: hit ? '#ff7fae' : '#fff', ms: 600 });
      if (hit) FX.shake(win, 6);
      return s.wait(420);
    }
    let from = [mid(seas()[0])[0], f.y - 30];
    if (mineShot) {
      const gun = pick([...seas()[1].querySelectorAll('.ship')].filter((_, i) => !old.mine.sunk[i]));
      const [gx, gy] = mid(gun);
      from = [gx, Math.min(gy, innerHeight + 30)];
      gun.animate([{ translate: '0 0' }, { translate: '0 9px' }, { translate: '0 0' }], { duration: 300, easing: 'ease-out' });
      FX.boom(...from, 20, { bits: 4 });
    }
    target.append(el('i', { className: 'lock' }));
    await s.wait(mineShot ? 130 : 60);
    const ms = Math.min(720, 380 + Math.hypot(x - from[0], y - from[1]) * 0.45);
    FX.shell(...from, x, y, ms);
    await s.wait(ms - 10);

    c.reveal();
    c.tell();
    if (!hit) {
      FX.splash(x, y, w * 0.6);
      FX.pop('PLOUF', x, y - w * 1.1, '#e6fbff', 28);
      c.react(seat, 'triste', 900);
      return s.wait(mineShot ? 330 : 200);
    }
    FX.boom(x, y, w * 1.15, { bits: 16 });
    FX.shake(win, 9);
    c.react(seat, 'joie');
    c.react(1 - seat, 'triste');
    if (sunk === null) {
      FX.pop('TOUCHÉ !', x, y - w * 1.2, '#ff7fae', 40);
      return s.wait(mineShot ? 420 : 280);
    }
    // Le navire explose de bout en bout, se cabre et reste à l'état d'épave.
    const sea = seas()[mineShot ? 0 : 1];
    const place = (mineShot ? now.foe : now.mine).fleet[sunk];
    cells(place, FLEET[sunk].n).forEach((k, i) => {
      const [a, b] = mid(sea.children[k]);
      FX.boom(a + rnd(-6, 6), b + rnd(-6, 6), w * rnd(0.9, 1.3), { delay: 0.1 + i * 0.12, bits: 9 });
    });
    s.anim(sea.querySelector(`.${FLEET[sunk].id}`), [
      { filter: 'brightness(3)', rotate: '0deg', translate: '0 0' }, { filter: 'brightness(1.4)', rotate: '-9deg', translate: '0 -9px', offset: 0.35 },
      { filter: 'brightness(.9)', rotate: '8deg', translate: '0 7px', offset: 0.7 }, {}], { duration: 1050 });
    FX.shake(win, 17, 850);
    FX.title(`${FLEET[sunk].name.toUpperCase()} COULÉ !`, ...centre(f), { wide: f.w * 0.92, size: 86, color: mineShot ? GOLD : '#ff7fae', ms: 1050 });
    await s.wait(now.phase === 'end' ? 1300 : 950);
  }

  // ===================== PIERRE-PAPIER-CISEAUX =====================
  async function chifoumi(c) {
    const { scene: s, s: now, you } = c;
    const { picks, winner } = now.log.at(-1);
    const arena = () => stage.querySelector('.fists');
    const sides = () => ['left', 'right'].map((k) => stage.querySelector(`.fist-side.${k}`));
    const r = arena().getBoundingClientRect();
    const box = { x: r.left, y: r.top, w: r.width, h: r.height };
    const [cx, cy] = centre(box);
    c.say('Pierre, papier, ciseaux…');
    for (const b of stage.querySelectorAll('.fist-picks button')) b.disabled = true;
    arena().classList.add('clash');
    for (const side of sides()) {
      side.classList.remove('won', 'lost');
      side.querySelector('.fist').style.setProperty('--x', '0%');
    }
    // Trois coups de poing, de plus en plus forts.
    for (const [i, word] of ['PIERRE', 'PAPIER', 'CISEAUX'].entries()) {
      const swing = (side, k) => s.anim(side, [{ rotate: '0deg', translate: '0 0' }, { rotate: `${-24 * k}deg`, translate: '0 -22px', offset: 0.55, easing: 'ease-in' }, { rotate: `${9 * k}deg`, translate: '0 10px', offset: 0.85 }, { rotate: '0deg', translate: '0 0' }], { duration: 330 - i * 25 });
      const [a, b] = sides();
      const beat = Promise.all([swing(a, 1), swing(b, -1)]);
      await s.wait(255 - i * 20);
      FX.title(word, cx, cy - r.height * 0.26, { size: 52 + i * 9, wide: r.width * 0.5, color: [CYAN, NEON, GOLD][i], ms: 230, tilt: [-6, 5, -4][i] });
      FX.shake(win, 3 + i * 3, 220);
      for (const side of sides()) {
        const [x, y, , h] = mid(side.querySelector('.fist'));
        FX.smoke(x, y + h * 0.24, { n: 4 + i * 2, k: 1.1, angle: -Math.PI / 2, spread: 3.2 });
      }
      await beat;
    }

    // Les mains sortent.
    c.reveal();
    arena().classList.add('clash');
    const [left, right] = sides();
    FX.rays(box, cx, cy, { life: 0.45 });
    for (const [side, k] of [[left, 1], [right, -1]]) {
      const [x, y, w] = mid(side.querySelector('.fist'));
      FX.boom(x + k * w * 0.18, y, w * 0.42, { bits: 7, colors: k > 0 ? [PINK, '#ffd0ea', '#fff'] : ['#b9a0ff', '#d9ccff', '#fff'] });
      s.anim(side, [{ scale: '.6' }, { scale: '1.22', offset: 0.5 }, { scale: '1' }], { duration: 300 });
    }
    await s.wait(430);

    const [lx, , w] = mid(left.querySelector('.fist'));
    const [rx] = mid(right.querySelector('.fist'));
    const gap = rx - lx - w * 0.6;
    if (winner === null) {
      const rush = (side, k) => s.anim(side, [{ translate: '0 0' }, { translate: `${-26 * k}px 0`, offset: 0.35, easing: 'ease-in' }, { translate: `${(gap / 2) * k}px 0`, offset: 0.6 }, { translate: `${-14 * k}px 0`, rotate: `${-7 * k}deg`, offset: 0.82 }, { translate: '0 0' }], { duration: 620 });
      const both = Promise.all([rush(left, 1), rush(right, -1)]);
      await s.wait(365);
      FX.boom(cx, cy, 62, { colors: [CYAN, '#fff', GOLD], bits: 18 });
      FX.shake(win, 9);
      FX.title('ÉGALITÉ', cx, cy, { size: 78, wide: r.width * 0.7, color: CYAN, ms: 560 });
      c.tell();
      await both;
      arena().classList.remove('clash');
      return s.wait(120);
    }

    const [hero, loser] = winner === you ? [left, right] : [right, left];
    const k = winner === you ? 1 : -1;
    const sign = picks[winner];
    const [vx, vy] = mid(loser.querySelector('.fist'));
    hero.style.zIndex = 2;
    if (sign === 0) await smash();
    else if (sign === 1) await wrap();
    else await cut();
    arena().classList.remove('clash');
    hero.style.zIndex = '';
    c.tell();
    c.react(winner, 'joie', 1800);
    c.react(1 - winner, 'triste', 1800);
    stage.querySelector('.fists strong').animate([{ scale: '0', rotate: '-20deg' }, { scale: '1.3', rotate: '5deg', offset: 0.6 }, { scale: '1', rotate: '0deg' }], { duration: 340 });
    await award(c, winner, winner === you ? lx : rx, cy);

    // Pierre : élan, coup de poing, les ciseaux volent.
    async function smash() {
      const hit = s.anim(hero, [{ translate: '0 0' }, { translate: `${-34 * k}px -12px`, rotate: `${-14 * k}deg`, offset: 0.42, easing: 'ease-in' }, { translate: `${gap * k}px 0`, rotate: `${5 * k}deg`, offset: 0.58 }, { translate: `${gap * k}px 0`, offset: 0.7 }, { translate: '0 0' }], { duration: 820 });
      await s.wait(470);
      FX.boom(vx, vy, w * 0.62, { bits: 24 });
      FX.rays(box, vx, vy, { life: 0.3 });
      FX.shake(win, 15, 560);
      FX.title('CRAC !', vx, vy - w * 0.36, { size: 62, wide: r.width * 0.4, color: '#ff7fae', ms: 520 });
      s.anim(loser, [{ translate: '0 0' }, { translate: `${70 * k}px -30px`, rotate: `${60 * k}deg`, offset: 0.35 }, {}], { duration: 620 });
      await hit;
    }
    // Feuille : elle passe par-dessus et enveloppe la pierre.
    async function wrap() {
      const over = s.anim(hero, [{ translate: '0 0' }, { translate: `${gap * 0.55 * k}px -95px`, scale: '1.3', rotate: `${-22 * k}deg`, offset: 0.4, easing: 'ease-in' }, { translate: `${gap * k}px 0`, scale: '1.12', offset: 0.6 }, { translate: `${gap * k}px 8px`, scale: '1.02', offset: 0.78 }, { translate: '0 0', scale: '1' }], { duration: 960 });
      await s.wait(560);
      for (const [delay, to] of [[0, 1], [0.1, 0.75]]) FX.ring(vx, vy, { to: w * to, color: delay ? '#fff' : NEON, width: 15, delay });
      FX.blast(vx, vy, { n: 22, shapes: ['paper', 'star'], colors: ['#fff', '#fffaff', NEON, GOLD] });
      FX.shake(win, 10);
      FX.title('EMBALLÉ !', vx, vy - w * 0.36, { size: 54, wide: r.width * 0.42, color: NEON, ms: 520 });
      s.anim(loser, [{ scale: '1' }, { scale: '1.2 .5', offset: 0.25 }, { scale: '.7 .8', offset: 0.6 }, {}], { duration: 560 });
      await over;
    }
    // Ciseaux : clic, clac, la feuille tombe en deux morceaux.
    async function cut() {
      const snip = [0, 1, 2, 3, 4, 5].map((i) => ({ translate: `${(gap * (0.35 + i * 0.16) * k).toFixed(0)}px 0`, rotate: `${i % 2 ? 11 : -11}deg` }));
      const run = s.anim(hero, [{ translate: '0 0', rotate: '0deg' }, { translate: `${-26 * k}px 0`, rotate: '0deg' }, ...snip, { translate: '0 0', rotate: '0deg' }], { duration: 900 });
      await s.wait(430);
      const fist = loser.querySelector('.fist');
      fist.style.visibility = 'hidden';
      const halves = ['polygon(0 0, 52% 0, 46% 100%, 0 100%)', 'polygon(52% 0, 100% 0, 100% 100%, 46% 100%)'].map((clip) => {
        const half = fist.cloneNode();
        Object.assign(half.style, { visibility: '', clipPath: clip, position: 'absolute', top: 0 });
        loser.append(half);
        return half;
      });
      for (const [i, half] of halves.entries()) s.anim(half, [{ translate: '0 0' }, { translate: `${18 * k}px ${i ? 58 : -58}px`, opacity: 1, offset: 0.7 }, { translate: `${26 * k}px ${i ? 96 : -96}px`, opacity: 0 }], { duration: 620, fill: 'forwards' });
      FX.blast(vx, vy, { n: 30, shapes: ['paper'], colors: ['#fff', '#ffeadb', '#ffd0ea'], flip: 8, size: [5, 9], life: [0.7, 1.3], drag: 1 });
      FX.zap(vx, vy - w * 0.45, vx, vy + w * 0.45, { color: '#fff', width: 6, life: 0.25 });
      FX.shake(win, 10);
      FX.title('CLAC !', vx, vy - w * 0.36, { size: 62, wide: r.width * 0.4, color: CYAN, ms: 520 });
      await run;
      await s.wait(120);
      for (const half of halves) half.remove();
      fist.style.visibility = '';
      s.anim(fist, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    }
  }

  // ===================== PILE OU FACE =====================
  const TURN = { face: 0, pile: 180 };
  async function piece(c) {
    const { scene: s, s: now, you } = c;
    const { seat, call, side, winner } = now.log.at(-1);
    const [sky, world, air, coin] = ['.coin-sky', '.coin-world', '.coin-air', '.coin-flat'].map((q) => stage.querySelector(q));
    const r = sky.getBoundingClientRect();
    const box = { x: r.left, y: r.top, w: r.width, h: r.height };
    const travel = world.offsetHeight - sky.clientHeight;
    const from = Number(/rotateX\((\d+)/.exec(coin.style.transform)?.[1]) || 0;
    const total = 360 * 7 + ((TURN[side] - from + 360) % 360);
    c.say('La pièce est en l’air…');
    for (const b of stage.querySelectorAll('.row button')) b.disabled = true;
    stage.querySelector('.coin-said').textContent = `${seat === you ? 'Tu annonces' : `${c.names[seat]} annonce`} ${call}…`;
    sky.classList.remove('done');
    for (const p of world.querySelectorAll('.perso')) setPose(p, 'charge');

    await s.anim(air, [{ scale: '1', translate: '0 0' }, { scale: '1.16 .72', translate: '0 9%' }], { duration: 210, fill: 'forwards' });
    air.getAnimations().forEach((a) => a.cancel());
    const [x, y0, w] = mid(air);
    FX.smoke(x, y0 + w * 0.45, { n: 14, k: 1.3, angle: -Math.PI / 2, spread: 3, speed: [80, 300] });
    FX.ring(x, y0 + w * 0.46, { to: w * 0.9, flat: 0.3 });
    FX.shake(win, 6);

    // Montée jusqu'à l'espace, suspension, chute, deux rebonds.
    const UP = 0.32;
    const DROP = 0.6;
    const HIT = 0.86;
    let speed = 0;
    let before = 0;
    let asked = false;
    let landed = false;
    const lines = Array.from({ length: 20 }, () => [Math.random(), Math.random(), rnd(0.5, 1.3)]);
    FX.draw(2.6, (ctx, t) => {
      const v = Math.min(1, Math.abs(speed) * 0.42);
      if (v < 0.06) return;
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      for (const [a, b, k] of lines) {
        const long = v * box.h * 0.75 * k;
        const at = ((((b + Math.sign(speed) * t * 9 * k) % 1) + 1) % 1) * (box.h + long * 2) - long;
        ctx.fillRect(box.x + a * box.w, box.y + at - long / 2, 1.5 + k * 1.5, long);
      }
    });
    await s.tween(2600, (t) => {
      const up = clamp(t / UP);
      const drop = clamp((t - DROP) / (HIT - DROP));
      const end = clamp((t - HIT) / (1 - HIT));
      const cam = t < UP ? up * up * (3 - 2 * up) : 1 - drop ** 2.4;
      speed = (cam - before) * 60;
      before = cam;
      world.style.transform = `translateY(${cam * travel}px)`;
      const bounce = end < 0.6 ? 4 * (end / 0.6) * (1 - end / 0.6) * 0.3 : 4 * ((end - 0.6) / 0.4) * (1 - (end - 0.6) / 0.4) * 0.08;
      const high = t < HIT ? out(clamp(t / 0.12)) * (1 - clamp((drop - 0.55) / 0.45) ** 2) : 0;
      const hang = Math.sin(Math.PI * clamp((t - UP) / (DROP - UP)));
      const grow = t < HIT ? 1 + 0.26 * Math.sin(Math.PI * up) * (t < UP) + 0.3 * drop : 1;
      air.style.transform = `translateY(${-(high * 0.3 + bounce) * w - hang * 10}px) scale(${grow})`;
      // Le tour ralentit en haut, le temps de faire durer le suspense.
      const spun = Math.min(t, UP) + clamp((t - UP) / (DROP - UP)) * (DROP - UP) * 0.2 + drop * (HIT - DROP) * 1.15;
      const turn = from + (total * spun) / (UP + (DROP - UP) * 0.2 + (HIT - DROP) * 1.15);
      coin.style.transform = `rotateX(${turn + 17 * Math.sin(end * 19) * (1 - end) * (end > 0)}deg) rotateY(${hang * 26}deg)`;
      const [px, py] = mid(coin);
      if (t < HIT && t > 0.02 && Math.random() < (hang > 0.1 ? 0.25 : 0.8)) FX.add({ x: px + rnd(-w, w) * 0.42, y: py + rnd(-w, w) * 0.3, vy: speed * 260, shape: pick(['spark', 'star']), color: pick([GOLD, '#fff', PINK]), size: rnd(6, 13), life: 0.5, vr: 6 });
      if (!asked && t > UP + 0.03) {
        asked = true;
        FX.title(`${call.toUpperCase()} ?`, box.x + box.w / 2, box.y + box.h * 0.86, { size: 56, wide: box.w * 0.6, color: CYAN, ms: 620 });
      }
      if (!landed && t >= HIT) {
        landed = true;
        const floor = y0 + w * 0.45;
        FX.shake(win, 17, 520);
        FX.ring(x, floor, { to: w * 1.5, width: 20, flat: 0.28, life: 0.55 });
        FX.smoke(x, floor, { n: 22, k: 1.7, angle: -Math.PI / 2, spread: 3.3, speed: [120, 460] });
        FX.blast(x, floor, { n: 26, angle: -Math.PI / 2, spread: 2.4, speed: [260, 780], shapes: ['star', 'shard'], colors: [GOLD, '#fff', '#d9ccff'] });
        FX.draw(0.8, (ctx, k) => {
          ctx.strokeStyle = '#2a1b47';
          ctx.lineWidth = 6 * (1 - k);
          ctx.beginPath();
          for (let i = 0; i < 9; i++) {
            const a = Math.PI * (0.04 + i * 0.115);
            const len = w * (i % 2 ? 0.5 : 0.8);
            ctx.moveTo(x + Math.cos(a) * w * 0.2, floor + Math.sin(a) * w * 0.05);
            ctx.lineTo(x + Math.cos(a + 0.09) * len * 0.6, floor + Math.sin(a) * len * 0.12);
            ctx.lineTo(x + Math.cos(a) * len, floor + Math.sin(a) * len * 0.25);
          }
          ctx.stroke();
        });
      }
    });

    c.reveal();
    c.tell();
    const [tx, ty] = mid(stage.querySelector('.coin-air'));
    const lucky = winner === you;
    FX.title(`${side.toUpperCase()} !`, tx, ty - w * 0.62, { size: 92, wide: r.width * 0.62, color: lucky ? NEON : PINK, ms: 900 });
    FX.blast(tx, ty, { n: 24, speed: [220, 620], shapes: ['star', 'spark'], colors: lucky ? [GOLD, NEON, '#fff'] : [PINK, '#d9ccff', '#fff'] });
    c.react(winner, 'joie', 1800);
    c.react(1 - winner, 'triste', 1800);
    await award(c, winner, tx, ty);
  }

  // ===================== FIN DE PARTIE =====================
  async function finale(c) {
    const { scene: s, you } = c;
    const f = frame();
    const [cx] = centre(f);
    const { winner } = c.s;
    const mood = winner === null ? 'draw' : winner === you ? 'won' : 'lost';
    const [mePose, foePose] = { won: ['joie', 'triste'], lost: ['triste', 'joie'], draw: ['pret', 'pret'] }[mood];
    const me = perso(c.persos[you], mePose, `star ${mePose}`);
    const foe = perso(c.persos[1 - you], foePose, `other ${foePose}`);
    const box = FX.board(f, `fx-end ${mood}`, el('div', { className: 'fx-rays' }), foe, me, el('p', { textContent: c.line }));
    s.anim(box, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    s.anim(me, [{ translate: '0 130%' }, { translate: '0 -12%', offset: 0.65 }, { translate: '0 0' }], { duration: 560 });
    s.anim(foe, [{ translate: '0 130%' }, { translate: '0 130%', offset: 0.3 }, { translate: '0 0' }], { duration: 760 });
    const top = f.y + f.h * 0.2;
    const title = (text, color) => FX.title(text, cx, top, { wide: f.w * 0.9, size: Math.min(150, f.h * 0.27), color, ms: 2700, cls: mood });
    if (mood === 'won') {
      title('VICTOIRE !', GOLD);
      FX.shake(box, 12);
      for (const [delay, n] of [[0.05, 70], [0.75, 50], [1.5, 50]]) {
        FX.confetti(f.x, f.y + f.h, { n, angle: -1.05, delay });
        FX.confetti(f.x + f.w, f.y + f.h, { n, angle: -Math.PI + 1.05, delay });
      }
      for (let i = 0; i < 6; i++) {
        const [x, y] = [f.x + f.w * rnd(0.08, 0.92), f.y + f.h * rnd(0.08, 0.5)];
        const delay = 0.5 + i * 0.36;
        FX.ring(x, y, { to: 95, delay, color: pick(FX.PARTY) });
        FX.blast(x, y, { n: 22, speed: [150, 420], g: 260, drag: 1, delay, life: [0.7, 1.2], shapes: ['star', 'spark', 'heart'] });
      }
    } else if (mood === 'lost') {
      title('PERDU…', '#b9a0ff');
      FX.draw(2.8, (ctx, t) => {
        ctx.beginPath();
        ctx.rect(f.x, f.y, f.w, f.h);
        ctx.clip();
        ctx.fillStyle = '#92b6ff';
        for (let i = 0; i < 46; i++) {
          const fall = (((i * 0.137 + t * 5.5 * (1 + (i % 4) * 0.12)) % 1) + 1) % 1;
          ctx.fillRect(f.x + ((i * 0.618) % 1) * f.w, f.y + fall * (f.h + 40) - 40, 3, 26);
        }
      });
    } else {
      title('MATCH NUL', CYAN);
      FX.blast(cx, f.y + f.h * 0.55, { n: 24, speed: [160, 480] });
    }
    await s.wait(2900);
    await s.anim(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
    box.remove();
  }

  return { CAST, perso, setPose, castFor, mine, intro, finale, play: { echecs, naval, chifoumi, piece } };
})();
