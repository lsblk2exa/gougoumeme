'use strict';
/* global Atelier, Traits, el */
const Show = (() => {
  const { arc, range, ease, frame, film, actor, oval, poly, label, sprite, ink, gold, pink, lilac, cyan } = Atelier;
  const CAST = Object.keys(Traits).filter((k) => k !== 'props');
  const mine = () => window.Mascot?.cursor?.name || '';
  const castFor = (name, known) => CAST.includes(known) ? known :
    CAST[[...String(name)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7) % CAST.length];
  // Saut, inclinaison, patte préférée, ressort. Gougou roule, Neige bondit,
  // Menthe freine sur les talons, Lune flotte, Cacao fait la roue.
  const styles = {
    gougou: [68, 6.28, .55, 11], suzu: [40, -.42, 1, 8], menthe: [12, -.65, .34, 13], prune: [83, .67, .12, 9],
    miel: [30, .32, .82, 6], neige: [117, -.24, .93, 10], cacao: [96, -6.28, .5, 12], lune: [55, -.13, .18, 5],
  };
  function setPose(node, pose) {
    if (!node) return;
    const g = node.getContext('2d');
    g.clearRect(0, 0, node.width, node.height);
    g.lineCap = g.lineJoin = 'round';
    const happy = pose === 'joie', lost = pose === 'triste';
    actor(g, node.dataset.actor, 189, 378, 342, 0, {
      eyes: happy ? 'happy' : lost ? 'cross' : 'open', mouth: happy ? 'open' : lost ? 'sad' : 'smile',
      left: happy ? 1 : .05, right: happy ? .9 : .08, tilt: lost ? -.17 : .04, squash: lost ? .13 : 0,
    });
  }
  function perso(name, pose = 'pret', cls = '') {
    const node = el('canvas', { width: 378, height: 400, className: `perso ${cls}`, ariaHidden: 'true' });
    node.dataset.actor = name;
    setPose(node, pose);
    return node;
  }
  const play = {};
  const enter = {};
  const seats = (c) => [c.you, 1 - c.you];
  // Unité commune aux plans larges et au téléphone ; les décors seuls débordent du champ.
  function camera(g, w, h) {
    const k = Math.min(w / 680, h / 510);
    g.translate(w / 2, h / 2); g.scale(k, k);
    return [w / k / 2, h / k / 2];
  }
  // La caméra peut réduire le décor, pas la consigne. Mesurer une fois et
  // passer à la ligne plutôt que de comprimer les pseudos sur téléphone.
  function caption(text, size, edge) {
    let lines;
    return (g, x, y, w) => {
      const k = w / (2 * x), font = Math.max(size, 17 / k), max = 2 * x - 28;
      if (!lines) {
        g.font = `900 ${font}px "M PLUS Black", sans-serif`;
        lines = [text];
        if (g.measureText(text).width > max) {
          const words = text.split(' ');
          let best = Infinity;
          for (let i = 1; i < words.length; i++) {
            const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
            const width = Math.max(...pair.map((s) => g.measureText(s).width));
            if (width <= max && pair[0].endsWith(',')) { lines = pair; break; }
            if (width < best) { best = width; lines = pair; }
          }
        }
      }
      lines.forEach((s, i) => label(g, s, 0, y - (lines.length - 1 - i) * font * 1.24, font, '#fff', max, font > size ? 3 / k : edge));
    };
  }
  function intro(c) {
    const { scene } = c;
    const box = frame();
    const line = caption(c.line, 23, 7);
    const reverse = Math.random() < .5;
    let opening;
    return film(scene, box, 2.48, (g, t, w, h) => {
      const [x, y] = camera(g, w, h);
      if (t >= 1.84 && !opening) opening = enter[c.kind]?.(c) || true;
      const exit = ease(t, 1.88, 2.45), clash = ease(t, 1.07, 1.26), bounce = arc(t, 1.34, 1.64);
      const gap = (x + 130) * (1 - ease(t, 0, .29) + exit);
      // Deux volets imprimés glissent en sens inverse. La cassure devient la découpe du plateau.
      for (const dir of [1, -1]) {
        g.save(); g.scale(dir, dir); g.translate(-gap, 0);
        g.beginPath(); g.moveTo(-x - 3, -y); g.lineTo(72, -y); g.lineTo(-26, 19); g.lineTo(26, -19); g.lineTo(-72, y); g.lineTo(-x - 3, y); g.clip();
        g.fillStyle = dir > 0 ? Atelier.paint.duo : Atelier.paint.rival; g.fillRect(-x - 3, -y, x + 120, y * 2);
        g.fillStyle = dir > 0 ? Atelier.paint.duoline : Atelier.paint.rivalline;
        for (let i = 0; i < 10; i++) g.fillRect(-x, y - 16 * i, x + 100, i + 2);
        for (let i = 0; i < 17; i++) {
          const a = -x - 220 + ((i * 331 + t * (360 + 36 * i)) % (x + 320));
          const b = (i * 117) % (2 * y) - y;
          poly(g, i % 3 ? '#ffffff54' : '#ffffffa0', a, b, a + 300, b - 54, a, b + (i % 5) * 5 + 2);
        }
        g.beginPath(); g.moveTo(72, -y); g.lineTo(-26, 19); g.lineTo(26, -19); g.lineTo(-72, y);
        g.strokeStyle = ink; g.lineWidth = 10; g.stroke(); g.restore();
      }
      seats(c).forEach((seat, i) => {
        const name = c.persos[seat], [jump, roll, arm, rate] = styles[name];
        const dir = i ? -1 : 1;
        const u = t - (i === +reverse ? .06 : .26);
        const run = ease(u, 0, .5), land = arc(u, .49, .72), coil = arc(t, .84, 1.18);
        const near = arc(u, .22, .82), lean = .075 * clash - coil * .21 - .15 * bounce;
        const px = -dir * (191 + (1 - run) * (x + 40) - land * 22 + coil * 25 - 46 * clash + 36 * bounce + 33 * ease(t,1.34,1.78) + exit * (x + 190));
        const py = 142 - jump * arc(u, .04, .51) - 33 * arc(t, 1.06, 1.53) + 32 * near;
        oval(g, px, 145, 84 + 23 * land, 12, '#31204e60');
        actor(g, name, px, py, 305 + near * 94 - clash * 27, t, {
          dir, lean: lean + roll * (run - 1), squash: land * .19 + coil * .16 - .1 * arc(t, 1.11, 1.3),
          left: arm * (1 - coil), right: .15 + .35 * near + .48 * clash, legs: Math.sin(u * rate) * (1 - run) + bounce * .65,
          tilt: -.13 * near + .09 * Math.sin(rate * t), look: run, wave: .43 * Math.sin(rate * u) * (1 - run + land + bounce) - .22 * coil,
          eyes: land > .89 || (t > 1.24 && t < 1.36) ? 'shut' : 'open', mouth: near > .65 || clash ? 'open' : 'smile',
        });
        const tag = ease(u, .22, .61);
        g.save(); g.translate(px, 185 + (1 - tag) * 110); g.rotate(-dir * .054);
        g.fillStyle = ink; g.fillRect(-120, -25, 240, 50); g.fillStyle = i ? cyan : gold; g.fillRect(-116, -21, 8, 41);
        label(g, c.names[seat], 4, 0, 30, '#fff', 208); g.restore();
      });
      if (t >= 1.23 && t < 2.1) {
        // L'éclair jaillit entre les poings. Les lettres ne s'ouvrent qu'au-dessus des têtes.
        const rise = ease(t, 1.23, 1.45);
        const size = (.18 + .52 * rise + .09 * arc(t, 1.45, 1.71)) * (1 - ease(t, 1.82, 2.09));
        g.save(); g.translate(0, 25 - 174 * rise); g.rotate(-.12); g.scale(size, size);
        poly(g, ink, -12,-123,67,-123,14,-24,67,-27,-51,136,-21,31,-68,37);
        poly(g, gold, -4,-113,51,-113,-3,-12,47,-16,-31,97,-10,20,-54,26);
        if (rise > .79) label(g, 'VS', 0, 2, 114, '#fff', 161, 17);
        g.restore();
      }
      if (t > .54 && t < 2.2) line(g, x, y - 27 + 70 * (1 - ease(t, .54, .82) + exit), w);
    });
  }

  function finale(c) {
    const draw = c.s.winner === null, won = c.s.winner === c.you;
    const { paint } = Atelier;
    const line = caption(c.line, 25, 8);
    const offset = Math.random() * 4;
    return film(c.scene, frame(), 3.42, (g, t, w, h) => {
      const [x, y] = camera(g, w, h);
      const open = ease(t, 0, .31) - ease(t, 3.04, 3.41);
      g.beginPath(); g.rect(-x, -y * open, x * 2, y * 2 * open); g.clip();
      g.fillStyle = draw ? paint.tie : won ? paint.victory : paint.defeat; g.fillRect(-x, -y, 2 * x, 2 * y);
      for (let i = -10; i <= 10; i++) {
        const a = i * 95 + (t * 27 % 95);
        poly(g, paint.ray, a, -y, a + 33, -y, a - 175, y, a - 208, y);
      }
      g.fillStyle = ink; g.fillRect(-x, 135, 2 * x, y);
      g.fillStyle = draw ? paint.tiefloor : won ? paint.winfloor : paint.losefloor; g.fillRect(-x, 142, 2 * x, y);
      const beat = arc(t, 1.23, 1.73), end = ease(t, 1.83, 2.45);
      const meet = ease(t, .59, 1.29) - ease(t, 1.53, 2.18);
      const push = ease(t, .2, .74);
      const rain = !draw && !won;
      const sign = draw ? 'MATCH NUL' : won ? 'VICTOIRE !' : 'PERDU';
      const title = ease(t, rain ? 1.5 : 1.28, 1.94);
      // Le cadre s'élargit après le couronnement, avant le second bond.
      const wide = won ? ease(t,1.39,1.7) * range(330-y,0,75) : 0;
      const umbrella = ease(t, 1.86, 2.3);
      if (rain) {
        const cloud = ease(t, .35, .91) - ease(t, 2.31, 2.8);
        sprite(g, 'cloud', -178 + 6 * Math.sin(t * 9) - 350 * ease(t, 2.24, 2.72), -126 - (1 - cloud) * 290 + 47 * title, 1.05);
        for (let j = 0; j < 20; j++) {
          const age = (t - .85 - j * .043) % .84;
          if (age < 0 || t - age > 2.35) continue;
          const dy = -95 + age * age * 560;
          if (dy < 171 && (!umbrella || dy < -61)) sprite(g, 'drop', -249 + j * 59 % 147, dy, .65);
        }
      }
      const spread = draw ? 188 - 77 * meet : rain ? 176 - 68 * umbrella : 172 - 31 * meet;
      seats(c).forEach((seat, i) => {
        const dir = i ? -1 : 1, win = seat === c.s.winner;
        const name = c.persos[seat], [jump, roll, arm, rate] = styles[name];
        const delay = t - .09 * i, land = arc(delay, .48, .77);
        const leap = arc(delay, .79, 1.4) + arc(delay, 1.62, 2.24) * (.49 - .16 * wide);
        const hop = draw ? beat * 58 : win ? (rain ? 26 : 49 + jump * .54) * leap : 0;
        const splat = !win && !draw ? ease(t, .84, 1.31) - .65 * end : 0;
        const sing = Math.sin(rate * t + offset);
        const px = -dir * spread, py = 166 + (1 - ease(delay, .05, .49)) * 380 - hop;
        const size = (draw ? 266 : win ? 303 : 255) * (1 - .21 * wide);
        oval(g, px, 170, 95 - hop * .26, 13, '#36205977');
        actor(g, name, px, py, size, t, {
          dir, left: win ? .52 + .42 * arm + .18 * sing : .1 + splat * .38, right: draw ? .14 + .62 * meet : rain ? umbrella * .93 : .35 + .5 * leap,
          eyes: draw ? (beat || end ? 'happy' : 'open') : win ? (rain && t < 2 ? 'wide' : leap || end ? 'happy' : 'open') : end ? 'open' : splat > .6 ? 'cross' : 'wide',
          mouth: draw || win ? (leap || end ? 'open' : 'smile') : end ? 'smile' : splat ? 'sad' : 'o',
          lean: draw ? .12 * meet - .1 * end : win ? .14 * sing * leap : -.26 * splat * arm,
          squash: land * .18 + splat * (.47 + .16 * arm) - hop * .001 + .11 * arc(delay, 1.39, 1.58),
          legs: sing * hop * .009, tilt: .13 * sing * (win ? 1 : .5) + .13 * splat, look: 1 - end, up: -push * (1 - end),
          wave: (leap * .27 + land * .35 + .08) * sing + .1 * Math.sin(roll), crown: win && t > 1.42 ? 1 : 0,
        });
        if (win && t <= 1.42) sprite(g, 'crown', px + 115 * (1 - push), py - (name === 'gougou' ? 218 : 280) - 420 * (1 - ease(t, .79, 1.42)), 1, t * 4.31);
      });
      if (rain) sprite(g, 'umbrella', -32 * umbrella, -1, umbrella * 1.55, .4 * (1 - umbrella));
      if (draw) sprite(g, 'heart', 0, -6 - 77 * end, 1.35 * ease(t, 1.29, 1.69) + .2 * beat, .08 * Math.sin(t * 9));
      if (won) for (let i = 0; i < 64; i++) {
        const d = t - 1.33 - i % 7 * .09;
        if (d < 0) continue;
        g.save(); g.translate((i % 2 ? -1 : 1) * (x - d * (i * 37 % 350)), 174 - (660 + 30 * (i % 9)) * d + 407 * d * d);
        g.rotate(d * (i % 11 + 3)); g.fillStyle = [cyan, gold, '#fff', lilac][i % 4]; g.fillRect(0, 0, 17, 10 * Math.cos(d * 10)); g.restore();
      }
      g.save(); g.translate(0, -y - 66 + (won ? 116 : 134) * title); g.rotate((rain ? .08 : -.045) * title);
      label(g, sign, 0, 0, won ? 71 : 78, draw ? '#fff' : won ? gold : lilac, 530, 15); g.restore();
      line(g, x, y - 33, w);
    });
  }
  return { CAST, castFor, mine, perso, setPose, intro, finale, play, enter };
})();
