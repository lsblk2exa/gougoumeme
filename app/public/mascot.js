'use strict';
// Persos du site, à partir d'assets libres (crédits : /credits.html) :
// - curseurs anime girl tirés au hasard parmi les sets de /cursors (rw-designer.com),
//   animés image par image comme sous Windows ;
// - "Kotone Sasaki" (Kyuson, itch.io, usage libre) qui se balade avec le sablier.
(() => {
  const root = document.documentElement;
  const loadImg = (src) =>
    new Promise((ok) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ok(null);
      i.src = src;
    });

  // ---------- curseurs ----------
  const CURSOR_VARS = { normal: '--cur', link: '--cur-hover', text: '--cur-text' };
  const FALLBACK = { normal: 'auto', link: 'pointer', text: 'text' };
  let cursorSet = null;
  (async () => {
    let manifest;
    try {
      manifest = await (await fetch('/cursors/manifest.json')).json();
    } catch {
      return;
    }
    const names = Object.keys(manifest);
    const name = names[Math.floor(Math.random() * names.length)];
    const set = manifest[name];
    cursorSet = { name, ...set };
    for (const [role, v] of Object.entries(CURSOR_VARS)) {
      const r = set.roles[role];
      const urls = Array.from({ length: r.n }, (_, i) => `/cursors/${name}/${role}-${i}.png`);
      await Promise.all(urls.map(loadImg)); // précharge pour une animation fluide
      const css = (i) => `url("${urls[i]}") ${r.hx} ${r.hy}, ${FALLBACK[role]}`;
      root.style.setProperty(v, css(0));
      if (r.n > 1) {
        let i = 0;
        const step = () => {
          i = (i + 1) % r.n;
          root.style.setProperty(v, css(i));
          setTimeout(step, r.d[i] || 120);
        };
        setTimeout(step, r.d[0] || 120);
      }
    }
  })();

  // ---------- sablier (pixel art maison, le seul élément dessiné ici) ----------
  const PAL = { K: '#2a1e4a', F: '#9b5a2a', G: '#dff8ff', s: '#ffd36b' };
  const BULBS = [6, 6, 4, 2, 2, 2, 2, 4, 6, 6];
  function drawHourglass(ctx, x, y, frac, tick, flip) {
    const put = (i, j, k) => {
      ctx.fillStyle = PAL[k];
      ctx.fillRect(x + i, y + j, 1, 1);
    };
    for (let i = 0; i < 10; i++) { put(i, 0, 'F'); put(i, 11, 'F'); }
    for (let j = 1; j < 11; j++) { put(0, j, 'F'); put(9, j, 'F'); }
    const cells = BULBS.map((w, j) => {
      const x0 = 5 - w / 2;
      put(x0 - 1, j + 1, 'K');
      put(x0 + w, j + 1, 'K');
      const r = [];
      for (let i = 0; i < w; i++) { put(x0 + i, j + 1, 'G'); r.push([x0 + i, j + 1]); }
      return r;
    });
    const top = cells.slice(0, 4).reverse().flat();
    const bot = cells.slice(6).reverse().flat();
    const n = top.length;
    const left = Math.round(n * Math.max(0, Math.min(1, frac)));
    (flip ? bot : top).slice(0, left).forEach(([i, j]) => put(i, j, 's'));
    (flip ? top : bot).slice(0, n - left).forEach(([i, j]) => put(i, j, 's'));
    if (left > 0 && left < n && !flip) put(4 + (tick % 2), 5 + (tick % 2), 's');
  }

  // ---------- Kotone : se balade avec le sablier ----------
  const sprites = { walk: null, idle: null };
  loadImg('/sprites/kotone-walk.png').then((i) => (sprites.walk = i));
  loadImg('/sprites/kotone-idle.png').then((i) => (sprites.idle = i));
  const WALK = { w: 130, h: 130, n: 13, foot: 121 };
  const IDLE = { w: 130, h: 130, n: 12, foot: 121 };
  // sablier agrandi x2 sur un petit canvas
  const hgCanvas = document.createElement('canvas');
  hgCanvas.width = 10;
  hgCanvas.height = 12;
  function hourglass(ctx, x, y, frac, tick, flip) {
    const c = hgCanvas.getContext('2d');
    c.clearRect(0, 0, 10, 12);
    drawHourglass(c, 0, 0, frac, tick, flip);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hgCanvas, x, y, 17, 20);
  }

  function createStage(canvas) {
    const S = 1;
    const buf = document.createElement('canvas');
    const st = { x: 30, dir: 1, mode: 'walk', t: 0, next: 3000 + Math.random() * 4000, angle: 0, hg: null, walkT: 0, dur: 0 };
    function resize() {
      const w = Math.max(60, Math.floor(canvas.clientWidth / S));
      if (buf.width !== w) {
        buf.width = w;
        buf.height = 140;
        canvas.width = w * S;
        canvas.height = 140 * S;
      }
    }
    const pick = (m, dur = 0) => {
      st.mode = m;
      st.t = 0;
      st.dur = dur;
    };
    function frame(ctx, img, meta, i, x, y, dir, angle) {
      ctx.save();
      ctx.translate(Math.round(x), y);
      ctx.scale(dir, 1);
      ctx.rotate(angle);
      ctx.drawImage(img, i * meta.w, 0, meta.w, meta.h, -meta.w / 2, -meta.foot, meta.w, meta.h);
      ctx.restore();
    }
    function tick(dt, frac, urgent) {
      resize();
      if (!sprites.walk || !sprites.idle) return;
      const W = buf.width;
      const G = buf.height - 3;
      const ctx = buf.getContext('2d');
      const now = performance.now();
      const done = frac <= 0;
      st.t += dt;
      const speed = urgent ? 0.09 : 0.045;
      let pose = 'walk';
      let fi = 0;
      let dir = st.dir;
      let shake = 0;

      if (done && st.mode !== 'trip') {
        st.mode = 'done';
        st.hg = null;
        st.angle = 0;
      } else if (!done && st.mode === 'done') pick('walk');

      if (st.mode === 'walk') {
        st.x += st.dir * speed * dt;
        st.walkT += dt;
        fi = Math.floor(st.walkT / (urgent ? 50 : 85)) % WALK.n;
        if (st.x > W - 30) { st.x = W - 30; st.dir = -1; }
        if (st.x < 30) { st.x = 30; st.dir = 1; }
        st.next -= dt;
        if (!urgent && Math.random() < dt / 6000) pick('look', 2200 + Math.random() * 1200);
        if (st.next <= 0) {
          st.next = (urgent ? 2500 : 5000) + Math.random() * 6000;
          pick('trip', 1500);
          st.hg = null;
        }
        if (urgent) shake = Math.floor(now / 60) % 2 ? 1 : -1;
      } else if (st.mode === 'look') {
        // regarde de face, puis à gauche, à droite, et repart
        const k = Math.floor(st.t / 550) % 4;
        if (k === 0 || k === 3) { pose = 'idle'; fi = Math.floor(st.t / 110) % IDLE.n; }
        else { pose = 'walk'; fi = 0; dir = k === 1 ? -1 : 1; }
        if (st.t > st.dur) pick('walk');
      } else if (st.mode === 'trip') {
        const t = st.t;
        if (!st.hg) st.hg = { x: st.x + st.dir * 20, y: G - 70, vx: st.dir * 0.06, vy: -0.12, ground: false };
        st.angle = t < 260 ? (t / 260) * 1.45 : t < 1000 ? 1.45 : 1.45 * (1 - Math.min(1, (t - 1000) / 400));
        fi = 2;
        if (t > 1500) { st.angle = 0; pick('fetch'); }
      } else if (st.mode === 'fetch') {
        const dx = st.hg.x - st.x;
        st.dir = dir = dx >= 0 ? 1 : -1;
        st.x += st.dir * speed * 1.4 * dt;
        st.walkT += dt;
        fi = Math.floor(st.walkT / 60) % WALK.n;
        if (Math.abs(dx) < 4 && st.hg.ground) { st.hg = null; pick('walk'); }
      } else if (st.mode === 'done') {
        pose = 'idle';
        fi = Math.floor(now / 110) % IDLE.n;
      }
      if (st.hg && !st.hg.ground) {
        st.hg.vy += 0.0008 * dt;
        st.hg.x = Math.max(6, Math.min(W - 6, st.hg.x + st.hg.vx * dt));
        st.hg.y += st.hg.vy * dt;
        if (st.hg.y >= G - 24) { st.hg.y = G - 24; st.hg.ground = true; }
      }

      ctx.clearRect(0, 0, W, buf.height);
      // ombre
      ctx.fillStyle = 'rgba(55, 35, 95, 0.25)';
      ctx.beginPath();
      ctx.ellipse(Math.round(st.x), G + 1, 16, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      const x = st.x + shake;
      if (pose === 'idle') frame(ctx, sprites.idle, IDLE, fi, x, G, 1, 0);
      else frame(ctx, sprites.walk, WALK, fi, x, G, dir, st.angle * st.dir * dir);
      const tick = Math.floor(now / 250);
      const sand = Math.round(frac * 18) / 18;
      if (st.hg) hourglass(ctx, Math.round(st.hg.x - 10), Math.round(st.hg.y), sand, tick, false);
      else if (st.mode !== 'trip') {
        // tenu devant elle (de face : au centre)
        const hx = pose === 'idle' ? x - 10 : x + dir * 12 - 10;
        hourglass(ctx, Math.round(hx), G - 66, sand, tick, done && Math.floor(now / 1000) % 2 === 1);
      }
      if (st.mode === 'trip' && st.t > 260 && st.t < 1100) {
        const a = st.t / 120;
        ctx.fillStyle = '#fff35c';
        for (let k = 0; k < 3; k++)
          ctx.fillRect(Math.round(st.x + st.dir * 60 + Math.cos(a + k * 2.1) * 12), Math.round(G - 22 + Math.sin(a + k * 2.1) * 4), 4, 4);
      }
      const out = canvas.getContext('2d');
      out.clearRect(0, 0, canvas.width, canvas.height);
      out.drawImage(buf, 0, 0, canvas.width, canvas.height);
    }
    return { tick, st };
  }

  window.Mascot = {
    get cursor() {
      return cursorSet;
    },
    createStage,
  };
})();
