'use strict';
/* global Atelier, Show, DuelRules */
(() => {
  const { range, ease, arc, mix, rect, frame, film, sprite, oval, poly, label, ink, cyan, pink, gold } = Atelier;
  const { FLEET } = DuelRules;
  const stage = document.querySelector('#duel-stage');
  Show.enter.naval = ({ scene }) => {
    stage.querySelectorAll('.ship').forEach((ship, i) => {
      const a = ship.animate([{ translate: '0 -120%', opacity: 0 }, { translate: '0 20%', offset: .7 }, {}], { duration: 380, delay: i * 58, fill: 'backwards' });
      scene.defer(() => a.cancel());
    });
  };
  function wave(g, t, y, color, size, phase) {
    g.beginPath(); g.moveTo(-1000, 900);
    const offset = (t * phase) % size;
    for (let x = -1000 + offset; x < 1100; x += size) {
      g.lineTo(x, y); g.quadraticCurveTo(x + size / 2, y + size * .29, x + size, y);
    }
    g.lineTo(1200,900); g.fillStyle = color; g.fill();
  }
  function spray(g, u, x, size) {
    const rise = arc(u, 0, .54);
    if (rise) {
      g.save(); g.translate(x, 58); g.scale(.65 + u, rise); sprite(g, 'foam', 0, 0, size); g.restore();
    }
    for (let i = 0; i < 21; i++) {
      const a = range(u, i % 4 * .025, .57 + i % 6 * .041);
      if (!a || a === 1) continue;
      const dir = (i % 2 ? 1 : -1) * (50 + i * 11);
      sprite(g, 'drop', x + dir * a * size, 45 - size * (102 + i * 67 % 142) * 4*a*(1-a), (.36 + i%3*.22)*size, a*3 + dir*.003);
    }
  }
  // Les deux tronçons pivotent autour de la déchirure et passent sous la vague avant.
  function hull(g, id, u, broken) {
    const split = broken ? ease(u,.27,.68) : 0;
    const sink = broken ? ease(u,.51,1.66) : 0;
    const bob = 6 * Math.sin(u * 10) - 25 * arc(u, .02, .38);
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * (split * 30 + sink * 68), bob + sink * 350);
      g.rotate(-s * (split * .33 + sink * .89));
      g.beginPath(); g.moveTo(0,-270); g.lineTo(9,-41); g.lineTo(-14,-7); g.lineTo(10,16); g.lineTo(-2,99);
      g.lineTo(310*s,129); g.lineTo(310*s,-270); g.clip();
      sprite(g, 'hull' + id, 0, 0, .88);
      g.restore();
    }
    for (let i = 0; i < 13; i++) {
      const p = range(u, i*.044, .48+i*.044);
      if (p && p < 1) oval(g, 78 * p + 18 * Math.sin(i), 2-225*p, 40*p, 36*p, ['#615586','#493974','#b7abdb'][i%3]);
    }
    for (const i of [-1,1,0]) {
      const a = u - Math.abs(i)*.095;
      sprite(g, 'flame', i * (46 + 68*split), 28 + sink*210, arc(a, .12, .75) * (i ? .57 : .97), .12 * Math.sin(a*32+i));
    }
  }
  Show.play.naval = async (c) => {
    const { paint } = Atelier;
    if (c.old.phase === 'setup') {
      c.reveal(); c.tell();
      if (c.s.phase !== 'play') return;
      return film(c.scene, frame(), .71, (g, t, w, h) => {
        g.translate(w * (1 - ease(t,0,.68)), 0);
        wave(g,t*5,h*(1-arc(t,0,.69)), '#fff', 76, 80);
        wave(g,t*5,h*(1-arc(t,0,.69))+18, paint.water, 90, 60);
      });
    }
    const { seat, cell, hit, sunk } = c.s.last;
    const mine = seat === c.you, dir = mine ? -1 : 1, fin = c.s.phase === 'end';
    const sea = stage.querySelectorAll('.sea')[mine ? 0 : 1];
    const r = rect(sea.children[cell]), f = frame();
    const id = 'ABCDEFGHIJ'[cell % 10] + (1 + Math.floor(cell / 10));
    const x = r.x + r.w/2 - f.x, y = r.y + r.h/2 - f.y;
    const outside = y < 0 || y > f.h;
    const broken = sunk !== null, duration = broken ? (fin ? 2.53 : 2.32) : hit ? 1.24 : 1.11;
    // Un touché ne renseigne que le propriétaire de la coque. Même au
    // ralenti, l'attaquant ne voit le profil réel qu'en cas de naufrage.
    const target = !mine && hit ? c.s.mine.fleet.findIndex((ship,i) => DuelRules.cells(ship, FLEET[i].n).includes(cell)) : 'Unknown';
    const zoom = Math.min(f.w/660, f.h/410);
    const seed = cell * 17 % 97;
    let exposed = false;
    c.say(mine ? `Tir en ${id}…` : `Tir reçu en ${id}…`);
    await film(c.scene, f, duration, (g, t, w, h) => {
      const open = ease(t, .035, .29) - ease(t, duration-.28, duration);
      const u = t - .45;
      // Même si la grille est sous le pli, la lunette s'ouvre dans le champ visible.
      const cx = mix(outside ? w/2 : x, w/2, open), cy = mix(outside ? h*.88 : y, h/2, open);
      const wide = mix(r.w, w*.96, open), high = mix(r.h, Math.min(h*.94, 455*zoom), open);
      if (!exposed && u >= (broken ? 1.18 : .15)) {
        exposed = true; c.reveal(); c.tell();
        c.react(seat, hit ? 'joie' : 'triste'); c.react(1-seat, hit ? 'triste' : 'joie');
      }
      g.translate(cx, cy); g.fillStyle = ink; g.fillRect(-wide/2-4,-high/2-4,wide+8,high+8);
      g.beginPath(); g.rect(-wide/2,-high/2,wide,high); g.clip();
      g.fillStyle = mine ? paint.port : paint.starboard; g.fillRect(-w,-h,2*w,2*h);
      const k = zoom * (1 + .21 * arc(t,.18,.72) - .08 * ease(u,.35,1.35));
      g.save(); g.scale(k, k);
      g.translate(dir*98*(1-ease(t,0,.45)), Math.sin(55*u)*arc(u,0,.28)*11);
      oval(g, 202 - seed, -88, 59,59,gold);
      sprite(g, 'bank', -267 + t*31,-43,.89); sprite(g, 'bank', 275 - t*18,-68,.63);
      wave(g,t,-11,paint.swell,68,58);
      wave(g,t,15,paint.surf,84,-85);
      if (u < 0) {
        const p = range(t,.03,.45), a = (1-p)*dir;
        for (let i = 1; i <= 8; i++) oval(g, 425*a + i*18*dir, 39-244*(1-p*p)-i*13, 23-i*2, 15-i, '#fff');
        sprite(g, 'shell',425*a,39-244*(1-p*p),1.3, Math.atan2(488*p,-dir*425));
      } else if (!hit) spray(g,u,0,1.13);
      else {
        hull(g, sunk ?? target, Math.max(0,u-.065), broken);
        for (const s of [-1,1]) {
          spray(g,u-.02,s*130,.44);
          if (broken) spray(g, u-.81, s*155,.83);
        }
      }
      wave(g,t,46+7*Math.sin(t*7),paint.foam,78,106);
      wave(g,t,58+7*Math.sin(t*7),paint.inshore,78,106);
      wave(g,t,107,paint.deep,97,-66);
      for (let j = 0; j < 17; j++) oval(g, (j*119 + t*92)%990-490, 82+j*23%136, 8+j%4*10, 2, cyan);
      g.restore();
      if (open > .63) {
        g.scale(zoom,zoom);
        const msg = u < .15 ? (mine ? 'Ton tir' : 'Tir reçu') : !hit ? 'À l’eau' : !broken ? 'Touché' : u < 1.12 ? FLEET[sunk].name : fin ? 'Dernier navire coulé' : 'Coulé';
        g.fillStyle = ink; g.fillRect(-188,130,376,52);
        label(g, id, -143, 156, 31, mine ? cyan : pink, 71);
        label(g, msg, 37, 156, 30, '#fff', 276);
      }
    });
  };
})();
