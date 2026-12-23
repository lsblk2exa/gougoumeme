'use strict';

// Chargé avant PokéClicker : une horloge et des minuteries que le pilote peut accélérer.
// La page du jeu a son propre head. Ne thématiser que les ajouts de gougou.
if (window.document) import('/theme.js' + new URL(document.currentScript.src).search);
// Tant que `at` est nul, tout se comporte exactement comme d'habitude.
(() => {
  const RealDate = Date;
  const later = window.setTimeout.bind(window);
  const forget = window.clearTimeout.bind(window);
  const waiting = new Map(); // toutes les minuteries en cours ; sans `timer`, elles attendent l'horloge simulée
  let serial = 1e9;

  function arm(item, ms) {
    item.timer = later(() => {
      waiting.delete(item.id);
      item.fn(...item.args);
    }, ms);
  }
  const clock = {
    at: null,
    real: () => RealDate.now(),
    later,
    // Début du rejeu : une capture ou un combat en cours doit finir en temps simulé.
    hold() {
      for (const item of waiting.values()) {
        forget(item.timer);
        item.timer = null;
      }
    },
    // Joue, dans l'ordre, les minuteries dont l'heure simulée est passée.
    run() {
      for (;;) {
        let next = null;
        for (const item of waiting.values()) if (item.timer === null && item.at <= clock.at && (!next || item.at < next.at)) next = item;
        if (!next) return;
        waiting.delete(next.id);
        next.fn(...next.args);
      }
    },
    // Fin du rejeu : ce qui reste reprend en temps réel.
    release(now) {
      clock.at = null;
      for (const item of waiting.values()) if (item.timer === null) arm(item, Math.max(0, item.at - now));
    },
  };
  window.Date = class Date extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(clock.at ?? RealDate.now());
    }
    static now() {
      return clock.at ?? RealDate.now();
    }
  };
  window.setTimeout = (fn, ms = 0, ...args) => {
    if (typeof fn !== 'function') return later(fn, ms, ...args);
    const item = { id: ++serial, at: window.Date.now() + (Number(ms) || 0), fn, args, timer: null };
    waiting.set(item.id, item);
    if (clock.at === null) arm(item, ms);
    return item.id;
  };
  window.clearTimeout = (id) => {
    const item = waiting.get(id);
    if (!item) return forget(id);
    waiting.delete(id);
    if (item.timer !== null) forget(item.timer);
  };
  window.GougouClock = clock;
})();
