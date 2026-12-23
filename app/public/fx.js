'use strict';
// Une scène possède son horloge, ses calques, ses animations et ses restaurations.
// La coupure est synchrone : le bouton sous le pointeur reste utilisable.
const FX = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set();
  const layer = document.createElement('div');
  layer.id = 'fx';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  function scene() {
    const clean = [];
    let leave;
    const self = {
      started: performance.now(),
      scroll: window.scrollY,
      gone: new Promise((ok) => (leave = ok)),
      get stopped() { return !active.has(self); },
      defer(fn) { if (self.stopped) fn(); else clean.push(fn); },
      anim(node, frames, options) {
        if (self.stopped || !node) return;
        const a = node.animate(frames, { easing: 'cubic-bezier(.2,.7,.3,1)', ...options });
        self.defer(() => a.cancel());
        return a.finished.catch(() => {}); // annulation normale, y compris au remplacement du plateau
      },
      end() {
        if (!active.delete(self)) return;
        for (const fn of clean.reverse()) fn();
        leave();
      },
    };
    active.add(self);
    return self;
  }
  function skip() {
    for (const s of active) s.end();
  }
  // Le deuxième appui d'un double-clic ne doit pas avaler la scène qui vient
  // de démarrer. Chaque riposte a son propre délai ; Échap reste immédiat.
  document.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.theme')) return;
    const now = performance.now();
    for (const s of active) if (now - s.started >= 450) s.end();
  }, true);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && skip());
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('sleep', document.hidden);
    if (document.hidden) skip();
  });
  calm.addEventListener('change', skip);
  window.addEventListener('resize', skip);
  // Sur téléphone, l'accueil plus haut que le plateau a déjà défilé lors
  // de la mesure du cadre ; son événement arrive seulement à l'image suivante.
  window.addEventListener('scroll', () => {
    for (const s of active) if (s.scroll !== window.scrollY) s.end();
  });
  window.addEventListener('pagehide', skip);
  return { calm, scene, skip, clamp: (t) => Math.max(0, Math.min(1, t)) };
})();
