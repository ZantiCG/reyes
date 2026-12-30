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
    trackId: 'ciudad',
    trackTitle: 'me asfixia LA CIUDAD',
    introTitle: 'Regalo para Gabriel',
    introSubtitle: 'SS. MM. los Reyes Magos de Oriente',
    behaviorSubtitle: 'Consultando los archivos reales de Oriente...',
    behaviorVerdict: '92% — Aprobado con nota. Sus Majestades autorizan la entrega.',
    dedication: 'Sabíamos exactamente lo que querías. Prepárate para vivir entre CIELOS en el Movistar Arena.',
  },
  ga: {
    key: 'ga',
    name: 'Gabriela',
    fullName: 'Gabriela',
    holder: 'GABRIELA',
    king: 'Gaspar',
    initial: 'G',
    trackId: 'highlights',
    trackTitle: 'hIGhLIGhTS',
    introTitle: 'Regalo para Gabriela',
    introSubtitle: 'SS. MM. los Reyes Magos de Oriente',
    behaviorSubtitle: 'Consultando los archivos reales de Oriente...',
    behaviorVerdict: '92% — Aprobado con nota. Sus Majestades autorizan la entrega.',
    dedication: 'Tu sitio está reservado para vivir entre CIELOS en directo en Madrid.',
  },
  s: {
    key: 's',
    name: 'Santi',
    fullName: 'Santiago',
    holder: 'SANTIAGO',
    king: 'Melchor',
    initial: 'M',
    trackId: 'angelical',
    trackTitle: 'angelical',
    introTitle: 'Regalo para Santiago',
    introSubtitle: 'SS. MM. los Reyes Magos de Oriente',
    behaviorSubtitle: 'Consultando los archivos reales de Oriente...',
    behaviorVerdict: '92% — Aprobado con nota. Sus Majestades autorizan la entrega.',
    dedication: 'Esta noche entre CIELOS en Madrid no te la podías perder. Nos vemos allí.',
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

const CHAPTERS = ['ch-intro', 'ch-behavior', 'ch-3d', 'ch-ticket'];

const PHASE_COPY = {
  box1: { title: 'Tu regalo', sub: '' },
  box2: { title: 'Otra caja dentro', sub: '' },
  envelope: { title: 'Un sobre', sub: '' },
  envelopeOpen: { title: '', sub: '' },
  scratchFront: { title: '', sub: '' },
  scratchFrontRevealed: { title: '', sub: '' },
  scratchBack: { title: '', sub: '' },
  scratchBackRevealed: { title: '', sub: '' },
};

const COUNTDOWN_NOTE = 'Domingo 21 de marzo de 2027 · 20:30 h · Movistar Arena';
const COUNTDOWN_DONE_NOTE = 'Hoy es el gran día. Nos vemos en el Movistar Arena.';
const CONCERT_TARGET_MS = new Date('2027-03-21T20:30:00+01:00').getTime();
const BEHAVIOR_TARGET_PCT = 92;
const BEHAVIOR_DURATION_MS = 2200;
const BEHAVIOR_REVEAL_DELAY_MS = 1300;
const BEHAVIOR_BAR_DELAY_MS = 1850;
const FONT_WAIT_MS = 600;
const HUD_FADE_MS = 180;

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

function findTrack(trackId) {
  return TRACKS.find((t) => t.id === trackId) || TRACKS[0];
}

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
  chBehavior: $('ch-behavior'),
  ticketSignature: $('ticket-signature'),
  btnStart: $('btn-start'),

  // Cap 1 — Behavior Meter (0% -> 92%)
  behaviorSubtitle: $('behavior-subtitle'),
  behaviorPct: $('behavior-pct'),
  behaviorBar: $('behavior-bar'),
  meterFill: $('meter-fill'),
  behaviorVerdict: $('behavior-verdict'),
  btnBehaviorNext: $('btn-behavior-next'),

  // Cap 2 — Continuous 3D Experience Overlay (Minimal HUD)
  ch3d: $('ch-3d'),
  immersiveTop: document.querySelector('#ch-3d .immersive-top'),
  scene3dTitle: $('scene3d-title'),
  scene3dSub: $('scene3d-sub'),
  btnFlip: $('btn-flip'),

  // Cap 3 — VIP Ticket entre CIELOS (Single Exclusive Track)
  ticketKicker: $('ticket-kicker'),
  ticketGreeting: $('ticket-greeting'),
  ticketHolder: $('ticket-holder'),
  ticketDedication: $('ticket-dedication'),
  vipTicket: $('vip-ticket'),
  ticketPlayer: document.querySelector('.ticket-player'),
  btnPlayToggle: $('btn-play-toggle'),
  playerTrackTitle: $('player-track-title'),
  cdDays: $('cd-days'),
  cdHours: $('cd-hours'),
  cdMins: $('cd-mins'),
  cdSecs: $('cd-secs'),
  cdNote: $('cd-note'),
  btnCalendar: $('btn-calendar'),
  btnReplay: $('btn-replay'),
};

const chapters = CHAPTERS.map((id) => $(id));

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
  playConcertTrack(trackId = profile.trackId) {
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
      return rawSound?.getState?.() || { muted: false, playingTrack: false, trackId: profile.trackId };
    } catch {
      return { muted: false, playingTrack: false, trackId: profile.trackId };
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
 * 5. State & Read-Only Debug Hook
 * ========================================================================= */
const state = {
  chapter: 0,
  engine3d: null,
  webglFailed: false,
  transitionToken: 0,
  behaviorAnimId: 0,
  behaviorTimers: [],
  countdownTimerId: 0,
  hudFadeTimerId: 0,
  currentPhase: null,
  flipping: false,
  backRevealedFired: false,
  trackStarted: false,
  playerPlaying: false,
};

try {
  Object.defineProperty(window, '__giftEngine', {
    configurable: true,
    enumerable: false,
    get() {
      return state.engine3d;
    },
  });
} catch {
  /* ignore if window property cannot be redefined */
}

/* =========================================================================
 * 6. Profile Hydration
 * ========================================================================= */
function applyProfile() {
  if (dom.body) dom.body.dataset.person = profile.key;

  setText(dom.introTitle, profile.introTitle);
  setText(dom.introSubtitle, profile.introSubtitle);
  if (dom.introKingNote) setText(dom.introKingNote, profile.introKingNote || '');
  setText(dom.behaviorSubtitle, profile.behaviorSubtitle);
  setText(dom.behaviorVerdict, profile.behaviorVerdict);

  setText(dom.ticketKicker, 'REGALO DE LOS REYES MAGOS DESBLOQUEADO');
  if (dom.ticketSignature) setText(dom.ticketSignature, profile.king);
  setText(dom.ticketGreeting, `Te vas de concierto, ${profile.fullName}`);
  setText(dom.ticketHolder, profile.holder);
  setText(dom.ticketDedication, profile.dedication);
  setText(dom.playerTrackTitle, profile.trackTitle || findTrack(profile.trackId).title);
}

/* =========================================================================
 * 7. Chapter State Machine (0..3)
 * ========================================================================= */
function updateViewport3DVisibility(index) {
  const is3DChapter = index === 2;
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
    dom.body.classList.toggle('mode-cielos', target === 3);
  }

  updateViewport3DVisibility(target);

  if (target !== 1) {
    cancelBehaviorAnimation();
  }

  if (target === 3) {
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
 * 8. Cap. 1 — Choreographed Behavior Bar: question -> slide up -> 0% -> 92%
 * ========================================================================= */
function cancelBehaviorAnimation() {
  if (state.behaviorAnimId) {
    cancelAnimationFrame(state.behaviorAnimId);
    state.behaviorAnimId = 0;
  }
  state.behaviorTimers.forEach((id) => clearTimeout(id));
  state.behaviorTimers = [];
}

function setBehaviorBarValue(pct) {
  const value = clamp(pct, 0, 100);
  const rounded = Math.round(value);
  if (dom.meterFill) {
    dom.meterFill.style.width = `${value.toFixed(2)}%`;
  }
  setText(dom.behaviorPct, String(rounded));
  if (dom.behaviorBar) {
    dom.behaviorBar.setAttribute('aria-valuenow', String(rounded));
  }
}

function resetBehaviorBar() {
  cancelBehaviorAnimation();
  dom.chBehavior?.classList.remove('is-revealed');
  dom.behaviorVerdict?.classList.add('is-hidden');
  dom.btnBehaviorNext?.classList.add('is-hidden');
  dom.behaviorBar?.classList.remove('is-complete');
  dom.meterFill?.classList.remove('is-complete');
  setBehaviorBarValue(0);
}

function revealBehaviorVerdict() {
  setBehaviorBarValue(BEHAVIOR_TARGET_PCT);
  dom.behaviorBar?.classList.add('is-complete');
  dom.meterFill?.classList.add('is-complete');
  dom.behaviorVerdict?.classList.remove('is-hidden');
  dom.btnBehaviorNext?.classList.remove('is-hidden');
}

// Suspenseful ease-out: fast-ish up to ~75%, then slows through 85% -> 92%
function behaviorEase(t) {
  const split = 0.55;
  const knee = 75;
  if (t <= split) {
    const u = t / split;
    return knee * (1 - Math.pow(1 - u, 2));
  }
  const u = (t - split) / (1 - split);
  const easedTail = 1 - Math.pow(1 - u, 2.6);
  return knee + (BEHAVIOR_TARGET_PCT - knee) * easedTail;
}

function runBehaviorAnimation() {
  // 1-2. Cancel previous timers / rAF and reset visuals immediately
  resetBehaviorBar();
  const myToken = state.transitionToken;
  const isCurrent = () => state.transitionToken === myToken && state.chapter === 1;

  if (prefersReducedMotion()) {
    dom.chBehavior?.classList.add('is-revealed');
    revealBehaviorVerdict();
    return;
  }

  // Phase A (0 - 1300ms): only the centered question is visible.
  // Phase B: question glides up, meter card fades in.
  state.behaviorTimers.push(
    window.setTimeout(() => {
      if (!isCurrent()) return;
      dom.chBehavior?.classList.add('is-revealed');
    }, BEHAVIOR_REVEAL_DELAY_MS)
  );

  // Phase C: bar fills 0 -> 92 with suspenseful easing and soft ticks
  state.behaviorTimers.push(
    window.setTimeout(() => {
      if (!isCurrent()) return;
      const tickMilestones = new Set([20, 40, 60, 75, 84, 89, 91]);
      const playedTicks = new Set();
      const startTime = performance.now();

      const tick = (now) => {
        if (!isCurrent()) {
          state.behaviorAnimId = 0;
          return;
        }
        const progress = clamp((now - startTime) / BEHAVIOR_DURATION_MS, 0, 1);
        const value = progress >= 1 ? BEHAVIOR_TARGET_PCT : behaviorEase(progress);
        setBehaviorBarValue(value);

        const rounded = Math.round(value);
        tickMilestones.forEach((m) => {
          if (rounded >= m && !playedTicks.has(m)) {
            playedTicks.add(m);
            sound.playSfx('tap');
          }
        });

        if (progress < 1) {
          state.behaviorAnimId = requestAnimationFrame(tick);
        } else {
          // Phase D: lock 92, chime, vibrate, reveal verdict + next button
          state.behaviorAnimId = 0;
          setBehaviorBarValue(BEHAVIOR_TARGET_PCT);
          sound.playSfx('wrapped');
          vibrate([18, 28, 28]);
          revealBehaviorVerdict();
        }
      };

      state.behaviorAnimId = requestAnimationFrame(tick);
    }, BEHAVIOR_BAR_DELAY_MS)
  );
}

function startBehaviorChapter() {
  goToChapter(1);
  runBehaviorAnimation();
}

/* =========================================================================
 * 9. Cap. 2 — Continuous 3D Experience & Minimal Whisper HUD
 * ========================================================================= */
function cancelHudFade() {
  if (state.hudFadeTimerId) {
    clearTimeout(state.hudFadeTimerId);
    state.hudFadeTimerId = 0;
  }
}

function setImmersiveText(title, sub = '', immediate = false) {
  cancelHudFade();
  const nextTitle = title || '';
  const nextSub = sub || '';
  const currentTitle = dom.scene3dTitle?.textContent || '';
  const currentSub = dom.scene3dSub?.textContent || '';

  if (immediate || prefersReducedMotion() || (!currentTitle && !currentSub)) {
    setText(dom.scene3dTitle, nextTitle);
    setText(dom.scene3dSub, nextSub);
    dom.immersiveTop?.classList.remove('is-fading');
    return;
  }

  if (nextTitle === currentTitle && nextSub === currentSub) {
    return;
  }

  dom.immersiveTop?.classList.add('is-fading');
  state.hudFadeTimerId = window.setTimeout(() => {
    state.hudFadeTimerId = 0;
    setText(dom.scene3dTitle, nextTitle);
    setText(dom.scene3dSub, nextSub);
    dom.immersiveTop?.classList.remove('is-fading');
  }, HUD_FADE_MS);
}

function resetImmersiveHud() {
  cancelHudFade();
  state.currentPhase = null;
  state.flipping = false;
  state.backRevealedFired = false;
  dom.immersiveTop?.classList.remove('is-quiet', 'is-fading');
  setText(dom.scene3dTitle, '');
  setText(dom.scene3dSub, '');
  dom.btnFlip?.classList.add('is-hidden');
}

function ensureEngine3D() {
  if (state.engine3d) return state.engine3d;
  if (state.webglFailed || !dom.viewport3d) return null;

  try {
    const engine = createGift3DEngine(dom.viewport3d);
    if (!engine) throw new Error('Engine returned null');
    state.engine3d = engine;
    return engine;
  } catch (err) {
    console.warn('WebGL/3D engine unavailable:', err);
    state.webglFailed = true;
    if (dom.viewport3d) {
      dom.viewport3d.classList.remove('is-visible');
    }
    return null;
  }
}

function triggerScratchFlip() {
  if (state.flipping || state.chapter !== 2) return;
  if (state.currentPhase !== 'scratchFrontRevealed') return;
  state.flipping = true;
  dom.btnFlip?.classList.add('is-hidden');

  if (state.engine3d && !state.webglFailed) {
    try {
      state.engine3d.flipCard?.();
      return;
    } catch (err) {
      console.warn('engine3d.flipCard error:', err);
      state.flipping = false;
    }
  }
}

function handlePhaseChange(phase, myToken) {
  if (state.transitionToken !== myToken || state.chapter !== 2) return;
  state.currentPhase = phase;

  const copy = PHASE_COPY[phase] || { title: '', sub: '' };

  if (phase === 'box1' || phase === 'box2' || phase === 'envelope') {
    dom.immersiveTop?.classList.remove('is-quiet');
    dom.btnFlip?.classList.add('is-hidden');
    state.flipping = false;
    setImmersiveText(copy.title, copy.sub, phase === 'box1');
    return;
  }

  if (phase === 'envelopeOpen' || phase === 'scratchFront') {
    dom.btnFlip?.classList.add('is-hidden');
    state.flipping = false;
    setImmersiveText('', '');
    return;
  }

  if (phase === 'scratchFrontRevealed') {
    state.flipping = false;
    setImmersiveText('', '');
    dom.btnFlip?.classList.remove('is-hidden');
    vibrate([26, 36, 26]);
    return;
  }

  if (phase === 'scratchBack') {
    state.flipping = false;
    dom.btnFlip?.classList.add('is-hidden');
    setImmersiveText('', '');
    vibrate(20);
    return;
  }

  if (phase === 'scratchBackRevealed') {
    state.flipping = false;
    dom.btnFlip?.classList.add('is-hidden');
    setImmersiveText('', '');
    if (!state.backRevealedFired) {
      state.backRevealedFired = true;
      launchConfetti(150);
      vibrate([40, 40, 80, 40, 120]);
      state.trackStarted = true;
      sound.playConcertTrack(profile.trackId);
      syncPlayerUI({
        ...sound.getState(),
        trackId: profile.trackId,
        playingTrack: true,
      });
    }
  }
}

function waitForFonts(timeoutMs = FONT_WAIT_MS) {
  try {
    const ready = document.fonts?.ready;
    if (!ready || typeof ready.then !== 'function') {
      return Promise.resolve();
    }
    return Promise.race([
      ready.catch(() => {}),
      new Promise((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    return Promise.resolve();
  }
}

async function start3DSequence() {
  resetImmersiveHud();
  goToChapter(2);
  const myToken = state.transitionToken;
  let completed = false;

  await waitForFonts(FONT_WAIT_MS);
  if (state.transitionToken !== myToken || state.chapter !== 2) return;

  const callbacks = {
    onPhaseChange(phase) {
      handlePhaseChange(phase, myToken);
    },
    onUserInteract() {
      if (state.transitionToken !== myToken || state.chapter !== 2) return;
      dom.immersiveTop?.classList.add('is-quiet');
    },
    onSfx(name) {
      if (state.transitionToken !== myToken || state.chapter !== 2) return;
      sound.playSfx(name);
      if (name === 'openBox') {
        vibrate([30, 30, 50]);
      } else if (name === 'ribbon' || name === 'seal' || name === 'wax' || name === 'shake') {
        vibrate(22);
      }
    },
    onComplete() {
      if (completed || state.transitionToken !== myToken || state.chapter !== 2) return;
      completed = true;
      goToChapter(3);
    },
  };

  const engine = ensureEngine3D();
  if (engine && !state.webglFailed && typeof engine.startSequence === 'function') {
    try {
      engine.startSequence(profile, callbacks);
      updateViewport3DVisibility(2);
      return;
    } catch (err) {
      console.warn('startSequence failed:', err);
      state.webglFailed = true;
      updateViewport3DVisibility(2);
    }
  }

  // Graceful non-WebGL fallback: show poetic copy and proceed to ticket on click
  setImmersiveText(profile.introTitle, 'Toca para continuar');
  const onFallbackTap = () => {
    dom.ch3d?.removeEventListener('click', onFallbackTap);
    if (state.transitionToken !== myToken || state.chapter !== 2 || completed) return;
    completed = true;
    state.trackStarted = true;
    sound.playConcertTrack(profile.trackId);
    launchConfetti(150);
    goToChapter(3);
  };
  window.setTimeout(() => {
    if (state.transitionToken === myToken && state.chapter === 2) {
      dom.ch3d?.addEventListener('click', onFallbackTap, { once: true });
    }
  }, 150);
}

/* =========================================================================
 * 10. Celebratory Confetti Burst (#confetti-canvas)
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

  function burst(count = 140) {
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

function launchConfetti(count = 150) {
  confetti.burst(count);
}

/* =========================================================================
 * 11. Cap. 3 — Single-Track Player, Countdown, Holo Tilt & .ics Export
 * ========================================================================= */
function syncSoundButton(muted) {
  if (!dom.btnSound) return;
  dom.btnSound.setAttribute('aria-pressed', muted ? 'false' : 'true');
  dom.btnSound.setAttribute('aria-label', muted ? 'Activar sonido' : 'Silenciar sonido');
}

function syncPlayerUI(audioState) {
  const s = audioState || sound.getState();
  const muted = Boolean(s.muted);
  const playing = Boolean(s.playingTrack);
  const trackTitle = profile.trackTitle || findTrack(profile.trackId).title;

  state.playerPlaying = playing;

  syncSoundButton(muted);
  setText(dom.playerTrackTitle, trackTitle);

  if (dom.btnPlayToggle) {
    dom.btnPlayToggle.setAttribute(
      'aria-label',
      playing ? `Pausar ${trackTitle}` : `Reproducir ${trackTitle}`
    );
  }

  if (dom.ticketPlayer) {
    dom.ticketPlayer.classList.toggle('is-playing', playing && !muted);
  }
}

function updateCountdown() {
  const diff = CONCERT_TARGET_MS - Date.now();
  if (diff <= 0) {
    setText(dom.cdDays, '00');
    setText(dom.cdHours, '00');
    setText(dom.cdMins, '00');
    setText(dom.cdSecs, '00');
    setText(dom.cdNote, COUNTDOWN_DONE_NOTE);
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
  setText(dom.cdNote, COUNTDOWN_NOTE);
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
    `DESCRIPTION:Regalo especial de ${profile.king} para ${profile.fullName}.\\nRecuerda: el QR oficial se desbloquea 3 días antes en la ticketera. Nos vemos entre CIELOS.`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P3D',
    'DESCRIPTION:Ya se desbloquea el QR oficial de Paulo Londra en la ticketera.',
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
 * 12. Replay / Full Reset
 * ========================================================================= */
function resetExperience() {
  stopCountdown();
  confetti.clear();
  resetBehaviorBar();
  resetImmersiveHud();
  state.trackStarted = false;

  sound.resetToMystery();
  syncPlayerUI({ ...sound.getState(), playingTrack: false });
  goToChapter(0);
}

/* =========================================================================
 * 13. Event Wiring
 * ========================================================================= */
function bindEvents() {
  // Global sound mute toggle (SVG swapped via CSS on aria-pressed)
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
    sound.playSfx('wrapped');
    vibrate(18);
    startBehaviorChapter();
  });

  // Cap 1 -> Cap 2 (Continuous 3D gift sequence)
  dom.btnBehaviorNext?.addEventListener('click', () => {
    sound.playSfx('tap');
    vibrate(18);
    start3DSequence();
  });

  // Cap 2 — Flip 3D card once Cara A reveals "Cara incorrecta"
  dom.btnFlip?.addEventListener('click', () => {
    vibrate(18);
    triggerScratchFlip();
  });

  // Cap 3 — Single exclusive track play/pause toggle (SVG swapped via CSS on .is-playing)
  dom.btnPlayToggle?.addEventListener('click', () => {
    sound.unlock();
    let isPlaying;
    if (!state.trackStarted) {
      state.trackStarted = true;
      sound.playConcertTrack(profile.trackId);
      isPlaying = true;
    } else {
      isPlaying = sound.toggleTrackPlayback();
    }
    vibrate(12);
    syncPlayerUI({
      ...sound.getState(),
      trackId: profile.trackId,
      playingTrack: isPlaying,
    });
  });

  // Cap 3 — Calendar & Replay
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
    if (state.chapter === 2 && state.engine3d) {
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
 * 14. Boot
 * ========================================================================= */
function init() {
  applyProfile();
  confetti.resize();
  resetBehaviorBar();
  resetImmersiveHud();
  updateCountdown();
  syncPlayerUI({ ...sound.getState(), trackId: profile.trackId, playingTrack: false });
  bindEvents();
  goToChapter(0);
}

init();
