'use strict';
/* global App, Game, Save, player, Notifier, AchievementHandler, GameConstants, PlotStage, GougouClock */

// Pilote de PokéClicker sur gougou. Le jeu n'est pas modifié : on remplace sa boucle par
// une horloge qui ne perd pas de temps, on rejoue les absences, on synchronise la sauvegarde.
(async () => {
  const TICK = 100; // un battement du jeu
  let mode = 'attente'; // attente, direct, rejeu, arrêt
  const DAY = 86400000;
  const LONGEST = 7 * DAY;
  const SEND_EVERY = 30000;
  const clock = GougouClock;
  const now = clock.real;
  const $id = (id) => document.getElementById(id);
  const node = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const number = (n) => Math.floor(n).toLocaleString('fr-FR');
  function span(ms) {
    const min = Math.round(ms / 60000);
    if (min < 1) return 'moins d’une minute';
    const [d, h, m] = [Math.floor(min / 1440), Math.floor((min % 1440) / 60), min % 60];
    if (d) return `${d} j ${h} h`;
    return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
  }

  // ---------- fenêtres de gougou, par-dessus le jeu ----------
  function windowed(title, ...kids) {
    $id('gougou-win')?.remove();
    const box = node('div', { id: 'gougou-win' }, node('section', {}, ...kids));
    box.firstChild.dataset.title = title;
    document.body.append(box);
    return box;
  }
  const button = (textContent, onclick, className = '') => node('button', { type: 'button', textContent, onclick, className });
  const chip = node('a', { id: 'gougou-chip', href: '/#jeu', title: 'Partie sauvegardée. Retour à gougou.' });
  const tell = (text, state = '') => {
    chip.textContent = text;
    chip.dataset.state = state;
  };

  // ---------- sauvegarde ----------
  // Un autre onglet de ce navigateur ? Il écrit sa partie et s'arrête avant qu'on la lise.
  const others = new BroadcastChannel('gougou-poke');
  others.onmessage = () => {
    if (mode === 'attente' || mode === 'arrêt') return;
    if (mode === 'direct') Save.store(player);
    stolen();
  };
  others.postMessage(0);
  let account;
  try {
    const res = await fetch('/api/poke/open', { method: 'POST' });
    if (res.status === 401) return location.replace('/#jeu');
    if (!res.ok) throw new Error(res.status);
    account = await res.json();
  } catch {
    windowed('erreur.exe', node('h2', { textContent: 'Sauvegarde injoignable' }), node('p', { textContent: 'Le serveur ne répond pas. Ta partie n’est pas perdue, réessaie dans un instant.' }), button('Réessayer', () => location.reload(), 'main'));
    return;
  }
  const key = `-u${account.id}`;
  const PARTS = ['player', 'save', 'settings'];
  const revKey = `poke-rev${key}`;
  // Même version des deux côtés : ce navigateur a le plus récent, y compris une partie
  // importée ou effacée depuis le jeu. Sinon, c'est le serveur qui fait foi.
  if (account.data && localStorage.getItem(revKey) !== String(account.rev)) {
    const bytes = Uint8Array.from(atob(account.data), (c) => c.charCodeAt(0));
    const saved = JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    for (const part of PARTS) saved[part] ? localStorage.setItem(part + key, JSON.stringify(saved[part])) : localStorage.removeItem(part + key);
    localStorage.setItem(revKey, account.rev);
  }
  const isNew = !localStorage.getItem(`save${key}`);
  if (!localStorage.getItem(`settings${key}`)) localStorage.setItem(`settings${key}`, JSON.stringify({ 'translation.language': 'fr' }));

  let sentAt = 0;
  let sending = false;
  let sentText = '';
  async function send() {
    if (sending || mode === 'arrêt') return;
    const [p, s, t] = PARTS.map((part) => localStorage.getItem(part + key));
    if (!p || !s) return;
    const text = `{"player":${p},"save":${s},"settings":${t || '{}'}}`;
    if (text === sentText) return;
    sending = true;
    sentAt = now();
    try {
      const body = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
      const resume = { caught: App.game.party.caughtPokemon.length, badges: App.game.badgeCase.badgeCount() };
      const res = await fetch('/api/poke/save', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/octet-stream', 'X-Poke-Holder': account.holder, 'X-Poke-Resume': JSON.stringify(resume) },
        body,
      });
      if (res.status === 409) return stolen();
      if (res.status === 401) return tell('Reconnecte-toi sur gougou', 'warn');
      if (!res.ok) throw new Error(res.status);
      localStorage.setItem(revKey, (await res.json()).rev);
      sentText = text;
      tell('gougou');
    } catch {
      tell('Hors ligne, sauvegardé ici', 'warn');
    } finally {
      sending = false;
    }
  }
  function stolen() {
    mode = 'arrêt';
    window.onbeforeunload = null;
    chip.remove();
    windowed('pause.exe', node('h2', { textContent: 'Partie ouverte ailleurs' }), node('p', { textContent: 'Tu joues sur un autre appareil ou dans un autre onglet. Rien n’est perdu : tu peux reprendre ici.' }), button('Reprendre ici', () => location.reload(), 'main'));
  }

  // ---------- le jeu ----------
  let last = now(); // heure jusqu'à laquelle la partie a avancé
  const store = Save.store;
  Save.store = function (...args) {
    if (mode === 'arrêt') return;
    store.apply(this, args);
    if (now() - sentAt > SEND_EVERY) send();
  };
  document.addEventListener('visibilitychange', () => document.hidden && send());

  // Bonus hors ligne d'origine (moitié des Pokédollars, 24 h au plus) : le rejeu le remplace.
  Game.prototype.computeOfflineEarnings = () => {};
  const initialize = Game.prototype.initialize;
  Game.prototype.initialize = function () {
    // La partie s'ouvre à l'heure où on l'avait laissée : météo, offres et quêtes de ce jour-là.
    if (!isNew && player._lastSeen) last = Math.min(now(), Math.max(player._lastSeen, now() - LONGEST));
    if (now() - last > 60000) clock.at = last;
    try {
      initialize.call(this);
    } finally {
      clock.release(last);
    }
    if (isNew) this.profile.name(account.name);
  };
  const start = Game.prototype.start;
  Game.prototype.start = function () {
    start.call(this);
    // Sa boucle saute des battements dès que l'onglet traîne : la nôtre les compte.
    cancelAnimationFrame(this.frameRequest);
    this.worker?.terminate();
    document.body.append(chip);
    tell('gougou');
    mode = 'direct';
    const beat = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${TICK})`])));
    beat.onmessage = advance;
    advance();
  };
  function advance() {
    if (mode !== 'direct') return;
    const due = Math.floor((now() - last) / TICK);
    if (due > 50) return replay();
    for (let i = 0; i < due; i++) {
      last += TICK;
      App.game.gameTick();
    }
  }

  // ---------- rejeu ----------
  const tally = () => {
    const s = App.game.statistics;
    return { beaten: s.totalPokemonDefeated(), caught: s.totalPokemonCaptured(), hatched: s.totalPokemonHatched(), shiny: s.totalShinyPokemonCaptured() + s.totalShinyPokemonHatched(), species: App.game.party.caughtPokemon.length, money: App.game.wallet.currencies[GameConstants.Currency.money]() };
  };
  // Mêmes règles, sans le superflu : pas de notifications, succès vérifiés chaque minute
  // simulée, expérience versée toutes les 20 s, écriture sur disque toutes les 5 s réelles,
  // événements ignorés quand ils n'ont pas de compte à rebours.
  function lighten() {
    const party = Object.getPrototypeOf(App.game.party);
    const plot = Object.getPrototypeOf(App.game.farming.plotList[0]);
    const event = Object.getPrototypeOf(App.game.specialEvents.events[0]);
    const kept = [[Notifier, 'notify'], [AchievementHandler, 'checkAchievements'], [Save, 'store'], [party, 'gainExp'], [plot, 'update'], [event, 'tick']].map(([o, k]) => [o, k, o[k]]);
    const [, check, write, , grow, countdown] = kept.map(([, , fn]) => fn);
    let seconds = 0;
    let exp = 0;
    let wrote = now();
    Notifier.notify = () => {};
    AchievementHandler.checkAchievements = function () {
      if (++seconds % 60 === 0) check.call(this);
      if (seconds % 20 === 0) pour();
    };
    party.gainExp = function (amount = 0, level = 1, trainer = false) {
      exp += Math.floor((amount * level * (trainer ? 1.5 : 1) * this.multiplier.getBonus('exp', true)) / 9);
    };
    function pour() {
      if (!exp) return;
      const amount = exp;
      exp = 0;
      let shadow = 0;
      for (const p of App.game.party.caughtPokemon) {
        const gained = p.gainExp(amount);
        if (p.shadow >= GameConstants.ShadowStatus.Shadow) shadow += gained;
      }
      App.game.purifyChamber.gainFlow(shadow);
    }
    Save.store = function (...args) {
      Save.counter = 0;
      if (now() - wrote < 5000) return;
      wrote = now();
      pour();
      write.apply(this, args);
    };
    // Une baie mûre attend son dresseur au lieu de pourrir pendant l'absence.
    plot.update = function (time) {
      const ripe = this.berry >= 0 && this.stage() === PlotStage.Berry;
      const { age } = this;
      const changed = grow.call(this, time);
      if (ripe && this.berry >= 0) this.age = age;
      return changed;
    };
    event.tick = function () {
      if (this.eventCalendarTimeLeft() > 0) countdown.call(this);
    };
    return () => {
      pour();
      check.call(AchievementHandler);
      for (const [o, k, fn] of kept) o[k] = fn;
    };
  }
  const { port1, port2 } = new MessageChannel(); // rend la main sans la limite d'une seconde des onglets cachés
  const breathe = () => new Promise((ok) => {
    port1.onmessage = () => ok();
    port2.postMessage(0);
  });

  async function replay() {
    mode = 'rejeu';
    const from = last;
    const long = now() - from > 60000;
    const before = tally();
    let stopped = false;
    let bar;
    let line;
    if (long) {
      bar = node('i');
      line = node('p');
      windowed('rattrapage.exe', node('h2', { textContent: 'Ta partie rattrape le temps' }), node('div', { className: 'bar' }, bar), line, button('Arrêter là', () => (stopped = true)));
    }
    const restore = lighten();
    clock.hold();
    $id('game').classList.add('hidden'); // comme le jeu le fait lui-même quand l'onglet est caché
    let failures = 0;
    let shown = 0;
    try {
      while (!stopped && mode === 'rejeu' && now() - last >= TICK) {
        const slice = performance.now() + (document.hidden ? 250 : 70);
        while (performance.now() < slice && now() - last >= TICK) {
          for (let i = 0; i < 10 && now() - last >= TICK; i++) {
            last += TICK;
            clock.at = last;
            try {
              clock.run();
              App.game.gameTick();
            } catch (e) {
              if (++failures === 1) console.error('rejeu', e);
              if (failures > 200) throw e;
            }
          }
        }
        clock.at = null;
        if (long && performance.now() - shown > 120) {
          shown = performance.now();
          const [done, total] = [last - from, now() - from];
          const got = tally();
          bar.style.width = `${(100 * done) / total}%`;
          line.textContent = `${span(done)} sur ${span(total)} · ${number(got.beaten - before.beaten)} Pokémon battus`;
        }
        await breathe();
      }
    } catch (e) {
      console.error('rejeu interrompu', e);
    } finally {
      clock.at = null;
      restore();
      clock.release(last);
      if (!document.hidden) $id('game').classList.remove('hidden');
    }
    if (mode === 'arrêt') return;
    const lived = last - from;
    last = now(); // _lastSeen suit à la prochaine sauvegarde : c'est elle qui voit passer minuit
    mode = 'direct';
    Save.store(player);
    send();
    if (!long) return;
    if (lived < 5 * 60000) return $id('gougou-win')?.remove();
    recap(lived, before, tally());
  }
  function recap(lived, a, b) {
    const rows = [
      ['Pokémon battus', b.beaten - a.beaten], ['Captures', b.caught - a.caught], ['Œufs éclos', b.hatched - a.hatched],
      ['Nouvelles espèces', b.species - a.species], ['Chromatiques', b.shiny - a.shiny], ['Pokédollars', b.money - a.money],
    ].filter(([, n]) => n);
    const list = node('dl');
    for (const [name, n] of rows) list.append(node('dt', { textContent: name }), node('dd', { textContent: (n > 0 ? '+' : '−') + number(Math.abs(n)) }));
    const box = windowed('pendant_ton_absence.txt', node('h2', { textContent: `Ta partie a avancé de ${span(lived)}` }),
      rows.length ? list : node('p', { textContent: 'Tu étais en ville : pas de combat, mais la ferme, la mine et le calendrier ont continué.' }), button('Continuer', () => box.remove(), 'main'));
    box.querySelector('button').focus();
  }

  // ---------- départ ----------
  function launch() {
    Save.key = key;
    $id('saveSelector')?.remove();
    App.start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => clock.later(launch, 0));
  else launch();
})();
