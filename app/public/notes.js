'use strict';

function setupNotes() {
  const version = new URL(document.currentScript.src).search;
  const win = $('#notes-window');
  const reader = $('#notes-reader');
  const paper = $('#notes-content');
  const empty = $('#notes-empty');
  const message = $('#notes-message');
  const toc = $('#notes-toc');
  const toggle = $('#notes-toggle');
  let parser, purify, page, editor;
  let request = 0;

  // Ne charger les deux modules locaux qu'à la première ouverture de Notes.
  async function loadMarkdown() {
    if (parser) return;
    const [{ Marked }, { default: DOMPurify }] = await Promise.all([
      import('/vendor/marked.js' + version), import('/vendor/purify.js' + version),
    ]);
    parser = new Marked({ gfm: true, renderer: { html: () => '' } });
    purify = DOMPurify;
  }

  // Même chemin pour l'aperçu et la lecture. Aucun HTML brut, même pour l'admin.
  function render(target, markdown) {
    const fragment = purify.sanitize(parser.parse(markdown), {
      RETURN_DOM_FRAGMENT: true,
      ALLOWED_TAGS: ['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'del',
        'blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'a', 'img', 'input', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
      ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'start', 'align', 'checked', 'disabled', 'type'],
      ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
    });
    for (const node of fragment.querySelectorAll('a, img')) {
      const image = node.tagName === 'IMG';
      const src = node.getAttribute(image ? 'src' : 'href');
      let url;
      try { if (src) url = new URL(src, location.href); } catch { /* URL invalide */ }
      const valid = url && (image ? url.protocol === 'https:' || url.origin === location.origin && url.protocol === 'http:'
        : ['https:', 'http:', 'mailto:'].includes(url.protocol));
      if (!valid) node.replaceWith(image ? node.alt : node.textContent);
      else if (image) {
        node.loading = 'lazy';
        node.referrerPolicy = 'no-referrer';
      } else if (url.origin !== location.origin) {
        node.target = '_blank';
        node.rel = 'noopener noreferrer';
      }
    }
    for (const box of fragment.querySelectorAll('input')) {
      box.type = 'checkbox';
      box.disabled = true;
    }
    // Les grandes tables défilent sans déplacer la feuille entière.
    for (const table of fragment.querySelectorAll('table')) {
      const wrap = el('div', { className: 'notes-table' });
      table.replaceWith(wrap);
      wrap.append(table);
    }
    target.replaceChildren(fragment);
  }

  toggle.onclick = () => toggle.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') !== 'true');
  function outline() {
    toggle.setAttribute('aria-expanded', 'false');
    toc.replaceChildren();
    for (const heading of paper.querySelectorAll('h1,h2,h3')) {
      if (!heading.textContent.trim()) continue;
      const button = el('button', { textContent: heading.textContent });
      button.onclick = () => {
        toggle.setAttribute('aria-expanded', 'false');
        paper.scrollTop += heading.getBoundingClientRect().top - paper.getBoundingClientRect().top - 20;
        paper.focus({ preventScroll: true });
      };
      toc.append(button);
    }
    reader.classList.toggle('no-toc', !toc.childElementCount);
  }

  function show(data) {
    render(paper, data.markdown);
    page = data;
    message.hidden = true;
    const blank = !data.markdown.trim();
    reader.hidden = blank;
    empty.hidden = !blank;
    const date = $('#notes-date');
    if (data.updated_at) {
      date.dateTime = data.updated_at;
      date.textContent = 'Modifié le ' + new Date(data.updated_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    }
    outline();
    $('#notes-edit')?.remove();
    if (data.canEdit) {
      const button = el('button', { id: 'notes-edit', className: 'primary', onclick: edit },
        el('i', { className: 'icon notebook' }), blank ? 'Écrire une note' : 'Modifier');
      (blank ? empty : $('.notes-guide')).append(button);
    }
  }

  async function refresh(revision) {
    if (!me || document.body.dataset.tab !== 'notes' || editor) return;
    if (page && revision != null && revision <= page.revision) return;
    const id = ++request;
    try {
      const [data] = await Promise.all([api('/api/notes'), loadMarkdown()]);
      if (id === request) show(data);
    } catch {
      if (id !== request) return;
      message.hidden = false;
      message.replaceChildren('Chargement impossible. ', el('button', { onclick: () => refresh() }, 'Réessayer'));
    }
  }

  function dirty() {
    return editor && (editor.busy || $('#notes-source').value !== page.markdown);
  }
  function warn(e) {
    if (!dirty()) return;
    e.preventDefault();
    e.returnValue = true;
  }
  function reset() {
    request++;
    window.removeEventListener('beforeunload', warn);
    editor?.remove();
    editor = page = null;
    $('#notes-edit')?.remove();
    paper.replaceChildren();
    toc.replaceChildren();
    empty.hidden = reader.hidden = true;
    message.textContent = 'Chargement…';
    message.hidden = false;
  }
  function leave() {
    if (document.body.dataset.tab !== 'notes') return true;
    if (dirty() && !confirm('Quitter sans enregistrer ?')) return false;
    reset();
    return true;
  }

  function edit() {
    request++;
    empty.hidden = reader.hidden = true;
    const form = $('#notes-editor').content.firstElementChild.cloneNode(true);
    editor = form;
    win.append(form);
    const text = $('#notes-source');
    const preview = $('#notes-preview');
    const state = $('#notes-state');
    const file = $('#notes-file');
    const save = $('#notes-save');
    const tabs = form.querySelectorAll('.notes-tabs button');
    text.value = page.markdown;
    text.setSelectionRange(0, 0);
    text.focus();
    window.addEventListener('beforeunload', warn);
    function status(label, error = false) {
      state.textContent = label;
      state.classList.toggle('error', error);
    }
    function update() {
      save.disabled = !dirty() || form.busy;
      status(dirty() ? 'Non enregistré' : 'Markdown');
      try { render(preview, text.value); }
      catch {
        status('Aperçu impossible. Vérifie le texte.', true);
        save.disabled = true;
      }
    }
    text.onscroll = () => {
      const max = text.scrollHeight - text.clientHeight;
      if (max > 0) preview.scrollTop = text.scrollTop / max * (preview.scrollHeight - preview.clientHeight);
    };
    text.oninput = update;
    update();
    function selectTab(view) {
      form.classList.toggle('previewing', view);
      tabs.forEach((b, i) => b.setAttribute('aria-pressed', !!i === view));
    }
    tabs[0].onclick = () => { selectTab(false); text.focus(); };
    tabs[1].onclick = () => selectTab(true);
    function busy(value) {
      form.busy = text.readOnly = value;
      form.setAttribute('aria-busy', value);
      for (const button of form.querySelectorAll('.notes-bar button')) button.disabled = value;
      save.disabled = value || !dirty();
    }
    $('#notes-cancel').onclick = () => { if (leave()) refresh(); };
    save.onclick = async () => {
      const markdown = text.value;
      busy(true);
      status('Enregistrement…');
      try {
        const result = await api('/api/notes', { method: 'PUT', body: { markdown, revision: page.revision } });
        if (form !== editor) return;
        reset();
        show({ ...result, markdown, canEdit: true });
      } catch (err) {
        if (form !== editor) return;
        busy(false);
        status(err.message, true);
      }
    };
    function insert(value, from = value.length, to = from) {
      if (text.value.length + value.length - (text.selectionEnd - text.selectionStart) > text.maxLength)
        return status('Texte trop long. Raccourcis-le à 100 000 caractères maximum.', true);
      selectTab(false);
      text.focus();
      const pos = text.selectionStart;
      text.setRangeText(value, pos, text.selectionEnd, 'end');
      text.setSelectionRange(pos + from, pos + to);
      update();
    }
    $('.notes-tools').onclick = (e) => {
      const tool = e.target.closest('button')?.dataset.tool;
      if (!tool || form.busy) return;
      const sel = text.value.slice(text.selectionStart, text.selectionEnd);
      const wrap = (mark, label, end = mark) => insert(mark + label + end, mark.length, mark.length + label.length);
      if (tool === 'bold') wrap('**', sel || 'gras');
      if (tool === 'italic') wrap('*', sel || 'italique');
      if (tool === 'code') {
        if (sel.includes('\n')) wrap('```\n', sel, '\n```');
        else wrap('`', sel || 'code');
      }
      if (tool === 'heading' || tool === 'list') {
        const start = text.value.slice(0, text.selectionStart);
        text.selectionStart = start.lastIndexOf('\n') + 1;
        const mark = tool === 'heading' ? '## ' : '- ';
        const label = text.value.slice(text.selectionStart, text.selectionEnd) || (tool === 'heading' ? 'Titre' : 'Élément');
        const value = mark + label.replaceAll('\n', '\n' + mark);
        insert(value, mark.length, value.length);
      }
      if (tool === 'link' || tool === 'image') {
        const prefix = tool === 'image' ? `![${sel}](` : `[${sel || 'lien'}](`;
        wrap(prefix, 'https://', ')');
      }
    };

    async function upload(image) {
      if (!image || form.busy) return;
      if (!file.accept.split(',').includes(image.type) || image.size > 8 * 1024 * 1024)
        return status('Image refusée. PNG, JPEG, GIF ou WebP, 8 Mo maximum.', true);
      busy(true);
      status('Import…');
      try {
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Image illisible. Essaie un autre fichier.'));
          reader.readAsDataURL(image);
        });
        if (form !== editor) return;
        const { url } = await api('/api/notes/images', { method: 'POST', body: { data } });
        if (form !== editor) return;
        busy(false);
        insert(`![](${url})`);
      } catch (err) {
        if (form !== editor) return;
        busy(false);
        status(err.message, true);
      }
    }
    $('#notes-upload').onclick = () => file.click();
    file.onchange = () => { upload(file.files[0]); file.value = ''; };
    form.onpaste = (e) => {
      if (!e.clipboardData.files.length) return;
      e.preventDefault();
      upload(e.clipboardData.files[0]);
    };
    form.ondragover = (e) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      form.classList.add('dropping');
    };
    form.ondragleave = (e) => { if (!form.contains(e.relatedTarget)) form.classList.remove('dropping'); };
    form.ondrop = (e) => {
      form.classList.remove('dropping');
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      upload(e.dataTransfer.files[0]);
    };
  }

  document.addEventListener('keydown', (e) => {
    if (!editor || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
    e.preventDefault();
    $('#notes-save').click();
  });
  return { refresh, leave, reset };
}
