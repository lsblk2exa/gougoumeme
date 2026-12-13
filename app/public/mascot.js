'use strict';
// Persos du site, à partir d'assets libres (crédits : /credits.html) :
// - curseurs anime girl tirés au hasard parmi les sets de /cursors (rw-designer.com),
//   animés image par image comme sous Windows ;
// - "Magic Girl" pixel (CatOnKeyboard, CC-BY 4.0) qui se balade avec le sablier ;
// - "Michona" (Hordana, CC0) qui surgit des bords pour presser le dernier joueur.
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

  // ---------- Magic Girl : se balade avec le sablier ----------
  const sprites = { walk: null, idle: null };
  loadImg('/sprites/magic-walk.png').then((i) => (sprites.walk = i));
  loadImg('/sprites/magic-idle.png').then((i) => (sprites.idle = i));
  const WALK = { w: 29, h: 44, n: 6 };
  const IDLE = { w: 36, h: 44, n: 8 };

  function createStage(canvas) {
    const S = 3;
    const buf = document.createElement('canvas');
    const st = { x: 30, dir: 1, mode: 'walk', t: 0, next: 3000 + Math.random() * 4000, angle: 0, hg: null, walkT: 0, dur: 0 };
    function resize() {
      const w = Math.max(60, Math.floor(canvas.clientWidth / S));
      if (buf.width !== w) {
        buf.width = w;
        buf.height = 50;
        canvas.width = w * S;
        canvas.height = 50 * S;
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
      ctx.drawImage(img, i * meta.w, 0, meta.w, meta.h, -meta.w / 2, -meta.h, meta.w, meta.h);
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
      const speed = urgent ? 0.045 : 0.02;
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
        fi = Math.floor(st.walkT / (urgent ? 70 : 120)) % WALK.n;
        if (st.x > W - 16) { st.x = W - 16; st.dir = -1; }
        if (st.x < 16) { st.x = 16; st.dir = 1; }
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
        if (k === 0 || k === 3) { pose = 'idle'; fi = Math.floor(st.t / 140) % IDLE.n; }
        else { pose = 'walk'; fi = 0; dir = k === 1 ? -1 : 1; }
        if (st.t > st.dur) pick('walk');
      } else if (st.mode === 'trip') {
        const t = st.t;
        if (!st.hg) st.hg = { x: st.x + st.dir * 8, y: G - 30, vx: st.dir * 0.03, vy: -0.06, ground: false };
        st.angle = t < 260 ? (t / 260) * 1.4 : t < 1000 ? 1.4 : 1.4 * (1 - Math.min(1, (t - 1000) / 400));
        fi = 2;
        if (t > 1500) { st.angle = 0; pick('fetch'); }
      } else if (st.mode === 'fetch') {
        const dx = st.hg.x - st.x;
        st.dir = dir = dx >= 0 ? 1 : -1;
        st.x += st.dir * speed * 1.4 * dt;
        st.walkT += dt;
        fi = Math.floor(st.walkT / 90) % WALK.n;
        if (Math.abs(dx) < 2 && st.hg.ground) { st.hg = null; pick('walk'); }
      } else if (st.mode === 'done') {
        pose = 'idle';
        fi = Math.floor(now / 140) % IDLE.n;
      }
      if (st.hg && !st.hg.ground) {
        st.hg.vy += 0.0004 * dt;
        st.hg.x = Math.max(6, Math.min(W - 6, st.hg.x + st.hg.vx * dt));
        st.hg.y += st.hg.vy * dt;
        if (st.hg.y >= G - 12) { st.hg.y = G - 12; st.hg.ground = true; }
      }

      ctx.clearRect(0, 0, W, buf.height);
      // ombre
      ctx.fillStyle = 'rgba(55, 35, 95, 0.25)';
      ctx.fillRect(Math.round(st.x) - 8, G + 1, 16, 1);
      ctx.fillRect(Math.round(st.x) - 5, G + 2, 10, 1);
      const x = st.x + shake;
      if (pose === 'idle') frame(ctx, sprites.idle, IDLE, fi, x, G, 1, 0);
      else frame(ctx, sprites.walk, WALK, fi, x, G, dir, st.angle * st.dir * dir);
      const tick = Math.floor(now / 250);
      const sand = Math.round(frac * 18) / 18;
      if (st.hg) drawHourglass(ctx, Math.round(st.hg.x - 5), Math.round(st.hg.y), sand, tick, false);
      else if (st.mode !== 'trip') {
        // tenu devant elle (de face : au centre)
        const hx = pose === 'idle' ? x - 5 : x + dir * 6 - 5;
        drawHourglass(ctx, Math.round(hx), G - 24, sand, tick, done && Math.floor(now / 1000) % 2 === 1);
      }
      if (st.mode === 'trip' && st.t > 260 && st.t < 1100) {
        const a = st.t / 120;
        ctx.fillStyle = '#fff35c';
        for (let k = 0; k < 3; k++)
          ctx.fillRect(Math.round(st.x + st.dir * 20 + Math.cos(a + k * 2.1) * 6), Math.round(G - 8 + Math.sin(a + k * 2.1) * 2), 2, 2);
      }
      const out = canvas.getContext('2d');
      out.imageSmoothingEnabled = false;
      out.clearRect(0, 0, canvas.width, canvas.height);
      out.drawImage(buf, 0, 0, canvas.width, canvas.height);
    }
    return { tick, st };
  }

  // ---------- la presseuse : Michona surgit des bords ----------
  const MSGS = ['Grouille !', "On t'attend...", 'Tic tac tic tac', 'Valide ton meme !', "T'es lent là", 'Allez allez allez', 'Ça vient ?', 'Plus que toi !!', 'Dépêche !!!', 'Le chrono tourne...'];
  let peekTimer = null;
  let peekEls = null;
  function popOnce() {
    const [wrap, inner, bubble] = peekEls;
    const W = innerWidth;
    const H = innerHeight;
    const edge = ['bottom', 'left', 'right', 'top', 'bottom'][Math.floor(Math.random() * 5)];
    const t = 0.2 + Math.random() * 0.6;
    let x, y, rot, bx, by;
    if (edge === 'bottom') { x = W * t; y = H; rot = 0; bx = x; by = H - 200; }
    if (edge === 'top') { x = W * t; y = 0; rot = 180; bx = x; by = 185; }
    if (edge === 'left') { x = 0; y = H * t; rot = 90; bx = 230; by = y; }
    if (edge === 'right') { x = W; y = H * t; rot = -90; bx = W - 230; by = y; }
    wrap.style.left = `${x}px`;
    wrap.style.top = `${y}px`;
    wrap.style.transform = `translate(-50%, -100%) rotate(${rot}deg)`;
    inner.classList.toggle('flip', Math.random() < 0.5);
    bubble.textContent = MSGS[Math.floor(Math.random() * MSGS.length)];
    bubble.style.left = `${Math.max(90, Math.min(W - 90, bx))}px`;
    bubble.style.top = `${Math.max(40, Math.min(H - 40, by))}px`;
    inner.classList.remove('in');
    bubble.classList.remove('in');
    void inner.offsetWidth;
    inner.classList.add('in');
    bubble.classList.add('in');
    setTimeout(() => {
      inner.classList.remove('in');
      bubble.classList.remove('in');
    }, 2100);
  }
  function setPressure(on) {
    if (on && !peekEls) {
      const wrap = document.createElement('div');
      wrap.className = 'peek';
      const inner = document.createElement('div');
      inner.className = 'peek-inner';
      const sprite = document.createElement('div');
      sprite.className = 'peek-sprite';
      const bubble = document.createElement('div');
      bubble.className = 'peek-bubble';
      inner.append(sprite);
      wrap.append(inner);
      document.body.append(wrap, bubble);
      peekEls = [wrap, inner, bubble];
    }
    if (on && !peekTimer) {
      popOnce();
      peekTimer = setInterval(popOnce, 2900);
    } else if (!on && peekTimer) {
      clearInterval(peekTimer);
      peekTimer = null;
      peekEls[1].classList.remove('in');
      peekEls[2].classList.remove('in');
    }
  }

  window.Mascot = {
    get cursor() {
      return cursorSet;
    },
    createStage,
    setPressure,
  };
})();
