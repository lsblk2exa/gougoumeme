'use strict';
// Watch2gether : regarder des vidéos YouTube (ou un lien direct) en même temps, synchronisées.
//
// Le serveur donne l'état de référence : lecture/pause, position, instant (horloge serveur), vitesse.
// 1. On recale notre horloge sur celle du serveur (ping/pong façon NTP : on garde l'échantillon
//    au plus petit aller-retour, le plus fiable).
// 2. On en déduit la position attendue à chaque instant.
// 3. Toutes les 250 ms on compare avec le lecteur (écart lissé sur 2 s), en restant souple pour ne
//    jamais faire hoqueter la vidéo :
//    - petit écart (< 0,4 s sur YouTube) : on ne touche à rien ;
//    - écart moyen : vitesse ×1,05 (ou ×0,95) d'un coup jusqu'à recoller, puis retour à ×1 ;
//    - gros écart (> 2,5 s) : un saut, puis de plus en plus rarement si le lecteur n'arrive pas à suivre ;
//    - jamais de correction pendant un chargement ou une pub (le lecteur n'avance pas).
// SponsorBlock : le serveur saute les sponsors pour tout le salon d'un coup (voir app/watch.js).
(() => {
  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    for (const k of kids) if (k != null && k !== false) e.append(k);
    return e;
  };
  const send = (m) => (window.wsSend ? window.wsSend(m) : false);
  const meId = () => (typeof myId !== 'undefined' ? myId : null);
  const fmt = (sec) => {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const x = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const LOG = [];
  const log = (...a) => {
    LOG.push([Math.round(performance.now()), ...a]);
    if (LOG.length > 80) LOG.shift();
  };
  function setUrlParam(key, value) {
    const u = new URL(location.href);
    if (value) u.searchParams.set(key, value);
    else u.searchParams.delete(key);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }

  // seuils de synchro (secondes)
  // seuils de synchro (secondes) : start = on commence à rattraper, stop = c'est bon, seek = on saute
  const TUNE = {
    yt: { start: 0.4, stop: 0.12, seek: 2.5 },
    file: { start: 0.25, stop: 0.08, seek: 1.5 },
  };
  const COOLDOWN_MIN = 5000;
  const COOLDOWN_MAX = 60000;
  const median = (a) => {
    const b = [...a].sort((x, y) => x - y);
    return b[b.length >> 1];
  };
  const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  // catégories SponsorBlock (couleurs officielles de l'extension)
  const SB = {
    sponsor: ['Sponsors', '#00d400', 'Sponsor'],
    selfpromo: ['Autopromo', '#ffff00', 'Autopromo'],
    interaction: ["Rappels d'abonnement", '#cc00ff', "Rappel d'abonnement"],
    intro: ['Intros', '#00ffff', 'Intro'],
    outro: ['Outros, génériques', '#0202ed', 'Outro'],
    preview: ['Aperçus, récaps', '#008fd6', 'Aperçu'],
    filler: ['Hors-sujet', '#7300ff', 'Hors-sujet'],
    music_offtopic: ['Musique : passages sans musique', '#ff9900', 'Passage sans musique'],
  };

  const savedLead = (() => {
    try {
      return JSON.parse(localStorage.getItem('w-lead')) || {};
    } catch {
      return {};
    }
  })();
  const S = {
    code: null,
    room: null,
    members: [],
    hostId: null,
    offset: null,
    rtt: null,
    clock: [],
    player: null,
    playerKey: null,
    curRate: 1,
    lastSeekAt: -1e9,
    placed: false,
    failSeeks: 0,
    slow: false,
    lastStallAt: -1e9,
    seekCheck: 0,
    seekLead: { yt: clamp(Number(savedLead.yt) || 0.25, 0, 1), file: clamp(Number(savedLead.file) || 0.05, 0, 1) },
    pausedAligned: null,
    playAskedAt: 0,
    drift: null,
    status: 'idle',
    statusSentAt: 0,
    blocked: false,
    forceSeek: false,
    samples: [],
    nudge: 0,
    nudgeAt: 0,
    cooldown: COOLDOWN_MIN,
    lastSyncSeek: -1e9,
    okSince: 0,
    graceUntil: 0,
    prog: null,
    segKey: '',
    skipUuid: null,
    skipSeq: null,
    autoMuted: false,
    wantSince: 0,
    dragging: false,
    dragPos: 0,
    volume: clamp(Number(localStorage.getItem('w-vol') ?? 80), 0, 100),
    muted: localStorage.getItem('w-muted') === '1',
    durSent: -1,
    endedSent: -1,
    errorSent: -1,
    chatIds: new Set(),
    chatCache: [],
    visible: false,
  };

  // ---------- horloge ----------
  const serverNow = () => performance.now() + (S.offset || 0);
  const ping = () => send({ t: 'w:ping', c: performance.now() });
  function pingBurst() {
    for (let i = 0; i < 6; i++) setTimeout(ping, i * 180);
  }
  function onPong(m) {
    const t = performance.now();
    const rtt = t - m.c;
    if (!(rtt >= 0 && rtt < 10000)) return;
    S.clock.push({ rtt, off: m.s + rtt / 2 - t, at: t });
    S.clock = S.clock.filter((x) => t - x.at < 120000).slice(-12);
    const best = S.clock.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    S.offset = best.off;
    S.rtt = best.rtt;
  }
  setInterval(() => S.code && ping(), 8000);

  function expectedPos(r = S.room) {
    if (!r || !r.cur) return 0;
    let p = r.playing ? r.pos + (Math.max(0, serverNow() - r.at) / 1000) * r.rate : r.pos;
    if (r.dur) p = Math.min(p, r.dur);
    return Math.max(0, p);
  }

  // ---------- lecteurs ----------
  let ytApi = null;
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (!ytApi)
      ytApi = new Promise((resolve, reject) => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof prev === 'function') prev();
          resolve();
        };
        const sc = document.createElement('script');
        sc.src = 'https://www.youtube.com/iframe_api';
        sc.onerror = () => {
          ytApi = null;
          sc.remove();
          reject(new Error('api'));
        };
        document.head.append(sc);
      });
    return ytApi;
  }
  const YT_ERR = {
    2: 'Lien de vidéo invalide.',
    5: 'Le lecteur YouTube ne peut pas lire cette vidéo.',
    100: 'Vidéo introuvable, supprimée ou privée.',
    101: "L'auteur interdit la lecture de cette vidéo hors de YouTube.",
    150: "L'auteur interdit la lecture de cette vidéo hors de YouTube.",
    152: 'YouTube refuse la lecture intégrée de cette vidéo.',
    153: 'YouTube refuse la lecture intégrée (configuration du lecteur).',
  };
  const FILE_ERR = {
    1: 'Chargement interrompu.',
    2: 'Erreur réseau en chargeant la vidéo.',
    3: 'Vidéo illisible (format ou fichier abîmé).',
    4: 'Format non supporté ou lien invalide.',
  };

  // états communs (ceux de YouTube) : -1 pas démarré, 0 fini, 1 lecture, 2 pause, 3 chargement, 5 prête
  class YTPlayer {
    constructor(host, item, startAt, cb) {
      this.kind = 'yt';
      this.id = item.id;
      this.ready = false;
      this.started = false;
      this.failed = false;
      this.st = -1;
      const f = document.createElement('iframe');
      f.title = 'Lecteur YouTube';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube exige l'origine (erreur 153 sinon)
      const q = new URLSearchParams({
        enablejsapi: '1',
        origin: location.origin,
        controls: '0',
        disablekb: '1',
        playsinline: '1',
        rel: '0',
        iv_load_policy: '3',
        fs: '0',
        hl: 'fr',
        start: String(Math.floor(startAt || 0)),
      });
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.id)}?${q}`;
      host.replaceChildren(f);
      this.f = f;
      loadYT()
        .then(() => {
          if (this.dead) return;
          this.p = new YT.Player(f, {
            events: {
              onReady: () => {
                if (this.dead) return;
                this.ready = true;
                cb('ready');
              },
              onStateChange: (e) => {
                this.st = e.data;
                if (e.data === 1 || e.data === 2 || e.data === 3 || e.data === 0) this.started = true;
                // certaines erreurs (5) sont passagères : si la lecture repart, on oublie l'erreur
                if (e.data === 1 && this.failed) {
                  this.failed = false;
                  cb('recovered');
                }
                cb('state', e.data);
              },
              onError: (e) => {
                log('yt-error', e.data, this.time());
                // erreurs définitives : vidéo introuvable / intégration interdite
                if ([2, 100, 101, 150, 152, 153].includes(e.data)) this.failed = true;
                else if (this.st === 1) return; // 5 pendant la lecture : YouTube se débrouille
                else this.failed = true;
                cb('error', YT_ERR[e.data] || `Erreur du lecteur YouTube (${e.data}).`);
              },
            },
          });
        })
        .catch(() => {
          this.failed = true;
          cb('error', 'Impossible de charger le lecteur YouTube (bloqueur de pub ?).');
        });
    }
    state() {
      return this.st;
    }
    time() {
      try {
        return this.p.getCurrentTime() || 0;
      } catch {
        return 0;
      }
    }
    duration() {
      try {
        return this.p.getDuration() || 0;
      } catch {
        return 0;
      }
    }
    isLive() {
      try {
        return !!this.p.getVideoData()?.isLive;
      } catch {
        return false;
      }
    }
    play() {
      try {
        this.p.playVideo();
      } catch {}
    }
    pause() {
      try {
        this.p.pauseVideo();
      } catch {}
    }
    seek(t) {
      try {
        this.p.seekTo(Math.max(0, t), true);
      } catch {}
    }
    rate(r) {
      try {
        this.p.setPlaybackRate(r);
      } catch {}
    }
    volume(v, muted) {
      try {
        this.p.setVolume(v);
        if (muted) this.p.mute();
        else this.p.unMute();
      } catch {}
    }
    // sous-titres (module « captions » de l'API iframe, non documenté mais stable)
    ccTracks() {
      try {
        return this.p.getOption('captions', 'tracklist') || [];
      } catch {
        return [];
      }
    }
    ccLoad() {
      try {
        this.p.loadModule('captions');
      } catch {}
    }
    // t = null (désactivés) ou { code, kind, from, fromKind } (from = piste source si traduction auto)
    ccSet(t) {
      this.cc = t;
      try {
        if (!t) return this.p.unloadModule('captions');
        this.p.loadModule('captions');
        const tr = t.from
          ? { languageCode: t.from, kind: t.fromKind || '', translationLanguage: { languageCode: t.code, languageName: new Intl.DisplayNames(['fr'], { type: 'language' }).of(t.code) } }
          : { languageCode: t.code, kind: t.kind || '' };
        this.p.setOption('captions', 'track', tr);
      } catch {}
    }
    destroy() {
      this.dead = true;
      try {
        this.p?.destroy();
      } catch {}
      this.f.remove();
    }
  }

  class FilePlayer {
    constructor(host, item, cb) {
      this.kind = 'file';
      this.ready = false;
      this.started = false;
      this.failed = false;
      const v = el('video', { playsInline: true, preload: 'auto', controls: false });
      v.addEventListener('loadedmetadata', () => {
        this.ready = true;
        this.started = true;
        cb('ready');
      });
      for (const ev of ['play', 'playing', 'pause', 'waiting', 'seeked', 'ended', 'canplay'])
        v.addEventListener(ev, () => cb('state', this.state()));
      v.addEventListener('error', () => {
        this.failed = true;
        cb('error', FILE_ERR[v.error?.code] || 'Lecture impossible.');
      });
      v.src = item.url;
      host.replaceChildren(v);
      this.v = v;
    }
    state() {
      const v = this.v;
      if (v.ended) return 0;
      if (v.paused) return 2;
      if (v.seeking || v.readyState < 3) return 3;
      return 1;
    }
    time() {
      return this.v.currentTime || 0;
    }
    duration() {
      const d = this.v.duration;
      return Number.isFinite(d) ? d : 0;
    }
    isLive() {
      return this.v.duration === Infinity;
    }
    play() {
      return this.v.play();
    }
    pause() {
      this.v.pause();
    }
    seek(t) {
      try {
        this.v.currentTime = Math.max(0, t);
      } catch {}
    }
    rate(r) {
      this.v.playbackRate = r;
    }
    volume(v, muted) {
      this.v.volume = v / 100;
      this.v.muted = muted;
    }
    destroy() {
      this.v.pause();
      this.v.removeAttribute('src');
      this.v.load();
      this.v.remove();
    }
  }

  const videoKey = (c) => (c ? (c.kind === 'yt' ? `yt:${c.id}` : `file:${c.url}`) : null);

  function ensurePlayer() {
    const c = S.room?.cur || null;
    const key = videoKey(c);
    // même vidéo : on garde le lecteur (sauf s'il est en erreur et qu'on relance)
    if (key === S.playerKey && !(S.player?.failed && S.playerSeq !== S.room?.seq)) return;
    S.playerSeq = S.room?.seq;
    if (S.player) S.player.destroy();
    S.player = null;
    S.playerKey = key;
    S.curRate = 1;
    S.nudge = 0;
    S.cooldown = COOLDOWN_MIN;
    S.lastSyncSeek = -1e9;
    S.placed = false;
    S.failSeeks = 0;
    S.slow = false;
    S.lastStallAt = -1e9;
    resetSync();
    S.seekCheck = 0;
    S.lastSeekAt = -1e9;
    S.playAskedAt = 0;
    S.pausedAligned = null;
    S.drift = null;
    hideUnlock();
    setErr(null);
    $('#w-empty').classList.toggle('hidden', !!c);
    if (!c) {
      $('#w-player').replaceChildren();
      return;
    }
    const cb = (ev, data) => {
      if (ev === 'ready') {
        applyVolume();
        ccAuto();
      }
      if (ev === 'recovered') setErr(null);
      if (ev === 'state') log('state', data);
      if (ev === 'error') {
        setErr(data);
        setStatus('error');
        if (S.room && S.errorSent !== S.room.seq) {
          S.errorSent = S.room.seq;
          send({ t: 'w:error', seq: S.room.seq, msg: data });
        }
      }
      tick();
    };
    S.player = c.kind === 'yt' ? new YTPlayer($('#w-player'), c, expectedPos(), cb) : new FilePlayer($('#w-player'), c, cb);
  }

  // ---------- synchro ----------
  function setRate(r) {
    const q = Math.round(r * 100) / 100;
    if (Math.abs(q - S.curRate) < 0.005) return;
    S.curRate = q;
    S.player.rate(q);
    log('rate', q);
  }
  // saut de resynchro
  function syncSeek(target, now) {
    log('sync-seek', +target.toFixed(2), +(S.player.time() - target).toFixed(2));
    setRate(S.room.rate);
    S.nudge = 0;
    S.player.seek(target);
    S.lastSeekAt = now;
    S.seekCheck = now;
    S.samples = [];
    S.graceUntil = now + 2500;
  }
  // on repart sur une base propre (nouvelle vidéo, lecture, saut d'un pote…)
  function resetSync(now = performance.now()) {
    S.samples = [];
    S.graceUntil = now + 2000;
    S.prog = null;
  }
  // Lecture automatique : sans clic préalable sur la page, les navigateurs bloquent le son.
  // On démarre alors en muet (toujours autorisé) pour rester synchro, et le premier clic rend le son.
  const hasActivation = () => (navigator.userActivation ? navigator.userActivation.hasBeenActive : true);
  function autoMute() {
    if (S.autoMuted) return;
    S.autoMuted = true;
    applyVolume();
    $('#w-sound').classList.remove('hidden');
  }
  function unAutoMute() {
    if (!S.autoMuted) return;
    S.autoMuted = false;
    applyVolume();
    $('#w-sound').classList.add('hidden');
  }
  function tryPlay(now) {
    if (now - S.playAskedAt < 1500) return;
    S.playAskedAt = now;
    const p = S.player;
    const res = p.play();
    if (res && typeof res.catch === 'function')
      res.catch((e) => {
        if (!e || e.name !== 'NotAllowedError' || S.player !== p) return;
        if (!S.autoMuted) {
          autoMute();
          S.playAskedAt = 0;
        } else showUnlock();
      });
  }

  function tick() {
    const r = S.room;
    const p = S.player;
    if (!r || !r.cur) return setStatus('idle');
    if (!p || !p.ready || S.offset == null) return setStatus(p?.failed ? 'error' : 'load');
    if (p.failed) return setStatus('error');
    const now = performance.now();
    const exp = expectedPos();
    const st = p.state();
    const cur = p.time();
    const wantPlay = r.playing && serverNow() >= r.at;

    // durée connue : on la donne au serveur (barre de progression, enchaînement de la file)
    if (r.dur == null && S.durSent !== r.seq) {
      const d = p.duration();
      if (d > 0 && Number.isFinite(d) && !p.isLive()) {
        S.durSent = r.seq;
        send({ t: 'w:dur', seq: r.seq, d });
      }
    }

    // direct (live) : tout le monde est déjà au direct, on suit juste lecture / pause
    if (p.isLive()) {
      if (wantPlay && st !== 1 && st !== 3) tryPlay(now);
      if (!wantPlay && (st === 1 || st === 3)) p.pause();
      S.drift = null;
      return setStatus(wantPlay ? (st === 1 ? 'play' : 'buffer') : 'pause');
    }

    if (!wantPlay) {
      // pause (ou départ programmé) : on s'arrête sur l'image exacte
      hideUnlock();
      S.wantSince = 0;
      if (st === 1 || st === 3) p.pause();
      setRate(r.rate);
      S.nudge = 0;
      resetSync(now);
      const key = `${r.seq}:${r.pos}`;
      if (p.started && st !== 3 && Math.abs(cur - exp) > 0.25 && S.pausedAligned !== key) {
        S.pausedAligned = key;
        p.seek(exp);
      }
      S.drift = p.started ? cur - exp : null;
      return setStatus(r.playing ? 'wait' : 'pause');
    }
    S.pausedAligned = null;

    if (st === 0 && !(r.dur && exp < r.dur - 1.5)) {
      // fin de la vidéo chez nous : le serveur enchaîne (il vérifie que tout le monde y est)
      if (S.endedSent !== r.seq) {
        S.endedSent = r.seq;
        send({ t: 'w:ended', seq: r.seq });
      }
      S.drift = null;
      return setStatus('play');
    }

    if (st !== 1 && st !== 3) {
      // pas en lecture : on se place puis on lance (en muet si le navigateur bloque le son)
      if (!S.wantSince) S.wantSince = now;
      if (!hasActivation()) autoMute();
      else if (now - S.wantSince > 3500 && !p.failed) {
        if (!S.autoMuted) {
          autoMute();
          S.wantSince = now;
          S.playAskedAt = 0;
        } else showUnlock();
      }
      if (now - S.playAskedAt >= 1500) {
        // on ne se replace que si c'est vraiment loin (sinon on relance simplement la lecture)
        // (et toujours la première fois, en arrivant en cours de vidéo)
        const off = Math.abs(cur - exp);
        const far = off > TUNE[p.kind].seek;
        if (!p.started || (!S.placed && off > 0.4) || (far && now - S.lastSeekAt > 4000)) {
          p.seek(exp + (p.started ? S.seekLead[p.kind] : 0));
          S.lastSeekAt = now;
        }
        if (p.started) S.placed = true;
        resetSync(now);
      }
      tryPlay(now);
      S.drift = null;
      return setStatus(S.blocked ? 'blocked' : 'load');
    }
    hideUnlock();
    S.wantSince = 0;
    const T = TUNE[p.kind];
    // le lecteur avance-t-il vraiment ? (pendant une pub YouTube ou un chargement, non : on attend)
    if (!S.prog || Math.abs(cur - S.prog.t) > 0.05) S.prog = { t: cur, at: now };
    if (st === 3 || now - S.prog.at > 1200) {
      S.samples = [];
      S.drift = cur - exp;
      S.lastStallAt = now;
      if (S.nudge > 0) {
        // on accélérait : inutile si la connexion ne suit déjà pas
        S.nudge = 0;
        setRate(r.rate);
      }
      return setStatus('buffer');
    }
    const raw = cur - exp;

    // saut demandé (pote ou SponsorBlock) : on y va tout de suite
    if (S.forceSeek) {
      S.forceSeek = false;
      if (Math.abs(raw) > 0.3) {
        syncSeek(exp + S.seekLead[p.kind], now);
        return setStatus('play');
      }
    }
    // après un saut : on mesure le retard restant pour ajuster l'avance des prochains sauts
    if (S.seekCheck && now - S.seekCheck > 1500) {
      const stalled = S.lastStallAt > S.seekCheck; // le lecteur a dû recharger après le saut
      // le saut n'a servi à rien (connexion trop lente pour suivre) : au bout de 2 fois on arrête de sauter
      if (Math.abs(raw) > T.seek || (stalled && raw < -1)) {
        if (++S.failSeeks >= 2 && !S.slow) {
          S.slow = true;
          log('slow-mode', +raw.toFixed(1));
        }
      } else S.failSeeks = 0;
      // apprentissage de l'avance à prendre en sautant (seulement sur un saut propre, sans rechargement)
      if (!stalled && Math.abs(raw) < 1.5) {
        S.seekLead[p.kind] = clamp(S.seekLead[p.kind] - raw * 0.5, 0, 1);
        try {
          localStorage.setItem('w-lead', JSON.stringify(S.seekLead));
        } catch {}
      }
      S.seekCheck = 0;
    }
    if (now < S.graceUntil) {
      S.drift = raw;
      return setStatus('play');
    }

    // écart lissé sur ~2 s : on ne réagit pas aux à-coups de mesure
    S.samples.push(raw);
    if (S.samples.length > 8) S.samples.shift();
    if (S.samples.length < 4) return setStatus('play');
    const d = median(S.samples);
    const ad = Math.abs(d);
    S.drift = d;

    // de retour dans les clous depuis un moment : on réautorise des sauts rapprochés
    if (ad < T.stop) {
      if (!S.okSince) S.okSince = now;
      if (now - S.okSince > 15000) {
        S.cooldown = COOLDOWN_MIN;
        S.failSeeks = 0;
        S.slow = false;
      }
    } else S.okSince = 0;

    // connexion lente : on retente un saut de temps en temps seulement si ça ne charge plus depuis 20 s
    const seekOk = S.slow ? now - S.lastStallAt > 20000 && now - S.lastSyncSeek > 60000 : now - S.lastSyncSeek >= S.cooldown;
    if (ad > T.seek && seekOk) {
      // gros écart : un saut, et le suivant sera autorisé de plus en plus tard si ça ne suffit pas
      S.lastSyncSeek = now;
      S.cooldown = Math.min(COOLDOWN_MAX, S.cooldown * 2);
      syncSeek(exp + S.seekLead[p.kind], now);
      return setStatus('play');
    }

    // rattrapage par la vitesse : un seul changement par épisode (pas de micro-réglages)
    // (on n'accélère pas si le lecteur vient de charger ou est très en retard : ça le ferait recharger)
    const canSpeed = now - S.lastStallAt > 8000 && ad <= T.seek && !S.slow;
    let want = S.nudge;
    if (!S.nudge) {
      if (ad > T.start) want = -Math.sign(d) * (ad > 1 ? 0.1 : 0.05);
    } else if (ad < T.stop || Math.sign(d) === Math.sign(S.nudge)) {
      want = 0; // recollé (ou on a dépassé) : vitesse normale
    } else if (ad > 1 && Math.abs(S.nudge) < 0.1 && now - S.nudgeAt > 4000) {
      want = Math.sign(S.nudge) * 0.1; // ça ne suffit pas : un cran de plus
    }
    if (want > 0 && !canSpeed) want = 0;
    if (want !== S.nudge) {
      S.nudge = want;
      S.nudgeAt = now;
      setRate(r.rate * (1 + want));
    }
    return setStatus('play');
  }
  setInterval(() => {
    if (!S.code) return;
    tick();
    updateUi();
  }, 250);

  function setStatus(st) {
    if (S.status === st) return;
    S.status = st;
    if (performance.now() - S.statusSentAt > 400) sendStatus();
  }
  function sendStatus() {
    if (!S.code || !S.room) return;
    S.statusSentAt = performance.now();
    const d = S.drift;
    send({ t: 'w:status', seq: S.room.seq, st: S.status, drift: d == null || !Number.isFinite(d) ? null : Math.round(d * 100) / 100 });
  }
  setInterval(sendStatus, 2000);

  // ---------- actions ----------
  const curDur = () => S.room?.dur || (S.player?.ready ? S.player.duration() : 0);
  const curPos = () => {
    const p = S.player;
    const r = S.room;
    if (p?.ready && p.started && r && !(r.playing && serverNow() < r.at)) return p.time();
    return expectedPos();
  };
  function togglePlay() {
    const r = S.room;
    if (!r || !r.cur) return;
    if (r.playing) {
      const pos = curPos();
      if (S.player?.ready) S.player.pause(); // réaction immédiate, le serveur confirme
      send({ t: 'w:pause', pos });
    } else send({ t: 'w:play' });
  }
  function doSeek(pos) {
    const r = S.room;
    if (!r || !r.cur) return;
    const d = curDur();
    const target = clamp(pos, 0, d ? Math.max(0, d - 0.25) : 86400);
    send({ t: 'w:seek', pos: target });
    const p = S.player;
    if (p?.ready && p.started) {
      p.seek(target + (r.playing ? S.seekLead[p.kind] : 0));
      S.lastSeekAt = performance.now();
    }
  }
  const seekBy = (d) => doSeek(curPos() + d);
  function toggleFs() {
    const box = $('#w-box');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    else S.player?.v?.webkitEnterFullscreen?.();
  }

  // ---------- sous-titres (perso, pas pour tout le salon) ----------
  // préférence : '' = désactivés, sinon code de langue voulu (« fr »…)
  const ccPref = () => localStorage.getItem('w-cc') || '';
  const langName = (c) => {
    try {
      return new Intl.DisplayNames(['fr'], { type: 'language' }).of(c);
    } catch {
      return c;
    }
  };
  // liste des pistes : demandée au serveur (l'API iframe ne voit pas les sous-titres générés automatiquement)
  function ccList(p) {
    if (!p.ccListP)
      p.ccListP = (async () => {
        try {
          const r = await fetch(`/api/watch/captions/${encodeURIComponent(p.id)}`);
          if (r.ok) return await r.json();
        } catch {}
        // secours : ce que voit le lecteur (pistes manuelles seulement)
        p.ccLoad();
        await new Promise((ok) => setTimeout(ok, 1500));
        const list = p.ccTracks().map((t) => ({ languageCode: t.languageCode, kind: t.kind === 'asr' ? 'asr' : '', name: t.displayName || t.languageName || t.languageCode, translatable: t.is_translateable !== false }));
        if (!p.cc) p.ccSet(null);
        return list;
      })();
    return p.ccListP;
  }
  const base = (c) => String(c || '').toLowerCase().split('-')[0];
  // choisit la piste pour la langue voulue : manuelle, sinon auto, sinon traduction auto
  function ccPick(list, want) {
    const same = list.filter((t) => base(t.languageCode) === base(want));
    const hit = same.find((t) => t.kind !== 'asr') || same[0];
    if (hit) return { code: hit.languageCode, kind: hit.kind };
    const src = list.find((t) => t.kind !== 'asr' && t.translatable) || list.find((t) => t.translatable);
    if (src) return { code: want, from: src.languageCode, fromKind: src.kind };
    return list[0] ? { code: list[0].languageCode, kind: list[0].kind } : null;
  }
  const ccSame = (a, b) => !!a && !!b && a.code === b.code && (a.kind || '') === (b.kind || '') && (a.from || '') === (b.from || '');
  // nouvelle vidéo YouTube : on remet les sous-titres si l'utilisateur les avait activés
  async function ccAuto() {
    const p = S.player;
    renderCc();
    if (p?.kind !== 'yt') return;
    const want = ccPref();
    if (!want) return p.ccSet(null); // YouTube peut les activer tout seul (réglage du compte)
    const list = await ccList(p);
    if (p !== S.player || ccPref() !== want) return;
    p.ccSet(ccPick(list, want));
    renderCc();
  }
  function ccChoose(t) {
    const p = S.player;
    if (p?.kind !== 'yt' || !p.ready) return;
    p.ccSet(t);
    if (t) localStorage.setItem('w-cc-last', t.code);
    localStorage.setItem('w-cc', t ? t.code : '');
    renderCc();
  }
  async function toggleCc() {
    const p = S.player;
    if (p?.kind !== 'yt' || !p.ready) return;
    if (p.cc) return ccChoose(null);
    const list = await ccList(p);
    if (p !== S.player) return;
    if (!list.length) return toast('Pas de sous-titres pour cette vidéo.');
    ccChoose(ccPick(list, localStorage.getItem('w-cc-last') || 'fr'));
  }
  async function renderCc() {
    const p = S.player;
    const yt = p?.kind === 'yt';
    const on = !!(yt && p.cc);
    const btn = $('#w-ccbtn');
    btn.classList.toggle('has', on);
    btn.setAttribute('aria-pressed', String(on));
    const pop = $('#w-ccpop');
    if (pop.classList.contains('hidden')) return;
    const box = $('#w-cclist');
    const info = $('#w-ccinfo');
    const opt = (label, t) => {
      const sel = t ? ccSame(t, p?.cc) : !p?.cc;
      const b = el('button', { type: 'button', className: 'w-ccopt' + (sel ? ' on' : ''), textContent: label });
      b.addEventListener('click', () => {
        ccChoose(t);
        $('#w-ccpop').classList.add('hidden');
        $('#w-ccbtn').classList.remove('on');
      });
      return b;
    };
    if (!yt || !p.ready) {
      box.replaceChildren();
      info.textContent = !S.room?.cur ? 'Lance une vidéo d’abord.' : yt ? 'Chargement du lecteur…' : 'Les sous-titres ne marchent que pour les vidéos YouTube.';
      return;
    }
    // « Désactivés » tout de suite, même pendant que la liste arrive
    box.replaceChildren(opt('Désactivés', null));
    info.textContent = 'Recherche des sous-titres…';
    const list = await ccList(p);
    if (p !== S.player || pop.classList.contains('hidden')) return;
    const items = [opt('Désactivés', null)];
    const hasFr = list.some((t) => base(t.languageCode) === 'fr');
    const src = list.find((t) => t.kind !== 'asr' && t.translatable) || list.find((t) => t.translatable);
    if (!hasFr && src) items.push(opt('Français (traduction auto)', { code: 'fr', from: src.languageCode, fromKind: src.kind }));
    const sorted = [...list].sort((a, b) => (base(b.languageCode) === 'fr') - (base(a.languageCode) === 'fr'));
    for (const t of sorted) items.push(opt(t.name || langName(t.languageCode), { code: t.languageCode, kind: t.kind }));
    box.replaceChildren(...items);
    info.textContent = list.length
      ? `${list.length} langue${list.length > 1 ? 's' : ''} · réglage perso, pas pour tout le salon.`
      : 'Aucun sous-titre pour cette vidéo.';
  }
  function applyVolume() {
    const muted = S.muted || S.autoMuted || S.volume === 0;
    if (S.player?.ready) S.player.volume(S.volume, muted);
    const mute = $('#w-mute');
    mute.classList.toggle('i-mute', muted);
    mute.classList.toggle('i-vol', !muted);
    mute.title = muted ? 'Activer le son (m)' : 'Couper le son (m)';
    mute.setAttribute('aria-label', muted ? 'Activer le son' : 'Couper le son');
  }
  function toggleMute() {
    if (S.autoMuted) return unAutoMute();
    S.muted = !S.muted;
    if (!S.muted && S.volume === 0) S.volume = 50;
    $('#w-vol').value = String(S.muted ? 0 : S.volume);
    localStorage.setItem('w-muted', S.muted ? '1' : '0');
    applyVolume();
  }

  function showUnlock() {
    if (S.blocked) return;
    S.blocked = true;
    $('#w-unlock').classList.remove('hidden');
    setStatus('blocked');
  }
  function hideUnlock() {
    if (!S.blocked) return;
    S.blocked = false;
    $('#w-unlock').classList.add('hidden');
  }
  function setErr(text) {
    $('#w-err').textContent = text || '';
    $('#w-err').classList.toggle('hidden', !text);
  }

  // ---------- interface ----------
  function toast(text, bad = false) {
    const t = $('#w-toast');
    t.textContent = text;
    t.classList.toggle('bad', bad);
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function toastAct(m) {
    const r = S.room;
    const txt = {
      play: 'lecture',
      pause: 'pause',
      seek: `saut à ${fmt(r.pos)}`,
      rate: `vitesse ×${r.rate}`,
      next: 'passe à la suivante',
      queue: 'ajoute une vidéo à la file',
      sbcats: 'change les réglages SponsorBlock',
      unskip: 'revoit le passage sauté',
    }[m.act];
    if (txt) toast(`${m.by} : ${txt}`);
  }

  // ---------- SponsorBlock ----------
  function showSkip(m) {
    const name = SB[m.cat]?.[2] || 'Passage';
    $('#w-skiptxt').textContent = `${name} sauté (${fmt(m.from)} → ${fmt(m.to)})`;
    S.skipUuid = m.uuid;
    S.skipSeq = S.room?.seq;
    $('#w-skipbar').classList.remove('hidden');
    clearTimeout(S.skipTimer);
    S.skipTimer = setTimeout(hideSkip, 9000);
  }
  function hideSkip() {
    clearTimeout(S.skipTimer);
    $('#w-skipbar').classList.add('hidden');
  }
  // passages actifs (catégorie cochée, bonne version de la vidéo)
  const segActive = (x, r) => r.sbCats.includes(x.c);
  function renderSegs() {
    const r = S.room;
    const dur = r?.cur ? curDur() : 0;
    const key = r?.cur && r.sb && dur ? `${r.seq}:${Math.round(dur)}:${r.sbCats.join()}:${r.sb.length}` : '';
    if (key === S.segKey) return;
    S.segKey = key;
    const box = $('#w-segs');
    if (!key) return box.replaceChildren();
    box.replaceChildren(
      ...r.sb
        .filter((x) => x.s < dur)
        .map((x) => {
          const d = el('div', { className: `w-seg${segActive(x, r) ? '' : ' off'}`, title: `${SB[x.c]?.[2] || x.c} : ${fmt(x.s)} → ${fmt(x.e)}` });
          d.style.left = `${(x.s / dur) * 100}%`;
          d.style.width = `${(Math.min(x.e, dur) - x.s) / dur * 100}%`;
          d.style.background = SB[x.c]?.[1] || '#fff';
          return d;
        })
    );
  }
  function renderSbPop() {
    const r = S.room;
    const yt = r?.cur?.kind === 'yt';
    const segs = (yt && r.sb) || [];
    const counts = {};
    for (const x of segs) counts[x.c] = (counts[x.c] || 0) + 1;
    const box = $('#w-sbcats');
    if (!box.children.length)
      for (const [c, [label, color]] of Object.entries(SB)) {
        const cb = el('input', { type: 'checkbox', value: c });
        cb.addEventListener('change', () => {
          const cats = [...box.querySelectorAll('input:checked')].map((i) => i.value);
          send({ t: 'w:sbcats', cats });
        });
        const sw = el('span', { className: 'w-sbsw' });
        sw.style.background = color;
        box.append(el('label', { className: 'w-sbcat' }, cb, sw, el('span', { className: 'w-sbl', textContent: label }), el('span', { className: 'w-sbn' })));
      }
    for (const lab of box.children) {
      const cb = lab.querySelector('input');
      cb.checked = !!r?.sbCats?.includes(cb.value);
      lab.querySelector('.w-sbn').textContent = counts[cb.value] ? `×${counts[cb.value]}` : '';
    }
    const n = segs.filter((x) => r.sbCats.includes(x.c)).length;
    $('#w-sbinfo').textContent = !r?.cur
      ? ''
      : !yt
        ? 'SponsorBlock ne marche que pour les vidéos YouTube.'
        : r.sb == null
          ? 'Recherche des passages…'
          : segs.length
            ? `${segs.length} passage${segs.length > 1 ? 's' : ''} repéré${segs.length > 1 ? 's' : ''} dans cette vidéo, ${n} à sauter.`
            : 'Aucun passage repéré dans cette vidéo.';
    const btn = $('#w-sbbtn');
    btn.classList.toggle('has', n > 0);
    btn.textContent = n > 0 ? `SB ${n}` : 'SB';
  }

  function updateUi() {
    const r = S.room;
    const has = !!r?.cur;
    const pos = has ? curPos() : 0;
    const dur = has ? curDur() : 0;
    $('#w-time').textContent = has ? `${fmt(S.dragging ? S.dragPos : pos)} / ${dur ? fmt(dur) : '--:--'}` : '0:00 / 0:00';
    const seek = $('#w-seek');
    seek.disabled = !has || !dur;
    if (!S.dragging) seek.value = dur ? String(Math.round((pos / dur) * 1000)) : '0';
    $('#w-seekfill').style.width = `${(Number(seek.value) / 10).toFixed(2)}%`;
    renderSegs();
    const playing = has && r.playing;
    const pp = $('#w-pp');
    pp.classList.toggle('i-pause', playing);
    pp.classList.toggle('i-play', !playing);
    pp.title = playing ? 'Pause (espace)' : 'Lecture (espace)';
    pp.setAttribute('aria-label', playing ? 'Pause' : 'Lecture');
    pp.disabled = !has;
    $('#w-nextb').disabled = !r?.queue?.length;
    $('#w-rate').disabled = !has;
    // indicateur de synchro
    const sync = $('#w-sync');
    let txt = '';
    let cls = '';
    if (has) {
      if (S.offset == null) txt = 'connexion…';
      else if (S.status === 'play') {
        const d = S.drift ?? 0;
        const sign = d > 0 ? '+' : '−';
        if (S.slow && Math.abs(d) > TUNE[S.player?.kind || 'yt'].start) {
          txt = `connexion lente ${sign}${Math.abs(d).toFixed(1)} s`;
          cls = 'mid';
        } else if (S.nudge) {
          txt = `rattrapage ${sign}${Math.abs(d).toFixed(1)} s`;
          cls = 'mid';
        } else if (Math.abs(d) <= TUNE[S.player?.kind || 'yt'].start) {
          txt = `synchro ±${Math.abs(d).toFixed(1)} s`;
          cls = 'ok';
        } else {
          txt = `décalé ${sign}${Math.abs(d).toFixed(1)} s`;
          cls = 'mid';
        }
      } else
        txt = { buffer: 'chargement…', load: 'chargement…', pause: 'en pause', wait: 'départ…', blocked: 'clic requis', error: 'erreur', idle: '' }[S.status] || '';
      if (S.status === 'blocked' || S.status === 'error') cls = 'bad';
    }
    sync.textContent = txt;
    sync.className = `w-sync ${cls}`;
  }

  function updateLive() {
    const live = !!(S.code && S.room?.cur && S.room.playing);
    $('.nav[data-tab="watch"]').classList.toggle('live', live);
    document.body.classList.toggle('watching', !!S.code);
  }

  function renderNow() {
    const c = S.room?.cur;
    $('#w-now').replaceChildren(
      c
        ? el(
            'div',
            {},
            el('div', { className: 'muted small', textContent: 'En cours' }),
            el('div', { className: 'w-now-t', textContent: c.title, title: c.title }),
            el('div', { className: 'muted small', textContent: [c.author, c.by ? `ajouté par ${c.by}` : ''].filter(Boolean).join(' · ') })
          )
        : el('div', { className: 'muted small', textContent: 'Rien en cours.' })
    );
  }
  function renderQueue() {
    const q = S.room?.queue || [];
    $('#w-queue').replaceChildren(
      ...q.map((it, i) => {
        const play = el('button', { textContent: 'Lire', title: 'Lire maintenant' });
        play.addEventListener('click', () => send({ t: 'w:qplay', key: it.key }));
        const up = el('button', { textContent: 'Monter', disabled: i === 0 });
        up.addEventListener('click', () => send({ t: 'w:qmove', key: it.key, dir: -1 }));
        const del = el('button', { className: 'ghost', textContent: 'Retirer' });
        del.addEventListener('click', () => send({ t: 'w:qdel', key: it.key }));
        const thumb =
          it.kind === 'yt'
            ? el('img', { src: `https://i.ytimg.com/vi/${it.id}/default.jpg`, alt: '', loading: 'lazy' })
            : el('div', { className: 'w-qfile', textContent: 'VIDÉO' });
        return el(
          'li',
          {},
          thumb,
          el('div', { className: 'w-qinfo' }, el('div', { className: 'w-qt', textContent: it.title, title: it.title }), el('div', { className: 'muted small', textContent: `par ${it.by}` })),
          el('div', { className: 'w-qbtns' }, play, up, del)
        );
      })
    );
    $('#w-queue-empty').classList.toggle('hidden', q.length > 0);
    $('#w-next').disabled = !q.length;
  }

  const ST_LABEL = { pause: 'en pause', buffer: 'chargement', load: 'chargement', wait: 'prêt', blocked: 'clic requis', error: 'erreur', idle: 'prêt', off: 'déconnecté' };
  function renderMembers() {
    $('#w-members').replaceChildren(
      ...S.members.map((m) => {
        let label;
        let cls;
        if (m.st === 'play') {
          const d = m.drift;
          if (d == null || Math.abs(d) <= 0.5) {
            label = 'synchro';
            cls = 'ok';
          } else {
            label = `décalé ${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} s`;
            cls = 'mid';
          }
        } else {
          label = ST_LABEL[m.st] || m.st;
          cls = m.st === 'error' || m.st === 'blocked' ? 'bad' : m.st === 'off' ? 'off' : 'mid';
        }
        return el(
          'li',
          { className: m.id === meId() ? 'me' : '' },
          el('span', { className: 'w-mname', textContent: m.name }),
          m.id === S.hostId ? el('span', { className: 'badge', textContent: 'hôte' }) : null,
          el('span', { className: `w-st ${cls}`, textContent: label })
        );
      })
    );
  }

  function addChat(c) {
    if (!c || S.chatIds.has(c.id)) return;
    S.chatIds.add(c.id);
    const log = $('#w-chat-log');
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    const time = new Date(c.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const line = c.sys
      ? el('div', { className: 'w-msg sys' }, el('span', { className: 'w-mt', textContent: time }), el('span', { textContent: c.text }))
      : el(
          'div',
          { className: `w-msg${c.uid === meId() ? ' me' : ''}` },
          el('span', { className: 'w-mt', textContent: time }),
          el('b', { textContent: c.name }),
          el('span', { textContent: c.text })
        );
    log.append(line);
    while (log.children.length > 150) log.firstChild.remove();
    if (atBottom || c.uid === meId()) log.scrollTop = log.scrollHeight;
  }

  function renderList(list) {
    $('#w-rooms').replaceChildren(
      ...list.map((r) => {
        const b = el('button', { textContent: 'Rejoindre' });
        b.addEventListener('click', () => send({ t: 'w:join', code: r.code }));
        return el(
          'li',
          {},
          el('span', { className: 'w-rcode', textContent: r.code }),
          el(
            'span',
            { className: 'w-rinfo' },
            el('b', { textContent: r.n ? `${r.n} pote${r.n > 1 ? 's' : ''} : ${r.names.join(', ')}` : 'vide' }),
            el('span', { className: 'muted small', textContent: r.title ? `${r.playing ? 'regarde' : 'en pause'} : ${r.title}` : 'pas encore de vidéo' })
          ),
          b
        );
      })
    );
    $('#w-rooms-empty').classList.toggle('hidden', list.length > 0);
  }
  setInterval(() => S.visible && !S.code && send({ t: 'w:list' }), 5000);

  function showHome() {
    $('#watch-home').classList.remove('hidden');
    $('#watch-room').classList.add('hidden');
  }
  function showRoom() {
    $('#watch-home').classList.add('hidden');
    $('#watch-room').classList.remove('hidden');
    $('#w-room-code').textContent = S.code;
    $('#w-error').textContent = '';
  }

  function applyState(room, meta = {}) {
    S.room = room;
    const mine = meta.uid != null && meta.uid === meId();
    if (meta.act && !mine) {
      // action d'un pote (ou de SponsorBlock) : on réagit tout de suite
      S.lastSeekAt = -1e9;
      S.playAskedAt = 0;
      S.seekCheck = 0;
      if (['seek', 'skip', 'unskip'].includes(meta.act)) S.forceSeek = true;
      if (['play', 'pause', 'seek', 'skip', 'unskip', 'rate', 'load', 'next', 'auto'].includes(meta.act)) resetSync();
      if (meta.act === 'skip') showSkip(meta);
      else if (meta.by) toastAct(meta);
    }
    if (meta.act === 'unskip' || S.skipSeq !== room.seq) hideSkip();
    ensurePlayer();
    renderNow();
    renderQueue();
    renderSbPop();
    $('#w-rate').value = String(room.rate);
    tick();
    updateUi();
    updateLive();
  }

  // ce qu'il faut pour recréer le salon si le serveur a redémarré (déploiement)
  function snapshot() {
    const r = S.room;
    if (!r) return null;
    return {
      cur: r.cur,
      queue: r.queue,
      playing: r.playing,
      pos: expectedPos(),
      rate: r.rate,
      dur: r.dur,
      seq: r.seq,
      sbCats: r.sbCats,
      chat: S.chatCache.slice(-40),
    };
  }

  function leaveLocal() {
    S.code = null;
    S.room = null;
    S.members = [];
    sessionStorage.removeItem('watch');
    setUrlParam('watch', null);
    if (S.player) S.player.destroy();
    S.player = null;
    S.playerKey = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    closeResults();
    $('#w-sbpop').classList.add('hidden');
    $('#w-ccpop').classList.add('hidden');
    hideSkip();
    S.segKey = '';
    showHome();
    updateLive();
  }

  // ---------- messages serveur ----------
  function onMessage(m) {
    switch (m.t) {
      case 'w:pong':
        return onPong(m);
      case 'w:list':
        return renderList(m.rooms || []);
      case 'w:joined': {
        const again = S.code === m.room.code;
        S.code = m.room.code;
        sessionStorage.setItem('watch', S.code);
        setUrlParam('watch', S.code);
        S.chatIds = new Set();
        S.chatCache = [];
        $('#w-chat-log').replaceChildren();
        for (const c of m.chat || []) {
          addChat(c);
          S.chatCache.push(c);
        }
        S.members = m.members || [];
        S.hostId = m.room.hostId;
        showRoom();
        if (!again) pingBurst();
        applyState(m.room);
        renderMembers();
        return;
      }
      case 'w:state':
        if (S.code && m.room?.code === S.code) applyState(m.room, m);
        return;
      case 'w:members':
        S.members = m.members || [];
        S.hostId = m.hostId;
        return renderMembers();
      case 'w:chat':
        S.chatCache.push(m.msg);
        if (S.chatCache.length > 60) S.chatCache.shift();
        return addChat(m.msg);
      case 'w:error':
        if (m.gone) {
          if (S.code) leaveLocal();
          sessionStorage.removeItem('watch');
          setUrlParam('watch', null);
          $('#w-error').textContent = m.msg;
          return;
        }
        if (S.code) toast(m.msg, true);
        else $('#w-error').textContent = m.msg;
    }
  }

  // ---------- branchements ----------
  const rateSel = $('#w-rate');
  for (const r of RATES) rateSel.append(el('option', { value: String(r), textContent: `×${r}` }));
  rateSel.value = '1';
  rateSel.addEventListener('change', () => send({ t: 'w:rate', rate: Number(rateSel.value) }));

  $('#w-create').addEventListener('click', () => send({ t: 'w:create' }));
  $('#w-join').addEventListener('click', () => {
    const c = $('#w-code').value.trim().toUpperCase();
    if (c.length === 4) send({ t: 'w:join', code: c });
    else $('#w-error').textContent = 'Le code fait 4 lettres.';
  });
  $('#w-code').addEventListener('keydown', (e) => e.key === 'Enter' && $('#w-join').click());
  $('#w-leave').addEventListener('click', () => {
    send({ t: 'w:leave' });
    leaveLocal();
    send({ t: 'w:list' });
  });
  $('#w-copy').addEventListener('click', async () => {
    const link = `${location.origin}/?watch=${S.code}#watch`;
    try {
      await navigator.clipboard.writeText(link);
      toast('Lien du salon copié');
    } catch {
      prompt('Lien du salon :', link);
    }
  });

  $('#w-sbbtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = $('#w-sbpop');
    pop.classList.toggle('hidden');
    $('#w-sbbtn').classList.toggle('on', !pop.classList.contains('hidden'));
    renderSbPop();
  });
  document.addEventListener('pointerdown', (e) => {
    const pop = $('#w-sbpop');
    if (pop.classList.contains('hidden') || pop.contains(e.target) || e.target === $('#w-sbbtn')) return;
    pop.classList.add('hidden');
    $('#w-sbbtn').classList.remove('on');
  });
  $('#w-ccbtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = $('#w-ccpop');
    pop.classList.toggle('hidden');
    $('#w-ccbtn').classList.toggle('on', !pop.classList.contains('hidden'));
    renderCc();
  });
  document.addEventListener('pointerdown', (e) => {
    const pop = $('#w-ccpop');
    if (pop.classList.contains('hidden') || pop.contains(e.target) || e.target === $('#w-ccbtn')) return;
    pop.classList.add('hidden');
    $('#w-ccbtn').classList.remove('on');
  });
  $('#w-unskip').addEventListener('click', () => {
    const r = S.room;
    const seg = r?.sb?.find((x) => x.id === S.skipUuid);
    hideSkip();
    if (!seg) return;
    send({ t: 'w:unskip', uuid: seg.id });
    const p = S.player;
    if (p?.ready && p.started) {
      p.seek(seg.s + (r.playing ? S.seekLead[p.kind] : 0));
      S.lastSeekAt = performance.now();
    }
  });

  // clic sur l'indicateur de synchro : on se recale tout de suite à la main
  $('#w-sync').addEventListener('click', () => {
    const p = S.player;
    const r = S.room;
    if (!p?.ready || !r?.cur) return;
    S.cooldown = COOLDOWN_MIN;
    S.failSeeks = 0;
    S.slow = false;
    if (r.playing && serverNow() >= r.at) syncSeek(expectedPos() + (p.started ? S.seekLead[p.kind] : 0), performance.now());
    else p.seek(expectedPos());
    toast('Resynchronisé');
  });
  $('#w-pp').addEventListener('click', togglePlay);
  $('#w-nextb').addEventListener('click', () => send({ t: 'w:next' }));
  $('#w-next').addEventListener('click', () => send({ t: 'w:next' }));
  $('#w-fs').addEventListener('click', toggleFs);
  $('#w-mute').addEventListener('click', toggleMute);
  const vol = $('#w-vol');
  vol.value = String(S.muted ? 0 : S.volume);
  vol.addEventListener('input', () => {
    S.volume = Number(vol.value);
    S.muted = S.volume === 0;
    localStorage.setItem('w-vol', String(S.volume));
    localStorage.setItem('w-muted', S.muted ? '1' : '0');
    applyVolume();
  });
  applyVolume();
  const seekEl = $('#w-seek');
  seekEl.addEventListener('input', () => {
    const d = curDur();
    if (!d) return;
    S.dragging = true;
    S.dragPos = (Number(seekEl.value) / 1000) * d;
    updateUi();
  });
  seekEl.addEventListener('change', () => {
    const d = curDur();
    S.dragging = false;
    if (d) doSeek((Number(seekEl.value) / 1000) * d);
  });

  // clic sur la vidéo : lecture / pause ; double-clic : plein écran
  let clickTimer = null;
  $('#w-shield').addEventListener('click', () => {
    if (clickTimer) return;
    clickTimer = setTimeout(() => {
      clickTimer = null;
      togglePlay();
    }, 230);
  });
  $('#w-shield').addEventListener('dblclick', () => {
    clearTimeout(clickTimer);
    clickTimer = null;
    toggleFs();
  });
  // plein écran : barre et curseur masqués après 2 s sans bouger la souris
  {
    const box = $('#w-box');
    const ctl = box.querySelector('.w-controls');
    let idleTimer = null;
    const canHide = () =>
      document.fullscreenElement === box &&
      S.room?.playing &&
      !ctl.matches(':hover') &&
      !ctl.contains(document.activeElement?.tagName === 'SELECT' ? document.activeElement : null) &&
      !S.dragging &&
      !$('#w-sbpop').matches(':hover') &&
      !$('#w-ccpop').matches(':hover');
    const arm = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!canHide()) return arm();
        box.classList.add('w-idle');
        // comme sur YouTube : les menus ouverts se referment avec la barre
        for (const [pop, btn] of [['#w-sbpop', '#w-sbbtn'], ['#w-ccpop', '#w-ccbtn']]) {
          $(pop).classList.add('hidden');
          $(btn).classList.remove('on');
        }
        if (ctl.contains(document.activeElement)) document.activeElement.blur();
      }, 2000);
    };
    const wake = () => {
      box.classList.remove('w-idle');
      if (document.fullscreenElement === box) arm();
    };
    for (const ev of ['pointermove', 'pointerdown', 'wheel', 'touchstart']) box.addEventListener(ev, wake, { passive: true });
    document.addEventListener('keydown', () => document.fullscreenElement === box && wake(), true);
    document.addEventListener('fullscreenchange', () => {
      clearTimeout(idleTimer);
      box.classList.remove('w-idle');
      if (document.fullscreenElement === box) arm();
    });
  }
  $('#w-sound').addEventListener('click', unAutoMute);
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => S.autoMuted && hasActivation() && unAutoMute(), true);
  $('#w-unlock').addEventListener('click', () => {
    hideUnlock();
    const p = S.player;
    const r = S.room;
    if (!p?.ready || !r?.playing) return;
    S.playAskedAt = performance.now();
    p.seek(expectedPos() + (p.started ? S.seekLead[p.kind] : 0));
    const res = p.play();
    if (res && typeof res.catch === 'function') res.catch(() => showUnlock());
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#w-results').classList.contains('hidden')) return closeResults();
    if (!S.visible || !S.code || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target?.tagName || '';
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || e.target?.isContentEditable) return;
    const k = e.key.toLowerCase();
    if ((k === ' ' || k === 'enter') && tag === 'BUTTON') return;
    if (k === ' ' || k === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (k === 'arrowleft' || k === 'j') {
      e.preventDefault();
      seekBy(k === 'j' ? -10 : -5);
    } else if (k === 'arrowright' || k === 'l') {
      e.preventDefault();
      seekBy(k === 'l' ? 10 : 5);
    } else if (k === 'f') toggleFs();
    else if (k === 'm') toggleMute();
    else if (k === 'c') toggleCc();
  });

  // ajout : un lien est lu / mis en file, du texte lance une recherche YouTube
  function normLink(s) {
    if (/^https?:\/\//i.test(s)) return s;
    if (/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(s)) return `https://${s}`;
    return null;
  }
  let searchId = 0;
  function closeResults() {
    searchId++;
    $('#w-results').removeAttribute('aria-busy');
    $('#w-results').classList.add('hidden');
    $('#w-results').replaceChildren();
  }
  function renderResults(items, message = '') {
    const box = $('#w-results');
    const close = el('button', { className: 'ghost', textContent: 'Fermer' });
    close.addEventListener('click', closeResults);
    if (!items.length) {
      box.replaceChildren(el('div', { className: 'row w-res-head' }, el('p', { textContent: message || 'Aucun résultat.' }), close));
      return;
    }
    const grid = el('div', { className: 'w-res-grid' });
    for (const it of items) {
      const url = `https://www.youtube.com/watch?v=${it.id}`;
      const playB = el('button', { className: 'primary', textContent: 'Lire' });
      playB.addEventListener('click', () => {
        send({ t: 'w:load', url });
        closeResults();
      });
      const qB = el('button', { textContent: '+ File' });
      qB.addEventListener('click', () => {
        send({ t: 'w:queue', url });
        qB.disabled = true;
        qB.textContent = 'Ajoutée';
      });
      grid.append(
        el(
          'div',
          { className: 'w-res' },
          el(
            'div',
            { className: 'w-res-thumb' },
            el('img', { src: `https://i.ytimg.com/vi/${it.id}/mqdefault.jpg`, alt: '', loading: 'lazy' }),
            it.len ? el('span', { className: 'w-len', textContent: it.len }) : null
          ),
          el('div', { className: 'w-res-t', textContent: it.title, title: it.title }),
          el('div', { className: 'muted small w-res-a', textContent: it.author }),
          el('div', { className: 'row' }, playB, qB)
        )
      );
    }
    box.replaceChildren(el('div', { className: 'row w-res-head' }, el('span', { className: 'muted small', textContent: `${items.length} vidéos` }), close), grid);
  }
  async function search(q) {
    const id = ++searchId;
    const box = $('#w-results');
    box.scrollTop = 0;
    box.classList.remove('hidden');
    box.setAttribute('aria-busy', 'true');
    renderResults([], 'Recherche…');
    try {
      const res = await fetch(`/api/watch/search?q=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Recherche impossible.');
      if (id === searchId) renderResults(data);
    } catch (err) {
      if (id === searchId) renderResults([], err.message);
    } finally {
      if (id === searchId) box.removeAttribute('aria-busy');
    }
  }
  function go(mode) {
    const input = $('#w-url');
    const v = input.value.trim();
    if (!v) return;
    const link = normLink(v);
    if (!link) return search(v);
    send({ t: mode === 'load' ? 'w:load' : 'w:queue', url: link });
    input.value = '';
    closeResults();
  }
  $('#w-form').addEventListener('submit', (e) => {
    e.preventDefault();
    go('load');
  });
  $('#w-queue-btn').addEventListener('click', () => go('queue'));

  $('#w-chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#w-chat-in');
    const text = i.value.trim();
    if (!text) return;
    send({ t: 'w:chat', text });
    i.value = '';
  });

  // ---------- API pour app.js ----------
  window.Watch = {
    onMessage,
    // (re)connexion : on rejoint le salon, en le recréant si le serveur a redémarré entre-temps
    onHello() {
      S.clock = [];
      S.offset = null;
      const code = S.code || sessionStorage.getItem('watch') || new URLSearchParams(location.search).get('watch');
      if (code) send({ t: 'w:join', code: code.toUpperCase(), restore: S.code ? snapshot() : null });
      else if (S.visible) send({ t: 'w:list' });
      pingBurst();
    },
    show() {
      S.visible = true;
      if (!S.code) {
        showHome();
        send({ t: 'w:list' });
      }
    },
    hide() {
      S.visible = false;
    },
    reset() {
      if (S.code) leaveLocal();
    },
    get log() {
      return LOG.slice();
    },
    get player() {
      return S.player;
    },
    // mesure : [heure murale, position du lecteur, état du lecteur, position attendue]
    sample() {
      const p = S.player;
      return [Date.now(), p?.ready ? p.time() : null, p?.ready ? p.state() : null, expectedPos()];
    },
    get state() {
      return { code: S.code, offset: S.offset, rtt: S.rtt, drift: S.drift, status: S.status, lead: { ...S.seekLead }, rate: S.curRate };
    },
  };
})();
