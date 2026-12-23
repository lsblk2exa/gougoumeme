'use strict';

// Jeux à deux, en salon ou contre l'ordi. Les règles sont dans duel-rules.js.
function setupDuel() {
  const Rules = window.DuelRules;
  const version = new URL(document.currentScript.src).search;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const icon = (name) => el('i', { className: `icon ${name}` });
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const LEVELS = [['facile', 'Facile'], ['normal', 'Normal'], ['difficile', 'Difficile']];
  const GAMES = {
    memes: {
      icon: 'picture', label: 'Memes', file: 'partie.exe', scene: 'arcade', count: '2 à 16 joueurs', title: 'Partie entre potes',
      text: 'Une image au hasard, un chrono et tes meilleures vannes. Crée ton meme, puis note ceux des autres.',
    },
    echecs: {
      icon: 'knight', label: 'Échecs', file: 'echecs.exe', scene: 'echecs', title: 'Échecs', levels: true, resign: true,
      text: 'Clique ou glisse tes pièces : les coups possibles s’affichent. Les Blancs sont tirés au sort, puis ça alterne.',
    },
    naval: {
      icon: 'boat', label: 'Bataille navale', file: 'bataille_navale.exe', scene: 'naval', title: 'Bataille navale', levels: true, resign: true,
      text: 'Cache tes cinq navires, puis trouve ceux d’en face. Un tir chacun, le premier qui coule toute la flotte gagne.',
    },
    chifoumi: {
      icon: 'hand', label: 'Chifoumi', file: 'chifoumi.exe', scene: 'chifoumi', title: 'Pierre-papier-ciseaux',
      text: 'Choisissez en même temps, sans voir la main de l’autre. Une égalité se rejoue.',
    },
    piece: {
      icon: 'coin', label: 'Pile ou face', file: 'pile_ou_face.exe', scene: 'piece', title: 'Pile ou face',
      text: 'Annonce un côté, la pièce tranche. Bien vu, le point est pour toi. Raté, il va à l’autre.',
    },
    poke: {
      icon: 'ball', label: 'PokéClicker', file: 'pokeclicker.exe', scene: 'poke', count: 'En solo, sans jamais s’arrêter', title: 'PokéClicker', solo: true,
      text: 'Capture, élève, combats. Le jeu s’ouvre dans son onglet, et le temps passé loin de lui est rejoué à ton retour.',
    },
  };

  const stage = $('#duel-stage');
  let game = GAMES[localStorage.getItem('jeu')] ? localStorage.getItem('jeu') : 'memes';
  let view = null; // ce qu'on affiche, vu de ma place
  let local = null; // partie contre l'ordi : l'état complet reste dans la page
  let busy = false; // une animation joue : les états suivants attendent dans la file
  const queue = [];
  let notice = '';

  // ===================== CHOIX DU JEU =====================
  const setting = $('#game-setting');
  const select = setting.querySelector('select');
  const pickers = Object.entries(GAMES).map(([id, g]) => {
    const b = el('button', { type: 'button' }, icon(g.icon), g.label);
    b.addEventListener('click', () => choose(id));
    return [id, b];
  });
  $('#game-list').append(...pickers.map(([, b]) => b));
  function choose(id) {
    game = id;
    localStorage.setItem('jeu', id);
    const g = GAMES[id];
    for (const [k, b] of pickers) b.setAttribute('aria-pressed', k === id);
    $('#game-hero').dataset.title = g.file;
    $('#game-hero .scene').className = `scene ${g.scene}`;
    $('#game-count').replaceChildren(icon(g.icon), g.count || '2 joueurs, ou contre l’ordi');
    $('#game-title').textContent = g.title;
    $('#game-text').textContent = g.text;
    $('#play-error').textContent = '';
    $('#launch-label').textContent = g.solo ? 'Ouvrir ma partie' : 'Créer un salon';
    $('#room-create .icon').className = `icon ${g.solo ? g.icon : 'plus'}`;
    for (const el of document.querySelectorAll('#play-home .divider, #play-home .join-row')) el.hidden = !!g.solo;
    if (g.solo) pokeNews();
    const duo = id !== 'memes' && !g.solo;
    setting.classList.toggle('hidden', !duo);
    $('#bot-start').classList.toggle('hidden', !duo);
    if (!duo) return;
    setting.firstChild.textContent = g.levels ? 'Niveau de l’ordi ' : 'Premier à ';
    const options = g.levels ? LEVELS : Rules.GOALS.map((n) => [n, `${n} point${n > 1 ? 's' : ''}`]);
    select.replaceChildren(...options.map(([value, textContent]) => el('option', { value, textContent })));
    select.value = localStorage.getItem(g.levels ? 'niveau' : 'points') || (g.levels ? 'normal' : 3);
  }
  // Où en est la partie de PokéClicker de ce pseudo.
  async function pokeNews() {
    if (!me) return;
    const { save } = await api('/api/poke').catch(() => ({}));
    if (game !== 'poke' || !save) return;
    const min = Math.max(0, Math.round((Date.now() - new Date(save.saved_at)) / 60000));
    const { caught, badges } = save.resume;
    const since = min < 2 ? 'elle tourne en ce moment' : `${min < 60 ? `${min} min` : min < 2880 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} jours`} à rattraper`;
    $('#game-text').textContent = `Ta partie : ${caught} Pokémon, ${badges} badge${badges > 1 ? 's' : ''}, ${since}.`;
  }
  function openPoke() {
    // Le même onglet à chaque fois : s'il tourne déjà, on y retourne sans le recharger.
    const tab = window.open('', 'pokeclicker');
    if (!tab) return ($('#play-error').textContent = 'Ton navigateur bloque le nouvel onglet : autorise-le pour gougou.');
    if (!tab.location.pathname.startsWith('/poke')) tab.location = '/poke/';
    tab.focus();
  }
  select.addEventListener('change', () => localStorage.setItem(GAMES[game].levels ? 'niveau' : 'points', select.value));
  choose(game);

  // ===================== CONTRE L'ORDI =====================
  $('#bot-start').addEventListener('click', () => {
    local = { kind: game, goal: Number(select.value), level: select.value, first: Math.random() < 0.5 ? 0 : 1, game: 1 };
    local.perso = pick(Show.CAST.filter((name) => name !== Show.mine()));
    local.state = Rules.create(local.kind, local.first, local.goal);
    showLocal();
  });
  function showLocal() {
    const { kind, goal, state, level } = local;
    sessionStorage.setItem('ordi', JSON.stringify(local));
    const seats = [{ name: me.username, connected: true }, { name: 'L’ordi', connected: true, perso: local.perso }];
    update({ kind, goal, level, game: local.game, you: 0, seats, again: [false, false], state: structuredClone(Rules.view(kind, state, 0)) });
    botTurn(local);
  }

  let brain = null;
  function think(data) {
    brain ||= new Worker('/chess-worker.js' + version);
    return new Promise((ok, ko) => {
      brain.onmessage = (e) => ok(e.data);
      brain.onerror = ko;
      brain.postMessage(data);
    });
  }
  // Ne regarde que sa propre vue : l'ordi ne connaît pas la flotte du joueur.
  function aim({ foe }, level) {
    const { SIZE, FLEET, cells, inside } = Rules;
    const free = [...Array(SIZE * SIZE).keys()].filter((c) => !foe.shots.includes(c));
    if (Math.random() > { facile: 0.35, normal: 0.8, difficile: 1 }[level]) return pick(free);
    const wreck = new Set(foe.fleet.flatMap((s, i) => (s ? cells(s, FLEET[i].n) : [])));
    const open = new Set(foe.hits.filter((c) => !wreck.has(c)));
    const heat = Array(SIZE * SIZE).fill(0);
    FLEET.forEach(({ n }, i) => {
      if (foe.sunk[i]) return;
      for (const c of heat.keys())
        for (const v of [false, true]) {
          const ship = { x: c % SIZE, y: Math.floor(c / SIZE), v };
          if (!inside(ship, n)) continue;
          const spot = cells(ship, n);
          if (spot.some((x) => foe.shots.includes(x) && !open.has(x))) continue;
          const weight = 40 ** spot.filter((x) => open.has(x)).length;
          for (const x of spot) heat[x] += weight;
        }
    });
    const top = Math.max(...free.map((c) => heat[c]));
    return pick(free.filter((c) => heat[c] === top));
  }
  async function botTurn(g) {
    const { kind, state: s, level } = g;
    if (s.phase === 'end' || g.busy) return;
    let action;
    let delay = 0;
    g.busy = true;
    try {
      if (kind === 'echecs' && Rules.turn(kind, s) === 1) {
        [action] = await Promise.all([think({ fen: s.fen, level, seen: s.seen }).then((move) => ({ move })), wait(500)]);
      } else if (kind === 'naval' && s.phase === 'setup' && !s.fleets[1]) action = { fleet: Rules.randomFleet() };
      else if (kind === 'naval' && Rules.turn(kind, s) === 1) [action, delay] = [{ shot: aim(Rules.view(kind, s, 1), level) }, 500];
      else if (kind === 'chifoumi' && s.picks[1] === null) action = { pick: pick([0, 1, 2]) };
      else if (kind === 'piece' && s.turn === 1) [action, delay] = [{ call: pick(['pile', 'face']) }, s.log.length ? 2600 : 900];
      if (delay) await wait(delay);
    } finally {
      g.busy = false;
    }
    // La partie a pu être quittée ou abandonnée pendant la réflexion.
    if (!action || local !== g || g.state !== s || s.phase === 'end') return;
    Rules.act(kind, s, 1, action);
    showLocal();
  }

  // ===================== ACTIONS =====================
  function act(a) {
    if (!busy) submit(a);
  }
  function submit(a) {
    notice = '';
    if (!local) return send({ t: 'd:act', a });
    notice = Rules.act(local.kind, local.state, 0, a) || '';
    showLocal();
  }
  function again() {
    if (!local) return send({ t: 'd:again' });
    local.game += 1;
    local.first = 1 - local.first;
    local.state = Rules.create(local.kind, local.first, local.goal);
    showLocal();
  }
  function quit(ask) {
    const live = view?.state && view.state.phase !== 'end';
    if (ask && live && !confirm('Quitter la partie en cours ?')) return;
    if (!local && view) send({ t: 'd:leave' });
    close();
    showStep('play-home');
  }
  function close() {
    queue.length = 0;
    FX.skip();
    report?.close();
    stage.removeAttribute('tabindex');
    faces = ['pret', 'pret'];
    view = local = null;
    notice = '';
    brain?.terminate();
    brain = null;
    sessionStorage.removeItem('ordi');
    sessionStorage.removeItem('duel');
    setUrlParam('duel', null);
    $('.nav[data-tab=jeu]').classList.remove('live');
  }
  $('#duel-again').addEventListener('click', again);
  $('#duel-quit').addEventListener('click', () => quit(true));
  $('#duel-resign').addEventListener('click', () => confirm('Abandonner la partie ?') && submit({ resign: true }));

  // ===================== AFFICHAGE COMMUN =====================
  const visible = () => !FX.calm.matches && !document.hidden && !$('#play-panel').classList.contains('hidden');
  // Un reveal entre l'appui et le relâchement remplace le bouton et perd le clic natif.
  let press;
  addEventListener('pointerdown', (e) => {
    const button = e.target.closest?.('[data-k]');
    press = !e.button && busy && button && stage.contains(button) && !button.matches('.sq, .ship')
      ? { button, x: e.clientX, y: e.clientY } : null;
  }, true);
  addEventListener('pointercancel', () => { press = null; });
  addEventListener('pointerup', (e) => {
    const start = press;
    press = null;
    if (!start || start.button.isConnected || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) return;
    const current = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-k]');
    if (current && stage.contains(current) && current.dataset.k === start.button.dataset.k) current.click();
  });
  function update(next) {
    queue.push(next);
    return pump();
  }
  // Un état à la fois : chacun joue son animation avant de laisser la place au suivant.
  async function pump() {
    if (busy || drag) return;
    busy = true;
    try {
      while (queue.length && !drag) await present(queue.shift());
    } finally {
      busy = false;
    }
  }
  const played = (s) => s?.moves?.length ?? s?.log?.length ?? (s?.phase === 'setup' ? 0 : 1 + s?.foe.shots.length + s?.mine.shots.length);
  async function present(next) {
    const before = view;
    const opening = !before || before.game !== next.game || before.code !== next.code || before.kind !== next.kind;
    view = next;
    if (opening) {
      selected = null;
      draft = null;
      FX.skip();
      faces = ['pret', 'pret'];
      if (room) leaveRoom(); // un seul jeu à la fois
      if (next.state) notice = '';
    }
    showStep('play-duel');
    const { kind, state: s, you } = next;
    const old = opening ? null : before.state;
    // En retard de plusieurs états (retour d'onglet, coupure) : on rattrape sans rien jouer.
    const live = s && visible() && !queue.length;
    if (live && opening && s.phase !== 'end' && !played(s) && !s.ready?.[you] && !s.picks?.some(Boolean)) {
      paint();
      await run(Show.intro, null, { line: opener() });
    } else if (live && old && played(s) === played(old) + 1) {
      await run(Show.play[kind], old);
    } else paint();
    // L'information reste due même si l'onglet était caché ou la scène coupée.
    let sank = false;
    if (view === next && kind === 'naval' && old && s?.last) {
      const side = s.last.seat === you ? 'foe' : 'mine';
      const i = s[side].sunk.findIndex((down, k) => down && !old[side].sunk[k]);
      sank = i !== -1;
      if (sank) await sinking(i, s[side].sunk, side === 'mine');
    }
    // Couper le dernier coup avance jusqu'à la finale, sans la couper elle aussi.
    if (view === next && (sank || (live && !queue.length)) && visible() && old && old.phase !== 'end' && s.phase === 'end') run(Show.finale, old, { line: status() });
  }
  async function run(number, old, extra) {
    const scene = FX.scene();
    const shown = view;
    let [seen, told] = Array(2).fill(number !== Show.play[view.kind]);
    const c = {
      scene, old, s: view.state, you: view.you, kind: view.kind,
      react: (seat, pose) => react(scene, seat, pose),
      names: view.seats.map((p) => p?.name || 'L’autre'),
      persos: [0, 1].map(persoOf),
      // La scène d'abord, le résultat ensuite : tell() peut attendre la fin du suspense.
      reveal() {
        seen = true;
        if (view === shown) paintStage();
      },
      tell() {
        told = true;
        if (view === shown) paintInfo();
      },
      say(text) {
        $('#duel-status').textContent = text;
        $('#duel-status').classList.remove('mine');
      },
      ...extra,
    };
    const guard = setTimeout(scene.end, 9000);
    scene.defer(() => clearTimeout(guard));
    try {
      await Promise.race([number(c, extra), scene.gone]);
    } catch (e) {
      console.error(e);
    }
    const interrupted = scene.stopped;
    scene.end();
    if (view !== shown) return;
    if (!seen || (interrupted && old && number !== Show.finale)) paintStage();
    if (!told) paintInfo();
  }
  function opener() {
    const { kind, state: s, you, goal } = view;
    if (kind === 'echecs') return s.white === you ? 'Tu as les Blancs, à toi l’ouverture' : `${foeName()} a les Blancs et commence`;
    if (kind === 'naval') return 'Cinq navires chacun, un tir à la fois';
    return `Premier à ${goal} point${goal > 1 ? 's' : ''}${kind === 'piece' ? (s.turn === you ? ', tu annonces en premier' : `, ${foeInside()} annonce en premier`) : ''}`;
  }

  // Chaque joueur a son compagnon, qui réagit dans la liste des joueurs.
  let faces = ['pret', 'pret'];
  const persoOf = (i) => {
    const p = view.seats[i];
    return Show.castFor(p?.name || '', i === view.you ? Show.mine() : p?.perso);
  };
  function react(scene, seat, pose) {
    const face = () => document.querySelector(`.duel-face[data-seat="${seat}"]`);
    faces[seat] = pose;
    Show.setPose(face(), pose);
    scene.defer(() => {
      faces[seat] = 'pret';
      Show.setPose(face(), 'pret');
    });
  }

  const foeName = () => view.seats[1 - view.you]?.name || 'L’autre';
  const foeInside = () => (local ? 'l’ordi' : view.seats[1 - view.you]?.name || 'l’autre'); // au milieu d'une phrase
  function status() {
    const { kind, state: s, seats, you } = view;
    const foe = seats[1 - you];
    if (!s) return 'En attente d’un adversaire';
    if (s.phase === 'end') {
      if (s.winner === null) return `Partie nulle : ${s.reason}`;
      const won = s.winner === you;
      if (s.reason === 'abandon') return won ? `${foeName()} abandonne, tu gagnes` : 'Tu as abandonné';
      if (s.reason === 'mat') return won ? 'Échec et mat, tu gagnes' : `Échec et mat, ${foeInside()} gagne`;
      if (s.reason === 'flotte coulée') return won ? 'Flotte adverse coulée, tu gagnes' : `Ta flotte est coulée, ${foeInside()} gagne`;
      return won ? `Tu gagnes ${s.reason}` : `${foeName()} gagne ${s.reason}`;
    }
    if (!foe.connected) return `${foe.name} est déconnecté, sa place est gardée 2 minutes`;
    if (kind === 'naval' && s.phase === 'setup') return s.ready[you] ? `${foe.name} place sa flotte…` : 'Place ta flotte';
    if (kind === 'chifoumi') return s.picks[you] === null ? 'Choisis ta main' : `${foe.name} choisit…`;
    const mine = Rules.turn(kind, s) === you;
    if (kind === 'piece') return mine ? 'À toi d’annoncer' : `${foe.name} annonce…`;
    const check = kind === 'echecs' && new Chess.Position(s.fen).inCheck();
    if (mine) return check ? 'Échec au roi, à toi de jouer' : 'À toi de jouer';
    return local ? 'L’ordi réfléchit…' : `Au tour de ${foe.name}`;
  }
  function myTurn() {
    const s = view?.state;
    if (!s || s.phase === 'end') return false;
    if (s.phase === 'setup') return !s.ready[view.you];
    return view.kind === 'chifoumi' ? s.picks[view.you] === null : Rules.turn(view.kind, s) === view.you;
  }

  function paint() {
    if (!view) return;
    paintInfo();
    paintStage();
  }
  // Bandeau, joueurs et historique.
  function paintInfo() {
    const { kind, state: s, seats, you, code } = view;
    const g = GAMES[kind];
    const over = s?.phase === 'end';
    $('#play-duel').dataset.kind = s ? kind : 'attente';
    $('#play-duel').classList.toggle('over', !!over);
    $('#duel-win').dataset.title = s ? g.file : 'salon.exe';
    $('#duel-name').textContent = g.label;
    $('#duel-status').textContent = notice || status();
    $('#duel-status').classList.toggle('mine', myTurn() || (over && s.winner === you));
    $('#duel-resign').classList.toggle('hidden', !g.resign || !s || s.phase !== 'play');
    const rematch = $('#duel-again');
    rematch.classList.toggle('hidden', !over || seats.includes(null));
    rematch.disabled = view.again[you];
    rematch.textContent = view.again[you] ? 'Demande envoyée' : view.again[1 - you] ? 'Accepter la revanche' : 'Revanche';
    $('.nav[data-tab=jeu]').classList.toggle('live', myTurn() && document.body.dataset.tab !== 'jeu');

    $('#duel-code').classList.toggle('hidden', !code || !s || !seats.includes(null)); // place libérée : on peut réinviter
    $('#duel-code b').textContent = code || '';
    $('#duel-players').replaceChildren(...[you, 1 - you].map((i) => player(i)));
    $('#duel-log-win').classList.toggle('hidden', !s);
    $('#duel-log-win').dataset.title = kind === 'naval' ? 'flotte_adverse.txt' : kind === 'echecs' ? 'coups.txt' : 'manches.txt';
    $('#duel-log').replaceChildren(...(s ? LOG[kind](s) : []));
    $('#duel-log').scrollTop = kind === 'naval' ? 0 : 1e6;
  }
  function paintStage() {
    const { kind, state: s } = view;
    // Les boucles d'ambiance reprennent là où elles en étaient, même sur des éléments neufs.
    stage.style.setProperty('--now', `${-Math.round(performance.now())}ms`);
    const focus = document.activeElement?.dataset?.k;
    stage.replaceChildren(...(s ? PAINT[kind](s) : [waiting(GAMES[kind])]));
    if (focus) stage.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
  }

  function player(i) {
    const { kind, state: s, seats, you } = view;
    const p = seats[i];
    const li = el('li', { className: i === you ? 'me' : '' });
    if (p) {
      const face = Show.perso(persoOf(i), faces[i], 'duel-face');
      face.dataset.seat = i;
      li.append(face);
    }
    if (kind === 'echecs' && s) li.append(chessPiece(s.white === i ? 'P' : 'p'));
    li.append(el('span', { className: 'duel-who', textContent: p ? p.name : 'Place libre' }));
    if (kind === 'echecs' && s) li.append(captured(s, i));
    if (s && s.phase !== 'end' && Rules.turn(kind, s) === i) li.append(el('span', { className: 'badge', textContent: 'joue' }));
    if (s?.score) li.append(el('b', { className: 'duel-score', textContent: `${s.score[i]}` }));
    return li;
  }

  async function copyLink(btn) {
    const link = `${location.origin}/?duel=${view.code}`;
    try {
      await navigator.clipboard.writeText(link);
      const old = btn.textContent;
      btn.textContent = 'Lien copié';
      setTimeout(() => (btn.textContent = old), 2000);
    } catch {
      prompt('Copie ce lien :', link);
    }
  }
  $('#duel-copy').addEventListener('click', (e) => copyLink(e.currentTarget));
  function waiting(g) {
    const btn = el('button', { className: 'primary big', textContent: 'Copier le lien' });
    btn.addEventListener('click', () => copyLink(btn));
    return el(
      'div', { className: 'duel-wait' },
      el('div', { className: `scene ${g.scene}` }),
      el('p', { textContent: 'Envoie ce code ou le lien à ton pote, la partie démarre dès qu’il arrive.' }),
      el('div', { className: 'room-code', textContent: view.code }), btn
    );
  }

  // ===================== ÉCHECS =====================
  const NAMES = { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' };
  const LETTERS = ' pnbrqk';
  let selected = null;
  let drag = null;

  function chessPiece(letter) {
    const i = el('i', { className: 'chess-piece' });
    const kind = letter.toLowerCase();
    i.style.setProperty('--x', `${'kqrbnp'.indexOf(kind) * 20}%`);
    i.style.setProperty('--y', letter === kind ? '100%' : '0%');
    return i;
  }
  const letterAt = (pos, s) => {
    const p = pos.b[s];
    return p && (p > 8 ? LETTERS[p - 8] : LETTERS[p].toUpperCase());
  };
  function captured(s, seat) {
    const own = s.white === seat ? 'PNBRQ' : 'pnbrq';
    const left = s.fen.split(' ')[0];
    const box = el('span', { className: 'duel-taken' });
    // Ce que ce joueur a pris : les pièces qui manquent en face.
    [...own].forEach((c, i) => {
      const lost = c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase();
      const n = [8, 2, 2, 2, 1][i] - [...left].filter((x) => x === lost).length;
      for (let k = 0; k < n; k++) box.append(chessPiece(lost));
    });
    return box;
  }
  function playMove(from, to, dropped) {
    const pos = new Chess.Position(view.state.fen);
    const options = pos.moves().filter((m) => Chess.name(m.from) === from && Chess.name(m.to) === to);
    selected = null;
    if (!options.length) return paint();
    if (options.length === 1) return commit(pos, options[0], dropped);
    const box = el('div', { className: 'chess-promo', role: 'dialog', ariaLabel: 'Promotion' }, el('p', { textContent: 'Promouvoir en' }));
    for (const m of options) {
      const letter = LETTERS[m.promo];
      const b = el('button', { type: 'button', title: NAMES[letter], ariaLabel: NAMES[letter] }, chessPiece(pos.turn ? letter : letter.toUpperCase()));
      b.addEventListener('click', () => !busy && commit(pos, m, dropped));
      box.append(b);
    }
    paint();
    stage.append(box);
    box.querySelector('button').focus();
  }
  async function commit(pos, m, dropped) {
    // On pose la pièce tout de suite ; l'arbitre confirme pendant l'animation.
    const old = view.state;
    const uci = Chess.code(m);
    const san = pos.san(m);
    pos.make(m);
    view.state = { ...view.state, fen: pos.fen(), moves: [...view.state.moves, { uci, san }] };
    busy = true;
    submit({ move: uci });
    try {
      if (visible()) await run(Show.play.echecs, old, { dropped });
      else paint();
    } finally {
      busy = false;
    }
    pump();
  }
  function boardTap(name, own, targets) {
    if (busy) return;
    if (selected && targets.includes(name)) return playMove(selected, name);
    selected = own && selected !== name ? name : null;
    paint();
  }
  function paintChess(s) {
    const pos = new Chess.Position(s.fen);
    const white = s.white === view.you;
    const mine = s.phase === 'play' && Rules.turn('echecs', s) === view.you;
    const legal = mine ? pos.moves() : [];
    const targets = selected ? legal.filter((m) => Chess.name(m.from) === selected).map((m) => Chess.name(m.to)) : [];
    const last = s.moves.at(-1)?.uci;
    const alarm = pos.inCheck() ? Chess.name(pos.kings[pos.turn]) : '';
    const board = el('div', { className: 'chess' });
    for (let i = 0; i < 64; i++) {
      const k = white ? i : 63 - i;
      const at = (k >> 3) * 16 + (k & 7);
      const name = Chess.name(at);
      const letter = letterAt(pos, at);
      const own = mine && letter && (letter === letter.toUpperCase()) === white;
      const sq = el('button', { type: 'button', className: 'sq' });
      sq.dataset.k = name;
      sq.ariaLabel = letter ? `${name}, ${NAMES[letter.toLowerCase()]} ${letter === letter.toUpperCase() ? 'blanc' : 'noir'}` : name;
      if (((k >> 3) + k) & 1) sq.classList.add('dark');
      if (own) sq.classList.add('own');
      if (last && (last.startsWith(name) || last.slice(2, 4) === name)) sq.classList.add('last');
      if (name === selected) sq.classList.add('on');
      if (name === alarm) sq.classList.add('check');
      if (targets.includes(name)) sq.classList.add(letter ? 'take' : 'go');
      if (i % 8 === 0) sq.append(el('small', { className: 'rank', textContent: name[1] }));
      if (i > 55) sq.append(el('small', { className: 'file', textContent: name[0] }));
      if (letter) {
        const piece = chessPiece(letter);
        sq.append(piece);
        if (name === alarm && s.moves.at(-1).san.endsWith('#')) piece.classList.add('fallen');
      }
      // Au clavier : Entrée ou Espace. Souris et doigt passent par pointerdown.
      sq.addEventListener('click', (e) => e.detail === 0 && boardTap(name, own, targets));
      sq.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.preventDefault();
        if (busy) return;
        if (!sq.isConnected) {
          stage.querySelector(`[data-k="${name}"]`)?.click();
          return;
        }
        if (!own || (selected && targets.includes(name))) return boardTap(name, own, targets);
        const again = selected === name;
        selected = name;
        paint();
        const piece = stage.querySelector(`[data-k="${name}"] .chess-piece`);
        drag = { name, piece, x: e.clientX, y: e.clientY, again, moved: false };
      });
      board.append(sq);
    }
    return [board];
  }
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    drag.piece.classList.add('held');
    drag.piece.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
  });
  function drop(e) {
    if (!drag) return;
    const { name, moved, again: twice } = drag;
    drag = null;
    if (moved) {
      const to = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq')?.dataset.k;
      if (to && to !== name && myTurn()) return playMove(name, to, true);
    } else if (twice) selected = null;
    paint();
    pump();
  }
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);

  // ===================== BATAILLE NAVALE =====================
  let draft = null; // ma flotte tant qu'elle n'est pas validée
  const { SIZE, FLEET } = Rules;
  const cellName = (c) => `${'ABCDEFGHIJ'[c % SIZE]}${Math.floor(c / SIZE) + 1}`;
  function shipArt(i, { x, y, v }, tag = 'div') {
    const art = el(tag, { className: `ship ${FLEET[i].id}` });
    for (const [k, value] of [['--x', x], ['--y', y], ['--n', FLEET[i].n]]) art.style.setProperty(k, value);
    if (v) art.classList.add('down');
    return art;
  }
  // Position valable la plus proche de celle demandée.
  function settle(i, want) {
    const spots = [...Array(SIZE * SIZE).keys()].map((c) => ({ x: c % SIZE, y: Math.floor(c / SIZE), v: want.v }));
    spots.sort((a, b) => Math.hypot(a.x - want.x, a.y - want.y) - Math.hypot(b.x - want.x, b.y - want.y));
    const spot = spots.find((s) => Rules.validFleet(draft.map((old, k) => (k === i ? s : old))));
    if (spot) draft[i] = spot;
  }
  function sea(title, cells, ships) {
    const grid = el('div', { className: 'sea' }, ...cells, ...ships, el('div', { className: 'swell' }));
    return el(
      'section', { className: 'sea-box' }, el('h3', { textContent: title }),
      el('div', { className: 'sea-frame' },
        el('div', { className: 'sea-cols', ariaHidden: 'true' }, ...[...'ABCDEFGHIJ'].map((c) => el('span', { textContent: c }))),
        el('div', { className: 'sea-rows', ariaHidden: 'true' }, ...Array.from({ length: SIZE }, (_, i) => el('span', { textContent: i + 1 }))), grid)
    );
  }
  function paintSetup(s) {
    const ready = s.ready[view.you];
    draft ||= Rules.randomFleet();
    const fleet = ready ? s.mine.fleet : draft;
    const ships = fleet.map((ship, i) => {
      const b = shipArt(i, ship, ready ? 'div' : 'button');
      if (ready) return b;
      b.type = 'button';
      b.dataset.k = FLEET[i].id;
      b.ariaLabel = `${FLEET[i].name}, ${cellName(ship.y * SIZE + ship.x)}, ${ship.v ? 'vertical' : 'horizontal'}`;
      const turn = () => {
        settle(i, { ...draft[i], v: !draft[i].v });
        paint();
      };
      b.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!d) return;
        e.preventDefault();
        const next = { ...draft[i], x: draft[i].x + d[0], y: draft[i].y + d[1] };
        if (Rules.validFleet(draft.map((old, k) => (k === i ? next : old)))) draft[i] = next;
        paint();
      });
      b.addEventListener('click', (e) => e.detail === 0 && turn());
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        // La fin du VS peut avoir remplacé la flotte pendant la capture de l'appui.
        const handle = stage.querySelector(`button[data-k="${b.dataset.k}"]`);
        if (!handle || busy) return;
        const step = handle.parentElement.clientWidth / SIZE;
        const shift = (ev) => [Math.round((ev.clientX - e.clientX) / step), Math.round((ev.clientY - e.clientY) / step)];
        let moved = false;
        handle.setPointerCapture(e.pointerId);
        handle.classList.add('held');
        handle.onpointermove = (ev) => {
          const [dx, dy] = shift(ev);
          if (dx || dy) moved = true;
          handle.style.setProperty('--x', ship.x + dx);
          handle.style.setProperty('--y', ship.y + dy);
        };
        handle.onpointerup = handle.onpointercancel = (ev) => {
          handle.onpointermove = handle.onpointerup = handle.onpointercancel = null;
          if (!view || view.state?.phase !== 'setup') return;
          const [dx, dy] = shift(ev);
          if (!moved && ev.type === 'pointerup') return turn();
          settle(i, { x: ship.x + dx, y: ship.y + dy, v: ship.v });
          paint();
        };
      });
      return b;
    });
    const cells = Array.from({ length: SIZE * SIZE }, () => el('div', { className: 'cell' }));
    const shuffle = el('button', { type: 'button', textContent: 'Au hasard', disabled: ready });
    shuffle.addEventListener('click', () => {
      const was = draft;
      draft = Rules.randomFleet();
      paint();
      if (!visible()) return;
      const scene = FX.scene();
      Promise.all([...stage.querySelectorAll('.ship')].map((ship, i) =>
        scene.anim(ship, [{ translate: `calc(var(--cell) * ${was[i].x - draft[i].x}) calc(var(--cell) * ${was[i].y - draft[i].y})`, rotate: `${was[i].v === draft[i].v ? 0 : -90}deg` }, { translate: '0 0', rotate: '0deg' }], { duration: 420, delay: i * 27, fill: 'backwards' }))).then(() => scene.end());
    });
    const go = el('button', { type: 'button', className: 'primary', textContent: ready ? 'Flotte en place' : 'Prêt à tirer', disabled: ready });
    go.addEventListener('click', () => act({ fleet: draft }));
    return [
      el('div', { className: 'naval setup' }, sea('Ta flotte', cells, ships),
        el('div', { className: 'naval-help' }, el('p', { textContent: 'Glisse un navire pour le déplacer, clique dessus pour le tourner.' }), el('div', { className: 'row' }, shuffle, go))),
    ];
  }
  function wreckArt(i, ship, down) {
    const art = shipArt(i, ship);
    if (down) art.classList.add('sunk');
    return art;
  }
  function paintNaval(s) {
    if (s.phase === 'setup') return paintSetup(s);
    const { you } = view;
    const mine = s.phase === 'play' && s.turn === you;
    const marks = (shots, hit, wreck, live, latest) =>
      Array.from({ length: SIZE * SIZE }, (_, c) => {
        const shot = shots.includes(c);
        const cell = el(live ? 'button' : 'div', { className: 'cell' });
        if (shot) cell.classList.add(hit(c) ? 'hit' : 'miss');
        if (wreck.has(c)) cell.classList.add('wreck');
        if (c === latest) cell.classList.add('new');
        if (live) {
          cell.type = 'button';
          cell.dataset.k = `t${c}`;
          cell.disabled = shot || !mine;
          cell.ariaLabel = `${cellName(c)}${shot ? (hit(c) ? ', touché' : ', à l’eau') : ''}`;
          cell.addEventListener('click', () => act({ shot: c }));
        }
        return cell;
      });
    const wreckage = (fleet, down) => new Set(fleet.flatMap((ship, i) => (ship && down[i] ? Rules.cells(ship, FLEET[i].n) : [])));
    const own = new Set(s.mine.fleet ? s.mine.fleet.flatMap((ship, i) => Rules.cells(ship, FLEET[i].n)) : []);
    const latest = (seat) => (s.last?.seat === seat ? s.last.cell : -1);
    const foeSea = sea(`Chez ${foeInside()}`, marks(s.foe.shots, (c) => s.foe.hits.includes(c), wreckage(s.foe.fleet, s.foe.sunk), true, latest(you)),
      s.foe.fleet.flatMap((ship, i) => (ship ? [wreckArt(i, ship, s.foe.sunk[i])] : [])));
    foeSea.classList.toggle('aim', mine);
    const mySea = sea('Ta flotte', marks(s.mine.shots, (c) => own.has(c), wreckage(s.mine.fleet || [], s.mine.sunk), false, latest(1 - you)),
      (s.mine.fleet || []).map((ship, i) => wreckArt(i, ship, s.mine.sunk[i])));
    return [el('div', { className: 'naval' }, foeSea, mySea)];
  }

  // navire_coule.exe : le décor est peint une fois, seules les bulles remontent.
  let report = null;
  function sketch(width, height, draw, className = '') {
    const canvas = el('canvas', { width, height, className, ariaHidden: 'true' });
    const g = canvas.getContext('2d');
    g.lineJoin = g.lineCap = 'round';
    draw(g);
    return canvas;
  }
  function seabed(i, loss) {
    const { sprite } = Atelier;
    // On évite de scier le mât du croiseur et le périscope en deux.
    const split = [0, 76, 8, 24, 30][i];
    const wreck = sketch(900, 320, (g) => {
      for (const dir of [-1, 1]) {
        const cut = new Path2D(`M0-210L9-41L-14-7L10 16L-2 120H${dir * 380}V-210Z`);
        g.save();
        g.translate(528 + split + dir * 22, 208);
        g.rotate(-dir * .14);
        g.clip(cut);
        sprite(g, 'hull' + i, -split, 0, .93);
        g.globalCompositeOperation = 'source-atop'; // encrer la cassure, pas l'eau
        g.strokeStyle = Atelier.ink;
        g.lineWidth = 13;
        g.stroke(cut);
        g.restore();
      }
    });
    const art = sketch(900, 320, (g) => {
      sprite(g, 'seabed');
      sprite(g, 'bubble', 135, 132, 1.12);
      g.drawImage(wreck, 0, 0);
    });
    const face = Show.perso(persoOf(view.you), loss ? 'triste' : 'joie');
    const air = () => sketch(40, 40, (g) => sprite(g, 'airBubble'), 'air');
    const deep = el('div', { className: 'deep' }, art, face, air(), air(), air());
    deep.style.setProperty('--vent', `${(528 + split) / 9}%`);
    return deep;
  }
  function sinking(i, sunk, loss) {
    const { name } = FLEET[i];
    const left = sunk.filter((down) => !down).length;
    const ships = `${left} navire${left > 1 ? 's' : ''}`;
    const headline = loss ? `Ton ${name.toLowerCase()} a coulé` : `${name} coulé !`;
    const line = !left ? `C’était le dernier, ${loss ? 'ta' : 'toute la'} flotte est au fond.`
      : loss ? `Il te reste ${ships}.` : `Encore ${ships} à trouver chez ${foeInside()}.`;
    const fleet = FLEET.map((f, k) => {
      const title = `${f.name} : ${k === i ? 'vient de couler' : sunk[k] ? 'coulé' : 'à flot'}`;
      const ship = sketch(140, 75, (g) => Atelier.sprite(g, 'hull' + k, 70, 50, .245));
      return el('li', { className: k === i ? 'lost latest' : sunk[k] ? 'lost' : '', ariaLabel: title, title }, ship);
    });
    const ok = el('button', { type: 'button', textContent: 'OK', autofocus: true });
    const bars = Array.from({ length: 10 }, () => el('i'));
    const time = el('small', { ariaHidden: 'true' });
    const box = el('div', { className: 'win' }, seabed(i, loss), el('h2', { id: 'sunk-title', textContent: headline }),
      el('p', { id: 'sunk-info', textContent: line }), el('ul', { ariaLabel: loss ? 'Ta flotte' : 'Flotte adverse' }, ...fleet),
      el('footer', {}, el('div', { className: 'count' }, ...bars), time, ok));
    box.dataset.title = 'navire_coule.exe';
    const dialog = el('dialog', { className: loss ? 'sinking loss' : 'sinking' }, box);
    dialog.setAttribute('aria-labelledby', 'sunk-title');
    dialog.setAttribute('aria-describedby', 'sunk-info');
    $('#duel-win').append(dialog);
    return new Promise((resolve) => {
      const duration = left ? 5000 : 2500;
      const events = new AbortController();
      let remaining = duration, start, last, timer, hover = false;
      function finish(rest = 0) {
        clearTimeout(timer);
        events.abort();
        dialog.close();
        dialog.remove();
        report = null;
        stage.tabIndex = -1;
        stage.focus({ preventScroll: true });
        setTimeout(resolve, rest);
      }
      function place() {
        const { x, y, w, h } = Atelier.rect($('#duel-win'));
        box.style.setProperty('--dx', `${x + (w - innerWidth) / 2}px`);
        box.style.setProperty('--dy', `${Math.min(y + (h - innerHeight) / 2, (innerHeight - box.offsetHeight) / 2 - 12)}px`);
      }
      function sync() {
        clearTimeout(timer);
        const now = performance.now();
        if (last != null) remaining -= now - last;
        // Un clic qui visait OK, parti une fraction de seconde trop tard, ne doit pas tirer dessous.
        if (remaining <= 0) return finish(myTurn() ? 450 : 0);
        const away = $('#play-panel').classList.contains('hidden');
        if (away) dialog.close();
        else if (!document.hidden && !dialog.open) {
          start = now;
          hover = false;
          dialog.showModal();
          place();
        }
        const paused = away || document.hidden || hover;
        last = paused ? null : now;
        const step = duration / bars.length;
        bars.forEach((bar, k) => { bar.hidden = k * step >= remaining; });
        time.textContent = paused ? 'Pause' : `${Math.ceil(remaining / 1000)} s`;
        if (!paused) timer = setTimeout(sync, Math.ceil(remaining % step || step));
      }
      // Échap a pu couper la scène et ouvrir le dialogue pendant le même événement.
      const ready = () => performance.now() - start >= 450;
      let armed = false;
      dialog.onpointerdown = () => { armed = ready(); };
      dialog.onclick = (e) => {
        if ((e.target === dialog || e.target === ok) && (armed || !e.detail) && ready()) finish();
      };
      dialog.oncancel = (e) => { e.preventDefault(); if (ready()) finish(); };
      dialog.onkeydown = (e) => {
        if (e.key !== 'Escape' && e.key !== 'Enter') return;
        e.stopPropagation();
        e.preventDefault();
        if (!e.repeat && ready()) finish();
      };
      // La souris restée sur la case du tir se retrouve sous la fenêtre : seul un vrai mouvement la retient.
      box.onpointermove = box.onpointerleave = (e) => {
        const over = e.type === 'pointermove';
        if (e.pointerType !== 'mouse' || !dialog.open || hover === over) return;
        hover = over;
        sync();
      };
      report = { close: finish, sync };
      const { signal } = events;
      // Après pointerdown, le mousedown du clic qui coupe la scène volerait le focus à OK.
      document.addEventListener('mousedown', (e) => { if (dialog.open) e.preventDefault(); }, { signal, capture: true });
      document.addEventListener('visibilitychange', sync, { signal });
      window.addEventListener('resize', place, { signal });
      sync();
    });
  }

  // ===================== PIERRE-PAPIER-CISEAUX =====================
  const handArt = (sign) => {
    const i = el('i', { className: 'fist' });
    i.style.setProperty('--x', `${sign * 50}%`);
    return i;
  };
  function paintHands(s) {
    const { you } = view;
    const last = s.log.at(-1);
    const chosen = s.picks[you];
    // Tant que je n'ai pas rejoué, le résultat précédent reste affiché.
    const show = chosen === null ? last : null;
    const sign = (seat) => (show ? show.picks[seat] : seat === you && chosen !== null ? chosen : 0);
    const verdict = !show ? (chosen === null ? 'Prêt ?' : 'C’est parti') : show.winner === null ? 'Égalité' : show.winner === you ? 'Pour toi' : `Pour ${foeInside()}`;
    const side = (seat, cls) => el('div', { className: `fist-side ${cls}${show && show.winner !== null ? (show.winner === seat ? ' won' : ' lost') : ''}${seat === you && chosen !== null ? ' set' : ''}` }, handArt(sign(seat)), el('span', { textContent: show || (seat === you && chosen !== null) ? Rules.SIGNS[sign(seat)] : '…' }));
    const picks = Rules.SIGNS.map((name, i) => {
      const b = el('button', { type: 'button', disabled: s.phase === 'end' || chosen !== null }, handArt(i), name);
      if (chosen === i) b.classList.add('on');
      b.dataset.k = `m${i}`;
      b.addEventListener('click', () => act({ pick: i }));
      return b;
    });
    return [el('div', { className: 'fists' }, ...fans(show?.winner), side(you, 'left'), el('strong', { textContent: verdict }), side(1 - you, 'right')), el('div', { className: 'fist-picks' }, ...picks)];
  }
  // Les deux compagnons au bord de la scène : ils suivent la manche.
  const fans = (winner) => [view.you, 1 - view.you].map((seat, k) =>
    Show.perso(persoOf(seat), winner == null ? 'pret' : winner === seat ? 'joie' : 'triste', `fan ${k ? 'right' : 'left'}`));

  // ===================== PILE OU FACE =====================
  function paintCoin(s) {
    const { you } = view;
    const last = s.log.at(-1);
    // Les deux gravures sont prêtes avant le lancer. Une seule est visible au repos.
    const coin = el('div', { className: 'coin-flat' }, ...['face', 'pile'].map((side) =>
      el('img', { src: `/sprites/${side}.svg${version}`, alt: '', hidden: (last?.side || 'face') !== side })));
    const said = last && `${last.seat === you ? 'Tu as dit' : `${view.seats[last.seat]?.name || 'L’autre'} a dit`} ${last.call}, c’est ${last.side}`;
    const buttons = ['pile', 'face'].map((call) => {
      const b = el('button', { type: 'button', className: 'big', textContent: call === 'pile' ? 'Pile' : 'Face', disabled: s.phase === 'end' || s.turn !== you });
      b.dataset.k = call;
      b.addEventListener('click', () => act({ call }));
      return b;
    });
    const world = el('div', { className: 'coin-world' }, el('img', { src: '/sprites/espace.svg' + version, alt: '' }), ...fans(last?.winner));
    return [el('div', { className: `coin-sky${last ? ' done' : ''}` }, el('div', { className: 'coin-view' }, world), el('div', { className: 'coin-air' }, coin)), el('p', { className: 'coin-said', textContent: said || 'Face, c’est l’elfe. Pile, c’est le 1.' }), el('div', { className: 'row' }, ...buttons)];
  }
  const PAINT = { echecs: paintChess, naval: paintNaval, chifoumi: paintHands, piece: paintCoin };
  const row = (n, ...kids) => el('li', {}, el('small', { textContent: n }), ...kids);
  const rounds = (s, text) => s.log.map((r, i) => {
    const li = row(`${i + 1}`, el('span', { textContent: text(r) }));
    if (r.winner === view.you) li.className = 'me';
    return li;
  });
  const LOG = {
    echecs: (s) => Array.from({ length: Math.ceil(s.moves.length / 2) }, (_, i) =>
      row(`${i + 1}`, ...s.moves.slice(2 * i, 2 * i + 2).map((m) => el('span', { textContent: m.san })))),
    naval: (s) => (s.phase === 'setup' ? [] : FLEET.map((f, i) => {
      const li = row(`${f.n}`, el('span', { textContent: f.name }), s.foe.sunk[i] ? el('span', { className: 'badge', textContent: 'coulé' }) : '');
      if (s.foe.sunk[i]) li.className = 'me';
      return li;
    })),
    chifoumi: (s) => rounds(s, ({ picks: [a, b], winner }) => (winner === null ? `Égalité, ${Rules.SIGNS[a]}` : `${Rules.SIGNS[winner ? b : a]} bat ${Rules.SIGNS[winner ? a : b]}`)),
    piece: (s) => rounds(s, ({ call, side }) => `Annonce ${call}, tombe sur ${side}`),
  };

  // ===================== SERVEUR =====================
  function onMessage(m) {
    if (m.t === 'd:hello') {
      const url = new URLSearchParams(location.search);
      const code = m.code || sessionStorage.getItem('duel') || url.get('duel');
      if (code) return send({ t: 'd:join', code, perso: Show.mine() });
      const saved = !local && !room && !url.get('room') && sessionStorage.getItem('ordi');
      if (!saved) return;
      local = { ...JSON.parse(saved), busy: false };
      showLocal();
    } else if (m.t === 'd:state') {
      if (local) return;
      sessionStorage.setItem('duel', m.room.code);
      if (new URLSearchParams(location.search).get('duel') !== m.room.code) setUrlParam('duel', m.room.code);
      update(m.room);
    } else if (m.t === 'd:found') {
      send({ t: m.duel ? 'd:join' : 'join', code: m.code, perso: Show.mine() });
    } else if (m.t === 'd:error') {
      if (/introuvable|complet/.test(m.msg)) {
        if (view && !local) {
          close();
          showStep('play-home');
        }
        sessionStorage.removeItem('duel');
        setUrlParam('duel', null);
      }
      if (view) notice = m.msg;
      else $('#play-error').textContent = m.msg;
    }
  }

  return {
    onMessage,
    active: () => !!view,
    game: () => game,
    create: () => (GAMES[game].solo ? openPoke() : send({ t: 'd:create', kind: game, goal: Number(select.value) || 3, perso: Show.mine() })),
    refresh: () => GAMES[game].solo && pokeNews(),
    reset: () => view && close(),
    seen() {
      if (report) return report.sync();
      if (!visible()) FX.skip();
      else if (view && !busy && !drag) paint();
    },
  };
}
