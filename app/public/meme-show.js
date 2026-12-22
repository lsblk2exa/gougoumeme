'use strict';
/* global Atelier, Show, FX, $ */
// Le tirage, le vote et le décompte restent dans les marges du cliché.
const MemeShow = (() => {
  const { arc, ease, range, rect, film, sprite, actor, oval, label, ink, gold, cyan } = Atelier;
  function cue(play) {
    if (document.hidden || document.body.dataset.tab !== 'jeu' || FX.calm.matches) return;
    const s = FX.scene();
    Promise.resolve(play(s)).finally(s.end);
  }
  function hide(s, node) {
    node.style.visibility = 'hidden';
    s.defer(() => node.style.visibility = '');
  }
  function round(last) {
    cue((s) => {
      const slot = $('#gc-tpl'), b = rect(slot), name = Show.mine() || 'gougou';
      s.anim($('#gc-round'), [{ transform: 'translateX(-110%)' }, { transform: 'translateX(7%) rotate(3deg)' }, { transform: 'none' }], { duration: 480 });
      if (b.w < 55) return s.anim($('#gc-round'), [{ opacity: .4 }, { opacity: 1 }], { duration: 530 });
      hide(s, slot);
      // Le nom peut encore être vide pendant le téléchargement du modèle.
      b.y += b.h / 2 - 19; b.h = 38;
      return film(s, b, 1.38, (g, t, w, h) => {
        const x = (w + 96) * ease(t, 0, 1.38) - 48, step = Math.sin(t * 27);
        const ribbon = Math.min(290, w - 12) * ease(t, .35, .76) * (1 - ease(t, 1.13, 1.38));
        if (ribbon > 0) {
          g.save(); g.translate(w / 2, h / 2);
          g.fillStyle = last ? gold : cyan;
          g.fillRect(-ribbon / 2, -h * .39, ribbon, h * .78);
          label(g, last ? 'Tout se joue ici !' : 'À toi de jouer !', 0, 0, h * .59, ink, ribbon * .92);
          g.restore();
        }
        const leap = arc(t, .35, .91);
        actor(g, name, x, h - 2 - 4 * leap, h * .88, t, { legs: .79 * step, lean: .15, right: .95, left: .45 * step, wave: step * .26, eyes: leap > .7 ? 'happy' : 'open' });
        sprite(g, last ? 'crown' : 'flag', x + .56 * h, h * .42 - 4 * leap, last ? .22 : .3, step * .19);
        for (let i = 0; i < 5; i++) oval(g, x - 24 - 17 * i, h * .78 + 3 * Math.sin(t * 26 + i), 8 - i, 2, last ? gold : cyan);
      });
    });
  }
  function post() {
    cue((s) => {
      const b = rect($('#gc-wait'));
      b.y -= 51; b.h = 50;
      return film(s, b, .91, (g, t, w) => {
        const u = ease(t, .16, .91);
        const x = w * .5 - 24 * arc(t, 0, .35) + (w * .5 + 60) * u;
        sprite(g, 'mail', x, 26 + 46 * (1 - ease(t, 0, .15)) - 6 * arc(t, .22, .82), .51, .22 - .41 * arc(t, .08, .68));
        for (let i = 0; i < 4; i++) sprite(g, 'heart', x - 49 - i * 31, 25 + 9 * Math.sin(u * 7 + i), .37 * ease(t, .15 + i * .06, .3 + i * .06) * (1 - u), .25);
      });
    });
  }
  function arrive() {
    cue(async (s) => {
      const photo = $('#gv-img');
      // Pas de mouvement sur le cliché précédent pendant le décodage du nouveau.
      await Promise.race([photo.decode().catch(() => {}), s.gone]);
      if (s.stopped) return;
      await Promise.all([
        s.anim(photo, [{ transform: 'translateY(-5%) scale(.91) rotate(-2deg)' }, { transform: 'translateY(1%) scale(.98) rotate(.5deg)' }, { transform: 'none' }], { duration: 435 }),
        ...[...document.querySelectorAll('.vote-btn')].map((btn, i) => s.anim(btn, [{ transform: 'translateY(5px) scale(.91)' }, { transform: 'none' }], { duration: 235, delay: 184 + 41 * i, fill: 'backwards' })),
      ]);
    });
  }
  const vote = () => cue((s) => s.anim($('.vote-btn.on'), [{ transform: 'scale(.84)' }, { transform: 'rotate(-4deg)' }, { transform: 'none' }], { duration: 320 }));
  function note(score) {
    cue((s) => {
      s.anim($('#gv-reveal'), [{ transform: 'translateX(-16px)', opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 250 });
      s.anim($('.average'), [{ transform: 'scale(.2) rotate(25deg)' }, { transform: 'scale(1.13) rotate(-7deg)' }, { transform: 'none' }], { duration: 440, delay: 180, fill: 'backwards' });
      // Cinq cœurs dans la barre du haut, dernier cœur rempli au prorata.
      const b = rect($('#gv-count'));
      b.y -= 6; b.h += 12;
      const offset = (b.w + 88) / 2;
      const d = Math.min(42, (b.w - 88) / 5.3, b.h * .85);
      if (d < 13) return s.anim($('#gv-count'), [{ opacity: .6 }, { opacity: 1 }], { duration: 650 });
      return film(s, b, 2.15, (g, t, w, h) => {
        const fill = score * ease(t, .33, 1.18);
        for (let i = 0; i < 5; i++) {
          const u = t - i * .062;
          const k = d / 75 * (ease(u, 0, .28) + arc(u, .28, .53) * .17 - ease(u, 1.6, 1.89));
          g.save(); g.translate(offset + (i - 2) * d, h * .51);
          g.globalAlpha = .3; sprite(g, 'heart', 0, 0, k); g.globalAlpha = 1;
          g.beginPath(); g.rect(-d / 2, -d, d * range(fill, i, i + 1), d * 2); g.clip();
          sprite(g, 'heart', 0, 0, k); g.restore();
        }
      });
    });
  }
  function results(end, sorted) {
    cue(async (s) => {
      const cards = [...document.querySelectorAll('.rmeme, #gr-scores li')];
      const deal = cards.map((node, i) => s.anim(node, [{ transform: 'scale(.88) translateY(-4%)', opacity: .3 }, { transform: 'none', opacity: 1 }], { delay: Math.min(i, 8) * 65, duration: 370, fill: 'backwards' }));
      if (!end) return Promise.all(deal);
      const b = rect($('#gr-podium'));
      const cast = [...document.querySelectorAll('.step .perso')].map((node, i) => {
        const r = rect(node), x = r.x - b.x + r.w / 2, y = r.y - b.y + r.h * .945;
        hide(s, node);
        return { x, y, name: node.dataset.actor, size: r.w * .9, won: sorted[i].score === sorted[0].score };
      });
      await film(s, b, 2.85, (g, t, w, h) => {
        cast.forEach(({ x, y, name, size, won }, i) => {
          const u = t - (cast.length - i - 1) * .28;
          const land = ease(u, .1, .62), hit = arc(u, .6, .82), jump = arc(u, .8, 1.18);
          const cheer = arc(t, 1.65 + i * .08, 2.29 + i * .08);
          const dx = (x > w / 2 ? 1 : -1) * (1 - land) * 36;
          const feet = y + (h + size - y) * (1 - land) - size * (.16 * jump + .14 * cheer);
          oval(g, x, y + 1, size * .29 * land, 3, ink);
          actor(g, name, x + dx, feet, size, t, {
            dir: x > w / 2 ? -1 : 1, look: i ? .9 : 0, legs: .57 * (1 - land + jump), wave: .39 * (hit - jump + cheer),
            squash: hit * .25, lean: .23 * (jump - hit), eyes: hit > .5 ? 'shut' : won || cheer ? 'happy' : 'open', mouth: won || cheer ? 'open' : 'smile',
            crown: won ? ease(t, 1.2, 1.68) * (1 - ease(t, 2.57, 2.84)) : 0, left: won ? land : cheer, right: jump + cheer,
          });
          if (won) for (const sign of [-1, 1]) {
            const p = range(t, 1.59, 2.72);
            sprite(g, 'heart', x + sign * size * (.45 + p * .15), y - size * (.37 + .61 * arc(p, 0, 1)), arc(p, 0, 1) * .41, sign * p);
          }
        });
      });
    });
  }
  const count = (n) => cue((s) => s.anim($('#gc-timer'), [{ transform: 'scale(.86)' }, { transform: `scale(1.17) rotate(${n % 2 ? 5 : -5}deg)` }, { transform: 'none' }], { duration: 470 }));
  return { round, post, arrive, vote, note, results, count };
})();
