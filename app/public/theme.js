'use strict';
// Synchrone dans le head : pas de première image dans le mauvais thème.
(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  // Le pilote importe ce fichier en module, même si une 404 sous /poke/
  // charge, elle, le script classique comme toutes les pages du site.
  const poke = !document.currentScript && location.pathname.startsWith('/poke/');
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  if (!poke) document.head.append(meta);

  // Les préférences du jeu et du lecteur ne doivent pas bloquer le démarrage
  // quand le navigateur interdit le stockage ou que le quota est épuisé.
  const preferences = {
    getItem(key) { try { return localStorage.getItem(key); } catch { return null; } },
    setItem(key, value) { try { localStorage.setItem(key, value); } catch {} },
    removeItem(key) { try { localStorage.removeItem(key); } catch {} },
  };
  let choice = preferences.getItem('theme');
  const night = () => choice === 'sombre' || (choice !== 'clair' && system.matches);
  function label(button) {
    button.title = night() ? 'Passer en mode clair' : 'Passer en mode sombre';
    button.setAttribute('aria-label', button.title);
  }
  function apply() {
    const theme = night() ? 'sombre' : 'clair';
    if (poke) {
      root.dataset.gougou = theme;
      return;
    }
    if (root.dataset.theme === theme) return;
    if (root.dataset.theme && !matchMedia('(prefers-reduced-motion: reduce)').matches) root.dataset.swap = theme;
    root.dataset.theme = theme;
    meta.content = night() ? '#191432' : '#c3abe3';
    document.querySelectorAll('button.theme').forEach(label);
    window.dispatchEvent(new Event('gougou:theme'));
  }
  apply();
  system.addEventListener('change', apply);
  window.addEventListener('storage', (event) => {
    if (event.key === 'theme' || event.key === null) {
      choice = preferences.getItem('theme');
      apply();
    }
  });
  if (poke) return;
  window.Preferences = preferences;
  document.addEventListener('animationend', (e) => {
    if (e.target === document.body && (e.animationName === 'dusk' || e.animationName === 'dawn')) delete root.dataset.swap;
  });
  document.addEventListener('DOMContentLoaded', () => {
    for (const button of document.querySelectorAll('button.theme')) {
      label(button);
      button.addEventListener('click', () => {
        // Seul un choix contraire à l’appareil est retenu. Revenir à son réglage
        // efface ce choix : le site le suit de nouveau, ici et dans les autres onglets.
        const dark = !night();
        choice = dark === system.matches ? null : dark ? 'sombre' : 'clair';
        if (choice) preferences.setItem('theme', choice);
        else preferences.removeItem('theme');
        apply();
      });
    }
  });
})();
