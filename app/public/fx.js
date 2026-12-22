'use strict';

// Effets des jeux : particules encrées sur un calque, gros titres, secousses.
// Tout est en aplats, comme les dessins : rien ne s'estompe, les formes rétrécissent.
(() => {
  const INK = '#2a1b47';
  const TAU = Math.PI * 2;
  const EASE = 'cubic-bezier(.2, .7, .3, 1)';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 850px)');
  const layer = document.createElement('div');
  layer.id = 'fx';
  layer.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  layer.append(canvas);
  document.body.append(layer);
  const ctx = canvas.getContext('2d');

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const out = (t) => 1 - (1 - t) ** 3; // départ vif, arrivée douce

  // ---------- formes, dans un rayon de 1 ----------
  function polygon(n, inner, jitter = 0) {
    const p = new Path2D();
    for (let i = 0; i < 2 * n; i++) {
      const r = (i % 2 ? inner : 1) * (1 - jitter * ((i * 7) % 5) / 5);
      const a = (i * Math.PI) / n - Math.PI / 2;
      p.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    p.closePath();
    return p;
  }
  const disc = new Path2D();
  disc.arc(0, 0, 1, 0, TAU);
  const SHAPES = {
    disc,
    star: polygon(5, 0.5),
    burst: polygon(11, 0.6, 0.22),
    spark: new Path2D('M0-1Q.16-.16 1 0Q.16 .16 0 1Q-.16 .16-1 0Q-.16-.16 0-1Z'),
    heart: new Path2D('M0 .9C-1.3 0-1.1-.95-.48-.95C-.16-.95 0-.7 0-.52C0-.7 .16-.95 .48-.95C1.1-.95 1.3 0 0 .9Z'),
    drop: new Path2D('M0-1.2C.35-.5 .7-.1 .7 .35A.7 .7 0 0 1-.7 .35C-.7-.1-.35-.5 0-1.2Z'),
    shard: new Path2D('M-.9-.5L.7-.8L.4 .9Z'),
    paper: new Path2D('M-1-.62H1V.62H-1Z'),
  };

  // ---------- boucle : elle ne tourne que s'il y a quelque chose à dessiner ----------
  let parts = [];
  const tweens = new Set();
  let raf = 0;
  let last = 0;
  let ratio = 1;
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    for (const t of [...tweens]) t(now);
    const [w, h] = [layer.clientWidth, layer.clientHeight];
    ratio = Math.min(devicePixelRatio || 1, small.matches ? 1.5 : 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = ctx.lineCap = 'round';
    parts = parts.filter((p) => {
      p.age += dt;
      if (p.age < 0) return true;
      const t = p.age / p.life;
      if (t >= 1) return false;
      ctx.save();
      if (p.draw) p.draw(ctx, t, p);
      else particle(p, t, dt);
      ctx.restore();
      return true;
    });
    raf = parts.length || tweens.size ? requestAnimationFrame(frame) : 0;
  }
  function particle(p, t, dt) {
    const slow = Math.exp(-p.drag * dt);
    p.vx *= slow;
    p.vy = p.vy * slow + p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    const size = p.size * (1 + p.grow * out(t)) * Math.min(1, (1 - t) / p.end);
    if (size < 0.4) return;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(size * (p.flip ? Math.cos(p.age * p.flip) || 0.05 : 1), size);
    if (p.ink) {
      ctx.lineWidth = (2 * p.ink) / size;
      ctx.strokeStyle = INK;
      ctx.stroke(SHAPES[p.shape]);
    }
    ctx.fillStyle = p.color;
    ctx.fill(SHAPES[p.shape]);
  }
  function add(p) {
    if (calm.matches || parts.length > 700) return;
    parts.push({ vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, life: 0.8, size: 8, grow: 0, ink: 2, color: '#fff', shape: 'disc', end: 0.35, ...p, age: -(p.delay || 0) });
    wake();
  }
  const draw = (life, fn, delay = 0) => add({ life, draw: fn, delay });

  // ---------- recettes ----------
  const PARTY = ['#ff84c7', '#92f5ff', '#ffe579', '#99ff84', '#b9a0ff', '#ffffff'];
  function blast(x, y, { n = 14, speed = [120, 420], colors = PARTY, shapes = ['star'], size = [6, 13], life = [0.5, 0.95], angle = 0, spread = TAU, spin = 9, delay = 0, ...rest } = {}) {
    for (let i = Math.round(n * (small.matches ? 0.65 : 1)); i--; ) {
      const a = angle + rnd(-spread / 2, spread / 2);
      const v = rnd(...speed);
      add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 700, rot: rnd(0, TAU), vr: rnd(-spin, spin), shape: pick(shapes), color: pick(colors), size: rnd(...size), life: rnd(...life), delay, ...rest });
    }
  }
  function ring(x, y, { from = 6, to = 90, width = 12, color = '#ffffff', life = 0.45, delay = 0, flat = 1 } = {}) {
    draw(life, (c, t) => {
      const r = from + (to - from) * out(t);
      const w = Math.min(width * (1 - t), r * 0.7);
      c.translate(x, y);
      c.beginPath();
      c.ellipse(0, 0, r, r * flat, 0, 0, TAU);
      c.lineWidth = w + 4;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke();
    }, delay);
  }
  const smoke = (x, y, { n = 6, k = 1, colors = ['#fffaff', '#d9ccff'], ...rest } = {}) =>
    blast(x, y, { n, shapes: ['disc'], colors, size: [5 * k, 11 * k], speed: [30 * k, 130 * k], g: -60, drag: 3, grow: 0.7, life: [0.45, 0.9], end: 0.5, ...rest });

  // Explosion de BD : trois étoiles emboîtées, des éclats, de la fumée.
  function boom(x, y, r, { colors = ['#ff4f7b', '#ffb13d', '#fff3b8'], bits = 12, delay = 0 } = {}) {
    const turn = rnd(0, TAU);
    draw(0.46, (c, t) => {
      c.translate(x, y);
      const grow = out(clamp(t / 0.35)) * (t > 0.6 ? 1 - ((t - 0.6) / 0.4) ** 2 : 1);
      colors.forEach((color, i) => {
        c.save();
        c.rotate(turn + i * 0.5 + t * 0.5);
        const s = Math.max(0.01, r * grow * [1, 0.7, 0.4][i]);
        c.scale(s, s);
        if (!i) {
          c.lineWidth = 7 / s;
          c.strokeStyle = INK;
          c.stroke(SHAPES.burst);
        }
        c.fillStyle = color;
        c.fill(SHAPES.burst);
        c.restore();
      });
    }, delay);
    const k = r / 40;
    blast(x, y, { n: bits, shapes: ['shard', 'star'], colors, speed: [120 * k + 60, 330 * k + 90], size: [4 + k, 7 + 3 * k], delay });
    smoke(x, y, { n: bits / 2, k: 0.8 + k * 0.4, delay: delay + 0.12 });
    ring(x, y, { to: r * 1.8, width: 9, color: colors[1], delay });
  }
  // Colonne d'eau, puis des ronds dans l'eau.
  function splash(x, y, r) {
    draw(0.5, (c, t) => {
      const h = Math.sin(Math.PI * Math.min(1, t * 1.05)) * r * 2.3;
      c.translate(x, y);
      c.beginPath();
      c.moveTo(-r * 0.62, 0);
      c.quadraticCurveTo(-r * 0.7, -h * 0.5, -r * 0.42, -h * 0.72);
      c.quadraticCurveTo(-r * 0.25, -h * 0.45, 0, -h);
      c.quadraticCurveTo(r * 0.25, -h * 0.45, r * 0.42, -h * 0.72);
      c.quadraticCurveTo(r * 0.7, -h * 0.5, r * 0.62, 0);
      c.quadraticCurveTo(0, r * 0.3, -r * 0.62, 0);
      c.lineWidth = 5;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = '#e6fbff';
      c.fill();
    });
    blast(x, y, { n: 13, shapes: ['drop'], colors: ['#e6fbff', '#92f5ff', '#ffffff'], angle: -Math.PI / 2, spread: 1.5, speed: [140, 210 + r * 5], size: [3, 4 + r / 6], spin: 2, g: 900 });
    for (const [delay, k] of [[0, 1.3], [0.12, 2], [0.26, 2.7]]) ring(x, y, { to: r * k, width: 6, life: 0.7, delay });
  }
  function confetti(x, y, { n = 60, angle = -Math.PI / 2, spread = 0.9, speed = [560, 1750], delay = 0 } = {}) {
    blast(x, y, { n: n * 0.8, angle, spread, speed, shapes: ['paper'], size: [5, 10], life: [1.7, 3], drag: 1.3, g: 620, flip: 9, ink: 1.2, end: 0.12, delay });
    blast(x, y, { n: n * 0.2, angle, spread, speed, shapes: ['star', 'heart', 'spark'], size: [8, 14], life: [1.5, 2.6], drag: 1.3, g: 620, end: 0.15, delay });
  }
  // Éclair d'un point à un autre.
  function zap(ax, ay, bx, by, { color = '#ffe579', life = 0.42, width = 9 } = {}) {
    const n = Math.max(4, Math.round(Math.hypot(bx - ax, by - ay) / 34));
    const [nx, ny] = [(ay - by) / n, (bx - ax) / n];
    let shown = -1;
    let points = [];
    draw(life, (c, t) => {
      const step = Math.floor(t * 6);
      if (step !== shown) {
        shown = step;
        points = Array.from({ length: n + 1 }, (_, i) => {
          const j = i && i < n ? (i % 2 ? 1 : -1) * rnd(0.12, 0.62) : 0;
          return [ax + ((bx - ax) * i) / n + nx * j, ay + ((by - ay) * i) / n + ny * j];
        });
      }
      c.beginPath();
      for (const p of points) c.lineTo(...p);
      const w = width * (1 - t * 0.7);
      for (const [size, tone] of [[w + 7, INK], [w, color], [w * 0.35, '#ffffff']]) {
        c.lineWidth = size;
        c.strokeStyle = tone;
        c.stroke();
      }
    });
  }
  // Lignes de vitesse vers un point, limitées au cadre { x, y, w, h }.
  function rays({ x, y, w, h }, cx, cy, { life = 0.4, color = '#ffffff', hole = 0.3, n = 26 } = {}) {
    const far = Math.hypot(w, h);
    let shown = -1;
    let set = [];
    draw(life, (c, t) => {
      const step = Math.floor(t * life * 16);
      if (step !== shown) {
        shown = step;
        set = Array.from({ length: n }, (_, i) => [((i + rnd(-0.3, 0.3)) * TAU) / n, rnd(0.008, 0.035), rnd(0.8, 1.35)]);
      }
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.translate(cx, cy);
      c.beginPath();
      for (const [a, b, r] of set) {
        const from = Math.min(w, h) * hole * r * (0.7 + t);
        c.moveTo(from * Math.cos(a), from * Math.sin(a));
        c.lineTo(far * Math.cos(a - b), far * Math.sin(a - b));
        c.lineTo(far * Math.cos(a + b), far * Math.sin(a + b));
      }
      c.fillStyle = color;
      c.fill();
    });
  }
  // Obus en cloche : il grossit en montant, son ombre file tout droit.
  function shell(ax, ay, bx, by, ms) {
    const far = Math.hypot(bx - ax, by - ay);
    const height = 50 + far * 0.32;
    let puff = 0;
    add({ life: ms / 1000, flight: true, draw: (c, t) => {
      const at = (k) => [ax + (bx - ax) * k, ay + (by - ay) * k - height * 4 * k * (1 - k)];
      const [x, y] = at(t);
      const [px, py] = at(Math.max(0, t - 0.02));
      const s = 9 + 13 * 4 * t * (1 - t);
      c.fillStyle = '#2a1b4744';
      c.beginPath();
      c.ellipse(ax + (bx - ax) * t, ay + (by - ay) * t, s * 0.8, s * 0.4, 0, 0, TAU);
      c.fill();
      if (t > puff) {
        puff = t + 0.045;
        add({ x: px, y: py, size: s * 0.55, grow: 0.8, life: 0.45, color: pick(['#fffaff', '#ffd0ea', '#d9ccff']), end: 0.6, vx: rnd(-14, 14), vy: rnd(-14, 14) });
      }
      c.translate(x, y);
      c.rotate(Math.atan2(y - py, x - px));
      c.scale(s, s);
      const body = new Path2D('M-1-.55H.5Q1.5-.35 1.7 0Q1.5 .35 .5 .55H-1Z');
      const fins = new Path2D('M-.7-.5L-1.5-1.05V1.05L-.7 .5Z');
      c.lineWidth = 6 / s;
      c.strokeStyle = INK;
      c.stroke(fins);
      c.stroke(body);
      c.fillStyle = '#ffe579';
      c.fill(fins);
      c.fillStyle = '#ff84c7';
      c.fill(body);
      c.fillStyle = '#ffffff';
      c.fillRect(-0.55, -0.34, 1, 0.2);
    } });
  }

  // ---------- sur la page ----------
  function shake(node, force = 6, ms = 380) {
    if (!node || calm.matches) return;
    const steps = 9;
    const frames = Array.from({ length: steps }, (_, i) => {
      const k = force * (1 - i / (steps - 1)) ** 1.4;
      return { translate: `${rnd(-k, k)}px ${rnd(-k, k)}px`, rotate: `${rnd(-k, k) * 0.06}deg` };
    });
    node.animate([{ translate: '0 0', rotate: '0deg' }, ...frames.slice(0, -1), { translate: '0 0', rotate: '0deg' }], { duration: ms, easing: 'linear' });
  }
  // Gros titre qui s'écrase lettre par lettre. Deux rangées : le contour reste sous toutes les lettres.
  function title(text, x, y, { wide = 500, size = 92, color = '#ffe579', ms = 850, tilt = -5, cls = '' } = {}) {
    if (calm.matches) return;
    const box = document.createElement('div');
    box.className = `fx-title ${cls}`;
    box.style.cssText = `left:${x}px;top:${y}px;font-size:${Math.min(size, wide / (text.length * 0.76))}px;--c:${color};--tilt:${tilt}deg`;
    for (const name of ['ink', 'fill']) {
      const row = document.createElement('div');
      row.className = name;
      [...text].forEach((letter, i) => {
        const s = document.createElement('span');
        s.textContent = letter === ' ' ? '\u00a0' : letter;
        s.style.animationDelay = `${i * 22}ms`;
        row.append(s);
      });
      box.append(row);
    }
    layer.append(box);
    setTimeout(() => box.classList.add('out'), ms);
    setTimeout(() => box.remove(), ms + 240);
  }
  const pop = (text, x, y, color, size = 34) => title(text, x, y, { color, size, wide: 900, ms: 620, tilt: rnd(-9, 9), cls: 'pop' });
  // Panneau posé sur un cadre de la page.
  function board({ x, y, w, h }, className, ...kids) {
    const node = document.createElement('div');
    node.className = className;
    node.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    node.append(...kids);
    layer.append(node);
    return node;
  }
  // Copie d'un élément, détachée de sa case : elle peut voler partout.
  function lift(node) {
    const r = node.getBoundingClientRect();
    const copy = node.cloneNode(true);
    copy.classList.add('fx-lift');
    copy.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    layer.append(copy);
    return copy;
  }
  function fling(node, vx, vy, spin = 720) {
    tween(950, (t) => {
      const s = t * 0.95;
      node.style.transform = `translate(${vx * s}px, ${vy * s + 1150 * s * s}px) rotate(${spin * s}deg) scale(${1 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.6))})`;
    }).then(() => node.remove());
  }

  // ---------- temps ----------
  function tween(ms, fn) {
    return new Promise((ok) => {
      const start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / ms);
        fn(t);
        if (t < 1) return;
        tweens.delete(step);
        ok();
      };
      tweens.add(step);
      wake();
    });
  }
  const scenes = new Set();
  const never = new Promise(() => {});
  // Une scène se termine toute seule, d'un clic (skip) ou parce qu'on quitte la partie (clear).
  function scene() {
    const cuts = new Set();
    let state = 'live';
    let leave;
    const step = (start, still) => {
      if (state === 'dead') return never;
      if (state === 'fast') {
        still?.();
        return Promise.resolve();
      }
      return new Promise((ok) => {
        let stop;
        const end = () => {
          if (!cuts.delete(end)) return;
          stop?.();
          if (state !== 'dead') ok();
        };
        cuts.add(end);
        stop = start(end);
      });
    };
    const clean = new Set();
    const self = {
      get stopped() { return state !== 'live'; },
      defer(fn) { if (self.stopped) fn(); else clean.add(fn); },
      gone: new Promise((ok) => (leave = ok)),
      wait: (ms) => step((end) => {
        const id = setTimeout(end, ms);
        return () => clearTimeout(id);
      }),
      anim: (node, frames, opts = {}) => (node ? step((end) => {
        const a = node.animate(frames, { duration: 300, easing: EASE, ...opts });
        a.onfinish = end;
        const late = setTimeout(end, (opts.delay || 0) + (opts.duration || 300) + 400);
        return () => {
          clearTimeout(late);
          a.onfinish = null;
          a.finish();
        };
      }) : Promise.resolve()),
      tween: (ms, fn) => step((end) => {
        let on = true;
        const before = new Set(tweens);
        tween(ms, (t) => on && fn(t)).then(end);
        const mine = [...tweens].find((t) => !before.has(t));
        return () => {
          if (!tweens.has(mine)) return;
          fn(1);
          on = false;
          tweens.delete(mine);
        };
      }, () => fn(1)),
      cut(next) {
        if (state !== 'live') return;
        state = next;
        scenes.delete(self);
        for (const end of [...cuts]) end();
        for (const fn of clean) fn();
        clean.clear();
        leave();
      },
      end() {
        scenes.delete(self);
      },
    };
    scenes.add(self);
    return self;
  }
  function skip() {
    for (const node of layer.querySelectorAll('.fx-title')) node.remove();
    if (!scenes.size) return;
    parts = parts.filter((p) => !p.flight);
    for (const s of [...scenes]) s.cut('dead');
  }
  function clear() {
    for (const s of [...scenes]) s.cut('dead');
    scenes.clear();
    tweens.clear();
    parts = [];
    layer.replaceChildren(canvas);
    ctx.clearRect(0, 0, 1e4, 1e4);
  }
  // Un clic n'attend jamais la fin d'une animation.
  document.addEventListener('pointerdown', skip, true);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && skip());
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('sleep', document.hidden);
    if (document.hidden) skip();
  });
  calm.addEventListener('change', skip);
  window.addEventListener('resize', skip);
  window.addEventListener('scroll', skip);

  window.FX = {
    calm, PARTY, rnd, pick, clamp, out, add, draw, blast, ring, smoke, boom, splash, confetti, zap, rays, shell,
    shake, title, pop, board, lift, fling, tween, scene, skip, clear,
  };
})();
