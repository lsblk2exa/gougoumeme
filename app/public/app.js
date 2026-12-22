'use strict';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) e.append(k);
  return e;
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login' && path !== '/api/admin/login') showAuth();
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}

let me = null;

// ===================== AUTH =====================
$('#auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  $('#auth-error').textContent = '';
  $('#auth-form').setAttribute('aria-busy', 'true');
  try {
    await api('/api/login', { method: 'POST', body: { username: f.username.value.trim() } });
    f.reset();
    await boot();
  } catch (err) {
    $('#auth-error').textContent = err.message;
  } finally {
    $('#auth-form').removeAttribute('aria-busy');
  }
});

$('#logout').addEventListener('click', async () => {
  if (!notes.leave()) return;
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  showAuth();
});

function showAuth() {
  notes.reset();
  duel.reset();
  me = null;
  if (window.Watch) Watch.reset();
  if (ws) ws.close();
  $('#app-view').classList.add('hidden');
  $('#auth-view').classList.remove('hidden');
}

async function boot() {
  try {
    me = await api('/api/me');
  } catch {
    return showAuth();
  }
  $('#me').textContent = me.username;
  const adminUrl = document.body.dataset.admin === '1';
  $('#nav-admin').classList.toggle('hidden', !adminUrl);
  const params = new URLSearchParams(location.search);
  if (location.hash === '#notes') showView('notes');
  else if (adminUrl) showView('admin');
  else if (params.get('watch')) showView('watch');
  else if (params.get('room') || params.get('duel')) showView('play');
  else showView(HASH_VIEW[location.hash.slice(1)] || 'play');
  $('#auth-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  loadTemplates();
  connectGame();
  if (!document.fonts.check('40px Anton')) document.fonts.load('40px Anton').then(draw);
}

// ===================== NAV =====================
// Jeu / Memes (Galerie, Templates, Studio libre) / Watch2gether / Notes (+ Admin caché)
const notes = setupNotes();
const duel = setupDuel();
let galleryMode = 'gallery';
let lastMemesView = 'gallery';
const VIEW_TAB = { play: 'jeu', gallery: 'memes', templates: 'memes', create: 'memes', watch: 'watch', notes: 'notes', admin: 'admin' };
const VIEW_HASH = { play: 'jeu', gallery: 'galerie', templates: 'templates', create: 'studio', watch: 'watch', notes: 'notes' };
const HASH_VIEW = { jeu: 'play', galerie: 'gallery', memes: 'gallery', templates: 'templates', studio: 'create', watch: 'watch', notes: 'notes' };

// modifie un paramètre de l'URL sans toucher au reste (chemin, autres paramètres, #onglet)
function setUrlParam(key, value) {
  const u = new URL(location.href);
  if (value) u.searchParams.set(key, value);
  else u.searchParams.delete(key);
  history.replaceState(null, '', u.pathname + u.search + u.hash);
}

function showView(v) {
  if (v !== 'notes' && !notes.leave()) {
    history.replaceState(null, '', '#notes');
    return;
  }
  if (v === 'mine') {
    galleryMode = 'mine';
    v = 'gallery';
  }
  if (!VIEW_TAB[v]) v = 'play';
  const tab = VIEW_TAB[v];
  if (tab === 'memes') lastMemesView = v;
  document.querySelectorAll('.nav').forEach((x) => x.classList.toggle('active', x.dataset.tab === tab));
  document.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('active', x.dataset.view === v));
  $('#subnav').classList.toggle('hidden', tab !== 'memes');
  $('#play-panel').classList.toggle('hidden', v !== 'play');
  $('#create-panel').classList.toggle('hidden', v !== 'create');
  $('#templates-panel').classList.toggle('hidden', v !== 'templates');
  $('#gallery-panel').classList.toggle('hidden', v !== 'gallery');
  $('#admin-panel').classList.toggle('hidden', v !== 'admin');
  $('#watch-panel').classList.toggle('hidden', v !== 'watch');
  $('#notes-panel').classList.toggle('hidden', v !== 'notes');
  document.body.dataset.tab = tab;
  duel.seen();
  if (tab === 'jeu') duel.refresh();
  if (v === 'notes') notes.refresh();
  if (v === 'admin') openAdmin();
  if (v === 'templates') renderAllTemplates();
  if (v === 'gallery') {
    document.querySelectorAll('[data-gal]').forEach((b) => b.classList.toggle('active', b.dataset.gal === galleryMode));
    loadGallery(true);
  }
  if (window.Watch) v === 'watch' ? Watch.show() : Watch.hide();
  if (v === 'admin') history.replaceState(null, '', location.pathname + location.search);
  const h = VIEW_HASH[v];
  if (h && location.hash !== `#${h}`) history.replaceState(null, '', `${location.pathname}${location.search}#${h}`);
  window.scrollTo(0, 0);
}
document.querySelectorAll('.nav[data-tab]').forEach((b) =>
  b.addEventListener('click', () => {
    const t = b.dataset.tab;
    showView(t === 'jeu' ? 'play' : t === 'memes' ? lastMemesView : t);
  })
);
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));
document.querySelectorAll('[data-gal]').forEach((b) =>
  b.addEventListener('click', () => {
    galleryMode = b.dataset.gal;
    showView('gallery');
  })
);
window.addEventListener('hashchange', () => {
  const v = HASH_VIEW[location.hash.slice(1)];
  if (me && (v || !location.hash)) showView(v || 'play');
});

// ===================== TEMPLATES =====================
let templates = [];
async function loadTemplates() {
  try {
    templates = await api('/api/templates');
  } catch {
    templates = [];
  }
  renderTemplates();
  if (!$('#templates-panel').classList.contains('hidden')) renderAllTemplates();
}

function renderAllTemplates() {
  const q = $('#all-search').value.trim().toLowerCase();
  const grid = $('#all-grid');
  grid.replaceChildren();
  let n = 0;
  for (const t of templates) {
    if (q && !t.name.toLowerCase().includes(q)) continue;
    n++;
    const img = el('img', { src: t.url, alt: t.name, loading: 'lazy' });
    const label = el('div', { className: 'name', textContent: t.name });
    const card = el('div', { className: 'tcard', title: 'Utiliser ce template' }, img, label);
    card.dataset.title = t.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) + '.jpg';
    if (t.source === 'custom') card.append(el('span', { className: 'badge', textContent: 'perso' }));
    card.addEventListener('click', () => {
      showView('create');
      loadImage(t.url, t.name, null);
    });
    grid.append(card);
  }
  $('#all-count').textContent = `${n} template${n > 1 ? 's' : ''}`;
}
$('#all-search').addEventListener('input', renderAllTemplates);

function renderTemplates() {
  const q = $('#tpl-search').value.trim().toLowerCase();
  const grid = $('#tpl-grid');
  grid.replaceChildren();
  for (const t of templates) {
    if (q && !t.name.toLowerCase().includes(q)) continue;
    const img = el('img', { src: t.url, alt: t.name, title: t.name, loading: 'lazy' });
    const div = el('div', { className: 'tpl' }, img);
    if (t.source === 'custom') {
      div.append(el('span', { className: 'badge', textContent: 'perso' }));
      if (me && (me.is_admin || t.author === me.username)) {
        const del = el('button', { className: 'del', textContent: 'Suppr.', title: 'Supprimer ce template' });
        del.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!confirm(`Supprimer le template « ${t.name} » ?`)) return;
          await api(`/api/templates/${t.id}`, { method: 'DELETE' }).catch((err) => alert(err.message));
          loadTemplates();
        });
        div.append(del);
      }
    }
    div.addEventListener('click', () => {
      grid.querySelectorAll('.tpl.active').forEach((x) => x.classList.remove('active'));
      div.classList.add('active');
      loadImage(t.url, t.name, null);
    });
    grid.append(div);
  }
}
$('#tpl-search').addEventListener('input', renderTemplates);

$('#upload').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const raw = new Image();
    raw.onload = () => {
      // ré-encode en JPEG ≤ 1600 px pour rester léger
      const scale = Math.min(1, 1600 / Math.max(raw.naturalWidth, raw.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(raw.naturalWidth * scale);
      c.height = Math.round(raw.naturalHeight * scale);
      c.getContext('2d').drawImage(raw, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL('image/jpeg', 0.9);
      document.querySelectorAll('.tpl.active').forEach((x) => x.classList.remove('active'));
      loadImage(dataUrl, file.name.replace(/\.[^.]+$/, ''), dataUrl);
    };
    raw.onerror = () => alert("Impossible de lire cette image.");
    raw.src = reader.result;
  };
  reader.readAsDataURL(file);
});

// ===================== EDITOR =====================
const canvas = $('#canvas');
const ctx = canvas.getContext('2d');
let image = null;
let pendingImage = null;
let tplName = '';
let uploadedData = null;
let boxes = [];

const FONTS = [
  { id: 'Anton', label: 'Impact (classique)' },
  { id: 'Bangers', label: 'Bangers (BD)' },
  { id: 'Comic Neue', label: 'Comic' },
  { id: 'Permanent Marker', label: 'Marqueur' },
  { id: 'Oswald', label: 'Oswald' },
  { id: 'Lobster', label: 'Lobster' },
  { id: 'Rubik Mono One', label: 'Rubik Mono' },
  { id: 'Pixelify Sans', label: 'Pixel' },
  { id: 'Press Start 2P', label: 'Arcade' },
  { id: 'Creepster', label: 'Horreur' },
  { id: 'Arial', label: 'Arial' },
];
const newBox = (text, y) => ({ text, x: 0.5, y, size: 0.09, color: '#ffffff', stroke: '#000000', upper: true, font: 'Anton' });

function loadImage(src, name, uploaded, onReady) {
  const img = new Image();
  pendingImage = img;
  $('#canvas-wrap').setAttribute('aria-busy', 'true');
  img.onload = () => {
    if (pendingImage !== img) return;
    pendingImage = null;
    $('#canvas-wrap').removeAttribute('aria-busy');
    image = img;
    tplName = name;
    uploadedData = uploaded;
    const maxW = 1200;
    const scale = Math.min(1, maxW / img.naturalWidth);
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    if (!boxes.length) boxes = [newBox('', 0.1), newBox('', 0.9)];
    $('#canvas-empty').classList.add('hidden');
    canvas.classList.remove('hidden');
    $('#save').disabled = false;
    $('#download').disabled = false;
    $('#save-tpl').parentElement.classList.toggle('hidden', !uploaded);
    $('#save-msg').textContent = '';
    renderBoxes();
    draw();
    if (onReady) onReady();
  };
  img.onerror = () => {
    if (pendingImage !== img) return;
    pendingImage = null;
    $('#canvas-wrap').removeAttribute('aria-busy');
    alert("Impossible de charger l'image.");
  };
  img.src = src;
}

function wrapLines(text, maxWidth) {
  const out = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = words[0];
    for (const w of words.slice(1)) {
      if (ctx.measureText(line + ' ' + w).width <= maxWidth) line += ' ' + w;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

let activeBox = null;
const handleSize = () => Math.max(10, Math.round(canvas.width / 45));
function handlePoints(b) {
  const r = b._rect;
  const my = (r.y0 + r.y1) / 2;
  return [
    [r.x0, r.y0, 'nwse-resize'], [r.x1, r.y0, 'nesw-resize'], [r.x0, r.y1, 'nesw-resize'], [r.x1, r.y1, 'nwse-resize'],
    [r.x0, my, 'ew-resize'], [r.x1, my, 'ew-resize'],
  ];
}
function hitHandle(p) {
  const tol = handleSize() * 0.9;
  for (let i = boxes.length - 1; i >= 0; i--) {
    if (!boxes[i]._rect) continue;
    for (const [hx, hy, cur] of handlePoints(boxes[i])) {
      if (Math.abs(p.x - hx) <= tol && Math.abs(p.y - hy) <= tol) return { b: boxes[i], side: cur === 'ew-resize', cur };
    }
  }
  return null;
}
let caretOn = true;

function draw(guides = true) {
  if (!image) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(image, 0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const b of boxes) {
    const px = Math.max(10, Math.round(b.size * W));
    ctx.font = `${px}px "${b.font || 'Anton'}", Impact, 'Arial Black', sans-serif`;
    const text = b.upper ? b.text.toUpperCase() : b.text;
    const lines = text.trim() ? wrapLines(text, W * 0.94) : [];
    const lh = px * 1.12;
    // Sur une image panoramique, même deux lignes peuvent sortir du cadre.
    const hh = Math.max(1, lines.length) * lh / 2 + px * 0.15;
    const margin = Math.min(H / 2, hh + handleSize() / 2);
    const cx = b.x * W;
    const cy = Math.max(margin, Math.min(H - margin, b.y * H));
    const top = cy - (lines.length * lh) / 2;
    let maxw = 0;
    lines.forEach((l, i) => {
      const y = top + lh * (i + 0.5);
      maxw = Math.max(maxw, ctx.measureText(l).width);
      if (b.stroke !== 'none') {
        ctx.strokeStyle = b.stroke;
        ctx.lineWidth = Math.max(2, px / 7);
        ctx.strokeText(l, cx, y);
      }
      ctx.fillStyle = b.color;
      ctx.fillText(l, cx, y);
    });
    const hw = Math.max(maxw, W * 0.6) / 2 + px * 0.2;
    b._rect = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
    if (!guides) continue;
    // zone de texte visible dans l'éditeur (jamais dans l'image exportée)
    const active = b === activeBox;
    const lw = Math.max(2, Math.round(W / 300));
    ctx.save();
    ctx.lineWidth = lw;
    ctx.setLineDash([lw * 4, lw * 3]);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeRect(b._rect.x0, b._rect.y0, hw * 2, hh * 2);
    ctx.lineDashOffset = lw * 3.5;
    ctx.strokeStyle = active ? '#ff8fe0' : 'rgba(255,255,255,0.9)';
    ctx.strokeRect(b._rect.x0, b._rect.y0, hw * 2, hh * 2);
    ctx.restore();
    // poignées de redimensionnement (coins + côtés)
    const hs = handleSize();
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineWidth = Math.max(2, hs / 5);
    for (const [hx, hy] of handlePoints(b)) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = active ? '#ff8fe0' : '#6a5cf0';
      ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
      ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
    }
    ctx.restore();
    if (!lines.length) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = Math.max(2, px / 7);
      const ph = `TEXTE ${boxes.indexOf(b) + 1}`;
      ctx.strokeText(ph, cx, cy);
      ctx.fillText(ph, cx, cy);
      ctx.restore();
    }
    if (active && caretOn) {
      const last = lines.length ? lines[lines.length - 1] : '';
      const lastW = ctx.measureText(last).width;
      const cxr = lines.length ? cx + lastW / 2 + px * 0.08 : cx;
      const cyr = lines.length ? top + lh * (lines.length - 0.5) : cy;
      ctx.fillStyle = '#ff8fe0';
      ctx.fillRect(cxr, cyr - px * 0.45, Math.max(2, px / 12), px * 0.9);
    }
  }
}

// image finale sans les cadres
function exportImage(q) {
  draw(false);
  const url = canvas.toDataURL('image/jpeg', q);
  draw();
  return url;
}
setInterval(() => {
  if (!activeBox || !image) return;
  caretOn = !caretOn;
  draw();
}, 530);

// ---------- sélecteur de couleur maison (style du site) ----------
const PALETTE = [
  '#ffffff', '#000000', '#ff3e7f', '#ff8fe0', '#c8b4ff', '#6a5cf0', '#8ff0ff', '#7cff4f',
  '#fff35c', '#ffb547', '#ff5b3b', '#d1002f', '#3b2a73', '#1e88ff', '#00b894', '#8a8a99',
];
let openPop = null;
function closePop() {
  if (openPop) openPop.remove();
  openPop = null;
}
document.addEventListener('pointerdown', (e) => {
  if (openPop && !openPop.contains(e.target) && !e.target.closest('.cswatch, .fontbtn')) closePop();
});
document.addEventListener('keydown', (e) => e.key === 'Escape' && closePop());
// Le panneau peut s’ouvrir vers le haut, y compris au bas d’un petit écran.
function placePicker(btn, pop) {
  document.body.append(pop);
  const r = btn.getBoundingClientRect();
  const left = Math.min(innerWidth - pop.offsetWidth - 8, r.left + (r.width - pop.offsetWidth) / 2);
  const top = r.bottom + 8 + pop.offsetHeight <= innerHeight ? r.bottom + 8 : r.top - pop.offsetHeight - 8;
  pop.style.left = `${Math.max(8, left) + scrollX}px`;
  pop.style.top = `${Math.max(8, top) + scrollY}px`;
  openPop = pop;
}
function colorPicker(value, label, onChange) {
  const btn = el('button', { className: 'cswatch', type: 'button', title: `Couleur du ${label}` });
  const set = (v) => {
    value = v;
    btn.style.setProperty('--c', v);
  };
  set(value);
  btn.addEventListener('click', () => {
    if (openPop && openPop._owner === btn) return closePop();
    closePop();
    const pop = el('div', { className: 'cpop' });
    pop._owner = btn;
    pop.dataset.title = `couleur_${label}.exe`;
    const grid = el('div', { className: 'cgrid' });
    for (const c of PALETTE) {
      const s = el('button', { type: 'button', className: 'cchip' + (c === value ? ' on' : ''), title: c });
      s.style.setProperty('--c', c);
      s.addEventListener('click', () => {
        set(c);
        onChange(c);
        closePop();
      });
      grid.append(s);
    }
    const hex = el('input', { value, maxLength: 7, spellcheck: false, className: 'chex' });
    const prev = el('span', { className: 'cprev' });
    prev.style.setProperty('--c', value);
    hex.addEventListener('input', () => {
      const v = hex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        set(v.toLowerCase());
        prev.style.setProperty('--c', v);
        onChange(v.toLowerCase());
      }
    });
    pop.append(grid, el('div', { className: 'crow' }, prev, hex));
    placePicker(btn, pop);
  });
  return btn;
}

function fontPicker(b) {
  const label = () => FONTS.find((f) => f.id === b.font)?.label || b.font;
  const btn = el('button', { type: 'button', className: 'fontbtn cswatch-like', title: 'Police' });
  const refresh = () => {
    btn.textContent = `Police : ${label()}`;
    btn.style.fontFamily = `"${b.font}", sans-serif`;
  };
  refresh();
  btn.addEventListener('click', () => {
    if (openPop && openPop._owner === btn) return closePop();
    closePop();
    const pop = el('div', { className: 'cpop fpop' });
    pop._owner = btn;
    pop.dataset.title = 'police.exe';
    for (const f of FONTS) {
      const o = el('button', { type: 'button', className: 'fopt' + (f.id === b.font ? ' on' : ''), textContent: f.label });
      o.style.fontFamily = `"${f.id}", sans-serif`;
      o.addEventListener('click', () => {
        b.font = f.id;
        refresh();
        closePop();
        draw();
        document.fonts.load(`40px "${f.id}"`).then(() => draw());
      });
      pop.append(o);
    }
    placePicker(btn, pop);
  });
  return btn;
}

function renderBoxes() {
  const wrap = $('#boxes');
  wrap.replaceChildren();
  boxes.forEach((b, i) => {
    const ta = el('textarea', { value: b.text, placeholder: `Texte ${i + 1}`, rows: 2 });
    b._ta = ta;
    ta.addEventListener('input', () => {
      b.text = ta.value;
      caretOn = true;
      draw();
    });
    ta.addEventListener('focus', () => {
      activeBox = b;
      caretOn = true;
      draw();
    });
    ta.addEventListener('blur', () => {
      setTimeout(() => {
        if (activeBox === b && document.activeElement !== ta) {
          activeBox = null;
          draw();
        }
      }, 150);
    });
    const size = el('input', { type: 'range', min: 2, max: 30, step: 0.5, value: b.size * 100, title: 'Taille' });
    b._size = size;
    size.addEventListener('input', () => {
      b.size = size.value / 100;
      draw();
    });
    const color = colorPicker(b.color, 'texte', (v) => {
      b.color = v;
      draw();
    });
    const stroke = colorPicker(b.stroke === 'none' ? '#000000' : b.stroke, 'contour', (v) => {
      b.stroke = v;
      draw();
    });
    const font = fontPicker(b);
    const upper = el('button', { textContent: b.upper ? 'AA' : 'Aa', title: 'Majuscules' });
    upper.addEventListener('click', () => {
      b.upper = !b.upper;
      upper.textContent = b.upper ? 'AA' : 'Aa';
      draw();
    });
    const del = el('button', { textContent: 'Suppr.', title: 'Supprimer ce texte' });
    del.addEventListener('click', () => {
      boxes.splice(i, 1);
      renderBoxes();
      draw();
    });
    wrap.append(el('div', { className: 'box' }, ta, font, el('div', { className: 'opts' }, size, color, stroke, upper, del)));
  });
}

$('#add-box').addEventListener('click', () => {
  boxes.push(newBox('', 0.5));
  renderBoxes();
  draw();
  const tas = document.querySelectorAll('#boxes textarea');
  tas[tas.length - 1]?.focus();
});

// --- drag & drop des textes sur le canvas ---
let drag = null;
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * canvas.width) / r.width, y: ((e.clientY - r.top) * canvas.height) / r.height };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(e);
  const h = hitHandle(p);
  if (h) {
    const cx = h.b.x * canvas.width;
    const cy = (h.b._rect.y0 + h.b._rect.y1) / 2;
    const d = h.side ? Math.abs(p.x - cx) : Math.hypot(p.x - cx, p.y - cy);
    canvas.style.cursor = `var(--cur-${h.cur}, ${h.cur})`;
    drag = { mode: 'resize', b: h.b, side: h.side, cy, startSize: h.b.size, startD: Math.max(4, d), moved: true };
    activeBox = h.b;
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  for (let i = boxes.length - 1; i >= 0; i--) {
    const r = boxes[i]._rect;
    if (r && p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1) {
      drag = { b: boxes[i], dx: p.x - boxes[i].x * canvas.width, dy: p.y - (r.y0 + r.y1) / 2, sx: p.x, sy: p.y, moved: false };
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('dragging');
      return;
    }
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  if (!drag) {
    const h = hitHandle(p);
    const over = !h && boxes.some((b) => b._rect && p.x >= b._rect.x0 && p.x <= b._rect.x1 && p.y >= b._rect.y0 && p.y <= b._rect.y1);
    canvas.style.cursor = h ? `var(--cur-${h.cur}, ${h.cur})` : over ? 'var(--cur-grab, grab)' : '';
    return;
  }
  if (drag.mode === 'resize') {
    const cx = drag.b.x * canvas.width;
    const cy = drag.cy;
    const d = drag.side ? Math.abs(p.x - cx) : Math.hypot(p.x - cx, p.y - cy);
    drag.b.size = Math.min(0.3, Math.max(0.02, (drag.startSize * d) / drag.startD));
    if (drag.b._size) drag.b._size.value = drag.b.size * 100;
    draw();
    return;
  }
  if (Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 6) drag.moved = true;
  drag.b.x = Math.min(1, Math.max(0, (p.x - drag.dx) / canvas.width));
  drag.b.y = Math.min(1, Math.max(0, (p.y - drag.dy) / canvas.height));
  draw();
});
const endDrag = () => {
  // simple clic sur une zone = on écrit dedans
  if (drag && !drag.moved && drag.b._ta) {
    const ta = drag.b._ta;
    setTimeout(() => {
      ta.focus({ preventScroll: window.innerWidth > 900 });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, 0);
  }
  drag = null;
  canvas.style.cursor = '';
  canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// --- sauvegarde / téléchargement ---
$('#save').addEventListener('click', async () => {
  const btn = $('#save');
  const msg = $('#save-msg');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  msg.textContent = 'Sauvegarde…';
  try {
    if (uploadedData && $('#save-tpl').checked) {
      await api('/api/templates', {
        method: 'POST',
        body: { name: tplName, data: uploadedData, width: image.naturalWidth, height: image.naturalHeight },
      });
      uploadedData = null;
      $('#save-tpl').checked = false;
      $('#save-tpl').parentElement.classList.add('hidden');
      loadTemplates();
    }
    const r = await api('/api/memes', {
      method: 'POST',
      body: {
        title: $('#title').value.trim(),
        template_name: tplName,
        data: exportImage(0.92),
        width: canvas.width,
        height: canvas.height,
      },
    });
    msg.textContent = `Meme #${r.id} sauvegardé dans la galerie.`;
  } catch (err) {
    msg.textContent = 'Erreur : ' + err.message;
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
});

$('#download').addEventListener('click', () => {
  const a = el('a', { href: exportImage(0.92), download: `${tplName || 'meme'}.jpg` });
  a.click();
});

// ===================== GALERIE =====================
let lastId = null;
let galLoading = false;
async function loadGallery(reset) {
  if (galLoading) return;
  galLoading = true;
  if (reset) {
    lastId = null;
    $('#gallery').replaceChildren();
  }
  const params = new URLSearchParams();
  if (lastId) params.set('before', lastId);
  if (galleryMode === 'mine') params.set('mine', '1');
  const q = $('#gal-search').value.trim();
  if (q) params.set('q', q);
  try {
    const rows = await api('/api/memes?' + params);
    rows.forEach((m) => $('#gallery').append(card(m)));
    if (rows.length) lastId = rows[rows.length - 1].id;
    $('#more').classList.toggle('hidden', rows.length < 30);
    $('#gal-empty').classList.toggle('hidden', $('#gallery').children.length > 0);
  } catch (err) {
    alert(err.message);
  } finally {
    galLoading = false;
  }
}

function card(m) {
  const img = el('img', { src: `/m/${m.id}`, alt: m.title || m.template_name, loading: 'lazy' });
  if (m.width && m.height) {
    img.width = m.width;
    img.height = m.height;
    img.style.height = 'auto';
  }
  const date = new Date(m.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  const info = el(
    'div',
    { className: 'info' },
    el('div', { className: 't', textContent: m.title || m.template_name || `Meme #${m.id}` }),
    el('div', { className: 'a', textContent: `${m.author || '?'} · ${date}` })
  );
  const like = el('button', { className: 'like' + (m.liked ? ' on' : ''), textContent: `J'aime ${m.likes}` });
  like.addEventListener('click', async () => {
    const r = await api(`/api/memes/${m.id}/like`, { method: 'POST' });
    like.textContent = `J'aime ${r.likes}`;
    like.classList.toggle('on', r.liked);
  });
  const dl = el('a', { className: 'button', href: `/m/${m.id}?dl=1`, textContent: 'Télécharger' });
  const meta = el('div', { className: 'meta' }, info, like, dl);
  if (me && (me.is_admin || m.user_id === me.id)) {
    const del = el('button', { textContent: 'Supprimer' });
    del.addEventListener('click', async () => {
      if (!confirm('Supprimer ce meme ?')) return;
      await api(`/api/memes/${m.id}`, { method: 'DELETE' });
      c.remove();
    });
    meta.append(del);
  }
  img.addEventListener('click', () => {
    $('#lb-img').src = `/m/${m.id}`;
    $('#lb-info').textContent = `${m.title || m.template_name || ''} — ${m.author || '?'}`;
    $('#lb-dl').href = `/m/${m.id}?dl=1`;
    $('#lightbox').classList.remove('hidden');
  });
  const c = el('div', { className: 'card' }, img, meta);
  c.dataset.title = `meme_${m.id}.jpg`;
  return c;
}

$('#more').addEventListener('click', () => loadGallery(false));
let searchT;
$('#gal-search').addEventListener('input', () => {
  clearTimeout(searchT);
  searchT = setTimeout(() => loadGallery(true), 300);
});
$('#lb-close').addEventListener('click', () => $('#lightbox').classList.add('hidden'));
$('#lightbox').addEventListener('click', (e) => {
  if (e.target.id === 'lightbox') $('#lightbox').classList.add('hidden');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#lightbox').classList.add('hidden');
});


// ===================== JEU (salons) =====================
let ws = null;
let wsRetry = 0;
let room = null;
let myId = null;
let endAt = 0;
let myTpl = null;
let myRerolls = 0;
let submitted = false;
let myVote = null;
let lastMemeId = -1;
let lastRound = -1;

const SCORE_LABELS = ['Nul', 'Bof', 'Ok', 'Drôle', 'Légendaire'];

function connectGame() {
  if (ws && ws.readyState <= 1) return;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    if (wsRetry) notes.refresh();
    wsRetry = 0;
  };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'notes:changed') return notes.refresh(m.revision);
    // messages du Watch2gether (même connexion que le jeu)
    if (typeof m.t === 'string' && m.t.startsWith('w:')) return window.Watch && Watch.onMessage(m);
    if (m.t.startsWith('d:')) return duel.onMessage(m);
    onGameMessage(m);
  };
  ws.onclose = () => {
    if (!me) return;
    setTimeout(connectGame, Math.min(5000, 500 * 2 ** wsRetry++));
  };
}
const send = (msg) => ws && ws.readyState === 1 && ws.send(JSON.stringify(msg));
window.wsSend = send;

function onGameMessage(m) {
  if (m.t === 'hello') {
    myId = m.you;
    const want = m.room || sessionStorage.getItem('room') || new URLSearchParams(location.search).get('room');
    if (want) send({ t: 'join', code: want });
    else renderRoom(null);
    if (window.Watch) Watch.onHello();
  } else if (m.t === 'state') {
    myId = m.you;
    renderRoom(m.room);
  } else if (m.t === 'template') {
    myTpl = m.tpl;
    myRerolls = m.rerolls;
    submitted = false;
    image = null;
    boxes = [];
    loadImage(m.tpl.url, m.tpl.name, null, updateCreateBar);
    updateCreateBar();
  } else if (m.t === 'timeup') {
    submitMeme();
  } else if (m.t === 'submitted') {
    submitted = true;
    updateCreateBar();
  } else if (m.t === 'error') {
    $('#play-error').textContent = m.msg;
    if (/introuvable/.test(m.msg)) {
      sessionStorage.removeItem('room');
      setUrlParam('room', null);
      renderRoom(null);
    } else alert(m.msg);
  }
}

function showStep(id) {
  if (document.body.dataset.step !== id && document.body.dataset.tab === 'jeu') window.scrollTo(0, 0);
  document.body.dataset.step = id;
  document.querySelectorAll('.play-step').forEach((s) => s.classList.toggle('hidden', s.id !== id));
  // l'éditeur vit dans le jeu pendant la phase de création
  const inGame = id === 'play-create';
  document.body.classList.toggle('game-mode', inGame);
  const editor = document.querySelector('.editor');
  const controls = document.querySelector('.controls');
  const target = inGame ? $('#gc-slot') : $('#create-panel');
  if (editor.parentElement !== target) {
    if (inGame) {
      $('#gc-slot').prepend(editor);
      $('#gc-side').prepend(controls);
    } else target.append(editor, controls);
    if (!inGame) {
      boxes = [];
      image = null;
      pendingImage = null;
      $('#canvas-wrap').removeAttribute('aria-busy');
      $('#save').disabled = $('#download').disabled = true;
      canvas.classList.add('hidden');
      $('#canvas-empty').classList.remove('hidden');
      $('#boxes').replaceChildren();
    }
  }
}

// Vrai une seule fois par étape de la partie, et seulement si on la regarde.
let lastMoment = '';
function moment(r) {
  const key = `${r.code}:${r.phase}:${r.round}:${r.vote ? r.vote.index : ''}`;
  const fresh = key !== lastMoment;
  lastMoment = key;
  return fresh && !document.hidden && !FX.calm.matches && !$('#play-panel').classList.contains('hidden');
}
const middle = () => [innerWidth / 2, innerHeight / 2];

function renderRoom(r) {
  room = r;
  if (!r) {
    sessionStorage.removeItem('room');
    return showStep(duel.active() ? 'play-duel' : 'play-home');
  }
  sessionStorage.setItem('room', r.code);
  if (new URLSearchParams(location.search).get('room') !== r.code) setUrlParam('room', r.code);
  $('#play-error').textContent = '';
  if (r.remaining != null) trackPhase(r);
  if (r.remaining != null) endAt = Date.now() + r.remaining;
  else endAt = 0;
  // si on était ailleurs (studio, galerie), on revient sur le jeu quand une partie démarre
  if (r.phase !== 'lobby' && r.phase !== 'end' && $('#play-panel').classList.contains('hidden')) showView('play');

  const meP = r.players.find((p) => p.id === myId);
  const spectator = meP && !meP.playing && r.phase !== 'lobby';
  if (r.phase === 'lobby') renderLobby(r);
  else if ((r.phase === 'create' || r.phase === 'collect') && !spectator) renderCreate(r);
  else if (r.phase === 'create' || r.phase === 'collect') renderWaitSpectator(r);
  else if (r.phase === 'vote' || r.phase === 'reveal') renderVote(r);
  else renderResults(r);
}

// ---------- lobby ----------
function fillSelect(sel, values, current, fmt) {
  if (!sel.options.length) for (const v of values) sel.append(el('option', { value: v, textContent: fmt(v) }));
  sel.value = String(current);
}
function renderLobby(r) {
  showStep('play-lobby');
  lastRound = -1;
  $('#lobby-code').textContent = r.code;
  const isHost = r.hostId === myId;
  const ul = $('#lobby-players');
  ul.replaceChildren(
    ...r.players.map((p) =>
      el('li', { className: p.id === myId ? 'me' : '' }, el('span', { textContent: p.name }), p.id === r.hostId ? el('span', { className: 'badge', textContent: 'hôte' }) : '')
    )
  );
  fillSelect($('#set-rounds'), [1, 2, 3, 4, 5, 6, 8, 10], r.settings.rounds, (v) => `${v}`);
  fillSelect($('#set-time'), [30, 45, 60, 90, 120, 180], r.settings.time, (v) => `${v} s`);
  fillSelect($('#set-rerolls'), [0, 1, 2, 3, 5], r.settings.rerolls, (v) => `${v}`);
  for (const id of ['#set-rounds', '#set-time', '#set-rerolls']) $(id).disabled = !isHost;
  $('#room-start').classList.toggle('hidden', !isHost);
  $('#room-start').disabled = r.players.length < 2;
  $('#lobby-hint').textContent = isHost
    ? r.players.length < 2
      ? 'Envoie le code ou le lien à tes potes : il faut au moins 2 joueurs.'
      : 'Tout le monde est là ? Lance la partie.'
    : "En attente de l'hôte…";
}
for (const id of ['#set-rounds', '#set-time', '#set-rerolls'])
  $(id).addEventListener('change', () =>
    send({ t: 'settings', rounds: $('#set-rounds').value, time: $('#set-time').value, rerolls: $('#set-rerolls').value })
  );
$('#room-create').addEventListener('click', () => (duel.game() === 'memes' ? send({ t: 'create' }) : duel.create()));
$('#room-join').addEventListener('click', () => {
  const code = $('#room-code').value.trim().toUpperCase();
  // Le serveur dit à quel jeu appartient le code.
  if (code.length === 4) send({ t: 'd:find', code });
  else $('#play-error').textContent = 'Le code fait 4 lettres.';
});
$('#room-code').addEventListener('keydown', (e) => e.key === 'Enter' && $('#room-join').click());
$('#room-start').addEventListener('click', () => send({ t: 'start' }));
const leaveRoom = () => {
  send({ t: 'leave' });
  renderRoom(null);
  setUrlParam('room', null);
};
$('#room-leave').addEventListener('click', leaveRoom);
$('#room-quit').addEventListener('click', leaveRoom);
$('#room-again').addEventListener('click', () => send({ t: 'start' }));
$('#room-back').addEventListener('click', () => send({ t: 'lobby' }));
$('#copy-link').addEventListener('click', async () => {
  const link = `${location.origin}/?room=${room.code}`;
  try {
    await navigator.clipboard.writeText(link);
    $('#copy-link').textContent = 'Lien copié';
  } catch {
    prompt('Copie ce lien :', link);
  }
  setTimeout(() => ($('#copy-link').textContent = 'Copier le lien'), 2000);
});

// ---------- création ----------
function renderCreate(r) {
  showStep('play-create');
  if (r.round !== lastRound) {
    lastRound = r.round;
    submitted = false;
    if (moment(r)) {
      const [x, y] = middle();
      FX.rays({ x: 0, y: 0, w: innerWidth, h: innerHeight }, x, y, { life: 0.5 });
      FX.title(r.round === r.settings.rounds && r.round > 1 ? 'DERNIÈRE MANCHE !' : `MANCHE ${r.round} !`, x, y, { wide: innerWidth * 0.86, size: 130, ms: 900 });
      FX.blast(x, y, { n: 34, speed: [260, 820], size: [8, 16] });
    }
  }
  $('#gc-round').textContent = `Manche ${r.round}/${r.settings.rounds}`;
  updateCreateBar();
}
function updateCreateBar() {
  if (!room) return;
  $('#gc-tpl').textContent = myTpl ? myTpl.name : '';
  $('#gc-reroll').textContent = `Changer (${myRerolls})`;
  $('#gc-reroll').disabled = submitted || myRerolls <= 0 || room.phase !== 'create';
  $('#gc-submit').disabled = submitted || !image;
  const done = room.players.filter((p) => p.playing && p.submitted).length;
  const total = room.players.filter((p) => p.playing && p.connected).length;
  $('#gc-wait').classList.toggle('hidden', !submitted);
  $('#gc-wait').textContent = `Meme envoyé. En attente des autres (${done}/${total})…`;
  $('#gc-slot').classList.remove('hidden');
  $('#gc-slot').classList.toggle('submitted', submitted);
}
function submitMeme() {
  if (submitted || !image || !room) return;
  submitted = true;
  updateCreateBar();
  if (!FX.calm.matches) {
    FX.title('C’EST PARTI !', innerWidth / 2, innerHeight * 0.45, { wide: innerWidth * 0.8, size: 96, color: '#99ff84', ms: 600 });
    FX.confetti(innerWidth / 2, innerHeight, { n: 50 });
  }
  send({ t: 'submit', data: exportImage(0.85), width: canvas.width, height: canvas.height, template_name: tplName });
}
$('#gc-submit').addEventListener('click', submitMeme);
$('#gc-reroll').addEventListener('click', () => {
  if (myRerolls > 0 && !submitted) send({ t: 'reroll' });
});
function renderWaitSpectator(r) {
  showStep('play-create');
  $('#gc-round').textContent = `Manche ${r.round}/${r.settings.rounds}`;
  $('#gc-wait').classList.remove('hidden');
  $('#gc-wait').textContent = 'Partie en cours : tu joues à la prochaine manche.';
  $('#gc-slot').classList.add('hidden');
  $('#gc-reroll').disabled = true;
  $('#gc-submit').disabled = true;
}

// ---------- vote ----------
function renderVote(r) {
  showStep('play-vote');
  const v = r.vote;
  if (v.memeId !== lastMemeId) {
    lastMemeId = v.memeId;
    myVote = null;
    $('#gv-img').src = `/m/${v.memeId}`;
    if (!FX.calm.matches) $('#gv-img').animate([{ transform: 'scale(.3) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.06) rotate(2deg)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
  }
  $('#gv-round').textContent = `Manche ${r.round}/${r.settings.rounds}`;
  $('#gv-count').textContent = `Meme ${v.index + 1}/${v.total}`;
  const revealed = r.phase === 'reveal';
  const mine = v.mine;
  const reveal = $('#gv-reveal');
  reveal.classList.toggle('hidden', !revealed);
  if (revealed) reveal.textContent = `${v.authorName} · ${v.points} point${v.points > 1 ? 's' : ''}`;
  if (moment(r) && revealed) {
    // Plus le meme a plu, plus ça pète : la note moyenne va de 1 à 5.
    const love = Math.min(1, v.points / Math.max(1, v.voters * 5));
    const box = $('#gv-img').getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    FX.title(`+${v.points}`, x, y, { wide: box.width * 0.8, size: 110 + love * 70, color: love > 0.6 ? '#99ff84' : '#ffe579', ms: 1000 });
    FX.blast(x, y, { n: 14 + love * 50, speed: [180, 420 + love * 500], shapes: love > 0.6 ? ['heart', 'star'] : ['star'], size: [8, 15] });
    if (love > 0.6) FX.shake($('.vote-stage'), 9);
    if (love > 0.8) for (const [side, angle] of [[0, -1], [innerWidth, -Math.PI + 1]]) FX.confetti(side, innerHeight, { angle });
  }

  const btns = $('#gv-buttons');
  btns.replaceChildren();
  const meP = r.players.find((p) => p.id === myId);
  const canVote = !revealed && !mine && meP && meP.playing && myVote == null;
  if (!revealed) {
    SCORE_LABELS.forEach((label, i) => {
      const b = el('button', { className: 'vote-btn' + (myVote === i + 1 ? ' on' : ''), textContent: `${i + 1} · ${label}` });
      b.disabled = !canVote;
      b.addEventListener('click', () => {
        const box = b.getBoundingClientRect();
        FX.blast(box.left + box.width / 2, box.top, { n: 5 + i * 5, angle: -Math.PI / 2, spread: 1.8, speed: [160, 260 + i * 90], shapes: i > 2 ? ['heart', 'star'] : ['star'] });
        myVote = i + 1;
        send({ t: 'vote', index: v.index, score: i + 1 });
        renderVote(room);
      });
      btns.append(b);
    });
  }
  $('#gv-msg').textContent = revealed
    ? mine
      ? 'Ton meme !'
      : ''
    : mine
      ? `C'est ton meme, les autres votent (${v.votes}/${v.voters})…`
      : myVote
        ? `Vote enregistré (${v.votes}/${v.voters})`
        : `Note ce meme (${v.votes}/${v.voters} votes)`;
}

// ---------- résultats ----------
function renderResults(r) {
  showStep('play-results');
  const end = r.phase === 'end';
  const fresh = moment(r);
  $('#gr-title').textContent = end ? 'Fin de la partie' : `Résultats de la manche ${r.round}`;
  const sorted = [...r.players].sort((a, b) => b.score - a.score);
  $('#gr-scores').replaceChildren(...sorted.map((p) => el('li', { className: p.id === myId ? 'me' : '' }, el('span', { textContent: p.name }), el('b', { textContent: `${p.score} pts` }))));
  const podium = $('#gr-podium');
  if (fresh) for (const box of [podium, $('#gr-scores')]) {
    box.classList.add('fresh');
    setTimeout(() => box.classList.remove('fresh'), 1800);
  }
  podium.replaceChildren();
  podium.classList.toggle('hidden', !end);
  if (end) {
    sorted.slice(0, 3).forEach((p, i) =>
      podium.append(el('div', { className: `step step-${i + 1}` }, el('div', { className: 'pname', textContent: p.name }), el('div', { className: 'pscore', textContent: `${p.score} pts` }), Show.perso(Show.castFor(p.name, p.id === myId ? Show.mine() : ''), i ? 'pret' : 'joie', i ? '' : 'joie'), el('div', { className: 'pplace', textContent: `${i + 1}` })))
    );
    if (fresh) celebrate(sorted);
  }
  const list = end && r.best ? [{ ...r.best, best: true }] : r.results || [];
  $('#gr-memes').replaceChildren(
    ...list.map((e) =>
      (() => {
        const f = el('figure', { className: 'rmeme' }, el('img', { src: `/m/${e.memeId}`, alt: '' }), el('figcaption', { textContent: `${e.best ? 'Meme de la partie : ' : ''}${e.name} · ${e.points} pts` }));
        f.dataset.title = e.best ? 'meilleur_meme.jpg' : `meme_${e.memeId}.jpg`;
        return f;
      })()
    )
  );
  const isHost = r.hostId === myId;
  $('#gr-actions').classList.toggle('hidden', !end);
  $('#room-again').classList.toggle('hidden', !isHost);
  $('#room-back').classList.toggle('hidden', !isHost);
  $('#gr-next').textContent = end ? (isHost ? '' : "L'hôte peut relancer une partie.") : r.round >= r.settings.rounds ? 'Podium dans quelques secondes…' : 'Manche suivante dans quelques secondes…';
}

function celebrate([first, second]) {
  const tie = second && second.score === first.score;
  setTimeout(() => {
    if (room?.phase !== 'end' || document.body.dataset.tab !== 'jeu') return;
    FX.title(tie ? 'ÉGALITÉ !' : `${first.name.toUpperCase()} GAGNE !`, innerWidth / 2, innerHeight * 0.3, { wide: innerWidth * 0.88, size: 130, ms: 1700, cls: 'won' });
    for (const delay of [0, 0.7, 1.4]) {
      FX.confetti(0, innerHeight, { n: 80, angle: -1.05, delay });
      FX.confetti(innerWidth, innerHeight, { n: 80, angle: -Math.PI + 1.05, delay });
    }
  }, 1600);
}

// ---------- chrono + fille au sablier ----------
let phaseKey = '';
let phaseTotal = 1;
function trackPhase(r) {
  const key = `${r.code}:${r.phase}:${r.round}:${r.vote ? r.vote.index : ''}`;
  if (key !== phaseKey) {
    phaseKey = key;
    phaseTotal = Math.max(1, r.remaining || 1);
  }
}
const stages = new Map();
let lastFrame = performance.now();
function animGirls(now) {
  const dt = Math.min(100, now - lastFrame);
  lastFrame = now;
  const frac = endAt ? Math.max(0, endAt - Date.now()) / phaseTotal : 0;
  const urgent = !!endAt && endAt - Date.now() < 10000 && endAt > Date.now();
  for (const c of document.querySelectorAll('.girl-stage')) {
    if (!c.offsetParent) continue;
    if (!stages.has(c)) stages.set(c, Mascot.createStage(c));
    const celebrate = room?.phase === 'results' || room?.phase === 'end';
    stages.get(c).tick(dt, frac, urgent, phaseKey, celebrate);
  }
  requestAnimationFrame(animGirls);
}
requestAnimationFrame(animGirls);
setInterval(() => {
  if (!endAt) {
    $('#gc-timer').textContent = '';
    $('#gv-timer').textContent = '';
    return;
  }
  const s = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
  const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  if (s > 0 && s < 4 && $('#gc-timer').textContent !== txt && room?.phase === 'create' && !submitted && document.body.dataset.tab === 'jeu')
    FX.title(`${s}`, innerWidth / 2, innerHeight * 0.42, { size: 190, color: '#ff7fae', ms: 480, tilt: s % 2 ? 7 : -7 });
  $('#gc-timer').textContent = txt;
  $('#gv-timer').textContent = txt;
  for (const bar of document.querySelectorAll('.game-bar')) {
    bar.querySelector('.timer').classList.toggle('urgent', s <= 10);
    bar.style.setProperty('--time', `${Math.min(100, 100 * (endAt - Date.now()) / phaseTotal)}%`);
  }
}, 250);

// ===================== ADMIN =====================
const adminSel = new Set();
let adminLast = null;
function updateAdminBtn() {
  $('#admin-del').textContent = `Supprimer (${adminSel.size})`;
  $('#admin-del').disabled = adminSel.size === 0;
}
async function openAdmin() {
  me = await api('/api/me').catch(() => me);
  $('#admin-login').classList.toggle('hidden', !!me?.is_admin);
  $('#admin-main').classList.toggle('hidden', !me?.is_admin);
  if (me?.is_admin) loadAdmin(true);
  else setTimeout(() => $('#admin-pass').focus(), 0);
}
async function loadAdmin(reset) {
  if (reset) {
    adminLast = null;
    adminSel.clear();
    $('#admin-grid').replaceChildren();
    updateAdminBtn();
    api('/api/admin/stats')
      .then((s) => ($('#admin-stats').textContent = `${s.memes} memes · ${s.users} pseudos · ${(s.bytes / 1048576).toFixed(1)} Mo`))
      .catch(() => {});
  }
  const p = new URLSearchParams();
  if (adminLast) p.set('before', adminLast);
  const q = $('#admin-search').value.trim();
  if (q) p.set('q', q);
  const rows = await api('/api/memes?' + p);
  for (const m of rows) {
    const cb = el('input', { type: 'checkbox' });
    const tile = el(
      'label',
      { className: 'atile' },
      cb,
      el('img', { src: `/m/${m.id}`, alt: '', loading: 'lazy' }),
      el('span', { className: 'ainfo', textContent: `#${m.id} · ${m.author || '?'} · ${m.title || m.template_name || ''}` })
    );
    tile.dataset.title = `meme_${m.id}.jpg`;
    cb.addEventListener('change', () => {
      cb.checked ? adminSel.add(m.id) : adminSel.delete(m.id);
      tile.classList.toggle('sel', cb.checked);
      updateAdminBtn();
    });
    tile._id = m.id;
    $('#admin-grid').append(tile);
  }
  if (rows.length) adminLast = rows[rows.length - 1].id;
  $('#admin-more').classList.toggle('hidden', rows.length < 30);
}
$('#admin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#admin-error').textContent = '';
  try {
    await api('/api/admin/login', { method: 'POST', body: { password: $('#admin-pass').value } });
    $('#admin-pass').value = '';
    openAdmin();
  } catch (err) {
    $('#admin-error').textContent = err.message;
  }
});
$('#admin-out').addEventListener('click', async () => {
  await api('/api/admin/logout', { method: 'POST' }).catch(() => {});
  openAdmin();
});
$('#admin-more').addEventListener('click', () => loadAdmin(false));
let adminT;
$('#admin-search').addEventListener('input', () => {
  clearTimeout(adminT);
  adminT = setTimeout(() => loadAdmin(true), 300);
});
$('#admin-all').addEventListener('click', () => {
  const tiles = [...document.querySelectorAll('#admin-grid .atile')];
  const all = tiles.every((t) => adminSel.has(t._id));
  for (const t of tiles) {
    const cb = t.querySelector('input');
    cb.checked = !all;
    cb.dispatchEvent(new Event('change'));
  }
});
$('#admin-del').addEventListener('click', async () => {
  if (!adminSel.size || !confirm(`Supprimer définitivement ${adminSel.size} meme(s) ?`)) return;
  try {
    const r = await api('/api/admin/memes/delete', { method: 'POST', body: { ids: [...adminSel] } });
    alert(`${r.deleted} meme(s) supprimé(s).`);
    loadAdmin(true);
  } catch (err) {
    alert(err.message);
  }
});

boot();
