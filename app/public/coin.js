'use strict';
/* global Atelier, Show */
(() => {
  const { arc, ease, range, mix, rect, film, sprite, actor, oval, poly, ink, gold, label, cyan } = Atelier;
  const sky = () => document.querySelector('#duel-stage .coin-sky');
  Show.enter.piece = ({ scene }) => {
    const a = sky().querySelector('.coin-air').animate([
      { transform: 'translateX(-180%) rotate(-200deg)' }, { transform: 'translateX(9%) rotate(9deg)', offset: .76 }, { transform: 'none' },
    ], { duration: 580, easing: 'ease-out' });
    scene.defer(() => a.cancel());
  };
  // Deux ellipses et une tranche cannelée. La rotation ne dépend PAS du tirage.
  // Au vol les reflets masquent la gravure, même image par image.
  function disc(g, x, y, r, angle, tilt, image) {
    const flat = Math.abs(Math.cos(angle)), rim = .22 * r * Math.abs(Math.sin(angle));
    const h = Math.max(.02, flat)*r;
    g.save(); g.translate(x,y); g.rotate(tilt);
    oval(g,0,rim/2,r+4,h+4,ink);
    g.fillStyle = ink; g.fillRect(-r-4,-rim/2,2*r+8,rim);
    oval(g,0,rim/2,r,h,'#cc7526');
    g.fillStyle = '#cc7526'; g.fillRect(-r,-rim/2,2*r,rim);
    for (let i=-9;i<=9;i++) {
      const a = i/10, dy = Math.sqrt(1-a*a)*h;
      g.fillStyle = i%2 ? '#f5ae32' : gold; g.fillRect(r*a,dy-rim/2,r*.05,rim);
    }
    if (image?.naturalWidth) g.drawImage(image,-r*1.08,-rim/2-h*1.08,2.16*r,2.16*h);
    else {
      oval(g,0,-rim/2,r+3,h+3,ink); oval(g,0,-rim/2,r,h,gold);
      g.translate(0,-rim/2); g.scale(r,h);
      oval(g,0,0,.81,.81,'#ffa83d'); oval(g,0,0,.73,.73,'#ffd658');
      g.clip();
      const u = Math.sin(angle)*.76;
      poly(g,'#fff9cf',u-1.1,1,u+.12,-1,u+.72,-1,u-.5,1);
      poly(g,'#fff',u-.36,1,u+.86,-1,u+1,-1,u-.22,1);
    }
    g.restore();
  }
  Show.play.piece = async (c) => {
    const { seat, call, side, winner } = c.s.log.at(-1);
    const box = sky(), world = box.querySelector('.coin-world'), air = box.querySelector('.coin-air');
    const images = air.querySelectorAll('img');
    const caller = seat === c.you ? 1 : -1;
    const b = rect(box), coin = rect(air);
    const travel = Math.max(0,world.offsetHeight - box.clientHeight);
    const phase = Math.random()*Math.PI;
    const landing = 3.03;
    c.say('La pièce est en l’air…');
    document.querySelector('.coin-said').textContent = `${caller===1?'Tu annonces':`${c.names[seat]} annonce`} ${call}…`;
    box.classList.add('flying');
    c.scene.defer(() => { box.classList.remove('flying'); world.style.transform = ''; });
    let told = false;
    await film(c.scene,b,4.14,(g,t,w,h) => {
      const k = Math.min(w/760,h/392), floor = coin.y-b.y+coin.h*.97, r = coin.w*.469/k;
      const u = t-landing, climb = range(t,.57,1.66), drop = range(t,2.32,landing);
      const cam = (1-(1-climb)**2) * (1-drop**2);
      const stop = ease(u,.35,.64), load = ease(t,0,.31), lift = ease(t,.4,.77);
      const kick = arc(t,.27,.54), jump = arc(t,.48,.86), peak = ease(t,1.39,1.92)-ease(t,2.18,2.57);
      const jolt = u < 0 ? 0 : 17 * Math.sin(u*48) * (1-range(u,0,.39))**2;
      const shift = travel*cam + k*Math.max(0,jolt);
      world.style.transform = `translateY(${shift}px)`;
      g.translate(w/2, floor); g.scale(k,k);
      const half = w/(2*k), mid = (h*.47-floor)/k;
      const d = shift/k;
      if (cam>.66) {
        const y = mid - (1-cam)*travel/k + 13*Math.sin(t*7);
        const x = -half*.6+44*Math.sin(t*3+phase);
        actor(g,'gougou',x,y+61,159,t,{ look:1, up:-.4, lean:.16*Math.sin(t*7), wave:.23*Math.sin(t*8), eyes:t>2.12?'wide':'open', mouth:'o', right:.91, legs:.28 });
        sprite(g,'bubble',x,y);
      }
      if (cam>.02) {
        // Deux plans de nuages passent à des vitesses différentes devant le fond.
        for (const s of [-1,1]) {
          sprite(g,'bank',s*(half-46+54*cam),mid-514+cam*1325,1.3);
          sprite(g,'bank',s*(half-122+104*cam),mid-862+cam*1223,.78);
        }
        for (let i=0;i<24;i++) {
          const x = ((i*331)%(half*2))-half;
          const dy = (i*139+cam*(1550+45*i))%800-620;
          const long = arc(t,.53,1.41)*99 + arc(t,2.42,3.09)*149;
          if (long) poly(g,'#fff',x-2,dy,x,dy+long,x+2,dy);
        }
      }
      if (d < h/k) for (const dir of [-1,1]) {
        const who = dir===1 ? c.you : 1-c.you, toss = dir===caller;
        const happy = stop===1 && who===winner;
        const jumpBack = arc(u,.02,.43);
        actor(g,c.persos[who], -dir*(half-111-32*kick),d - (toss?jump*47:0) - 48*jumpBack,191,t,{
          dir, tilt: -.12*lift, lean: toss ? .23*kick-.13*jump : -.08, wave:.49*(kick-jump+jumpBack),
          legs:.8*(jump+jumpBack), left: happy?1:.17, right:toss ? .48*load+.49*jump : happy?1:.08,
          look:1, up:-lift+stop, squash:(toss?.26*kick:0)+.22*arc(u,.37,.59),
          eyes:happy?'happy':stop===1?'cross':toss&&kick>.69?'shut':u>0?'wide':'open', mouth:happy?'open':stop===1?'sad':'o',
        });
      }
      const rise = load*(1-lift), touch = arc(u,.065,.37), bounce = arc(u,.38,.53);
      const radius = mix(r, 48, rise) + (82-r)*lift*(1-drop) + 35*peak + 23*arc(t,2.54,landing);
      const x = -caller*(half-194-32*kick)*rise + 26*Math.sin(t*6)*peak;
      // La tranche hésite au sommet. Le dernier tour se termine sur la tranche
      // lui aussi, pour raccorder la chute au premier rebond sans saut de pose.
      const spin = 9.5*Math.PI*(1-(1-climb)**1.5) + peak*.08 + (3.5*Math.PI+1.36)*drop;
      const angle = u<0 ? 1.16*rise + spin : (1-stop)*(1.36 + touch*3.14);
      const base = -radius*(Math.abs(Math.cos(angle))+.12*Math.abs(Math.sin(angle)));
      const ground = base - 52*touch - 13*bounce + jolt;
      const high = ease(t,.46,.74)*(1-range(drop,.59,1)**2);
      const y = mix(ground - rise*(50+28*jump-24*kick),mid+10*Math.sin(t*7),high);
      if (d<h/k) oval(g,x,d+3,radius*(.84-.38*high),10,ink);
      if (u>=0) for (const s of [-1,1]) {
        g.save(); g.scale(s,1); sprite(g,'impact',0,1,.95*(1-ease(u,.54,1.06)));
        for (let i=0;i<8;i++) {
          const a = range(u,.04+i*.008,.5+i*.043);
          if (a) sprite(g,'chips',65+(124+i*23)*a, -arc(a,0,1)*(45+i*16),(.54+i*.045)*(1-a*a),i+a*8);
        }
        g.restore();
      }
      const image = t < .3 ? images[c.old.log.at(-1)?.side==='pile'?1:0] : u>=.54 ? images[side==='pile'?1:0] : null;
      disc(g,x,y,radius,angle,.21*peak+.24*rise+touch*.17,image);
      if (peak>.6) label(g,`${call.toUpperCase()} ?`,0,mid+116,39,cyan,222,10);
      if (u>=.57 && !told) {
        told = true; c.reveal(); c.tell(); c.react(winner,'joie'); c.react(1-winner,'triste');
        sky().classList.add('flying'); c.scene.defer(() => sky()?.classList.remove('flying'));
      }
    });
  };
})();
