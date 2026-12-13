'use strict';
// Mascottes pixel art (dessinées ici, pas d'images externes) :
// - un curseur "anime girl" tiré au hasard à chaque visite (+ variante au survol des boutons)
// - la même fille qui tient un sablier pour le chrono des parties
(() => {
  // ---------- sprites (1 caractère = 1 pixel) ----------
  const HEAD = [
    '....KKKKKKKK....',
    '..KKHHHHHHHHKK..',
    '.KHHHHHHHHHHHHK.',
    'KHHHhHHHHHHhHHHK',
    'KHHhSSHHHHSShHHK',
    'KHhSSSShhSSSShHK',
    'KHSSSSSSSSSSSSHK',
    'KHSEESSSSSSEESHK',
    'KHSEWSSSSSSEWSHK',
    'KHSEESSSSSSEESHK',
    'KHbSSSSSSSSSSbHK',
    'KHHSSSSMMSSSSHHK',
    '.KHHSSSSSSSSHHK.',
    '.KHHKKKKKKKKHHK.',
    '.KHK........KHK.',
    '..K..........K..',
  ];
  // yeux : ouverts / fermés (clin, contente) / paniqués
  const EYES = {
    open: null,
    happy: ['KHSSSSSSSSSSSSHK', 'KHSKESSSSSSEKSHK', 'KHSSSSSSSSSSSSHK'],
    blink: ['KHSSSSSSSSSSSSHK', 'KHSKKSSSSSSKKSHK', 'KHSSSSSSSSSSSSHK'],
    panic: ['KHSKKSSSSSSKKSHK', 'KHSKWSSSSSSKWSHK', 'KHSKKSSSSSSKKSHK'],
    right: ['KHSSEESSSSSSEEHK', 'KHSSEWSSSSSSEWHK', 'KHSSEESSSSSSEEHK'],
    left: ['KHEESSSSSSEESSHK', 'KHEWSSSSSSEWSSHK', 'KHEESSSSSSEESSHK'],
    angry: ['KHSKKSSSSSSKKSHK', 'KHSSEESSSSEESSHK', 'KHSSEESSSSEESSHK'],
    dizzy: ['KHSKSKSSSSKSKSHK', 'KHSSKSSSSSSKSSHK', 'KHSKSKSSSSKSKSHK'],
  };
  // accessoires : [dx, dy, lignes] relatifs à la tête
  const ACC = {
    cat: [
      [0, -3, ['.K............K.', '.KK..........KK.', '.KAK........KAK.', '.KAAK......KAAK.']],
    ],
    bow: [[9, -3, ['KK..KK', 'KAKKAK', 'KAAAAK', 'KAKKAK', 'KK..KK']]],
    flower: [[1, -2, ['.A.', 'AYA', '.A.']]],
    twintails: [
      [-3, 3, ['.KK', 'KHH', 'KHH', 'KHh', 'KHh', '.KH', '.KH', '..K']],
      [16, 3, ['KK.', 'HHK', 'HHK', 'hHK', 'hHK', 'HK.', 'HK.', 'K..']],
    ],
    bunny: [[2, -6, ['KK......KK', 'KAK....KAK', 'KAK....KAK', 'KAK....KAK', '.KK....KK.', '..K....K..']]],
    halo: [[3, -4, ['.YYYYYYYY.', 'Y........Y', '.YYYYYYYY.']]],
  };
  const PRESETS = [
    { name: 'sakura', H: '#ff9bd5', h: '#e46bb6', E: '#6a5cf0', A: '#ffffff', acc: ['cat'] },
    { name: 'miku', H: '#5ee6e0', h: '#2fb8b4', E: '#1e88ff', A: '#ff3e7f', acc: ['twintails', 'bow'] },
    { name: 'lilou', H: '#c8b4ff', h: '#9a83ee', E: '#ff3e7f', A: '#ff8fe0', acc: ['bunny'] },
    { name: 'kuro', H: '#2b2340', h: '#151022', E: '#d1002f', A: '#ff3e7f', acc: ['bow'] },
    { name: 'yuki', H: '#f4f4ff', h: '#c9c9e8', E: '#3aa0ff', A: '#fff35c', acc: ['halo'] },
    { name: 'kin', H: '#ffe066', h: '#e0b230', E: '#00b894', A: '#ff5b3b', acc: ['twintails', 'flower'] },
    { name: 'mint', H: '#9dffd0', h: '#4fd69c', E: '#6a5cf0', A: '#ffffff', acc: ['cat'] },
    { name: 'neko', H: '#ff8a5b', h: '#d9602f', E: '#7cff4f', A: '#ffd9c2', acc: ['cat', 'flower'] },
  ];
  const BASE = { K: '#2a1e4a', S: '#ffe4d6', b: '#ff9ec2', M: '#c2466b', W: '#ffffff', Y: '#fff35c', D: '#6a5cf0', d: '#4a3cc8', C: '#ffffff', F: '#9b5a2a', G: '#dff8ff', s: '#ffd36b' };

  const mainIdx = Math.floor(Math.random() * PRESETS.length);
  let preset = PRESETS[mainIdx];
  let pal = { ...BASE, ...preset };
  function withPreset(p, fn) {
    const sp = preset, sl = pal;
    preset = p;
    pal = { ...BASE, ...p };
    try { return fn(); } finally { preset = sp; pal = sl; }
  }

  function plot(ctx, x, y, rows, s) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = pal[row[i]];
        if (row[i] === '.' || !c) continue;
        ctx.fillStyle = c;
        ctx.fillRect((x + i) * s, (y + j) * s, s, s);
      }
    });
  }
  function head(eyes = 'open') {
    if (!EYES[eyes]) return HEAD;
    const h = HEAD.slice();
    h.splice(7, 3, ...EYES[eyes]);
    return h;
  }
  function drawGirl(ctx, x, y, s, eyes) {
    // accessoires derrière (couettes) puis tête puis accessoires devant
    for (const a of preset.acc) for (const [dx, dy, rows] of ACC[a]) if (a === 'twintails') plot(ctx, x + dx, y + dy, rows, s);
    plot(ctx, x, y, head(eyes), s);
    for (const a of preset.acc) for (const [dx, dy, rows] of ACC[a]) if (a !== 'twintails') plot(ctx, x + dx, y + dy, rows, s);
  }

  // ---------- curseurs ----------
  const ARROW = ['K......', 'KK.....', 'KWK....', 'KWWK...', 'KWWWK..', 'KWWWWK.', 'KWWKKK.', 'KKK....'];
  function cursorURL(eyes) {
    const c = document.createElement('canvas');
    const s = 2;
    c.width = c.height = 24 * s;
    const ctx = c.getContext('2d');
    drawGirl(ctx, 5, 7, s, eyes);
    plot(ctx, 0, 0, ARROW, s);
    return c.toDataURL('image/png');
  }
  const root = document.documentElement;
  root.style.setProperty('--cur', `url("${cursorURL('open')}") 0 0, auto`);
  root.style.setProperty('--cur-hover', `url("${cursorURL('happy')}") 0 0, pointer`);
  // curseur texte : barre en I + la fille qui écrit
  const IBEAM = ['KKKKKKK', 'KWWKWWK', 'KKKWKKK', '..KWK..', '..KWK..', '..KWK..', '..KWK..', '..KWK..', '..KWK..', 'KKKWKKK', 'KWWKWWK', 'KKKKKKK'];
  (() => {
    const c = document.createElement('canvas');
    const s = 2;
    c.width = c.height = 24 * s;
    const ctx = c.getContext('2d');
    drawGirl(ctx, 6, 8, s, 'right');
    plot(ctx, 0, 0, IBEAM, s);
    root.style.setProperty('--cur-text', `url("${c.toDataURL('image/png')}") 7 12, text`);
  })();

  // ---------- fille + sablier (chrono) ----------
  const BODY = [
    '....KKKKKKKK....',
    '...KDDCCCCDDK...',
    '..KDDDDCCDDDDK..',
    '.KDDDDDDDDDDDDK.',
    '.KDDDDDDDDDDDDK.',
    'KDDDDDDDDDDDDDDK',
    'KDDDDDDDDDDDDDDK',
    'KddDDDDDDDDDDddK',
    'KKKKKKKKKKKKKKKK',
    '....KSK..KSK....',
    '....KKK..KKK....',
  ];
  const BULB_TOP = [6, 6, 4, 2];
  const BULB_BOT = [2, 4, 6, 6];
  function drawHourglass(ctx, x, y, s, frac, tick, flip) {
    const put = (i, j, k) => {
      ctx.fillStyle = pal[k];
      ctx.fillRect((x + i) * s, (y + j) * s, s, s);
    };
    // cadre bois
    for (let i = 0; i < 10; i++) { put(i, 0, 'F'); put(i, 13, 'F'); }
    for (let j = 1; j < 13; j++) { put(0, j, 'F'); put(9, j, 'F'); }
    // verre
    const rows = [...BULB_TOP, 2, 2, ...BULB_BOT]; // 12 lignes
    const cells = rows.map((w, j) => {
      const x0 = 5 - w / 2;
      put(x0 - 1, j + 1, 'K');
      put(x0 + w, j + 1, 'K');
      const r = [];
      for (let i = 0; i < w; i++) { put(x0 + i, j + 1, 'G'); r.push([x0 + i, j + 1]); }
      return r;
    });
    const top = cells.slice(0, 4).reverse().flat(); // du bas vers le haut
    const bot = cells.slice(8).reverse().flat();
    const n = top.length;
    const left = Math.round(n * Math.max(0, Math.min(1, frac)));
    const topCells = flip ? bot : top;
    const botCells = flip ? top : bot;
    topCells.slice(0, left).forEach(([i, j]) => put(i, j, 's'));
    botCells.slice(0, n - left).forEach(([i, j]) => put(i, j, 's'));
    // filet de sable qui tombe
    if (left > 0 && left < n && !flip) put(5 - 1 + (tick % 2), 6 + (tick % 2), 's');
  }

  const W = 22;
  const H = 36;
  function drawTimer(canvas, frac, t, urgent) {
    const s = 3;
    if (canvas.width !== W * s) {
      canvas.width = W * s;
      canvas.height = H * s;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const tick = Math.floor(t / 250);
    const blink = !urgent && tick % 14 === 0;
    const bob = !urgent && tick % 4 < 2 ? 0 : 1;
    const shake = urgent ? (tick % 2 ? 1 : -1) : 0;
    const ox = 3 + shake;
    drawGirl(ctx, ox, 5 + bob, s, urgent ? 'panic' : blink ? 'blink' : frac <= 0 ? 'happy' : 'open');
    plot(ctx, ox, 21 + bob, BODY, s);
    drawHourglass(ctx, ox + 3, 20 + bob, s, frac, tick, frac <= 0 && tick % 8 < 4);
    // mains qui tiennent le sablier
    plot(ctx, ox + 2, 26 + bob, ['KS', 'KS'], s);
    plot(ctx, ox + 12, 26 + bob, ['SK', 'SK'], s);
  }


  // ---------- scène : elle se balade avec le sablier ----------
  const LEGS = {
    stand: ['....KSK..KSK....', '....KKK..KKK....'],
    a: ['...KSK....KSK...', '...KKK....KKK...'],
    b: ['.....KSKKSK.....', '.....KKKKKK.....'],
  };
  const SW = 24, SH = 40, FX = 12, FY = 33; // sprite + point des pieds
  const cache = new Map();
  function sprite(eyes, leg, carry, sand, flip, headDx) {
    const key = [eyes, leg, carry, sand, flip, headDx].join('|');
    if (cache.has(key)) return cache.get(key);
    if (cache.size > 300) cache.clear();
    const c = document.createElement('canvas');
    c.width = SW; c.height = SH;
    const ctx = c.getContext('2d');
    const body = BODY.slice(0, 9).concat(LEGS[leg]);
    plot(ctx, 4, 22, body, 1);
    drawGirl(ctx, 4 + headDx, 6, 1, eyes);
    if (carry) {
      drawHourglass(ctx, 7, 19, 1, sand, 0, flip);
      plot(ctx, 6, 25, ['KS', 'KS'], 1);
      plot(ctx, 16, 25, ['SK', 'SK'], 1);
    } else {
      plot(ctx, 3, 25, ['KS', 'KS'], 1);
      plot(ctx, 19, 25, ['SK', 'SK'], 1);
    }
    cache.set(key, c);
    return c;
  }
  function hourglassSprite(sand, flip) {
    const key = `hg|${sand}|${flip}`;
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas');
    c.width = 10; c.height = 14;
    drawHourglass(c.getContext('2d'), 0, 0, 1, sand, 0, flip);
    cache.set(key, c);
    return c;
  }

  function createStage(canvas) {
    const S = 3;
    const buf = document.createElement('canvas');
    const st = { x: 30, dir: 1, mode: 'walk', t: 0, next: 3000 + Math.random() * 4000, look: 'open', angle: 0, hg: null, walkT: 0 };
    function resize() {
      const w = Math.max(60, Math.floor(canvas.clientWidth / S));
      const h = 46;
      if (buf.width !== w) { buf.width = w; buf.height = h; canvas.width = w * S; canvas.height = h * S; }
    }
    function pick(m, dur) { st.mode = m; st.t = 0; st.dur = dur; }
    function tick(dt, frac, urgent) {
      resize();
      const W = buf.width, G = buf.height - 6; // sol
      const ctx = buf.getContext('2d');
      const done = frac <= 0;
      const sand = frac;
      st.t += dt;
      const speed = urgent ? 0.05 : 0.022; // px logiques / ms
      let eyes = urgent ? 'panic' : 'open';
      let leg = 'stand', headDx = 0;

      if (done && st.mode !== 'trip') { st.mode = 'done'; st.hg = null; st.angle = 0; }
      else if (!done && st.mode === 'done') pick('walk');
      if (st.mode === 'walk') {
        st.x += st.dir * speed * dt;
        st.walkT += dt;
        leg = Math.floor(st.walkT / (urgent ? 110 : 180)) % 2 ? 'a' : 'b';
        if (st.x > W - 14) { st.x = W - 14; st.dir = -1; }
        if (st.x < 14) { st.x = 14; st.dir = 1; }
        st.next -= dt;
        if (!urgent && Math.random() < dt / 5000) pick('look', 1800 + Math.random() * 1200);
        if (st.next <= 0) { st.next = (urgent ? 2500 : 5000) + Math.random() * 6000; pick('trip', 1500); st.hg = null; }
      } else if (st.mode === 'look') {
        const k = Math.floor(st.t / 500) % 4;
        const look = ['right', 'left', 'right', 'open'][k];
        eyes = st.dir > 0 ? look : look === 'left' ? 'right' : look === 'right' ? 'left' : look;
        headDx = eyes === 'right' ? 1 : eyes === 'left' ? -1 : 0;
        if (st.t > st.dur) pick('walk');
      } else if (st.mode === 'trip') {
        const t = st.t;
        if (!st.hg) st.hg = { x: st.x + st.dir * 6, y: G - 12, vx: st.dir * 0.03, vy: -0.06, ground: false };
        if (t < 260) st.angle = (t / 260) * 1.35;
        else if (t < 1000) st.angle = 1.35;
        else st.angle = 1.35 * (1 - Math.min(1, (t - 1000) / 400));
        eyes = t < 260 ? 'panic' : t < 1100 ? 'dizzy' : 'blink';
        if (t > 1500) { st.angle = 0; pick('fetch'); }
      } else if (st.mode === 'fetch') {
        // va ramasser le sablier
        const d = st.hg.x - st.x;
        st.dir = d >= 0 ? 1 : -1;
        st.x += st.dir * speed * 1.3 * dt;
        st.walkT += dt;
        leg = Math.floor(st.walkT / 150) % 2 ? 'a' : 'b';
        if (Math.abs(d) < 2 && st.hg.ground) { st.hg = null; pick('walk'); }
      } else if (st.mode === 'done') {
        eyes = 'happy';
        leg = 'stand';
      }
      // sablier qui vole puis tombe
      if (st.hg && !st.hg.ground) {
        st.hg.vy += 0.0004 * dt;
        st.hg.x += st.hg.vx * dt;
        st.hg.y += st.hg.vy * dt;
        st.hg.x = Math.max(6, Math.min(W - 6, st.hg.x));
        if (st.hg.y >= G - 14) { st.hg.y = G - 14; st.hg.ground = true; }
      }
      if (!urgent && st.mode === 'walk' && Math.floor(performance.now() / 250) % 14 === 0) eyes = 'blink';

      // dessin
      ctx.clearRect(0, 0, W, buf.height);
      // petite ombre sous ses pieds (pas de sol, elle se balade sur le site)
      ctx.fillStyle = 'rgba(55, 35, 95, 0.25)';
      ctx.fillRect(Math.round(st.x) - 6, G + 1, 12, 1);
      ctx.fillRect(Math.round(st.x) - 4, G + 2, 8, 1);
      const carry = !st.hg;
      const spr = sprite(eyes, leg, carry, Math.round(sand * 18) / 18, done && Math.floor(performance.now() / 1000) % 2 === 1, headDx);
      ctx.save();
      ctx.translate(Math.round(st.x), G);
      ctx.scale(st.dir, 1);
      ctx.rotate(st.angle);
      ctx.drawImage(spr, -FX, -FY);
      ctx.restore();
      if (st.hg) ctx.drawImage(hourglassSprite(Math.round(sand * 18) / 18, false), Math.round(st.hg.x - 5), Math.round(st.hg.y));
      if (st.mode === 'trip' && st.t > 260 && st.t < 1100) {
        // étoiles qui tournent
        const a = st.t / 120;
        ctx.fillStyle = '#fff35c';
        for (let k = 0; k < 3; k++) ctx.fillRect(Math.round(st.x + st.dir * 14 + Math.cos(a + k * 2.1) * 5), Math.round(G - 8 + Math.sin(a + k * 2.1) * 2), 2, 2);
      }
      const out = canvas.getContext('2d');
      out.imageSmoothingEnabled = false;
      out.clearRect(0, 0, canvas.width, canvas.height);
      out.drawImage(buf, 0, 0, canvas.width, canvas.height);
    }
    return { tick, st };
  }


  // ---------- la "presseuse" : surgit des bords quand tu es le dernier ----------
  const MSGS = ['Grouille !', 'On t\'attend...', 'Tic tac tic tac', 'Valide ton meme !', 'T\'es lent là', 'Allez allez allez', 'Ça vient ?', 'Plus que toi !!', 'Dépêche !!!', 'Le chrono tourne...'];
  function peekSprite() {
    const others = PRESETS.filter((_, i) => i !== mainIdx);
    const p = others[Math.floor(Math.random() * others.length)];
    return withPreset(p, () => {
      const c = document.createElement('canvas');
      c.width = 26; c.height = 30;
      const ctx = c.getContext('2d');
      plot(ctx, 5, 20, BODY.slice(0, 9), 1);
      drawGirl(ctx, 5, 6, 1, 'angry');
      // bras levés, poings serrés
      plot(ctx, 1, 14, ['KK', 'KSK', 'KSK', '.KS', '..K'], 1);
      plot(ctx, 22, 14, ['.KK', 'KSK', 'KSK', 'SK.', 'K..'], 1);
      // veine de colère
      plot(ctx, 17, 6, ['D.D', '.D.', 'D.D'], 1);
      return c.toDataURL('image/png');
    });
  }
  let peekTimer = null;
  let peekEls = null;
  function popOnce() {
    const [wrap, inner, img, bubble] = peekEls;
    img.src = peekSprite();
    const W = innerWidth, H = innerHeight;
    const edge = ['bottom', 'left', 'right', 'top', 'bottom'][Math.floor(Math.random() * 5)];
    const t = 0.2 + Math.random() * 0.6;
    let x, y, rot, bx, by;
    if (edge === 'bottom') { x = W * t; y = H; rot = 0; bx = x; by = H - 190; }
    if (edge === 'top') { x = W * t; y = 0; rot = 180; bx = x; by = 175; }
    if (edge === 'left') { x = 0; y = H * t; rot = 90; bx = 220; by = y; }
    if (edge === 'right') { x = W; y = H * t; rot = -90; bx = W - 220; by = y; }
    wrap.style.left = `${x}px`;
    wrap.style.top = `${y}px`;
    wrap.style.transform = `translate(-50%, -100%) rotate(${rot}deg)`;
    bubble.textContent = MSGS[Math.floor(Math.random() * MSGS.length)];
    bubble.style.left = `${Math.max(90, Math.min(W - 90, bx))}px`;
    bubble.style.top = `${Math.max(40, Math.min(H - 40, by))}px`;
    inner.classList.remove('in');
    bubble.classList.remove('in');
    void inner.offsetWidth;
    inner.classList.add('in');
    bubble.classList.add('in');
    setTimeout(() => { inner.classList.remove('in'); bubble.classList.remove('in'); }, 2100);
  }
  function setPressure(on) {
    if (on && !peekEls) {
      const wrap = document.createElement('div'); wrap.className = 'peek';
      const inner = document.createElement('div'); inner.className = 'peek-inner';
      const img = new Image(); img.alt = '';
      const bubble = document.createElement('div'); bubble.className = 'peek-bubble';
      inner.append(img); wrap.append(inner);
      document.body.append(wrap, bubble);
      peekEls = [wrap, inner, img, bubble];
    }
    if (on && !peekTimer) {
      popOnce();
      peekTimer = setInterval(popOnce, 2900);
    } else if (!on && peekTimer) {
      clearInterval(peekTimer);
      peekTimer = null;
      peekEls[1].classList.remove('in');
      peekEls[3].classList.remove('in');
    }
  }

  window.Mascot = { preset: preset.name, drawTimer, createStage, setPressure };
})();
