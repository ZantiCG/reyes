import { createGift3DEngine } from './scene3d.js';
import { createSoundEngine, TRACKS } from './audio.js';

/* =========================================================================
 * 1. Personalized Profiles (?p=g | ?p=ga | ?p=s)
 * ========================================================================= */
const PROFILES = {
  g: {
    key: 'g',
    name: 'Gabi',
    fullName: 'Gabriel',
    holder: 'GABRIEL',
    king: 'Gaspar',
    initial: 'G',
    introTitle: 'Regalo para Gabriel',
    introSubtitle: 'SS. MM. los Reyes Magos de Oriente',
    introKingNote: 'Firmado personalmente por Gaspar',
    behaviorSubtitle: 'Consultando el libro real de Gaspar...',
    behaviorVerdict: '92% · ¡Aprobado con nota! Casi perfecto… Gaspar aprueba este regalo 😏',
    box2Msg: 'Gaspar dice que lo bueno se hace esperar 😏',
    envMsg: 'Tranquilo Gabi, aquí dentro ya viene lo gordo...',
    dedication: 'Gaspar sabía exactamente lo que querías. ¡Nos vamos entre CIELOS en el Movistar Arena!',
  },
  ga: {
    key: 'ga',
    name: 'Gabriela',
    fullName: 'Gabriela',
    holder: 'GABRIELA',
    king: 'Gaspar',
    initial: 'G',
    introTitle: 'Regalo para Gabriela',
    introSubtitle: 'SS. MM. los Reyes Magos de Oriente',
    introKingNote: 'Firmado personalmente por Gaspar',
    behaviorSubtitle: 'Consultando el libro real de Gaspar...',
    behaviorVerdict: '92% · ¡Aprobado con nota! Gaspar tiene algo muy especial para ti 😏',
    box2Msg: 'Gaspar dice que lo bueno se hace esperar 😏',
    envMsg: 'Tranquila Gabriela, aquí dentro ya viene lo bueno...',
    dedication: 'Gaspar reservó tu sitio para vivir entre CIELOS en directo. ¡A disfrutarlo en Madrid!',
  },
  s: {
    key: 's',
    name: 'Santi',
    fullName: 'Santiago',
    holder: 'SANTIAGO',
    king: 'Melchor',
    initial: 'M',
    introTitle: 'Regalo para Santiago',
    introSubtitle: 'SS. MM. los Reyes Magos de Oriente',
    introKingNote: 'Firmado personalmente por Melchor',
    behaviorSubtitle: 'Consultando el libro real de Melchor...',
    behaviorVerdict: '92% · ¡Aprobado con nota! Melchor lo tiene clarísimo este año 😏',
    box2Msg: 'Melchor dice que lo bueno se hace esperar 😏',
    envMsg: 'Tranquilo Santi, aquí dentro ya viene lo bueno...',
    dedication: 'Melchor lo tenía clarísimo: esta noche entre CIELOS en Madrid va a ser histórica. ¡Nos vemos allí!',
  },
};

const PROFILE_ALIASES = {
  g: 'g',
  gabi: 'g',
  gabriel: 'g',
  ga: 'ga',
  gabriela: 'ga',
  s: 's',
  santi: 's',
  santiago: 's',
};

const CHAPTERS = [
  'ch-intro',
  'ch-behavior',
  'ch-box1',
  'ch-box2',
  'ch-envelope',
  'ch-scratch',
  'ch-ticket',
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
  scratchFrontDone: 'Cara incorrecta… dale la vuelta a la tarjeta 🔄',
  scratchBackStart: 'Ahora sí… rasca esta cara 👀',
  scratchActionFront: '✨ Rascar',
  scratchActionBack: '✨ Rascar Cara B',
  cdNote: 'Domingo 21 de marzo de 2027 · 20:30 h · Movistar Arena',
};

const CONCERT_TARGET_MS = new Date('2027-03-21T20:30:00+01:00').getTime();
const BEHAVIOR_TARGET_PCT = 92;
const BEHAVIOR_DURATION_MS = 1900;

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
  btnSound: $('btn-sound'),
  viewport3d: $('viewport-3d'),
  confettiCanvas: $('confetti-canvas'),

  // Cap 0 — Royal Cover
  introTitle: $('intro-title'),
  introSubtitle: $('intro-subtitle'),
  introKingNote: $('intro-king-note'),
  btnStart: $('btn-start'),

  // Cap 1 — Behavior Meter (0% -> 92%)
  behaviorSubtitle: $('behavior-subtitle'),
  behaviorPct: $('behavior-pct'),
  behaviorBar: $('behavior-bar'),
  meterFill: $('meter-fill'),
  behaviorVerdict: $('behavior-verdict'),
  btnBehaviorNext: $('btn-behavior-next'),

  // Cap 2 — Box 1 3D
  box1Dots: $('box1-dots'),
  box1Hint: $('box1-hint'),
  btnBox1Action: $('btn-box1-action'),

  // Cap 3 — Box 2 3D
  box2Msg: $('box2-msg'),
  box2Count: $('box2-count'),
  box2Hint: $('box2-hint'),
  btnBox2Action: $('btn-box2-action'),

  // Cap 4 — Envelope 3D
  envMsg: $('env-msg'),
  envHint: $('env-hint'),
  btnEnvAction: $('btn-env-action'),

  // Cap 5 — True 3D Scratch Card HUD
  scratchInstruction: $('scratch-instruction'),
  scratchProgressText: $('scratch-progress-text'),
  btnFlip: $('btn-flip'),
  btnRevealNow: $('btn-reveal-now'),
  btnScratchAction: $('btn-scratch-action'),

  // Cap 6 — VIP Ticket entre CIELOS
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

const chapters = CHAPTERS.map((id) => $(id));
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
  behaviorAnimId: 0,
  countdownTimerId: 0,
  scratchFlipped: false,
  scratchFlipping: false,
  frontCleared: false,
  backCleared: false,
  scratchCompleted: false,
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
  setText(dom.introKingNote, profile.introKingNote);
  setText(dom.behaviorSubtitle, profile.behaviorSubtitle);
  setText(dom.behaviorVerdict, profile.behaviorVerdict);
  setText(dom.box2Msg, profile.box2Msg);
  setText(dom.envMsg, profile.envMsg);

  setText(dom.ticketKicker, `✨ REGALO DE ${profile.king.toUpperCase()} DESBLOQUEADO ✨`);
  setText(dom.ticketGreeting, `¡Nos vamos de concierto, ${profile.name}!`);
  setText(dom.ticketHolder, profile.holder);
  setText(dom.ticketDedication, profile.dedication);
}

/* =========================================================================
 * 7. Chapter State Machine (0..6)
 * ========================================================================= */
function updateViewport3DVisibility(index) {
  const is3DChapter = index >= 2 && index <= 5;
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
  const target = clamp(Math.floor(index), 0, CHAPTERS.length - 1);
  state.chapter = target;
  state.transitionToken += 1;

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

  if (target === 6) {
    startCountdown();
  } else {
    stopCountdown();
  }

  try {
    window.getSelection?.()?.removeAllRanges?.();
  } catch {
    /* noop */
  }

  try {
    window.scrollTo({ top: 0, behavior: 'auto' });
  } catch {
    window.scrollTo(0, 0);
  }
}

/* =========================================================================
 * 8. Cap. 1 — Animated 0% -> 92% Behavior Bar
 * ========================================================================= */
function cancelBehaviorAnimation() {
  if (state.behaviorAnimId) {
    cancelAnimationFrame(state.behaviorAnimId);
    state.behaviorAnimId = 0;
  }
}

function setBehaviorBarValue(pct) {
  const clamped = clamp(pct, 0, 100);
  const display = Math.round(clamped);
  setText(dom.behaviorPct, String(display));
  if (dom.meterFill) {
    dom.meterFill.style.width = `${clamped.toFixed(2)}%`;
  }
  if (dom.behaviorBar) {
    dom.behaviorBar.setAttribute('aria-valuenow', String(display));
  }
}

function resetBehaviorBar() {
  cancelBehaviorAnimation();
  setBehaviorBarValue(0);
  dom.behaviorBar?.classList.remove('is-complete');
  dom.meterFill?.classList.remove('is-complete');
  dom.behaviorVerdict?.classList.add('is-hidden');
  dom.btnBehaviorNext?.classList.add('is-hidden');
}

function revealBehaviorVerdict() {
  setBehaviorBarValue(BEHAVIOR_TARGET_PCT);
  dom.behaviorBar?.classList.add('is-complete');
  dom.meterFill?.classList.add('is-complete');
  dom.behaviorVerdict?.classList.remove('is-hidden');
  dom.btnBehaviorNext?.classList.remove('is-hidden');
}

// Smooth ease-out curve with gentle suspense slowing down between 84% and 92%
function behaviorEase(t) {
  const split = 0.62;
  const knee = 84;
  if (t <= split) {
    const u = t / split;
    // Cubic ease-out reaching 84% smoothly
    return knee * (1 - Math.pow(1 - u, 3));
  }
  const u = (t - split) / (1 - split);
  // Dramatic slow glide from 84% to exactly 92%
  const easedTail = 1 - Math.pow(1 - u, 2.8);
  return knee + (BEHAVIOR_TARGET_PCT - knee) * easedTail;
}

function startBehaviorChapter() {
  resetBehaviorBar();
  goToChapter(1);
  const myToken = state.transitionToken;

  if (prefersReducedMotion()) {
    sound.playSfx('wrapped');
    revealBehaviorVerdict();
    return;
  }

  const tickMilestones = new Set([25, 50, 75, 86, 89, 91]);
  const playedTicks = new Set();
  const startTime = performance.now();

  const tick = (now) => {
    if (state.transitionToken !== myToken || state.chapter !== 1) {
      state.behaviorAnimId = 0;
      return;
    }

    const elapsed = now - startTime;
    const progress = clamp(elapsed / BEHAVIOR_DURATION_MS, 0, 1);
    const value = progress >= 1 ? BEHAVIOR_TARGET_PCT : behaviorEase(progress);
    const rounded = Math.round(value);

    setBehaviorBarValue(value);

    if (tickMilestones.has(rounded) && !playedTicks.has(rounded)) {
      playedTicks.add(rounded);
      sound.playSfx('tap');
    }

    if (progress < 1) {
      state.behaviorAnimId = requestAnimationFrame(tick);
    } else {
      state.behaviorAnimId = 0;
      sound.playSfx('wrapped');
      vibrate([18, 28, 28]);
      revealBehaviorVerdict();
    }
  };

  state.behaviorAnimId = requestAnimationFrame(tick);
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
  } else if (state.fallbackScene === 'scratch') {
    if (!state.frontCleared) {
      state.fallbackStep += 1;
      cb.onSfx?.('scratch');
      if (state.fallbackStep === 1) {
        cb.onProgress?.('front', 50);
      } else {
        cb.onProgress?.('front', 100);
        cb.onSfx?.('troll');
        cb.onFrontRevealed?.();
      }
    } else if (!state.scratchFlipped) {
      triggerScratchFlip();
    } else if (!state.backCleared) {
      state.fallbackStep += 1;
      cb.onSfx?.('scratch');
      if (state.fallbackStep <= 3) {
        cb.onProgress?.('back', 55);
      } else {
        cb.onProgress?.('back', 100);
        cb.onSfx?.('fanfare');
        cb.onBackRevealed?.();
        const token = state.transitionToken;
        window.setTimeout(() => {
          if (state.transitionToken === token) cb.onComplete?.();
        }, 1050);
      }
    }
  }
}

function triggerScratchFlip() {
  if (state.scratchFlipped || state.scratchFlipping || !state.frontCleared) return;
  state.scratchFlipping = true;

  if (state.engine3d && !state.webglFailed) {
    try {
      state.engine3d.flipCard?.();
      return;
    } catch (err) {
      console.warn('engine3d.flipCard error:', err);
      state.scratchFlipping = false;
    }
  }

  // Fallback flip
  const cb = state.fallbackCallbacks;
  cb?.onSfx?.('flip');
  const token = state.transitionToken;
  window.setTimeout(() => {
    if (state.transitionToken !== token) return;
    state.scratchFlipping = false;
    cb?.onFlipped?.();
  }, 320);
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
 * 10. Cap. 2, 3, 4 — 3D Gift Scenes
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
 * 11. Cap. 5 — True 3D Scratch Card (wired to scene3d.js)
 * ========================================================================= */
function resetScratchHud() {
  state.scratchFlipped = false;
  state.scratchFlipping = false;
  state.frontCleared = false;
  state.backCleared = false;
  state.scratchCompleted = false;

  setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchInstruction);
  setText(dom.scratchProgressText, '');
  dom.btnFlip?.classList.add('is-hidden');
  dom.btnRevealNow?.classList.add('is-hidden');
  setText(dom.btnScratchAction, DEFAULT_TEXTS.scratchActionFront);
  dom.btnScratchAction?.classList.remove('is-hidden');
}

function goToTicketFromScratch() {
  if (state.scratchCompleted) return;
  state.scratchCompleted = true;
  goToChapter(6);
}

function startScratch() {
  resetScratchHud();
  goToChapter(5);
  const myToken = state.transitionToken;

  const callbacks = {
    onProgress(side, pct) {
      if (state.transitionToken !== myToken) return;
      if (side === 'front' && state.frontCleared) return;
      if (side === 'back' && state.backCleared) return;
      const rounded = clamp(Math.round(Number(pct) || 0), 0, 100);
      if (rounded > 0) {
        setText(dom.scratchProgressText, `${rounded}% rascado`);
      }
    },
    onFrontRevealed() {
      if (state.transitionToken !== myToken || state.frontCleared) return;
      state.frontCleared = true;
      vibrate([30, 40, 30]);
      setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchFrontDone);
      setText(dom.scratchProgressText, '');
      dom.btnScratchAction?.classList.add('is-hidden');
      dom.btnFlip?.classList.remove('is-hidden');
    },
    onFlipped() {
      if (state.transitionToken !== myToken) return;
      state.scratchFlipping = false;
      state.scratchFlipped = true;
      vibrate(22);
      dom.btnFlip?.classList.add('is-hidden');
      if (!state.backCleared) {
        setText(dom.btnScratchAction, DEFAULT_TEXTS.scratchActionBack);
        dom.btnScratchAction?.classList.remove('is-hidden');
        setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchBackStart);
        setText(dom.scratchProgressText, '');
      }
    },
    onBackRevealed() {
      if (state.transitionToken !== myToken || state.backCleared) return;
      state.backCleared = true;
      dom.btnScratchAction?.classList.add('is-hidden');
      dom.btnFlip?.classList.add('is-hidden');
      dom.btnRevealNow?.classList.remove('is-hidden');
      setText(dom.scratchProgressText, '🎉 ¡PREMIO DESBLOQUEADO!');
      launchConfetti(140);
      vibrate([40, 40, 80, 40, 120]);
      sound.playConcertTrack('angelical');
    },
    onSfx(name) {
      sound.playSfx(name);
    },
    onComplete() {
      if (state.transitionToken !== myToken || state.chapter !== 5) return;
      goToTicketFromScratch();
    },
  };

  const engine = ensureEngine3D();
  if (engine && !state.webglFailed && typeof engine.showScratchCard === 'function') {
    try {
      state.fallbackScene = null;
      state.fallbackCallbacks = null;
      engine.showScratchCard(profile, callbacks);
      updateViewport3DVisibility(5);
      return;
    } catch (err) {
      console.warn('showScratchCard failed, falling back:', err);
      state.webglFailed = true;
      updateViewport3DVisibility(5);
    }
  }

  state.fallbackScene = 'scratch';
  state.fallbackStep = 0;
  state.fallbackCallbacks = callbacks;
  setText(dom.scratchInstruction, 'Pulsa el botón para rascar tu tarjeta');
}

/* =========================================================================
 * 12. Celebratory Confetti Burst (#confetti-canvas)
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
 * 13. Cap. 6 — Mini Music Player, Countdown, Holo Tilt & .ics Export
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
 * 14. Replay / Full Reset
 * ========================================================================= */
function resetExperience() {
  stopCountdown();
  state.fallbackScene = null;
  state.fallbackStep = 0;
  state.fallbackCallbacks = null;

  confetti.clear();
  resetBehaviorBar();
  resetScratchHud();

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
 * 15. Event Wiring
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

  // Cap 0 -> Cap 1 (0% -> 92% behavior bar)
  dom.btnStart?.addEventListener('click', () => {
    sound.unlock();
    vibrate(18);
    startBehaviorChapter();
  });

  // Cap 1 -> Cap 2 (Box 1 3D)
  dom.btnBehaviorNext?.addEventListener('click', () => {
    sound.playSfx('tap');
    vibrate(18);
    startBox1();
  });

  // Cap 2..5 accessible helper / action buttons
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

  dom.btnScratchAction?.addEventListener('click', () => {
    vibrate(16);
    advanceActive3DAction();
  });

  // Cap 5 — 3D card flip & immediate ticket reveal
  dom.btnFlip?.addEventListener('click', () => {
    vibrate(18);
    triggerScratchFlip();
  });

  dom.btnRevealNow?.addEventListener('click', () => {
    sound.playSfx('tap');
    goToTicketFromScratch();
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
    if (state.chapter >= 2 && state.chapter <= 5 && state.engine3d) {
      try {
        state.engine3d.resize?.();
      } catch {
        /* noop */
      }
    }
  });

  bindHoloTilt();
}

/* =========================================================================
 * 16. Boot
 * ========================================================================= */
function init() {
  applyProfile();
  confetti.resize();
  resetBehaviorBar();
  updateCountdown();
  syncPlayerUI(sound.getState());
  bindEvents();
  goToChapter(0);
}

init();
