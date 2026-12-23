'use strict';
/* global Atelier, Horloge, FX */
// Coordonnées de la figurine : 700 unités en hauteur, sol à 652.
const Tika = (() => {
  const { arc, ease, range, mix, sprite, oval, ink } = Atelier;
  const { sin, cos, PI } = Math;
  const coat = '#8066da';
  const part = (g, key, x = 0, y = 0, k = 1, angle = 0) => sprite(g, key, x, y, k, angle, Horloge);
  function limb(g, x, y, a, b, color, bend) {
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + a) / 2 + bend, (y + b) / 2 + 17, a, b);
    g.lineWidth = 54; g.strokeStyle = ink; g.stroke();
    g.lineWidth = 32; g.strokeStyle = color; g.stroke();
  }
  // Coque, grains et montants partagent exactement le même pivot, même en vol.
  function glass(g, x, y, angle, fraction) {
    g.save(); g.translate(x, y); g.rotate(angle);
    part(g, 'glass');
    const p = 100 * FX.clamp(fraction), i = Math.min(99, Math.floor(p));
    const level = mix(Horloge.levels[i], Horloge.levels[i + 1], p - i);
    g.fillStyle = '#f59a31';
    for (const s of [-1, 1]) {
      g.save(); g.beginPath(); g.moveTo(-5, 0);
      g.bezierCurveTo(-9, 24 * s, -40, 28 * s, -40, 58 * s);
      g.lineTo(40, 58 * s); g.bezierCurveTo(40, 28 * s, 9, 24 * s, 5, 0); g.clip();
      if (s < 0) g.fillRect(-40, -level, 80, level);
      else g.fillRect(-40, level, 80, 58 - level);
      g.restore();
    }
    if (level && level < 58) g.fillRect(-3, -1, 6, level + 2);
    part(g, 'frame'); g.restore();
  }

  function draw(g, mode, t, fraction) {
    const panic = mode === 'panic', walk = panic || mode === 'walk', cheer = mode === 'cheer';
    const flip = mode === 'flip', trip = mode === 'trip', pickup = mode === 'pickup';
    const beat = t * 2 * PI / (panic ? .39 : .74);
    const stride = walk ? sin(beat) : 0, breath = sin(t * 4.7);
    const fall = trip ? ease(t, .12, .51) : pickup ? 1 - ease(t, .25, 1.04) : 0;
    const spring = cheer ? arc(t, .22, .82) : 0;
    const bend = trip ? arc(t, .48, .72) : pickup ? arc(t, .21, .5) : flip ? arc(t, 0, .23) + arc(t, .85, 1.1) : cheer ? arc(t, 0, .22) + arc(t, .82, 1.04) : 0;
    const reach = pickup ? ease(t, .16, .69) : 0;
    const look = mode === 'look' ? ease(t, .08, .32) - 2 * ease(t, .54, .82) + ease(t, 1.19, 1.55) : 0;
    const flight = flip ? arc(t, .2, .88) : 0;
    // Le corps avance jusqu'au verre pendant le ramassage, sans glisser sous ses pieds.
    const x = 65 * fall + 168 * reach, lift = 65 * spring;
    const y = 402 + 81 * fall + 27 * bend - lift - stride * stride * (panic ? 36 : 17) + 4 * breath;
    const lag = walk ? cos(beat) * .19 : .07 * breath + bend * .29 - flight * .2 - .24 * spring;
    const lean = .49 * fall + (panic ? .21 : .08 * stride) + .17 * look - .15 * flight + .06 * breath;
    const normalX = x + 157, normalY = y + 34;
    let gx = normalX + 21 * stride, gy = normalY + 9 * sin(t * 7), angle = stride * .17;
    if (flip) {
      gx += 118 * flight; gy -= 259 * flight;
      angle = PI * (ease(t, .2, .87) - 1) - .23 * arc(t, .04, .2) + .15 * arc(t, .87, 1.07);
    } else if (trip) {
      const p = range(t, .06, .7), bounce = arc(t, .7, .94);
      gx = mix(157, 371, p) + 12 * bounce;
      gy = mix(436, 562, p) - 288 * arc(p, 0, 1) - 41 * bounce;
      angle = 2 * PI * p + .34 * bounce;
    } else if (pickup) {
      const up = ease(t, .62, 1.08);
      gx = mix(371, normalX, up); gy = mix(562, normalY, up) - 31 * arc(t, .67, 1.03);
      angle = -.31 * arc(t, .54, 1.06);
    } else if (cheer) {
      gx += 33 * spring; gy -= 145 * spring; angle = .31 * spring;
    }
    const stare = trip && t > .12 && t < .55;
    const eyes = panic || stare ? 'wide' : fall > .7 && !reach ? 'cross' : cheer || (flip && t > .88) ? 'happy' : t > .96 && t < 1.08 ? 'shut' : 'open';
    const smile = panic || cheer || stare ? 'open' : fall ? 'sad' : 'smile';
    oval(g, x, 653, 137 - 35 * spring, 17, '#44306a55');
    if (trip || pickup) oval(g, gx, 653, 65 * fall, 10 * fall, '#44306a55');
    for (const s of [-1, 1]) {
      const strideX = stride * s * (panic ? 111 : 73);
      const bootX = x + s * (46 + 43 * fall + 25 * spring) + strideX;
      const step = walk ? Math.max(0, cos(beat) * s) : pickup ? arc(t, s < 0 ? .16 : .41, s < 0 ? .41 : .7) : 0;
      const bootY = 621 - step * (panic ? 85 : 46) - lift - (s > 0 ? 20 * spring : 0);
      limb(g, x + s * 31, y + 119, bootX, bootY - 38, s < 0 ? '#d9ccff' : '#fffaff', 19 * step);
      part(g, 'boot', bootX, bootY, 1, step * .4 + spring * s * .23);
    }
    part(g, 'scarf', x - 43, y + 31, panic ? 1.2 : 1, lag + (walk ? .24 : -.29));
    part(g, 'dress', x, y, 1, lag * .35);
    const ax = x - 98 - stride * 63 - 39 * spring - 36 * fall, ay = y + 86 - spring * 170 - fall * 84;
    limb(g, x - 46, y + 13, ax, ay, coat, -33);
    g.save(); g.translate(x + lean * 53, y + 9); g.rotate(lean * .64);
    part(g, 'pony', -119, -207, 1, lag + (walk ? .26 : 0) + .43 * fall);
    part(g, 'face');
    part(g, eyes, look * 15 + (walk || trip ? 8 : 0), 9 * fall - 14 * flight);
    part(g, 'mouth_' + smile, 6 * look, 2 * fall);
    part(g, 'fringe', 0, 3 * bend); part(g, 'locks', 0, 0, 1, lag * .08);
    part(g, 'clock', -128, -208, 1, -.21 + lag);
    g.restore();
    part(g, 'hand', ax, ay);
    // Le poignet lâche la poignée, la suit du regard, puis la retrouve à la réception.
    const loose = flip ? ease(t, .2, .34) - ease(t, .75, .88) : trip ? ease(t, .06, .17) : pickup ? 1 - ease(t, .43, .64) : 0;
    const hx = mix(gx - 57, x + 144, loose), hy = mix(gy + 12, y + (flip ? -51 : 23), loose);
    limb(g, x + 51, y + 25, hx, hy, coat, 19);
    glass(g, gx, gy, angle, fraction);
    part(g, 'hand', hx, hy);
    if (panic) for (let i = 0; i < 3; i++) {
      const u = (t * 2.6 + i / 3) % 1;
      part(g, 'drop', -163 - 126 * u, y - 116 - 81 * arc(u, 0, 1), .93 * (1 - u), .8);
    }
    if (spring || bend) for (const s of [-1, 1]) part(g, 'glint', x + s * (191 + 53 * spring), y - 195, spring || bend * .69, t * 3);
  }

  function watch(canvas, state) {
    const g = canvas.getContext('2d');
    let width, visible = false, raf, last, phase, mode, t, dir = 1, x = 318, walks = 0;
    function enter(action) { mode = action; t = 0; }
    function tick(now) {
      const dt = last ? Math.max(0, Math.min(.09, (now - last) / 1000)) : 0;
      last = now; t += dt;
      const { remaining, total, phase: key, celebrate } = state();
      if (key !== phase) {
        phase = key; walks = 0; enter('flip');
      }
      if (FX.calm.matches) enter(celebrate ? 'cheer' : 'idle');
      else if (width < 800) {
        if (mode === 'flip' || t >= 1.65) enter(mode === 'look' ? 'idle' : 'look');
      } else if (celebrate || !remaining) {
        if (mode !== 'cheer' || t >= 1.36) enter('cheer');
      } else if (mode === 'trip' && t >= 1) enter('pickup');
      else if (mode === 'pickup' && t >= 1.16) { x += dir * 168; enter('walk'); }
      else if (!['trip', 'pickup'].includes(mode)) {
        if (remaining < 10000 && mode !== 'panic') enter('panic');
        else if (mode === 'walk' && t >= 2.22) {
          const next = ['look', 'trip', 'idle'][walks++ % 3];
          // Laisser le temps de récupérer le sablier avant le sprint final.
          if (next === 'trip' && (width < 1040 || remaining < 12250)) enter('look');
          else {
            if (next === 'trip' && (dir === 1 ? width - x : x) < 510) dir *= -1;
            enter(next);
          }
        } else if ((mode === 'flip' && t >= 1.12) || (mode === 'look' && t >= 1.6) || (mode === 'idle' && t >= 1.46)) enter('walk');
      }
      if (width >= 800 && (mode === 'walk' || mode === 'panic')) {
        x += dt * dir * (mode === 'panic' ? 1000 : 379);
        if (x >= width - 318) dir = -1;
        if (x <= 318) dir = 1;
      }
      if (celebrate || FX.calm.matches || width < 800) x = width / 2;
      else x = Math.max(318, Math.min(width - 318, x));
      g.clearRect(0, 0, width, 700);
      g.save(); g.translate(x, 0); g.scale(dir, 1);
      draw(g, mode, t, remaining / total);
      g.restore();
      if (!FX.calm.matches) raf = requestAnimationFrame(tick);
    }
    // Seules les pistes effectivement dans la fenêtre reçoivent des images.
    function sync() {
      cancelAnimationFrame(raf); last = 0;
      if (visible && width && !document.hidden) tick(performance.now());
    }
    new ResizeObserver(([{ contentRect: b }]) => {
      width = b.height ? 700 * b.width / b.height : 0;
      const d = Math.min(2, devicePixelRatio);
      canvas.width = Math.round(b.width * d); canvas.height = Math.round(b.height * d);
      g.scale(canvas.height / 700, canvas.height / 700); g.lineCap = g.lineJoin = 'round';
      sync();
    }).observe(canvas);
    new IntersectionObserver((entries) => {
      visible = entries.at(-1).intersectionRatio > 0;
      sync();
    }, { threshold: .0001 }).observe(canvas);
    document.addEventListener('visibilitychange', sync);
    FX.calm.addEventListener('change', sync);
    return sync;
  }
  const credit = document.querySelector('.tika');
  if (credit) watch(credit, () => ({ phase: 'portrait', total: 24000, remaining: 15000 }));
  return { watch, draw };
})();
