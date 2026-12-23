'use strict';
/* global Atelier, Show, DuelRules */
(() => {
  const { arc, ease, range, mix, film, rect, actor, sprite, oval, poly, label, ink, gold, pink, cyan } = Atelier;
  const arena = () => document.querySelector('#duel-stage .fists');
  Show.enter.chifoumi = ({ scene }) => {
    arena().querySelectorAll('.fist-side').forEach((side, i) => {
      const a = side.animate([{ translate: `${i ? 95 : -95}% 0` }, { translate: '0 0' }], { duration: 510, easing: 'cubic-bezier(.3,1.4,.4,1)' });
      scene.defer(() => a.cancel());
    });
  };
  function scissors(g, gap, breakage = 0) {
    for (const s of [1,-1]) {
      g.save(); g.rotate(s * gap);
      if (!breakage) sprite(g, 'blade');
      else for (const end of [-1,1]) {
        const q = breakage;
        g.save(); g.translate((end*104+54)*q, s*(232*q) + 145*q*q);
        g.rotate(q * s * end * 4); g.beginPath(); g.rect(end < 0 ? -127 : 0,-55,127,110); g.clip();
        sprite(g, 'blade',0,0,1-q*q); g.restore();
      }
      g.restore();
    }
    sprite(g,'bolt',-35*breakage,220*breakage**2,1-breakage,breakage*8);
  }
  function smash(g,t) {
    const charge = ease(t,.18,.51), contact = range(t,.57,1.08);
    const x = mix(-163,47,charge) - 30 * arc(t,0,.32) - 38*ease(t,.57,.97);
    g.save(); g.translate(139,0); g.scale(-1,1); scissors(g,.41,contact); g.restore();
    if (t >= .51 && t < .88) {
      for (const s of [-1,1]) {
        const h = 42 + contact * 160;
        poly(g, ink, 80,s*h, 41,s*(h+54), 94,s*(h+38), 109,s*(h+106), 126,s*(h+12));
        poly(g, gold, 83,s*(h+10), 57,s*(h+43), 98,s*(h+30), 108,s*(h+71), 118,s*(h+19));
      }
    }
    sprite(g,'rock',x,-50*arc(t,.03,.51)-21*arc(t,.59,.9),1+.13*arc(t,.23,.51), -.26+charge*.54-.36*contact);
  }
  function wrap(g,t) {
    // La feuille passe d'abord derrière, ses deux pans se rabattent devant.
    const fly = ease(t,.04,.57), fold = ease(t,.48,.86), knot = ease(t,.84,1.09);
    const x = 170*(1-fly);
    g.save(); g.translate(0, -19*arc(t,.85,1.21));
    sprite(g,'paper', -x,-22*arc(t,0,.56),1+.24*fly,-.48*arc(t,0,.56));
    sprite(g,'rock', x,9,1-.23*fold, .21*(1-fly));
    for (const s of [1,-1]) {
      const p = ease(t, s>0?.49:.61, s>0?.79:.91);
      if (!p) continue;
      g.save(); g.scale(s,1); g.translate(-101,0); g.scale(p,1); sprite(g,'fold',101,0); g.restore();
    }
    if (knot) {
      g.fillStyle = pink; g.fillRect(-10,-94,20*knot,185); g.fillRect(-97,-18,194*knot,19);
      sprite(g,'knot',0,-11,knot+.22*arc(t,.94,1.18), .15*(1-knot));
    }
    g.restore();
  }
  function cut(g,t) {
    const run = ease(t,.05,.79), apart = range(t,.71,1.26);
    const x = 166-119*run;
    for (const s of [-1,1]) {
      g.save(); g.translate(x+apart*s*57, s*apart*152 + 111*apart**2);
      g.rotate(s*apart*1.65); g.beginPath(); g.rect(-91,s<0?-100:0,182,100); g.clip();
      sprite(g,'paper',0,0,1-apart**3); g.restore();
    }
    g.save(); g.translate(-174+254*run-56*ease(t,.84,1.22), 7*arc(t,.03,.21));
    scissors(g,.06+.4*(1-ease(t,.28,.4)+arc(t,.42,.71)+arc(t,.8,1.16))); g.restore();
    if (t>.68 && t<.93) poly(g, '#fff',-26,0,122,-5,163,0,122,5);
  }
  // Les deux bords du ciel deviennent des cases de BD après l'ouverture.
  function wings(g,x,y,focus,hit) {
    for (const dir of [-1,1]) {
      g.save(); g.scale(dir,1);
      const edge = x - (203 + 22*hit) * focus;
      poly(g,ink, x,y, edge-34,y, edge+34,-y, x,-y);
      poly(g,dir<0?Atelier.paint.leftwing:Atelier.paint.rightwing, x,y, edge-25,y, edge+43,-y, x,-y);
      for (let j=0;j<11;j++) {
        const a = (j/5-1)*y;
        poly(g,'#ffffff6b',x,a,x,a+16,edge+59,a*.55);
      }
      g.restore();
    }
  }
  Show.play.chifoumi = async (c) => {
    const { winner, picks } = c.s.log.at(-1), draw = winner === null;
    c.say('Pierre, feuille, ciseaux…');
    const box = arena();
    box.classList.add('clash'); c.scene.defer(() => box.classList.remove('clash'));
    let told = false;
    await film(c.scene, rect(box), draw ? 2.98 : 3.28, (g,t,w,h) => {
      const k = Math.min(w/760,h/310), x = w/k/2, y = h/k/2;
      g.translate(w/2,h/2); g.scale(k,k);
      const beat = t<.35 ? 0 : t<.66 ? 1 : 2;
      const p = range(t,[0,.35,.66][beat],[.35,.66,.97][beat]);
      const lift = arc(p,0,.75), recoil = arc(p,.73,1), turn = ease(t,.97,1.14);
      const change = draw ? ease(t,2.13,2.4) : ease(t,1.76,1.99), u = t-1.94;
      const sign = picks[winner], contact = draw ? 2.12 : 1.94 + [.51,.86,.71][sign];
      const since = t-contact, hit = arc(since,0,.24), hop = arc(since,.11,.52);
      const focus = ease(t,draw?1.86:2.11,contact) * (1-ease(t,draw?2.68:3.03,draw?2.98:3.28));
      if (focus) wings(g,x,y,focus,hit);
      const tap = draw ? ease(t,1.75,2.13) - ease(t,2.25,2.65) : 0;
      const result = t > (draw ? 2.27 : 2.96);
      if (result && !told) {
        told = true; c.tell();
        if (!draw) { c.react(winner,'joie'); c.react(1-winner,'triste'); }
      }
      if (t < .97) label(g, ['PIERRE','FEUILLE','CISEAUX'][beat],0,-2,37+recoil*8,[cyan,'#99ff84',gold][beat],184,10);
      for (const i of [0,1]) {
        const seat = i ? 1-c.you : c.you, dir = i ? -1 : 1;
        const reacts = since > .04, happy = reacts && (draw || winner===seat), s = picks[seat];
        const jump = happy ? hop : 0, flinch = happy ? 0 : hit;
        actor(g,c.persos[seat],dir*(65-x+focus*34-14*flinch),y-6-52*jump,124+99*focus,t,{
          dir, look:1, up:-.8, tilt:lift*.19-.27*flinch, left:happy?.91:.1, right:happy?1:.27+.65*flinch,
          lean:.16*focus-.32*flinch, legs:.7*jump, squash:.14*recoil+.19*hit-.09*jump, wave:.17*Math.sin(12*t)+.47*hit,
          eyes:happy?'happy':reacts?'cross':t>1.17&&t<1.46||focus?'wide':'open', mouth:reacts&&!happy?'sad':turn?'open':'smile',
        });
        if (change===1) continue;
        g.save(); g.scale(dir,1);
        // Aucun signe ni indice du vainqueur pendant les trois temps. Puis 620 ms à découvert.
        const opened = t>=.99 ? s : 0;
        const reach = draw ? [34,116,112][s] : 0;
        g.translate(mix(-212,-reach,tap), -19-lift*(27+beat*6)+21*recoil-18*arc(t,1.02,1.29));
        g.rotate(Math.PI/2 - lift*.46 + .12*recoil - .1*tap);
        const size = (.91 + .14*arc(t,.99,1.23)) * (1-change) * (draw ? 1-.28*tap : 1);
        g.scale(size,size*(1-.29*arc(t,.89,1.05)));
        sprite(g,`hand${i}${opened}`); g.restore();
        if (t>=1.14 && t<1.79) label(g,DuelRules.SIGNS[s],-dir*173,110,35,'#fff',156,8);
      }
      if (change && !draw) {
        // Suivi du point de contact puis bref arrêt, sans ralentir la manche.
        const zoom = change * (1 + [.4,.29,.37][sign]*focus + .12*hit);
        const pan = [48,0,91][sign] * focus * (1-ease(since,.12,.43));
        g.save(); g.scale(winner===c.you?1:-1,1);
        g.translate(-pan + 13*hit*Math.sin(since*48), 9*hit);
        g.scale(zoom,zoom);
        [smash,wrap,cut][sign](g,Math.max(0,u-.068*range(since,0,.068))); g.restore();
      }
      if (draw && t>2.12) {
        const together = ease(t,2.12,2.48);
        sprite(g,'heart',0,-25-53*together,together*1.2);
        if (result) label(g,'Égalité',0,50,43,'#fff',194,10);
      }
    });
    c.reveal();
  };
})();
