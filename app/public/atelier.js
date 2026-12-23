'use strict';
/* global Traits, FX */
// Les numéros travaillent en coordonnées locales. Une seule horloge, en secondes,
// y compris pour les traînées : on peut redessiner n'importe quelle image isolée.
const Atelier = (() => {
  const { clamp } = FX;
  const ink = '#2a1b47', pink = '#ff84c7', cyan = '#92f5ff', gold = '#ffe579', lilac = '#b9a0ff';
  // La même palette reste en main pendant le plan. Pas de lecture du DOM
  // par image, ni de nouvelle horloge si on éteint en pleine animation.
  const paint = {};
  function palette() {
    const style = getComputedStyle(document.documentElement);
    const keys = 'duo rival duoline rivalline victory defeat tie ray winfloor losefloor tiefloor leftwing rightwing ' +
      'square square-alt water port starboard cloudtop cloudbase swell surf foam inshore deep ' +
      'velvet fold silk satin pleat ribbon spotlight mystery gold cyan pink';
    for (const key of keys.split(' ')) paint[key] = style.getPropertyValue('--' + key).trim();
  }
  palette();
  window.addEventListener('gougou:theme', palette);
  const range = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (t, a, b) => { const p = range(t, a, b); return p * p * (3 - 2 * p); };
  const arc = (t, a, b) => { const p = range(t, a, b); return 4 * p * (1 - p); };
  const mix = (x, y, t) => x + (y - x) * t;
  const rect = (node) => {
    const { x, y, width: w, height: h } = node.getBoundingClientRect();
    return { x, y, w, h };
  };
  function frame() {
    const r = rect(document.querySelector('#duel-win'));
    const top = Math.max(r.y + 35, document.querySelector('.duel-bar').getBoundingClientRect().bottom + 2, 0);
    return { x: r.x + 4, y: top, w: r.w - 8, h: Math.max(0, Math.min(innerHeight, r.y + r.h - 4) - top) };
  }
  function film(scene, box, seconds, draw) {
    const host = box instanceof HTMLElement ? box : null;
    let { x, y, w, h } = host ? rect(host) : box;
    if (w < 1 || h < 1 || scene.stopped) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'shot';
    canvas.style.cssText = host ? 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'
      : `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const d = Math.min(devicePixelRatio, 2);
    canvas.width = Math.ceil(w * d);
    canvas.height = Math.ceil(h * d);
    (host || document.querySelector('#fx')).append(canvas);
    const g = canvas.getContext('2d');
    g.scale(canvas.width / w, canvas.height / h);
    g.lineJoin = g.lineCap = 'round';
    // Un modèle qui arrive peut redimensionner sa fenêtre en plein lever de rideau.
    if (host) {
      const observer = new ResizeObserver(() => {
        ({ w, h } = rect(host));
        if (w && h) g.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
      });
      observer.observe(host);
      scene.defer(() => observer.disconnect());
    }
    let id;
    const start = performance.now();
    return new Promise((resolve, reject) => {
      scene.defer(() => { cancelAnimationFrame(id); canvas.remove(); resolve(); });
      function tick(now) {
        if (scene.stopped) return;
        const t = Math.max(0, (now - start) / 1000);
        try {
          g.clearRect(0, 0, w, h);
          g.save();
          draw(g, Math.min(seconds, t), w, h);
          g.restore();
          if (t < seconds) id = requestAnimationFrame(tick);
          else { canvas.remove(); resolve(); }
        } catch (e) { reject(e); }
      }
      tick(start);
    });
  }

  // Les groupes SVG de design/theatre.py sont compilés une fois, pas à chaque pose.
  // Seuls les tissus et les bancs de nuages de theatre.py changent d’aplat.
  const fabrics = {
    bank: { '#fff8e6': 'cloudtop', '#ffc9e6': 'cloudbase' },
    velvet: { '#a887f7': 'velvet', '#7954ca': 'fold', '#d6c6ff': 'silk' },
    satin: { '#ff84c7': 'satin', '#c53978': 'pleat', '#ffbee4': 'ribbon' },
  };
  function compile(layers, colors) {
    return layers.map(([d, fill, width, stroke]) => {
      if (Array.isArray(fill)) {
        const m = new DOMMatrix();
        for (const [, op, args] of d.matchAll(/(\w+)\(([^)]+)\)/g)) m[op + 'Self'](...args.split(' ').map(Number));
        const group = compile(fill, colors);
        return (g) => { g.save(); g.transform(m.a, m.b, m.c, m.d, m.e, m.f); group.forEach((f) => f(g)); g.restore(); };
      }
      const p = new Path2D(typeof d === 'string' ? d : '');
      const tone = colors?.[fill];
      if (Array.isArray(d)) p.ellipse(...d, 0, 0, 2 * Math.PI);
      return (g) => {
        if (fill !== 'none') { g.fillStyle = tone ? paint[tone] : fill; g.fill(p); }
        if (width) { g.lineWidth = width; g.strokeStyle = stroke; g.stroke(p); }
      };
    });
  }
  const cache = new Map();
  function sprite(g, key, x = 0, y = 0, k = 1, angle = 0, set = Traits.props) {
    const layers = set[key];
    if (!layers || !k) return;
    if (!cache.has(layers)) cache.set(layers, compile(layers, fabrics[key]));
    g.save(); g.translate(x, y); g.rotate(angle); g.scale(k, k);
    for (const paint of cache.get(layers)) paint(g);
    g.restore();
  }
  function oval(g, x, y, w, h, color) {
    g.fillStyle = color; g.beginPath(); g.ellipse(x, y, Math.abs(w), Math.abs(h), 0, 0, Math.PI * 2); g.fill();
  }
  function poly(g, color, ...points) {
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.closePath(); g.fill();
  }
  function label(g, text, x, y, size, color, max, edge = 0) {
    g.font = `900 ${size}px "M PLUS Black", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (edge) {
      g.lineWidth = edge; g.strokeStyle = ink;
      g.strokeText(text, x, y + edge * .3, max); g.strokeText(text, x, y, max);
    }
    g.fillStyle = color; g.fillText(text, x, y, max);
  }

  // Pivot aux pieds. Les deux côtés s'articulent dans le même repère, vers l'extérieur.
  function actor(g, name, x, y, size, t, p = {}) {
    const art = Traits[name], cat = name === 'gougou';
    const { dir = 1, lean = 0, squash = 0, look = 0, up = 0, legs = 0, wave = 0,
      left = 0, right = 0, eyes = 'open', mouth = 'smile', tilt = 0, crown = 0 } = p;
    const bob = Math.sin(t * 6 + name.length) * 3, lag = wave + bob * .018;
    const part = (key, a, b, k, r) => sprite(g, key, a, b, k, r, art);
    function pivot(key, a, b, angle) {
      if (!art[key]) return;
      g.save(); g.translate(a, b); g.rotate(angle); part(key, -a, -b); g.restore();
    }
    function pair(fn) {
      for (const s of [1, -1]) {
        g.save(); if (s < 0) { g.translate(340, 0); g.scale(-1, 1); }
        fn(s); g.restore();
      }
    }
    g.save(); g.translate(x, y); g.scale(dir * size / 340, size / 340);
    g.rotate(lean); g.scale(1 + squash * .7, 1 - squash); g.translate(-170, cat ? -338 : -356);
    pair((s) => pivot('leg', cat ? 120 : 146, 305, legs * s + Math.abs(legs) * .32));
    pair((s) => pivot('braid', 88, 225, lag * s + .09));
    pivot('dress', 170, 254, lag * .29);
    g.save(); g.translate(170, 249 + bob); g.rotate(tilt - lean * .35); g.translate(-170, -249);
    pair((s) => {
      const tail = name === 'menthe';
      pivot('hair', tail ? 72 : 103, tail ? 137 : 103, lag * s * (tail ? 1.1 : -.85) + (tail ? .09 : -.05));
    });
    part('face');
    g.save(); g.translate(look * 12, up * 9);
    pivot(eyes, 170, 210, 0);
    sprite(g, mouth === 'open' ? 'laugh' : mouth, -look * 5, (cat ? 6 : 0) - up * 5);
    g.restore();
    pivot('fringe', 170, 148, lag * .045);
    pair((s) => pivot('lock', 84, 175, lag * s * .54 + .045));
    pivot('badge', 170, 110, lag * .2);
    if (crown) sprite(g, 'crown', 161, cat ? 98 : 43, crown, -.15 + lag * .4);
    g.restore();
    pair((s) => {
      const arm = s > 0 ? left : right;
      if (cat) part('paw', -12 - 15 * arm, 6 - 52 * arm);
      else {
        g.translate(124, 270); g.scale(-1 - arm * .62, 1);
        part('sleeve', 0, 0, 1, .53 - arm * 1.57);
      }
    });
    g.restore();
  }
  return { range, ease, mix, arc, rect, frame, film, sprite, actor, oval, poly, label, ink, pink, gold, cyan, lilac, paint };
})();
