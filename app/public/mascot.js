'use strict';

// Planches originales générées par design/casting.py et design/tika.py.
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touchOnly = matchMedia('(pointer: coarse) and (not (any-pointer: fine))');
  const version = new URL(document.currentScript.src).search;
  async function image(path) {
    const img = new Image();
    img.src = path + version;
    await img.decode();
    return img;
  }

  // Une seule requête d'image par personnage, y compris les gestes peu fréquents.
  let cursorSet, generation = 0, timer;
  async function selectCursor(manifest, index) {
    const { names, roles, size, density } = manifest;
    const name = names[index];
    const current = ++generation;
    clearTimeout(timer);
    document.onvisibilitychange = reduced.onchange = null;
    cursorSet = { name, roles };
    document.querySelectorAll('.companion').forEach((btn) => {
      btn.hidden = false;
      btn.style.setProperty('--portrait', `${-34 * index}px`);
      btn.title = `Compagnon : ${name}. Changer de personnage`;
      btn.setAttribute('aria-label', btn.title);
      btn.onclick = () => selectCursor(manifest, (index + 1) % names.length);
    });
    if (touchOnly.matches) {
      for (const role of Object.keys(roles)) root.style.removeProperty(`--cur-${role}`);
      return;
    }
    const sheet = await image(`/cursors/${name}.webp`).catch(() => null);
    if (!sheet || current !== generation) return;
    const tile = document.createElement('canvas');
    // Planche en double densité : nette sur écran Retina, réduite proprement ailleurs.
    const sharp = CSS.supports('cursor', 'image-set(url("a.png") 2x) 1 1, auto');
    const side = size * density;
    tile.width = tile.height = sharp ? side : size;
    const ctx = tile.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const tracks = Object.entries(roles).map(([role, { row, hx, hy, d }]) => {
      const fallback = { normal: 'auto', link: 'pointer' }[role] || role;
      const frames = d.map((delay, i) => {
        ctx.clearRect(0, 0, tile.width, tile.height);
        ctx.drawImage(sheet, i * side, row * side, side, side, 0, 0, tile.width, tile.height);
        const url = `url("${tile.toDataURL()}")`;
        return `${sharp ? `image-set(${url} ${density}x)` : url} ${hx} ${hy}, ${fallback}`;
      });
      return { variable: `--cur-${role}`, d, frames, i: 0, next: 0 };
    });
    // Horloge commune : pas de boucles par geste, ni de réveil en arrière-plan.
    function step() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = performance.now();
      let next = Infinity;
      for (const track of tracks) {
        if (now >= track.next || reduced.matches) {
          const i = reduced.matches ? 0 : track.i;
          root.style.setProperty(track.variable, track.frames[i]);
          track.next = now + track.d[i];
          track.i = (i + 1) % track.frames.length;
        }
        next = Math.min(next, track.next);
      }
      if (!reduced.matches) timer = setTimeout(step, Math.ceil(next - now));
    }
    document.onvisibilitychange = step;
    reduced.onchange = step;
    step();
  }

  fetch('/cursors/manifest.json' + version).then((r) => r.json()).then((manifest) => {
    const { names } = manifest;
    const pick = () => selectCursor(manifest, Math.floor(Math.random() * names.length));
    touchOnly.addEventListener('change', pick);
    pick();
  }).catch(() => {}); // curseurs natifs si le manifeste est inaccessible

  // Seul le sable est variable. Dans une ampoule en pointe, la surface suit le carré
  // de la hauteur : la racine garde un débit régulier.
  const BULB = 5.8;
  function sand(ctx, [x, y, angle], fraction) {
    const f = Math.min(1, Math.max(0, fraction));
    const level = BULB * Math.sqrt(f);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * Math.PI / 180);
    ctx.fillStyle = '#f7a03c';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-0.5, 0);
      ctx.bezierCurveTo(-0.9, side * 2.4, -4, side * 2.8, -4, side * BULB);
      ctx.lineTo(4, side * BULB);
      ctx.bezierCurveTo(4, side * 2.8, 0.9, side * 2.4, 0.5, 0);
      ctx.clip();
      if (side < 0) ctx.fillRect(-4, -level, 8, level);
      else ctx.fillRect(-4, level, 8, BULB - level);
      ctx.restore();
    }
    if (f > 0 && f < 1) ctx.fillRect(-0.2, 0, 0.4, level);
    ctx.restore();
  }

  let artwork;
  function createStage(canvas) {
    if (!artwork) artwork = Promise.all([image('/sprites/tika.webp'), fetch('/sprites/tika.json' + version).then((r) => r.json())]);
    let sheet, meta;
    artwork.then((pair) => { [sheet, meta] = pair; }).catch(() => {});
    const ctx = canvas.getContext('2d');
    const st = { x: 34, dir: 1, mode: 'idle', t: 0, phase: null, next: 0, trip: 0 };
    function enter(mode) {
      st.mode = mode;
      st.t = 0;
      if (mode === 'walk') st.next = 2200 + Math.random() * 2600;
    }
    function tick(dt, fraction, urgent, phase, celebrate) {
      if (!meta || !canvas.clientHeight) return;
      const { w, h, k, rows, anchor, foot } = meta;
      const width = Math.round(canvas.clientWidth * h / canvas.clientHeight);
      if (canvas.width !== width * k) {
        canvas.width = width * k;
        canvas.height = h * k;
      }
      if (phase !== st.phase) {
        st.phase = phase;
        st.trip = 3800 + Math.random() * 3200;
        enter('flip');
      }
      st.t += dt;
      const pose = rows[st.mode];
      const finished = st.t >= pose.ms * pose.glass.length;
      if (reduced.matches) {
        enter(celebrate ? 'cheer' : 'idle');
      } else if (celebrate || fraction <= 0) {
        if (st.mode !== 'cheer') enter('cheer');
      } else if (urgent) {
        if (st.mode !== 'panic') enter('panic');
      } else if (st.mode === 'panic' || st.mode === 'cheer') {
        enter('walk');
      } else if (st.mode === 'walk') {
        st.trip -= dt;
        if (st.trip <= 0 && width > 90) {
          if (st.x + 46 > width) st.dir = -1;
          if (st.x < 46) st.dir = 1;
          enter('trip');
        } else if (st.t > st.next) enter(Math.random() < 0.5 ? 'idle' : 'look');
      } else if (finished) {
        if (st.mode === 'trip') enter('pickup');
        else {
          if (st.mode === 'pickup') {
            st.x += st.dir * 16; // décalage entre les pieds de la première et de la dernière pose
            st.trip = 5200 + Math.random() * 6000;
          }
          enter('walk');
        }
      }
      if (st.mode === 'walk' || st.mode === 'panic') {
        st.x += st.dir * dt * (urgent ? 0.052 : 0.024);
        if (st.x >= width - anchor) st.dir = -1;
        if (st.x <= anchor) st.dir = 1;
      }
      if (celebrate || reduced.matches) st.x = width / 2;
      st.x = Math.min(width - anchor, Math.max(anchor, st.x));
      const { row, ms, glass } = rows[st.mode];
      const i = Math.floor(st.t / ms) % glass.length;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, width, h);
      ctx.save();
      ctx.translate(st.x, 0);
      ctx.scale(st.dir, 1);
      ctx.fillStyle = '#44306a55';
      ctx.beginPath();
      ctx.ellipse(st.mode === 'pickup' ? i * 2 : 0, foot, 13, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(-anchor, 0);
      ctx.drawImage(sheet, i * w * k, row * h * k, w * k, h * k, 0, 0, w, h);
      // Au départ le sable est en bas. La planche revient à 0° après le demi-tour.
      const upsideDown = st.mode === 'flip' && i < glass.length - 2;
      sand(ctx, glass[i], upsideDown ? 1 - fraction : fraction);
      ctx.restore();
    }
    return { tick, st };
  }

  window.Mascot = { get cursor() { return cursorSet; }, createStage };
})();
