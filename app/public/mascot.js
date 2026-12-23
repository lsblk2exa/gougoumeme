'use strict';
// Un seul geste animé : celui du pointeur courant. Les autres restent au repos.
(() => {
  const root = document.documentElement;
  const version = new URL(document.currentScript.src).search;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse) and (not (any-pointer: fine))');
  const fallback = { normal: 'auto', link: 'pointer' };
  const tracks = new Map();
  let cursor, target, active, timer, start;
  window.Mascot = { get cursor() { return cursor; } };

  function step() {
    if (!active) return;
    if (!target?.isConnected) return follow(null);
    // Une image lente ne doit pas décaler les poses suivantes.
    let t = (performance.now() - start) % active.period;
    let i = 0;
    while (t >= active.d[i]) t -= active.d[i++];
    active.show(i);
    timer = setTimeout(step, Math.ceil(active.d[i] - t));
  }
  function update() {
    const live = target?.isConnected && !document.hidden && !calm.matches && tracks.size;
    const next = live && tracks.get(getComputedStyle(target).cursor.split(',').pop().trim());
    if (active === next) return;
    clearTimeout(timer);
    if (active) active.show(0);
    active = next;
    start = performance.now();
    step();
  }
  // Un chargement peut commencer et finir sous un pointeur immobile. Ne suivre
  // que les éléments survolés, jamais les variables que nous animons sur html.
  const changes = new MutationObserver(update);
  function follow(node) {
    changes.disconnect();
    target = node;
    for (let el = node; el && el !== root; el = el.parentElement) {
      const attributeFilter = ['aria-busy', 'disabled', 'class'];
      if (el.id === 'canvas') attributeFilter.push('style'); // poignées de l'éditeur
      changes.observe(el, { attributeFilter });
    }
    update();
  }
  document.addEventListener('pointerover', (e) => follow(e.target));
  document.addEventListener('pointerleave', () => follow(null));
  for (const event of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(event, update);
  document.addEventListener('visibilitychange', update);
  calm.addEventListener('change', update);

  async function select(manifest, index) {
    const { names, roles, size, density } = manifest;
    const name = names[index], choice = { name, roles };
    cursor = choice;
    tracks.clear(); update();
    for (const role of Object.keys(roles)) root.style.removeProperty(`--cur-${role}`);
    for (const btn of document.querySelectorAll('.companion')) {
      btn.hidden = false;
      btn.style.setProperty('--portrait', `${-34 * index}px`);
      btn.title = `Compagnon : ${name}. Changer de personnage`;
      btn.setAttribute('aria-label', btn.title);
      btn.onclick = () => select(manifest, (index + 1) % names.length);
    }
    if (touch.matches) return;
    const sheet = new Image();
    sheet.src = `/cursors/${name}.webp` + version;
    try { await sheet.decode(); } catch { return; }
    if (choice !== cursor) return;
    const sharp = CSS.supports('cursor', 'image-set(url("a.png") 2x) 1 1, auto');
    const tile = document.createElement('canvas'), side = size * density;
    tile.width = tile.height = sharp ? side : size;
    const g = tile.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    for (const [role, { row, hx, hy, d }] of Object.entries(roles)) {
      const key = fallback[role] || role, saved = [];
      const show = (i) => {
        if (!saved[i]) {
          g.clearRect(0, 0, tile.width, tile.height);
          g.drawImage(sheet, i * side, row * side, side, side, 0, 0, tile.width, tile.height);
          const url = `url("${tile.toDataURL()}")`;
          saved[i] = `${sharp ? `image-set(${url} ${density}x)` : url} ${hx} ${hy}, ${key}`;
        }
        root.style.setProperty(`--cur-${role}`, saved[i]);
      };
      show(0);
      tracks.set(key, { d, show, period: d.reduce((a, b) => a + b) });
    }
    follow([...document.querySelectorAll(':hover')].at(-1));
  }
  fetch('/cursors/manifest.json' + version).then((r) => r.json()).then((manifest) => {
    const { names } = manifest;
    touch.addEventListener('change', () => select(manifest, names.indexOf(cursor.name)));
    select(manifest, Math.floor(Math.random() * names.length));
  }).catch(() => {}); // curseur natif hors connexion
})();
