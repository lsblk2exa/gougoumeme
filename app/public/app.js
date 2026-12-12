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
  if (res.status === 401 && !path.startsWith('/api/login')) showAuth();
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}

let me = null;

// ===================== AUTH =====================
$('#auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  $('#auth-error').textContent = '';
  try {
    await api('/api/login', { method: 'POST', body: { username: f.username.value.trim() } });
    f.reset();
    await boot();
  } catch (err) {
    $('#auth-error').textContent = err.message;
  }
});

$('#logout').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  showAuth();
});

function showAuth() {
  me = null;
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
  $('#auth-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  loadTemplates();
  if (!document.fonts.check('40px Anton')) document.fonts.load('40px Anton').then(draw);
}

// ===================== NAV =====================
let galleryMode = 'gallery';
function showView(v) {
  document.querySelectorAll('[data-nav]').forEach((x) => x.classList.toggle('active', x.dataset.nav === v));
  $('#create-panel').classList.toggle('hidden', v !== 'create');
  $('#templates-panel').classList.toggle('hidden', v !== 'templates');
  $('#gallery-panel').classList.toggle('hidden', v !== 'gallery' && v !== 'mine');
  if (v === 'templates') renderAllTemplates();
  if (v === 'gallery' || v === 'mine') {
    galleryMode = v;
    loadGallery(true);
  }
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.nav)));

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
let tplName = '';
let uploadedData = null;
let boxes = [];

const newBox = (text, y) => ({ text, x: 0.5, y, size: 0.09, color: '#ffffff', stroke: '#000000', upper: true });

function loadImage(src, name, uploaded) {
  const img = new Image();
  img.onload = () => {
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
  };
  img.onerror = () => alert("Impossible de charger l'image.");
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

function draw() {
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
    ctx.font = `${px}px Anton, Impact, 'Arial Black', sans-serif`;
    const text = b.upper ? b.text.toUpperCase() : b.text;
    const lines = text.trim() ? wrapLines(text, W * 0.94) : [];
    const lh = px * 1.12;
    const cx = b.x * W;
    const cy = b.y * H;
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
    const hh = Math.max(lines.length * lh, px) / 2;
    const hw = Math.max(maxw, px * 2) / 2;
    b._rect = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
  }
}

function renderBoxes() {
  const wrap = $('#boxes');
  wrap.replaceChildren();
  boxes.forEach((b, i) => {
    const ta = el('textarea', { value: b.text, placeholder: `Texte ${i + 1}`, rows: 2 });
    ta.addEventListener('input', () => {
      b.text = ta.value;
      draw();
    });
    const size = el('input', { type: 'range', min: 3, max: 25, step: 0.5, value: b.size * 100, title: 'Taille' });
    size.addEventListener('input', () => {
      b.size = size.value / 100;
      draw();
    });
    const color = el('input', { type: 'color', value: b.color, title: 'Couleur' });
    color.addEventListener('input', () => {
      b.color = color.value;
      draw();
    });
    const stroke = el('input', { type: 'color', value: b.stroke === 'none' ? '#000000' : b.stroke, title: 'Contour' });
    stroke.addEventListener('input', () => {
      b.stroke = stroke.value;
      draw();
    });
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
    wrap.append(el('div', { className: 'box' }, ta, el('div', { className: 'opts' }, size, color, stroke, upper, del)));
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
  for (let i = boxes.length - 1; i >= 0; i--) {
    const r = boxes[i]._rect;
    if (r && p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1) {
      drag = { b: boxes[i], dx: p.x - boxes[i].x * canvas.width, dy: p.y - boxes[i].y * canvas.height };
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('dragging');
      return;
    }
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const p = canvasPoint(e);
  drag.b.x = Math.min(1, Math.max(0, (p.x - drag.dx) / canvas.width));
  drag.b.y = Math.min(1, Math.max(0, (p.y - drag.dy) / canvas.height));
  draw();
});
const endDrag = () => {
  drag = null;
  canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// --- sauvegarde / téléchargement ---
$('#save').addEventListener('click', async () => {
  const btn = $('#save');
  const msg = $('#save-msg');
  btn.disabled = true;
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
        data: canvas.toDataURL('image/jpeg', 0.92),
        width: canvas.width,
        height: canvas.height,
      },
    });
    msg.textContent = `Meme #${r.id} sauvegardé dans la galerie.`;
  } catch (err) {
    msg.textContent = 'Erreur : ' + err.message;
  } finally {
    btn.disabled = false;
  }
});

$('#download').addEventListener('click', () => {
  const a = el('a', { href: canvas.toDataURL('image/jpeg', 0.92), download: `${tplName || 'meme'}.jpg` });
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

boot();
