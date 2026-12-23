'use strict';
/* global Atelier, Show, FX, $ */
// Le tirage, le vote et le décompte restent dans les marges du cliché.
const MemeShow = (() => {
  const { arc, ease, range, rect, film, sprite, actor, oval, poly, label, ink, gold, cyan, pink, lilac } = Atelier;
  function cue(play) {
    if (document.hidden || document.body.dataset.tab !== 'jeu' || FX.calm.matches) return;
    const s = FX.scene();
    Promise.resolve(play(s)).finally(s.end);
  }
  function hide(s, node) {
    node.style.visibility = 'hidden';
    s.defer(() => node.style.visibility = '');
  }
  // Deux canons tirent depuis le bas. La découpe garde la photo intacte.
  function party(g, t, w, h, photo, amount) {
    if (t <= 0) return;
    g.save(); g.beginPath(); g.rect(0,0,w,h);
    g.rect(photo.x,photo.y,photo.w,photo.h); g.clip('evenodd');
    for (let i=0; i<amount; i++) {
      const u = t - (i%7)*.043 - (i%3)*.23;
      if (u < 0) continue;
      const dir = i%2 ? 1 : -1;
      const x = (dir>0 ? 0 : w) + dir * (w*(.05 + (i*37%100)*.008)*u + 19*Math.sin(u*6+i));
      const y = h*(.98 - (1.3 + i*31%53*.016)*u + .83*u*u);
      if (y>h+20 || y< -20) continue;
      g.save(); g.translate(x,y); g.rotate(i+u*(8+i%6));
      if (i%9===0) sprite(g, i%2 ? 'heart' : 'shine', 0,0,.32);
      else {
        g.fillStyle = [gold,pink,cyan,lilac,'#99ff84'][i%5];
        g.fillRect(-8,-4,16,10*Math.cos(i+u*12));
      }
      g.restore();
    }
    g.restore();
  }
  function round(last) {
    cue((s) => {
      const name = Show.mine() || 'gougou';
      const text = last ? 'DERNIÈRE MANCHE' : $('#gc-round').textContent.toUpperCase();
      // Le canevas peut grandir au décodage. On ouvre sur le modèle une fois
      // le titre reparti, sans retarder le chargement ni toucher à la saisie.
      const photo = $('#canvas'); hide(s,photo);
      return film(s, $('#canvas-wrap'), .98, (g,t,w,h) => {
        const open = ease(t,.54,.97), up = ease(t,.45,.67);
        if (up===1 && photo.style.visibility) photo.style.visibility = '';
        for (const dir of [-1,1]) {
          g.save(); g.translate(w/2+dir*w*.52*open,-open*h*.26);
          g.scale(dir*w/600,h/294); sprite(g,last?'satin':'velvet'); g.restore();
        }
        if (up===1) return;
        g.translate(w/2,h*(.57-up));
        const k = Math.min(w/680,h/396) * (.72+.28*ease(t,0,.15)+.09*arc(t,.08,.23));
        g.scale(k,k);
        actor(g,name,0,-12,172,t,{left:.89,right:1,eyes:'happy',mouth:'open',tilt:.16*Math.sin(t*13),wave:.3*arc(t,0,.37)});
        for (const dir of [-1,1]) sprite(g,last?'cup':'flag',dir*177,-100+17*Math.sin(t*11),.78,dir*.25);
        g.rotate(-.045); g.fillStyle=ink; g.fillRect(-290,-41,580,92);
        g.fillStyle=last?gold:cyan; g.fillRect(-283,-34,566,78);
        label(g,text,0,4,last?51:62,ink,538);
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
      // La boîte de l'image est souvent bien plus large que le cliché (contain).
      const stage = rect($('.vote-stage')), img = $('#gv-img'), photo = rect(img);
      photo.x -= stage.x; photo.y -= stage.y;
      if (img.naturalWidth) {
        const scale = Math.min(photo.w/img.naturalWidth,photo.h/img.naturalHeight);
        const w = img.naturalWidth*scale, h = img.naturalHeight*scale;
        photo.x += (photo.w-w)/2; photo.y += (photo.h-h)/2; photo.w=w; photo.h=h;
      }
      const great = score >= 4;
      const cheer = film(s,stage,great?2.77:1.55,(g,t,w,h) => {
        if (great) party(g,t-.49,w,h,photo,score===5 ? 165 : 106);
        const k = arc(t,.05,.54) + (great ? arc(t,.54,1.14) + arc(t,1.14,1.79) : 0);
        g.lineWidth=7*k; g.strokeStyle=great?gold:cyan;
        if (k) g.strokeRect(photo.x-5,photo.y-5,photo.w+10,photo.h+10);
        if (great) for (const d of [-1,1]) {
          const gap = Math.min(photo.x, w-photo.x-photo.w);
          if (gap>76) sprite(g,'cup',w/2+d*(w-gap)/2,photo.y+photo.h/2-31*k,Math.min(1,gap/185)*ease(t,.25,.68)*(1-ease(t,1.8,2.4)),d*.18*k);
        }
      });
      // Cinq cœurs dans la barre du haut, dernier cœur rempli au prorata.
      const b = rect($('#gv-count'));
      b.y -= 6; b.h += 12;
      const offset = (b.w + 88) / 2;
      const d = Math.min(42, (b.w - 88) / 5.3, b.h * .85);
      if (d < 13) return cheer;
      const hearts = film(s, b, 2.15, (g, t, w, h) => {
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
      return Promise.all([hearts,cheer]);
    });
  }
  function results(end, sorted) {
    cue(async (s) => {
      const cards = [...document.querySelectorAll(end ? '.ranking, .rmeme figcaption' : '.rmeme, #gr-scores li')];
      const deal = cards.map((node, i) => s.anim(node, [{ transform: 'scale(.88) translateY(-4%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: end ? 1750 : Math.min(i, 8) * 65, duration: 370, fill: 'backwards' }));
      if (!end) return Promise.all(deal);
      const b = rect($('.results'));
      const local = (node) => {
        const r = rect(node); r.x -= b.x; r.y -= b.y; return r;
      };
      const stage = local($('#gr-podium')), head = local($('#gr-title')), photo = local($('#gr-memes'));
      const list = local($('.ranking'));
      const leaders = sorted.filter((p) => p.score === sorted[0].score);
      const title = leaders.length > 3 ? `Égalité à ${leaders.length} !` : leaders.map((p) => p.name).join(' + ');
      hide(s,$('#gr-title')); hide(s,$('#gr-podium'));
      const cast = [...document.querySelectorAll('#gr-podium .step')].map((node,i) => {
        const r = local(node.querySelector('.pplace'));
        const rank = Number(node.querySelector('.pplace').textContent);
        return { ...r, rank, player: sorted[i], name: node.querySelector('.perso').dataset.actor };
      });
      await film(s, b, 3.88, (g,t,w,h) => {
        const reveal = ease(t,1.51,1.78), pop = arc(t,1.74,2.13);
        if (!reveal && list.x>photo.x) {
          const k = ease(t,0,.4) - ease(t,1.2,1.51);
          sprite(g,'cup',list.x+list.w/2,list.y+list.h/2+9*Math.sin(9*t),k*1.14,.18*Math.sin(t*7));
        }
        party(g,t-1.42,w,h,photo,w>600?239:136);
        g.save(); g.beginPath(); g.rect(stage.x,stage.y,stage.w,stage.h); g.clip();
        for (const {x,y,w:width,h:height,rank,player,name} of cast) {
          const won = rank===1, mid = x+width/2, bottom = y+height;
          const u = t - (won ? 1.14 : rank===2 ? .4 : 0);
          const land = ease(u,0,.54), hit = arc(u,.47,.77), jump = arc(u,.75,1.22) + arc(u,1.58,2.13);
          const top = bottom-height*land, size = Math.min(93,width*.8);
          const { paint } = Atelier;
          const color = [ink,paint.gold,paint.cyan,paint.pink][rank];
          if (won && !reveal) {
            const dx = 40*Math.sin(t*7);
            poly(g,paint.spotlight,mid+dx,stage.y,mid-width*.46,bottom,mid+width*.46,bottom);
            label(g,'?',mid,bottom-76-11*Math.sin(t*10),76,paint.mystery,width-12,7);
          }
          g.fillStyle=ink; g.fillRect(x,top,width,height);
          g.fillStyle=color; g.fillRect(x+3,top+3,width-6,height-6);
          if (won && !reveal) continue;
          label(g,String(rank),mid,top+height*.5+9,rank===3?23:32,ink,width-8);
          const rise = won ? reveal : land, feet = top+(1-rise)*size-jump*23;
          g.save(); g.beginPath(); g.rect(x,stage.y,width,top-stage.y); g.clip();
          oval(g,mid,top,size*.4,5,'#2a1b4766');
          actor(g,name,mid,feet,size,t,{dir:mid>stage.x+stage.w/2?-1:1,look:won?0:1,lean:.12*Math.sin(t*9),
            wave:.44*(hit-jump),squash:.23*hit,legs:.73*jump,left:won?1:jump,right:won?.86:jump,
            eyes:hit>.75?'shut':won||jump?'happy':'open',mouth:won||jump?'open':'smile',crown:won?ease(t,1.83,2.18):0});
          g.restore();
          if (land===1 && (!won || reveal===1)) label(g,player.name,mid,top+14,16,ink,width-10);
        }
        g.restore();
        g.translate(w/2,head.y+head.h/2);
        if (reveal) {
          g.scale(reveal, reveal+.16*pop);
          label(g,title,0,0,w<600?31:49,gold,w*.89,9);
        } else label(g,'Qui gagne ?',0,0,w<600?26:34,ink,head.w);
      });
    });
  }
  function count(n) {
    cue((s) => {
      const field = $('#boxes textarea:focus');
      const b = rect(field || $('#canvas-wrap'));
      b.x-=7; b.w+=14; b.y-=7; b.h+=14;
      if (field) b.w+=24;
      s.anim($('#gc-timer'), [{ transform:'scale(1.2)' }, { transform:'none' }], {duration:420});
      return film(s,b,.83,(g,t,w,h) => {
        const pulse = arc(t,0,.36) + .57*arc(t,.36,.73), color = [ink,pink,gold,cyan][n];
        g.strokeStyle=color; g.lineWidth=2+5*pulse; g.strokeRect(4,4,w-(field?32:8),h-8);
        const x = field ? w-13 : w-32, y = field ? h/2 : 26;
        label(g,String(n),x,y,(field?22:32)+6*pulse,color,40,6);
      });
    });
  }
  return { round, post, arrive, vote, note, results, count };
})();
