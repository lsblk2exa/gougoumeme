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

  const preset = PRESETS[Math.floor(Math.random() * PRESETS.length)];
  const pal = { ...BASE, ...preset };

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

  window.Mascot = { preset: preset.name, drawTimer };
})();
