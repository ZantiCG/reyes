import { createGift3DEngine } from './scene3d.js';
import { createSoundEngine, TRACKS } from './audio.js';

/* =========================================================================
 * 1. Personalized Profiles (?p=g | ?p=ga | ?p=s)
 * ========================================================================= */
const PROFILES = {
  g: {
    key: 'g',
    name: 'Gabi',
    holder: 'GABI',
    king: 'Gaspar',
    initial: 'G',
    introTitle: 'Hola, Gabi.',
    introSubtitle: 'Tu Rey favorito (Gaspar) ha preparado tu resumen… y una misión secreta.',
    wrappedKicker: 'INFORME CONFIDENCIAL DE GASPAR',
    wrappedQuote: 'Gaspar revisó todo tu año y dice que te mereces una noche legendaria… pero primero tendrás que abrirlo 😏',
    box2Msg: 'Gaspar dice que lo bueno se hace esperar 😏',
    envMsg: 'Tranquilo Gabi, aquí dentro ya viene lo gordo...',
    trollText: 'Te la coló Gaspar… Aquí no hay nada 😂 Prueba a darle la vuelta a la tarjeta 🔄',
    dedication: 'Gaspar sabía exactamente lo que querías. ¡Nos vamos entre CIELOS en el Movistar Arena!',
  },
  ga: {
    key: 'ga',
    name: 'Gabriela',
    holder: 'GABRIELA',
    king: 'Gaspar',
    initial: 'G',
    introTitle: 'Hola, Gabriela.',
    introSubtitle: 'Gaspar ha preparado tu resumen del año… y una misión secreta.',
    wrappedKicker: 'INFORME CONFIDENCIAL DE GASPAR',
    wrappedQuote: 'Gaspar revisó tu año y decidió que te mereces una noche inolvidable… pero primero toca jugar un poco 😏',
    box2Msg: 'Gaspar dice que lo bueno se hace esperar 😏',
    envMsg: 'Tranquila Gabriela, aquí dentro ya viene lo bueno...',
    trollText: 'Te la coló Gaspar… Aquí no hay nada 😂 Prueba a darle la vuelta a la tarjeta 🔄',
    dedication: 'Gaspar reservó tu sitio para vivir entre CIELOS en directo. ¡A disfrutarlo en Madrid!',
  },
  s: {
    key: 's',
    name: 'Santi',
    holder: 'SANTIAGO',
    king: 'Melchor',
    initial: 'M',
    introTitle: 'Hola, Santi.',
    introSubtitle: 'Melchor ha preparado tu resumen del año… y una misión secreta.',
    wrappedKicker: 'INFORME CONFIDENCIAL DE MELCHOR',
    wrappedQuote: 'Melchor revisó tu año y lo tuvo clarísimo: una noche así no te la podías perder… pero primero pasa la prueba 😏',
    box2Msg: 'Melchor dice que lo bueno se hace esperar 😏',
    envMsg: 'Tranquilo Santi, aquí dentro ya viene lo bueno...',
    trollText: 'Te la coló Melchor… Aquí no hay nada 😂 Prueba a darle la vuelta a la tarjeta 🔄',
    dedication: 'Melchor lo tenía clarísimo: esta noche entre CIELOS en Madrid va a ser histórica. ¡Nos vemos allí!',
  },
};

const PROFILE_ALIASES = {
  g: 'g',
  gabi: 'g',
  ga: 'ga',
  gabriela: 'ga',
  s: 's',
  santi: 's',
  santiago: 's',
};

const CHAPTER_IDS = [
  'ch-intro',
  'ch-wrapped',
  'ch-box1',
  'ch-box2',
  'ch-envelope',
  'ch-scratch',
  'ch-ticket',
];

const CHAPTER_PILLS = [
  '01 / 07 · REYES 2027',
  '02 / 07 · TU RESUMEN',
  '03 / 07 · LA CAJA 3D',
  '04 / 07 · PLOT TWIST #1',
  '05 / 07 · PLOT TWIST #2',
  '06 / 07 · RASCA Y GANA',
  '07 / 07 · PASS VIP',
];

const DEFAULT_TEXTS = {
  box1Hint: 'Toca el lazo dorado para desatarlo',
  box1Action: '🎀 Desatar / Abrir',
  box2Hint: 'Gira el cubo 3D con el dedo y rompe los 3 precintos',
  box2Action: '🔎 Ir al siguiente precinto',
  envHint: 'Toca el sello de cera para romperlo',
  envAction: '💌 Romper sello de cera',
  envActionPull: '✨ Sacar tarjeta',
  scratchInstruction: 'Rasca la zona dorada con el dedo 👇',
  scratchFrontDone: '¡Mira eso! Dale la vuelta a la tarjeta 🔄',
  scratchBackStart: 'Ahora sí… rasca la cara de atrás 👀',
  cdNote: 'Domingo 21 de marzo de 2027 · 20:30 h · Movistar Arena',
};

const CONCERT_TARGET_MS = new Date('2027-03-21T20:30:00+01:00').getTime();

const FRONT_SCRATCH_THRESHOLD = 0.45;
const BACK_SCRATCH_THRESHOLD = 0.38;

/* =========================================================================
 * 2. Helpers
 * ========================================================================= */
const $ = (id) => document.getElementById(id);

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
const setText = (el, value) => {
  if (el) el.textContent = value;
};

const prefersReducedMotion = () => {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
};

const vibrate = (pattern) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore vibration errors */
  }
};

function resolveProfile() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('p') || '').trim().toLowerCase();
    const key = PROFILE_ALIASES[raw] || 'g';
    return PROFILES[key];
  } catch {
    return PROFILES.g;
  }
}

const profile = resolveProfile();

/* =========================================================================
 * 3. DOM Cache
 * ========================================================================= */
const dom = {
  body: document.body,
  storyProgress: $('story-progress'),
  chapterPill: $('chapter-pill'),
  btnSound: $('btn-sound'),
  viewport3d: $('viewport-3d'),
  confettiCanvas: $('confetti-canvas'),

  // Cap 0
  introTitle: $('intro-title'),
  introSubtitle: $('intro-subtitle'),
  btnStart: $('btn-start'),

  // Cap 1
  wrappedKicker: $('wrapped-kicker'),
  wrappedQuote: $('wrapped-quote'),
  statDays: $('stat-days'),
  statScore: $('stat-score'),
  statNights: $('stat-nights'),
  btnWrappedNext: $('btn-wrapped-next'),

  // Cap 2
  box1Dots: $('box1-dots'),
  box1Hint: $('box1-hint'),
  btnBox1Action: $('btn-box1-action'),

  // Cap 3
  box2Msg: $('box2-msg'),
  box2Count: $('box2-count'),
  box2Hint: $('box2-hint'),
  btnBox2Action: $('btn-box2-action'),

  // Cap 4
  envMsg: $('env-msg'),
  envHint: $('env-hint'),
  btnEnvAction: $('btn-env-action'),

  // Cap 5
  scratchInstruction: $('scratch-instruction'),
  scratchSparkles: $('scratch-sparkles'),
  scratchCard: $('scratch-card'),
  scratchFront: $('scratch-front'),
  scratchBack: $('scratch-back'),
  trollText: $('troll-text'),
  btnFlip: $('btn-flip'),
  btnRevealNow: $('btn-reveal-now'),
  scratchProgressText: $('scratch-progress-text'),

  // Cap 6
  ticketKicker: $('ticket-kicker'),
  ticketGreeting: $('ticket-greeting'),
  ticketHolder: $('ticket-holder'),
  ticketDedication: $('ticket-dedication'),
  vipTicket: $('vip-ticket'),
  ticketPlayer: document.querySelector('.ticket-player'),
  btnPlayToggle: $('btn-play-toggle'),
  playerTrackTitle: $('player-track-title'),
  trackPills: Array.from(document.querySelectorAll('[data-track]')),
  cdDays: $('cd-days'),
  cdHours: $('cd-hours'),
  cdMins: $('cd-mins'),
  cdSecs: $('cd-secs'),
  cdNote: $('cd-note'),
  btnCalendar: $('btn-calendar'),
  btnReplay: $('btn-replay'),
};

const chapters = CHAPTER_IDS.map((id) => $(id));
const progressSegs = dom.storyProgress
  ? Array.from(dom.storyProgress.querySelectorAll('.progress-seg'))
  : [];
const box1DotEls = dom.box1Dots
  ? Array.from(dom.box1Dots.querySelectorAll('.tap-dot'))
  : [];

/* =========================================================================
 * 4. Sound Engine (safe wrapper)
 * ========================================================================= */
const rawSound = (() => {
  try {
    return createSoundEngine();
  } catch (err) {
    console.warn('SoundEngine unavailable:', err);
    return null;
  }
})();

const sound = {
  unlock() {
    try { rawSound?.unlock?.(); } catch { /* noop */ }
  },
  stopAmbient() {
    try { rawSound?.stopAmbient?.(); } catch { /* noop */ }
  },
  playSfx(name) {
    try { rawSound?.playSfx?.(name); } catch { /* noop */ }
  },
  playConcertTrack(trackId = 'angelical') {
    try { rawSound?.playConcertTrack?.(trackId); } catch { /* noop */ }
  },
  toggleTrackPlayback() {
    try { return Boolean(rawSound?.toggleTrackPlayback?.()); } catch { return false; }
  },
  selectTrack(trackId) {
    try { rawSound?.selectTrack?.(trackId); } catch { /* noop */ }
  },
  setMuted(flag) {
    try { rawSound?.setMuted?.(flag); } catch { /* noop */ }
  },
  toggleMute() {
    try { return Boolean(rawSound?.toggleMute?.()); } catch { return false; }
  },
  isMuted() {
    try { return Boolean(rawSound?.isMuted?.()); } catch { return false; }
  },
  getState() {
    try {
      return rawSound?.getState?.() || { muted: false, playingTrack: false, trackId: 'angelical' };
    } catch {
      return { muted: false, playingTrack: false, trackId: 'angelical' };
    }
  },
  onStateChange(cb) {
    try { rawSound?.onStateChange?.(cb); } catch { /* noop */ }
  },
  resetToMystery() {
    try { rawSound?.resetToMystery?.(); } catch { /* noop */ }
  },
};

/* =========================================================================
 * 5. State
 * ========================================================================= */
const state = {
  chapter: 0,
  engine3d: null,
  webglFailed: false,
  fallbackScene: null,
  fallbackStep: 0,
  fallbackCallbacks: null,
  transitionToken: 0,
  statAnimId: 0,
  countdownTimerId: 0,
  revealTimerId: 0,
  scratchInitRaf1: 0,
  scratchInitRaf2: 0,
  scratchFlipped: false,
  frontCleared: false,
  backCleared: false,
  frontController: null,
  backController: null,
  playerTrackId: 'angelical',
  playerPlaying: false,
};

/* =========================================================================
 * 6. Profile Hydration
 * ========================================================================= */
function applyProfile() {
  if (dom.body) dom.body.dataset.person = profile.key;

  setText(dom.introTitle, profile.introTitle);
  setText(dom.introSubtitle, profile.introSubtitle);
  setText(dom.wrappedKicker, profile.wrappedKicker);
  setText(dom.wrappedQuote, profile.wrappedQuote);
  setText(dom.box2Msg, profile.box2Msg);
  setText(dom.envMsg, profile.envMsg);
  setText(dom.trollText, profile.trollText);

  setText(dom.ticketKicker, `✨ REGALO DE ${profile.king.toUpperCase()} DESBLOQUEADO ✨`);
  setText(dom.ticketGreeting, `¡Nos vamos de concierto, ${profile.name}!`);
  setText(dom.ticketHolder, profile.holder);
  setText(dom.ticketDedication, profile.dedication);
}

/* =========================================================================
 * 7. Chapter State Machine (0..6)
 * ========================================================================= */
function updateHud(index) {
  if (dom.storyProgress) {
    dom.storyProgress.setAttribute('aria-valuenow', String(index + 1));
  }
  progressSegs.forEach((seg, i) => {
    seg.classList.toggle('is-done', i < index);
    seg.classList.toggle('is-current', i === index);
  });
  setText(dom.chapterPill, CHAPTER_PILLS[index] || CHAPTER_PILLS[0]);
}

function updateViewport3DVisibility(index) {
  const is3DChapter = index >= 2 && index <= 4;
  if (dom.viewport3d) {
    dom.viewport3d.classList.toggle('is-visible', is3DChapter && !state.webglFailed);
    dom.viewport3d.setAttribute('aria-hidden', is3DChapter ? 'false' : 'true');
  }
  if (state.engine3d) {
    try {
      state.engine3d.setActive?.(is3DChapter);
      if (is3DChapter) {
        state.engine3d.resize?.();
      }
    } catch (err) {
      console.warn('engine3d visibility error:', err);
    }
  }
}

function goToChapter(index) {
  const target = clamp(Math.floor(index), 0, CHAPTER_IDS.length - 1);
  state.chapter = target;
  state.transitionToken += 1;

  updateHud(target);

  chapters.forEach((section, i) => {
    if (!section) return;
    const active = i === target;
    section.classList.remove('is-leaving');
    section.classList.toggle('is-active', active);
    section.setAttribute('aria-hidden', active ? 'false' : 'true');
  });

  if (dom.body) {
    dom.body.classList.toggle('mode-cielos', target === 6);
  }

  updateViewport3DVisibility(target);

  // Stop countdown outside ticket chapter, start on ticket chapter
  if (target === 6) {
    startCountdown();
  } else {
    stopCountdown();
  }

  // Ensure scrolled cleanly to top on chapter switch
  try {
    window.scrollTo({ top: 0, behavior: 'auto' });
  } catch {
    window.scrollTo(0, 0);
  }
}

/* =========================================================================
 * 8. Cap. 1 — Wrapped Kinetic Stat Counter
 * ========================================================================= */
function cancelStatAnimation() {
  if (state.statAnimId) {
    cancelAnimationFrame(state.statAnimId);
    state.statAnimId = 0;
  }
}

function animateWrappedStats() {
  cancelStatAnimation();

  if (prefersReducedMotion()) {
    setText(dom.statDays, '365');
    setText(dom.statScore, '99%');
    setText(dom.statNights, '1');
    return;
  }

  setText(dom.statDays, '0');
  setText(dom.statScore, '0%');
  setText(dom.statNights, '0');

  const duration = 900;
  const startTime = performance.now();

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const tick = (now) => {
    const elapsed = now - startTime;
    const progress = clamp(elapsed / duration, 0, 1);
    const eased = easeOutCubic(progress);

    setText(dom.statDays, String(Math.round(365 * eased)));
    setText(dom.statScore, `${Math.round(99 * eased)}%`);
    setText(dom.statNights, String(progress >= 0.65 ? 1 : 0));

    if (progress < 1) {
      state.statAnimId = requestAnimationFrame(tick);
    } else {
      setText(dom.statDays, '365');
      setText(dom.statScore, '99%');
      setText(dom.statNights, '1');
      state.statAnimId = 0;
    }
  };

  state.statAnimId = requestAnimationFrame(tick);
}

/* =========================================================================
 * 9. Lazy 3D Engine Init + Accessible Fallback
 * ========================================================================= */
function ensureEngine3D() {
  if (state.engine3d) return state.engine3d;
  if (state.webglFailed || !dom.viewport3d) return null;

  try {
    const engine = createGift3DEngine(dom.viewport3d);
    if (!engine) throw new Error('Engine returned null');
    state.engine3d = engine;
    return engine;
  } catch (err) {
    console.warn('WebGL/3D engine unavailable, using tap fallback:', err);
    state.webglFailed = true;
    if (dom.viewport3d) {
      dom.viewport3d.classList.remove('is-visible');
    }
    return null;
  }
}

function advanceActive3DAction() {
  if (state.engine3d && !state.webglFailed) {
    try {
      state.engine3d.advanceAction?.();
      return;
    } catch (err) {
      console.warn('engine3d.advanceAction error:', err);
    }
  }

  // Fallback state machine (guarantees full progression without WebGL)
  const cb = state.fallbackCallbacks;
  if (!cb) return;

  if (state.fallbackScene === 'box1') {
    state.fallbackStep += 1;
    if (state.fallbackStep === 1) {
      cb.onSfx?.('ribbon');
      cb.onProgress?.(1, 3, '¡Lazo fuera! Toca la caja para aflojar la tapa');
    } else if (state.fallbackStep === 2) {
      cb.onSfx?.('shake');
      cb.onProgress?.(2, 3, '¡Algo brilla dentro! Un toque más para abrirla');
    } else if (state.fallbackStep === 3) {
      cb.onSfx?.('openBox');
      cb.onProgress?.(3, 3, '¡Espera… hay otra caja dentro!');
      const token = state.transitionToken;
      window.setTimeout(() => {
        if (state.transitionToken === token) cb.onComplete?.();
      }, 650);
    }
  } else if (state.fallbackScene === 'box2') {
    state.fallbackStep += 1;
    const found = Math.min(state.fallbackStep, 3);
    if (found < 3) {
      cb.onSfx?.('seal');
      cb.onProgress?.(found, 3, `¡Bien! Quedan ${3 - found} precinto${3 - found === 1 ? '' : 's'}`);
    } else if (state.fallbackStep === 3) {
      cb.onSfx?.('openBox');
      cb.onProgress?.(3, 3, '¡Los 3 precintos fuera! Abriendo…');
      const token = state.transitionToken;
      window.setTimeout(() => {
        if (state.transitionToken === token) cb.onComplete?.();
      }, 650);
    }
  } else if (state.fallbackScene === 'envelope') {
    state.fallbackStep += 1;
    if (state.fallbackStep === 1) {
      cb.onSfx?.('wax');
      cb.onProgress?.(1, '¡Sello roto! Toca para sacar la tarjeta');
    } else if (state.fallbackStep === 2) {
      cb.onSfx?.('cardSlide');
      cb.onProgress?.(2, '¡Tarjeta extraída!');
      const token = state.transitionToken;
      window.setTimeout(() => {
        if (state.transitionToken === token) cb.onComplete?.();
      }, 550);
    }
  }
}

function setBox1Dots(filledCount, total = 3) {
  box1DotEls.forEach((dot, idx) => {
    dot.classList.toggle('is-filled', idx < clamp(filledCount, 0, total));
  });
}

function handle3DSfx(name) {
  sound.playSfx(name);
  if (name === 'openBox') {
    vibrate([30, 30, 50]);
  } else {
    vibrate(25);
  }
}

/* =========================================================================
 * 10. Cap. 2, 3, 4 — 3D Game Orchestration
 * ========================================================================= */
function startBox1() {
  setBox1Dots(0, 3);
  setText(dom.box1Hint, DEFAULT_TEXTS.box1Hint);
  setText(dom.btnBox1Action, DEFAULT_TEXTS.box1Action);

  goToChapter(2);
  const myToken = state.transitionToken;
  let completed = false;

  const callbacks = {
    onProgress(step, total, hintText) {
      if (state.transitionToken !== myToken) return;
      setBox1Dots(step, total || 3);
      if (hintText) setText(dom.box1Hint, hintText);
      if (step === 1) setText(dom.btnBox1Action, '📦 Aflojar la tapa');
      else if (step === 2) setText(dom.btnBox1Action, '✨ Abrir la caja');
      else if (step >= 3) setText(dom.btnBox1Action, '🎉 ¡Abierta!');
    },
    onSfx: handle3DSfx,
    onComplete() {
      if (completed || state.transitionToken !== myToken) return;
      completed = true;
      startBox2();
    },
  };

  const engine = ensureEngine3D();
  if (engine && !state.webglFailed) {
    try {
      state.fallbackScene = null;
      state.fallbackCallbacks = null;
      engine.showBox1(profile, callbacks);
      updateViewport3DVisibility(2);
      return;
    } catch (err) {
      console.warn('showBox1 failed, falling back:', err);
      state.webglFailed = true;
      updateViewport3DVisibility(2);
    }
  }

  state.fallbackScene = 'box1';
  state.fallbackStep = 0;
  state.fallbackCallbacks = callbacks;
  setText(dom.box1Hint, 'Pulsa el botón para abrir tu regalo (3 toques)');
}

function startBox2() {
  setText(dom.box2Count, '0 / 3');
  setText(dom.box2Hint, DEFAULT_TEXTS.box2Hint);
  setText(dom.btnBox2Action, DEFAULT_TEXTS.box2Action);

  goToChapter(3);
  const myToken = state.transitionToken;
  let completed = false;

  const callbacks = {
    onProgress(found, total, hintText) {
      if (state.transitionToken !== myToken) return;
      const tot = total || 3;
      setText(dom.box2Count, `${found} / ${tot}`);
      if (hintText) setText(dom.box2Hint, hintText);
      if (found >= tot) setText(dom.btnBox2Action, '✨ Abriendo cubo…');
    },
    onSfx: handle3DSfx,
    onComplete() {
      if (completed || state.transitionToken !== myToken) return;
      completed = true;
      startEnvelope();
    },
  };

  const engine = ensureEngine3D();
  if (engine && !state.webglFailed) {
    try {
      state.fallbackScene = null;
      state.fallbackCallbacks = null;
      engine.showBox2(profile, callbacks);
      updateViewport3DVisibility(3);
      return;
    } catch (err) {
      console.warn('showBox2 failed, falling back:', err);
      state.webglFailed = true;
      updateViewport3DVisibility(3);
    }
  }

  state.fallbackScene = 'box2';
  state.fallbackStep = 0;
  state.fallbackCallbacks = callbacks;
  setText(dom.box2Hint, 'Pulsa el botón para romper los 3 precintos');
}

function startEnvelope() {
  setText(dom.envHint, DEFAULT_TEXTS.envHint);
  setText(dom.btnEnvAction, DEFAULT_TEXTS.envAction);

  goToChapter(4);
  const myToken = state.transitionToken;
  let completed = false;

  const callbacks = {
    onProgress(stage, totalOrHint, maybeHint) {
      if (state.transitionToken !== myToken) return;
      // Support both onProgress(stage, hintText) and onProgress(stage, total, hintText)
      const hintText = typeof totalOrHint === 'string' ? totalOrHint : maybeHint;
      if (hintText) setText(dom.envHint, hintText);
      if (stage === 1) {
        setText(dom.btnEnvAction, DEFAULT_TEXTS.envActionPull);
      } else if (stage >= 2) {
        setText(dom.btnEnvAction, '🃏 ¡Extrayendo!');
      }
    },
    onSfx: handle3DSfx,
    onComplete() {
      if (completed || state.transitionToken !== myToken) return;
      completed = true;
      startScratch();
    },
  };

  const engine = ensureEngine3D();
  if (engine && !state.webglFailed) {
    try {
      state.fallbackScene = null;
      state.fallbackCallbacks = null;
      engine.showEnvelope(profile, callbacks);
      updateViewport3DVisibility(4);
      return;
    } catch (err) {
      console.warn('showEnvelope failed, falling back:', err);
      state.webglFailed = true;
      updateViewport3DVisibility(4);
    }
  }

  state.fallbackScene = 'envelope';
  state.fallbackStep = 0;
  state.fallbackCallbacks = callbacks;
  setText(dom.envHint, 'Pulsa el botón para romper el sello de cera');
}

/* =========================================================================
 * 11. Cap. 5 — Sparkle Particle Engine (#scratch-sparkles)
 * ========================================================================= */
const sparkles = (() => {
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let rafId = 0;
  let lastTime = 0;

  const GOLD_COLORS = ['#FFF6D1', '#FFE28A', '#F5C451', '#E3A42A', '#FFFFFF'];
  const SKY_COLORS = ['#FFFFFF', '#DCEEFF', '#87CEFA', '#72C4FF', '#FFE28A'];

  function resize() {
    const canvas = dom.scratchSparkles;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function step(now) {
    if (!ctx) {
      rafId = 0;
      return;
    }
    const dt = Math.min((now - lastTime) / 1000, 0.05) || 0.016;
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    const alive = [];
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;

      p.vy += p.gravity * dt;
      p.vx *= 0.96;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.kind === 'diamond') {
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.55, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.55, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.65, -p.size * 0.38, p.size * 1.3, p.size * 0.76);
      }
      ctx.restore();

      alive.push(p);
    }

    particles = alive;
    if (particles.length > 0) {
      rafId = requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, width, height);
      rafId = 0;
    }
  }

  function emit(clientX, clientY, theme = 'gold', count = 4) {
    const canvas = dom.scratchSparkles;
    if (!canvas || prefersReducedMotion()) return;
    if (!ctx || width < 2) resize();
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const ox = clientX - rect.left;
    const oy = clientY - rect.top;
    const palette = theme === 'sky' ? SKY_COLORS : GOLD_COLORS;

    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 115;
      const maxLife = 0.32 + Math.random() * 0.42;
      particles.push({
        x: ox + (Math.random() - 0.5) * 14,
        y: oy + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 48,
        gravity: 240 + Math.random() * 110,
        size: 2.6 + Math.random() * 4.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        life: maxLife,
        maxLife,
        color: palette[Math.floor(Math.random() * palette.length)],
        kind: Math.random() < 0.45 ? 'diamond' : 'flake',
      });
    }

    if (particles.length > 180) {
      particles.splice(0, particles.length - 180);
    }

    if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(step);
    }
  }

  function clear() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    particles = [];
    if (ctx) ctx.clearRect(0, 0, width, height);
  }

  return { resize, emit, clear };
})();

/* =========================================================================
 * 12. Cap. 5 — High-DPI Scratch Card Engine (Front & Back)
 * ========================================================================= */
function paintFoilTexture(ctx, w, h, variant) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (variant === 'back') {
    grad.addColorStop(0, '#E9F4FF');
    grad.addColorStop(0.28, '#95CEFF');
    grad.addColorStop(0.54, '#C8BCFF');
    grad.addColorStop(0.8, '#FFE8A6');
    grad.addColorStop(1, '#7DBEFF');
  } else {
    grad.addColorStop(0, '#FFE89B');
    grad.addColorStop(0.28, '#F5C451');
    grad.addColorStop(0.55, '#D49422');
    grad.addColorStop(0.8, '#FFE28A');
    grad.addColorStop(1, '#B87C14');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed diagonal metallic streaks
  ctx.strokeStyle = variant === 'back' ? 'rgba(255,255,255,0.22)' : 'rgba(255,248,220,0.2)';
  ctx.lineWidth = 1;
  for (let x = -h; x < w + h; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h * 0.65, h);
    ctx.stroke();
  }

  // Soft glossy highlight band
  const sheen = ctx.createLinearGradient(0, 0, w, h * 0.55);
  sheen.addColorStop(0, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.52, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Micro foil speckles
  const speckCount = 90;
  for (let i = 0; i < speckCount; i += 1) {
    const sx = ((i * 73) % 997) / 997 * w;
    const sy = ((i * 191) % 991) / 991 * h;
    const r = 0.8 + (i % 3) * 0.55;
    ctx.fillStyle = i % 2 === 0
      ? 'rgba(255,255,255,0.45)'
      : variant === 'back'
        ? 'rgba(18, 56, 118, 0.12)'
        : 'rgba(84, 52, 6, 0.14)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dashed inner guide frame
  ctx.strokeStyle = variant === 'back'
    ? 'rgba(12, 42, 92, 0.28)'
    : 'rgba(72, 44, 6, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(10, 10, Math.max(0, w - 20), Math.max(0, h - 20));
  ctx.setLineDash([]);

  // Crisp responsive foil call-to-action typography (never clips on narrow pads)
  const maxTextW = Math.max(40, w - 36);
  const titlePx = Math.min(16, Math.max(12, Math.floor(w * 0.048)));
  const subPx = Math.min(12, Math.max(10, Math.floor(w * 0.036)));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = variant === 'back' ? 'rgba(9, 28, 66, 0.86)' : 'rgba(56, 33, 4, 0.86)';
  ctx.font = `800 ${titlePx}px "Syne", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(variant === 'back' ? 'CARA B · RASCA AQUÍ' : 'RASCA AQUÍ', w / 2, h / 2 - 10, maxTextW);

  ctx.font = `700 ${subPx}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = variant === 'back' ? 'rgba(12, 42, 92, 0.74)' : 'rgba(74, 44, 6, 0.74)';
  ctx.fillText(variant === 'back' ? '✨ PREMIO REAL ✨' : '✨ DESLIZA CON EL DEDO ✨', w / 2, h / 2 + 14, maxTextW);

  ctx.restore();
}

function createScratchController(canvas, options) {
  if (!canvas) return null;

  const {
    variant,
    threshold,
    isAllowed,
    onProgress,
    onComplete,
  } = options;

  let ctx = null;
  let cssWidth = 0;
  let cssHeight = 0;
  let dpr = 1;
  let cleared = false;
  let scratching = false;
  let activePointerId = null;
  let lastX = 0;
  let lastY = 0;
  let moveCounter = 0;
  let hasDrawn = false;

  function initSurface(forceRedraw = false) {
    if (cleared && !forceRedraw) return false;
    const rect = canvas.getBoundingClientRect();
    const fallbackParent = canvas.parentElement?.getBoundingClientRect();
    const rawW = rect.width >= 16 ? rect.width : (fallbackParent?.width || 0);
    const rawH = rect.height >= 16 ? rect.height : (fallbackParent?.height || 0);
    if (rawW < 16 || rawH < 16) return false;

    const nextW = Math.round(rawW);
    const nextH = Math.round(rawH);
    const targetDpr = Math.min(window.devicePixelRatio || 1, 2);
    const alreadySized = canvas.width === Math.round(nextW * targetDpr) && canvas.height === Math.round(nextH * targetDpr);
    if (!forceRedraw && hasDrawn && Math.abs(nextW - cssWidth) < 3 && Math.abs(nextH - cssHeight) < 3) {
      return true;
    }
    if (!forceRedraw && alreadySized && ctx && cssWidth > 0) {
      return true;
    }

    cssWidth = nextW;
    cssHeight = nextH;
    dpr = targetDpr;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintFoilTexture(ctx, cssWidth, cssHeight, variant);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    hasDrawn = false;
    return true;
  }

  function mapPointer(e) {
    // Reading rect on each event guarantees accuracy even right after CSS 3D flip.
    // On .scratch-back inside .scratch-card.is-flipped, rotateY(180deg)+rotateY(180deg)=360deg=0deg,
    // so (clientX - rect.left) / rect.width maps 1:1 left-to-right with zero mirroring!
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || cssWidth || 1;
    const h = rect.height || cssHeight || 1;
    return {
      x: clamp((e.clientX - rect.left) / w, 0, 1) * cssWidth,
      y: clamp((e.clientY - rect.top) / h, 0, 1) * cssHeight,
    };
  }

  function eraseDot(x, y) {
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    hasDrawn = true;
  }

  function eraseLine(x1, y1, x2, y2) {
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 48;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    hasDrawn = true;
  }

  function measureRatio() {
    if (!ctx || canvas.width === 0 || canvas.height === 0) return 0;
    try {
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const stepPx = Math.max(4, Math.round(6 * dpr));
      let total = 0;
      let transparent = 0;
      for (let y = 0; y < canvas.height; y += stepPx) {
        const rowOffset = y * canvas.width * 4;
        for (let x = 0; x < canvas.width; x += stepPx) {
          total += 1;
          if (img[rowOffset + x * 4 + 3] < 80) transparent += 1;
        }
      }
      return total > 0 ? transparent / total : 0;
    } catch {
      return 0;
    }
  }

  function checkThreshold(force = false) {
    if (cleared) return;
    if (!force && moveCounter % 5 !== 0) return;

    const ratio = measureRatio();
    onProgress?.(ratio);

    if (ratio >= threshold) {
      cleared = true;
      scratching = false;
      canvas.classList.add('is-cleared');
      onComplete?.();
    }
  }

  function onPointerDown(e) {
    if (cleared || !isAllowed()) return;
    if (!ctx || cssWidth < 16) initSurface(true);
    if (!ctx) return;

    e.preventDefault();
    scratching = true;
    activePointerId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore capture failure */
    }

    const pt = mapPointer(e);
    lastX = pt.x;
    lastY = pt.y;
    moveCounter = 0;
    eraseDot(pt.x, pt.y);
    sparkles.emit(e.clientX, e.clientY, variant === 'back' ? 'sky' : 'gold', 5);
    sound.playSfx('scratch');
    checkThreshold(true);
  }

  function onPointerMove(e) {
    if (!scratching || cleared || !isAllowed()) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;

    e.preventDefault();
    const pt = mapPointer(e);
    const dist = Math.hypot(pt.x - lastX, pt.y - lastY);
    if (dist < 1) return;

    eraseLine(lastX, lastY, pt.x, pt.y);
    lastX = pt.x;
    lastY = pt.y;
    moveCounter += 1;

    sparkles.emit(e.clientX, e.clientY, variant === 'back' ? 'sky' : 'gold', dist > 10 ? 4 : 2);
    sound.playSfx('scratch');
    checkThreshold(false);
  }

  function endPointer(e) {
    if (!scratching) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;

    scratching = false;
    activePointerId = null;
    try {
      if (canvas.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* noop */
    }
    checkThreshold(true);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  return {
    init: initSurface,
    reset() {
      cleared = false;
      scratching = false;
      activePointerId = null;
      moveCounter = 0;
      hasDrawn = false;
      canvas.classList.remove('is-cleared');
      initSurface(true);
    },
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', endPointer);
      canvas.removeEventListener('pointercancel', endPointer);
    },
  };
}

function resetScratchUI() {
  state.scratchFlipped = false;
  state.frontCleared = false;
  state.backCleared = false;

  if (state.revealTimerId) {
    clearTimeout(state.revealTimerId);
    state.revealTimerId = 0;
  }

  dom.scratchCard?.classList.remove('is-flipped');
  dom.scratchFront?.classList.remove('is-cleared');
  dom.scratchBack?.classList.remove('is-cleared');
  dom.btnFlip?.classList.add('is-hidden');
  dom.btnRevealNow?.classList.add('is-hidden');

  setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchInstruction);
  setText(dom.scratchProgressText, '');
  sparkles.clear();
}

function ensureScratchControllers() {
  if (!state.frontController && dom.scratchFront) {
    state.frontController = createScratchController(dom.scratchFront, {
      variant: 'front',
      threshold: FRONT_SCRATCH_THRESHOLD,
      isAllowed: () => state.chapter === 5 && !state.scratchFlipped && !state.frontCleared,
      onProgress(ratio) {
        const pct = Math.min(100, Math.round((ratio / FRONT_SCRATCH_THRESHOLD) * 100));
        if (pct > 3 && !state.frontCleared) {
          setText(dom.scratchProgressText, `Rascado: ${pct}%`);
        }
      },
      onComplete() {
        if (state.frontCleared) return;
        state.frontCleared = true;
        sound.playSfx('troll');
        vibrate([30, 40, 30]);
        setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchFrontDone);
        setText(dom.scratchProgressText, '¡Jajaja, prueba la otra cara!');
        dom.btnFlip?.classList.remove('is-hidden');
      },
    });
  }

  if (!state.backController && dom.scratchBack) {
    state.backController = createScratchController(dom.scratchBack, {
      variant: 'back',
      threshold: BACK_SCRATCH_THRESHOLD,
      isAllowed: () => state.chapter === 5 && state.scratchFlipped && !state.backCleared,
      onProgress(ratio) {
        const pct = Math.min(100, Math.round((ratio / BACK_SCRATCH_THRESHOLD) * 100));
        if (pct > 3 && !state.backCleared) {
          setText(dom.scratchProgressText, `Descubriendo premio: ${pct}%`);
        }
      },
      onComplete() {
        if (state.backCleared) return;
        state.backCleared = true;

        sound.playSfx('fanfare');
        launchConfetti(140);
        vibrate([40, 40, 80, 40, 120]);
        sound.playConcertTrack('angelical');

        setText(dom.scratchProgressText, '🎉 ¡PREMIO DESBLOQUEADO!');
        dom.btnRevealNow?.classList.remove('is-hidden');

        if (state.revealTimerId) clearTimeout(state.revealTimerId);
        state.revealTimerId = window.setTimeout(() => {
          state.revealTimerId = 0;
          if (state.chapter === 5) goToChapter(6);
        }, 1150);
      },
    });
  }
}

function startScratch() {
  resetScratchUI();
  goToChapter(5);

  if (state.scratchInitRaf1) cancelAnimationFrame(state.scratchInitRaf1);
  if (state.scratchInitRaf2) cancelAnimationFrame(state.scratchInitRaf2);

  ensureScratchControllers();
  sparkles.resize();
  state.frontController?.reset();
  state.backController?.reset();

  // Double rAF guarantees crisp DPR sizing after layout/animation frame settles
  const myToken = state.transitionToken;
  state.scratchInitRaf1 = requestAnimationFrame(() => {
    state.scratchInitRaf2 = requestAnimationFrame(() => {
      state.scratchInitRaf1 = 0;
      state.scratchInitRaf2 = 0;
      if (state.transitionToken !== myToken || state.chapter !== 5) return;
      sparkles.resize();
      state.frontController?.init(false);
      state.backController?.init(false);
    });
  });

  // Safety pass after entrance animation / font swap
  window.setTimeout(() => {
    if (state.transitionToken !== myToken || state.chapter !== 5) return;
    sparkles.resize();
    state.frontController?.init(false);
    state.backController?.init(false);
  }, 180);
}

/* =========================================================================
 * 13. Celebratory Confetti Burst (#confetti-canvas)
 * ========================================================================= */
const confetti = (() => {
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pieces = [];
  let rafId = 0;
  let lastTime = 0;

  // Sky-blue + gold + white (entre CIELOS palette)
  const COLORS = [
    '#72C4FF',
    '#3B9BFF',
    '#BAE6FD',
    '#FFE28A',
    '#F5C451',
    '#D99B26',
    '#FFFFFF',
    '#E0F2FE',
  ];

  function resize() {
    const canvas = dom.confettiCanvas;
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function step(now) {
    if (!ctx) {
      rafId = 0;
      return;
    }
    const dt = Math.min((now - lastTime) / 1000, 0.05) || 0.016;
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    const alive = [];
    for (let i = 0; i < pieces.length; i += 1) {
      const p = pieces[i];
      p.life -= dt;
      if (p.life <= 0 || p.y > height + 40) continue;

      p.vy += p.gravity * dt;
      p.vx *= 0.985;
      p.wobble += p.wobbleSpeed * dt;
      p.x += (p.vx + Math.sin(p.wobble) * 32) * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const alpha = p.life < 0.7 ? clamp(p.life / 0.7, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const flipScale = 0.35 + 0.65 * Math.abs(Math.cos(p.wobble));
        ctx.fillRect(-p.w / 2, (-p.h * flipScale) / 2, p.w, p.h * flipScale);
      }
      ctx.restore();

      alive.push(p);
    }

    pieces = alive;
    if (pieces.length > 0) {
      rafId = requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, width, height);
      rafId = 0;
    }
  }

  function burst(count = 120) {
    if (prefersReducedMotion() || !dom.confettiCanvas) return;
    if (!ctx || width !== window.innerWidth) resize();
    if (!ctx) return;

    const origins = [
      { x: width * 0.25, y: height * 0.35 },
      { x: width * 0.75, y: height * 0.35 },
      { x: width * 0.5, y: height * 0.28 },
    ];

    for (let i = 0; i < count; i += 1) {
      const origin = origins[i % origins.length];
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 180 + Math.random() * 420;
      const maxLife = 2.1 + Math.random() * 1.8;
      pieces.push({
        x: origin.x + (Math.random() - 0.5) * 50,
        y: origin.y + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        gravity: 340 + Math.random() * 160,
        w: 6 + Math.random() * 6,
        h: 9 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 4 + Math.random() * 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() < 0.25 ? 'circle' : 'rect',
        life: maxLife,
      });
    }

    if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(step);
    }
  }

  function clear() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pieces = [];
    if (ctx) ctx.clearRect(0, 0, width, height);
  }

  return { resize, burst, clear };
})();

function launchConfetti(count = 140) {
  confetti.burst(count);
}

/* =========================================================================
 * 14. Cap. 6 — Mini Music Player, Countdown, Holo Tilt & .ics Export
 * ========================================================================= */
function findTrack(trackId) {
  return TRACKS.find((t) => t.id === trackId) || TRACKS[0];
}

function syncSoundButton(muted) {
  if (!dom.btnSound) return;
  dom.btnSound.textContent = muted ? '🔇' : '🔊';
  dom.btnSound.setAttribute('aria-pressed', muted ? 'false' : 'true');
  dom.btnSound.setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar sonido');
}

function syncPlayerUI(audioState) {
  const s = audioState || sound.getState();
  const muted = Boolean(s.muted);
  const playing = Boolean(s.playingTrack);
  const track = findTrack(s.trackId || state.playerTrackId);

  state.playerTrackId = track.id;
  state.playerPlaying = playing;

  syncSoundButton(muted);
  setText(dom.playerTrackTitle, track.title);

  if (dom.btnPlayToggle) {
    dom.btnPlayToggle.textContent = playing ? '⏸' : '▶';
    dom.btnPlayToggle.setAttribute(
      'aria-label',
      playing ? `Pausar ${track.title}` : `Reproducir ${track.title}`
    );
  }

  if (dom.ticketPlayer) {
    dom.ticketPlayer.classList.toggle('is-playing', playing && !muted);
  }

  dom.trackPills.forEach((pill) => {
    const active = pill.dataset.track === track.id;
    pill.classList.toggle('is-active', active);
    pill.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function updateCountdown() {
  const diff = CONCERT_TARGET_MS - Date.now();
  if (diff <= 0) {
    setText(dom.cdDays, '00');
    setText(dom.cdHours, '00');
    setText(dom.cdMins, '00');
    setText(dom.cdSecs, '00');
    setText(dom.cdNote, '🎉 ¡HOY ES EL GRAN DÍA! Nos vemos en el Movistar Arena');
    return;
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  setText(dom.cdDays, String(days));
  setText(dom.cdHours, pad2(hours));
  setText(dom.cdMins, pad2(mins));
  setText(dom.cdSecs, pad2(secs));
  setText(dom.cdNote, DEFAULT_TEXTS.cdNote);
}

function startCountdown() {
  updateCountdown();
  if (state.countdownTimerId) return;
  state.countdownTimerId = window.setInterval(updateCountdown, 1000);
}

function stopCountdown() {
  if (state.countdownTimerId) {
    clearInterval(state.countdownTimerId);
    state.countdownTimerId = 0;
  }
}

function bindHoloTilt() {
  const card = dom.vipTicket;
  if (!card) return;

  const reset = () => {
    card.style.setProperty('--mx', '50%');
    card.style.setProperty('--my', '50%');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  };

  const applyTilt = (clientX, clientY) => {
    if (prefersReducedMotion()) return;
    const rect = card.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
    const rx = (0.5 - ny) * 12;
    const ry = (nx - 0.5) * 14;

    card.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
    card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  };

  reset();
  card.addEventListener('pointermove', (e) => applyTilt(e.clientX, e.clientY));
  card.addEventListener('pointerleave', reset);
  card.addEventListener('pointercancel', reset);
}

function downloadCalendarIcs() {
  const nowUtc = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Reyes Magos//Paulo Londra entre CIELOS 2027//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:paulo-londra-entre-cielos-2027-${profile.key}@reyes`,
    `DTSTAMP:${nowUtc}`,
    'DTSTART:20270321T193000Z',
    'DTEND:20270321T223000Z',
    'SUMMARY:Concierto Paulo Londra — entre CIELOS Tour',
    'LOCATION:Movistar Arena, Av. de Felipe II, s/n, 28009 Madrid',
    `DESCRIPTION:Regalo especial de ${profile.king} para ${profile.name}.\\nRecuerda: el QR oficial se desbloquea 3 días antes en la ticketera. ¡Nos vemos entre CIELOS!`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P3D',
    'DESCRIPTION:¡Ya se desbloquea el QR oficial de Paulo Londra en la ticketera!',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT2H',
    'DESCRIPTION:En 2 horas empieza Paulo Londra — entre CIELOS Tour en el Movistar Arena.',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const icsContent = `${lines.join('\r\n')}\r\n`;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = 'paulo-londra-entre-cielos-madrid-2027.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* =========================================================================
 * 15. Replay / Full Reset
 * ========================================================================= */
function resetExperience() {
  cancelStatAnimation();
  stopCountdown();
  if (state.revealTimerId) {
    clearTimeout(state.revealTimerId);
    state.revealTimerId = 0;
  }
  if (state.scratchInitRaf1) {
    cancelAnimationFrame(state.scratchInitRaf1);
    state.scratchInitRaf1 = 0;
  }
  if (state.scratchInitRaf2) {
    cancelAnimationFrame(state.scratchInitRaf2);
    state.scratchInitRaf2 = 0;
  }

  state.fallbackScene = null;
  state.fallbackStep = 0;
  state.fallbackCallbacks = null;

  confetti.clear();
  resetScratchUI();

  // Reset Cap 1 stat numbers
  setText(dom.statDays, '365');
  setText(dom.statScore, '99%');
  setText(dom.statNights, '1');

  // Reset Cap 2..4 HUDs
  setBox1Dots(0, 3);
  setText(dom.box1Hint, DEFAULT_TEXTS.box1Hint);
  setText(dom.btnBox1Action, DEFAULT_TEXTS.box1Action);
  setText(dom.box2Count, '0 / 3');
  setText(dom.box2Hint, DEFAULT_TEXTS.box2Hint);
  setText(dom.btnBox2Action, DEFAULT_TEXTS.box2Action);
  setText(dom.envHint, DEFAULT_TEXTS.envHint);
  setText(dom.btnEnvAction, DEFAULT_TEXTS.envAction);

  sound.resetToMystery();
  syncPlayerUI(sound.getState());
  goToChapter(0);
}

/* =========================================================================
 * 16. Event Wiring
 * ========================================================================= */
function bindEvents() {
  // Global sound mute toggle
  dom.btnSound?.addEventListener('click', () => {
    const muted = sound.toggleMute();
    syncSoundButton(muted);
    vibrate(12);
  });

  // Keep player UI synced with audio engine state
  sound.onStateChange(syncPlayerUI);

  // Cap 0 -> Cap 1
  dom.btnStart?.addEventListener('click', () => {
    sound.unlock();
    sound.playSfx('wrapped');
    vibrate(18);
    goToChapter(1);
    animateWrappedStats();
  });

  // Cap 1 -> Cap 2 (Box 1 3D)
  dom.btnWrappedNext?.addEventListener('click', () => {
    sound.playSfx('tap');
    vibrate(18);
    startBox1();
  });

  // Cap 2..4 accessible helper buttons
  dom.btnBox1Action?.addEventListener('click', () => {
    vibrate(16);
    advanceActive3DAction();
  });

  dom.btnBox2Action?.addEventListener('click', () => {
    vibrate(16);
    advanceActive3DAction();
  });

  dom.btnEnvAction?.addEventListener('click', () => {
    vibrate(16);
    advanceActive3DAction();
  });

  // Cap 5 flip & reveal
  dom.btnFlip?.addEventListener('click', () => {
    if (state.scratchFlipped) return;
    state.scratchFlipped = true;
    sound.playSfx('flip');
    vibrate(22);
    dom.scratchCard?.classList.add('is-flipped');
    setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchBackStart);
    setText(dom.scratchProgressText, '');
    state.backController?.init(false);
  });

  dom.btnRevealNow?.addEventListener('click', () => {
    if (state.revealTimerId) {
      clearTimeout(state.revealTimerId);
      state.revealTimerId = 0;
    }
    sound.playSfx('tap');
    goToChapter(6);
  });

  // Cap 6 mini player controls
  dom.btnPlayToggle?.addEventListener('click', () => {
    sound.unlock();
    const isPlaying = sound.toggleTrackPlayback();
    vibrate(12);
    syncPlayerUI({ ...sound.getState(), playingTrack: isPlaying });
  });

  dom.trackPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const trackId = pill.dataset.track;
      if (!trackId) return;
      sound.unlock();
      sound.selectTrack(trackId);
      vibrate(12);
      const track = findTrack(trackId);
      syncPlayerUI({ ...sound.getState(), trackId: track.id, playingTrack: true });
    });
  });

  // Cap 6 calendar & replay
  dom.btnCalendar?.addEventListener('click', () => {
    sound.playSfx('tap');
    vibrate(15);
    downloadCalendarIcs();
  });

  dom.btnReplay?.addEventListener('click', () => {
    sound.playSfx('tap');
    vibrate(18);
    resetExperience();
  });

  // Responsive resize
  window.addEventListener('resize', () => {
    confetti.resize();
    if (state.chapter >= 2 && state.chapter <= 4 && state.engine3d) {
      try {
        state.engine3d.resize?.();
      } catch {
        /* noop */
      }
    }
    if (state.chapter === 5) {
      sparkles.resize();
      state.frontController?.init(false);
      state.backController?.init(false);
    }
  });

  bindHoloTilt();
}

/* =========================================================================
 * 17. Boot
 * ========================================================================= */
function init() {
  applyProfile();
  confetti.resize();
  updateCountdown();
  syncPlayerUI(sound.getState());
  bindEvents();
  goToChapter(0);
}

init();
