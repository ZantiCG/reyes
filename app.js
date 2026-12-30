(() => {
  'use strict';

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
      box1Subtitle: 'Envío real de tu Rey favorito: Gaspar',
      box1Title: '¡Felices Reyes, Gabi!',
      box2Msg: 'Gaspar dice que lo bueno se hace esperar 😏',
      envMsg: 'Tranquilo Gabi, dentro ya viene lo gordo...',
      trollText: 'Te la coló Gaspar… Aquí no hay nada 😂 Prueba a darle la vuelta a la tarjeta 🔄',
      dedication: 'Gaspar sabía exactamente lo que querías. ¡Prepárate para darlo todo en Madrid!'
    },
    ga: {
      key: 'ga',
      name: 'Gabriela',
      holder: 'GABRIELA',
      king: 'Gaspar',
      initial: 'G',
      box1Subtitle: 'Envío real de parte de Gaspar',
      box1Title: '¡Felices Reyes, Gabriela!',
      box2Msg: 'Gaspar dice que lo bueno se hace esperar 😏',
      envMsg: 'Tranquila Gabriela, dentro ya viene lo bueno...',
      trollText: 'Te la coló Gaspar… Aquí no hay nada 😂 Prueba a darle la vuelta a la tarjeta 🔄',
      dedication: 'Gaspar ha reservado tu sitio para una noche inolvidable en el Movistar Arena. ¡A disfrutarlo!'
    },
    s: {
      key: 's',
      name: 'Santi',
      holder: 'SANTIAGO',
      king: 'Melchor',
      initial: 'M',
      box1Subtitle: 'Envío real de parte de Melchor',
      box1Title: '¡Felices Reyes, Santi!',
      box2Msg: 'Melchor dice que lo bueno se hace esperar 😏',
      envMsg: 'Tranquilo Santi, dentro ya viene lo bueno...',
      trollText: 'Te la coló Melchor… Aquí no hay nada 😂 Prueba a darle la vuelta a la tarjeta 🔄',
      dedication: 'Melchor lo tenía clarísimo: esta noche en Madrid no te la podías perder. ¡Nos vemos en el Movistar Arena!'
    }
  };

  const PROFILE_ALIASES = {
    g: 'g',
    gabi: 'g',
    ga: 'ga',
    gabriela: 'ga',
    s: 's',
    santi: 's',
    santiago: 's'
  };

  const CONCERT_TARGET_MS = new Date('2027-03-21T20:30:00+01:00').getTime();

  const SCENE_IDS = [
    'scene-box1',
    'scene-box2',
    'scene-envelope',
    'scene-scratch',
    'scene-ticket'
  ];

  const DEFAULT_TEXTS = {
    box1Hint: 'Toca el regalo para abrirlo (3 toques)',
    box2Hint: 'Toca los 2 precintos para romperlos',
    envHint: 'Toca el sello de cera para romperlo',
    scratchInstruction: 'Rasca la zona dorada con el dedo 👇',
    cdNote: '21 de marzo de 2027 · 20:30 h · Movistar Arena'
  };

  /* =========================================================================
   * 2. Helpers & DOM References
   * ========================================================================= */
  const $ = (id) => document.getElementById(id);

  const prefersReducedMotion = () => {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  };

  const vibrate = (pattern) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      /* ignore vibration errors */
    }
  };

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

  const setText = (el, value) => {
    if (el) el.textContent = value;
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

  const dom = {
    btnSound: $('btn-sound'),
    confettiCanvas: $('confetti-canvas'),

    // Scene 1
    box1Subtitle: $('box1-subtitle'),
    box1Title: $('box1-title'),
    box1Btn: $('box1-btn'),
    giftBox: document.querySelector('#box1-btn .gift-box'),
    box1TagTo: $('box1-tag-to'),
    box1TagFrom: $('box1-tag-from'),
    box1Progress: $('box1-progress'),
    box1Hint: $('box1-hint'),

    // Scene 2
    box2Msg: $('box2-msg'),
    box2Wrap: $('box2-wrap'),
    sealLeft: $('seal-left'),
    sealRight: $('seal-right'),
    box2Hint: $('box2-hint'),

    // Scene 3
    envMsg: $('env-msg'),
    envelopeBtn: $('envelope-btn'),
    waxInitial: $('wax-initial'),
    envHint: $('env-hint'),

    // Scene 4
    scratchInstruction: $('scratch-instruction'),
    scratchCard: $('scratch-card'),
    scratchFront: $('scratch-front'),
    scratchBack: $('scratch-back'),
    trollText: $('troll-text'),
    btnFlip: $('btn-flip'),
    btnRevealNow: $('btn-reveal-now'),
    scratchProgressText: $('scratch-progress-text'),

    // Scene 5
    ticketKicker: $('ticket-kicker'),
    ticketGreeting: $('ticket-greeting'),
    vipTicket: $('vip-ticket'),
    ticketHolder: $('ticket-holder'),
    ticketDedication: $('ticket-dedication'),
    cdDays: $('cd-days'),
    cdHours: $('cd-hours'),
    cdMins: $('cd-mins'),
    cdSecs: $('cd-secs'),
    cdNote: $('cd-note'),
    btnCalendar: $('btn-calendar'),
    btnReplay: $('btn-replay')
  };

  /* =========================================================================
   * 3. Runtime State & Timer Management
   * ========================================================================= */
  const state = {
    currentScene: 'scene-box1',
    isTransitioning: false,
    box1Taps: 0,
    brokenSeals: new Set(),
    envelopeOpened: false,
    cardFlipped: false,
    soundEnabled: true,
    pendingTimers: new Set(),
    autoAdvanceTimer: null,
    calendarResetTimer: null,
    countdownInterval: null
  };

  function schedule(fn, delay) {
    const id = window.setTimeout(() => {
      state.pendingTimers.delete(id);
      fn();
    }, delay);
    state.pendingTimers.add(id);
    return id;
  }

  function clearScheduledTimers() {
    state.pendingTimers.forEach((id) => window.clearTimeout(id));
    state.pendingTimers.clear();
    if (state.autoAdvanceTimer !== null) {
      window.clearTimeout(state.autoAdvanceTimer);
      state.autoAdvanceTimer = null;
    }
  }

  /* =========================================================================
   * 4. Lightweight Web Audio Synthesizer
   * ========================================================================= */
  const audio = (() => {
    let ctx = null;

    function getContext() {
      if (!state.soundEnabled) return null;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!ctx) ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        return ctx;
      } catch {
        return null;
      }
    }

    function playTone({ freq, endFreq = null, type = 'sine', start = 0, duration = 0.16, gain = 0.08 }) {
      const c = getContext();
      if (!c) return;
      try {
        const now = c.currentTime + start;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gain, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch {
        /* ignore audio failures */
      }
    }

    function playNoiseBurst({ duration = 0.14, freq = 1400, gain = 0.05 }) {
      const c = getContext();
      if (!c) return;
      try {
        const bufferSize = Math.max(1, Math.floor(c.sampleRate * duration));
        const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const source = c.createBufferSource();
        source.buffer = buffer;
        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        filter.Q.value = 1.1;
        const g = c.createGain();
        const now = c.currentTime;
        g.gain.setValueAtTime(gain, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        source.connect(filter);
        filter.connect(g);
        g.connect(c.destination);
        source.start(now);
        source.stop(now + duration + 0.02);
      } catch {
        /* ignore audio failures */
      }
    }

    return {
      pop(step = 1) {
        const base = 340 + step * 75;
        playTone({ freq: base, endFreq: base * 1.45, type: 'triangle', duration: 0.12, gain: 0.09 });
        playTone({ freq: base * 1.5, type: 'sine', start: 0.05, duration: 0.18, gain: 0.05 });
      },
      sealSnap() {
        playNoiseBurst({ duration: 0.07, freq: 2100, gain: 0.06 });
        playTone({ freq: 520, endFreq: 260, type: 'triangle', duration: 0.09, gain: 0.07 });
      },
      openChime() {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          playTone({ freq, type: 'sine', start: i * 0.065, duration: 0.28, gain: 0.065 });
        });
      },
      envelopeOpen() {
        playNoiseBurst({ duration: 0.18, freq: 1300, gain: 0.055 });
        playTone({ freq: 440, endFreq: 660, type: 'triangle', start: 0.06, duration: 0.22, gain: 0.06 });
        playTone({ freq: 880, type: 'sine', start: 0.16, duration: 0.28, gain: 0.05 });
      },
      troll() {
        playTone({ freq: 390, endFreq: 310, type: 'triangle', start: 0, duration: 0.22, gain: 0.09 });
        playTone({ freq: 310, endFreq: 190, type: 'triangle', start: 0.2, duration: 0.36, gain: 0.085 });
      },
      flip() {
        playNoiseBurst({ duration: 0.12, freq: 900, gain: 0.04 });
        playTone({ freq: 480, endFreq: 720, type: 'sine', duration: 0.15, gain: 0.05 });
      },
      fanfare() {
        const notes = [
          { freq: 523.25, start: 0, dur: 0.22 },
          { freq: 659.25, start: 0.08, dur: 0.24 },
          { freq: 783.99, start: 0.16, dur: 0.26 },
          { freq: 1046.5, start: 0.26, dur: 0.65 },
          { freq: 1318.5, start: 0.34, dur: 0.55 }
        ];
        notes.forEach((n) => {
          playTone({ freq: n.freq, type: 'triangle', start: n.start, duration: n.dur, gain: 0.065 });
          playTone({ freq: n.freq * 0.5, type: 'sine', start: n.start, duration: n.dur, gain: 0.03 });
        });
      }
    };
  })();

  function updateSoundButton() {
    if (!dom.btnSound) return;
    dom.btnSound.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false');
    dom.btnSound.setAttribute(
      'aria-label',
      state.soundEnabled ? 'Silenciar sonido' : 'Activar sonido'
    );
    dom.btnSound.textContent = state.soundEnabled ? '🔊' : '🔇';
  }

  /* =========================================================================
   * 5. Profile Hydration
   * ========================================================================= */
  function hydrateProfile() {
    document.body.dataset.person = profile.key;

    setText(dom.box1Subtitle, profile.box1Subtitle);
    setText(dom.box1Title, profile.box1Title);
    setText(dom.box1TagTo, `Para: ${profile.name}`);
    setText(dom.box1TagFrom, `De: ${profile.king} 👑`);

    setText(dom.box2Msg, profile.box2Msg);

    setText(dom.envMsg, profile.envMsg);
    setText(dom.waxInitial, profile.initial);

    setText(dom.trollText, profile.trollText);

    setText(dom.ticketKicker, `✨ REGALO DE ${profile.king.toUpperCase()} DESBLOQUEADO ✨`);
    setText(dom.ticketGreeting, `¡Nos vamos de concierto, ${profile.name}!`);
    setText(dom.ticketHolder, profile.holder);
    setText(dom.ticketDedication, profile.dedication);
  }

  /* =========================================================================
   * 6. Scene Switcher
   * ========================================================================= */
  function showScene(targetId, options = {}) {
    const { instant = false, onShown = null } = options;
    const prevId = state.currentScene;
    const nextEl = $(targetId);
    if (!nextEl) return;

    const activateNext = () => {
      SCENE_IDS.forEach((id) => {
        const el = $(id);
        if (!el) return;
        const active = id === targetId;
        el.classList.remove('is-leaving');
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-hidden', active ? 'false' : 'true');
      });

      state.currentScene = targetId;
      state.isTransitioning = false;

      if (targetId === 'scene-ticket') {
        document.body.classList.add('mode-concert');
      } else {
        document.body.classList.remove('mode-concert');
      }

      try {
        window.scrollTo({ top: 0, behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth' });
      } catch {
        window.scrollTo(0, 0);
      }

      if (typeof onShown === 'function') {
        onShown();
      }
    };

    if (instant || prevId === targetId || prefersReducedMotion()) {
      activateNext();
      return;
    }

    const prevEl = $(prevId);
    if (!prevEl) {
      activateNext();
      return;
    }

    state.isTransitioning = true;
    prevEl.classList.add('is-leaving');
    prevEl.setAttribute('aria-hidden', 'true');

    schedule(() => {
      activateNext();
    }, 260);
  }

  /* =========================================================================
   * 7. Confetti Canvas Engine
   * ========================================================================= */
  const confetti = (() => {
    const canvas = dom.confettiCanvas;
    if (!canvas) {
      return { burst() {}, clear() {} };
    }
    const ctx = canvas.getContext('2d');
    const COLORS = ['#F5C451', '#FFE082', '#D63447', '#F8F9FA', '#8B5CF6', '#E5B23A'];
    let particles = [];
    let rafId = null;
    let width = 0;
    let height = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function clear() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      particles = [];
      if (ctx && width && height) {
        ctx.clearRect(0, 0, width, height);
      }
    }

    function burst(count = 115) {
      if (!ctx || prefersReducedMotion()) return;
      resize();

      const originX = width * 0.5;
      const originY = height * 0.42;

      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
        const speed = 5 + Math.random() * 11;
        particles.push({
          x: originX + (Math.random() - 0.5) * Math.min(width * 0.25, 110),
          y: originY + (Math.random() - 0.5) * 30,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - Math.random() * 2.5,
          gravity: 0.22 + Math.random() * 0.14,
          drag: 0.985,
          size: 5 + Math.random() * 6,
          heightRatio: 0.45 + Math.random() * 0.7,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.28,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          shape: Math.random() > 0.22 ? 'rect' : 'circle',
          life: 1,
          decay: 0.0055 + Math.random() * 0.0055
        });
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function tick() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const next = [];
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.life -= p.decay;

        if (p.life > 0 && p.y < height + 40) {
          ctx.save();
          ctx.globalAlpha = clamp(p.life * 1.2, 0, 1);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.size * 0.5, -p.size * p.heightRatio * 0.5, p.size, p.size * p.heightRatio);
          }
          ctx.restore();
          next.push(p);
        }
      }

      particles = next;
      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
        ctx.clearRect(0, 0, width, height);
      }
    }

    return { burst, clear };
  })();

  /* =========================================================================
   * 8. Scene 4: Smooth Pointer-Events Scratch Engine
   * ========================================================================= */
  function createScratchPad(config) {
    const {
      canvas,
      promptText,
      foilPalette,
      threshold,
      brushRadius = 26,
      onProgress,
      onComplete
    } = config;

    if (!canvas) {
      return {
        init() { return false; },
        resize() {},
        reset() {},
        isCleared() { return false; }
      };
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let initialized = false;
    let cleared = false;
    let drawing = false;
    let hasScratched = false;
    let lastPoint = null;
    let lastCheckTs = 0;
    let cssWidth = 0;
    let cssHeight = 0;
    let dpr = 1;
    let activePointerId = null;

    function paintFoil(w, h) {
      if (!ctx || w <= 0 || h <= 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);

      // Base metallic gradient
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, foilPalette[0]);
      grad.addColorStop(0.28, foilPalette[1]);
      grad.addColorStop(0.52, foilPalette[2]);
      grad.addColorStop(0.76, foilPalette[3]);
      grad.addColorStop(1, foilPalette[4]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal shimmer stripes
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 10;
      for (let x = -h; x < w + h; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h * 0.72, h);
        ctx.stroke();
      }

      // Soft sparkle specks
      const speckCount = Math.min(45, Math.floor((w * h) / 1400));
      for (let i = 0; i < speckCount; i += 1) {
        const sx = ((i * 73.17) % 100) / 100 * w;
        const sy = ((i * 41.91) % 100) / 100 * h;
        const r = (i % 3 === 0) ? 1.8 : 1.1;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(92, 62, 0, 0.18)';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle inner dashed frame
      ctx.strokeStyle = 'rgba(65, 42, 0, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(10, 10, Math.max(0, w - 20), Math.max(0, h - 20));
      ctx.setLineDash([]);

      // Centered foil prompt
      const fontSize = clamp(Math.round(w * 0.068), 16, 24);
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillText(promptText, w / 2, h / 2 + 1.5);
      ctx.fillStyle = '#3B2600';
      ctx.fillText(promptText, w / 2, h / 2);

      // Prepare for erasing
      ctx.restore();
      ctx.globalCompositeOperation = 'destination-out';
    }

    function measureAndSetup({ preserveBitmap = false } = {}) {
      if (!ctx) return false;
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w < 10 || h < 10) return false;

      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      if (initialized && Math.abs(w - cssWidth) <= 2 && Math.abs(h - cssHeight) <= 2 && nextDpr === dpr) {
        return true;
      }

      let snapshot = null;
      if (preserveBitmap && initialized && hasScratched && canvas.width > 0 && canvas.height > 0) {
        try {
          snapshot = document.createElement('canvas');
          snapshot.width = canvas.width;
          snapshot.height = canvas.height;
          const sCtx = snapshot.getContext('2d');
          if (sCtx) sCtx.drawImage(canvas, 0, 0);
        } catch {
          snapshot = null;
        }
      }

      cssWidth = w;
      cssHeight = h;
      dpr = nextDpr;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (snapshot) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(snapshot, 0, 0, w, h);
        ctx.globalCompositeOperation = 'destination-out';
      } else {
        paintFoil(w, h);
      }

      initialized = true;
      return true;
    }

    function getLocalPoint(e) {
      const rect = canvas.getBoundingClientRect();
      const rw = rect.width || cssWidth || 1;
      const rh = rect.height || cssHeight || 1;
      return {
        x: ((e.clientX - rect.left) / rw) * cssWidth,
        y: ((e.clientY - rect.top) / rh) * cssHeight
      };
    }

    function eraseStroke(from, to) {
      if (!ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = brushRadius * 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (from) {
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(to.x, to.y, brushRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function getScratchedRatio() {
      if (!ctx || canvas.width <= 0 || canvas.height <= 0) return 0;
      try {
        const w = canvas.width;
        const h = canvas.height;
        const data = ctx.getImageData(0, 0, w, h).data;
        const step = Math.max(4, Math.floor(4 * dpr));
        let transparent = 0;
        let total = 0;

        for (let y = 0; y < h; y += step) {
          const rowOffset = y * w * 4;
          for (let x = 0; x < w; x += step) {
            total += 1;
            if (data[rowOffset + x * 4 + 3] < 128) {
              transparent += 1;
            }
          }
        }
        return total > 0 ? transparent / total : 0;
      } catch {
        return 0;
      }
    }

    function evaluateProgress(force = false) {
      if (cleared || !hasScratched) return;
      const now = Date.now();
      if (!force && now - lastCheckTs < 120) return;
      lastCheckTs = now;

      const ratio = getScratchedRatio();
      if (ratio >= threshold) {
        cleared = true;
        drawing = false;
        lastPoint = null;
        canvas.classList.add('is-cleared');
        if (typeof onComplete === 'function') {
          onComplete(ratio);
        }
      } else if (typeof onProgress === 'function') {
        onProgress(ratio);
      }
    }

    function onPointerDown(e) {
      if (cleared) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!initialized && !measureAndSetup()) return;

      e.preventDefault();
      drawing = true;
      activePointerId = e.pointerId;
      hasScratched = true;

      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore unsupported capture */
      }

      const pt = getLocalPoint(e);
      eraseStroke(null, pt);
      lastPoint = pt;
      evaluateProgress(false);
    }

    function onPointerMove(e) {
      if (!drawing || cleared) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;

      e.preventDefault();
      const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      const list = events && events.length > 0 ? events : [e];

      for (let i = 0; i < list.length; i += 1) {
        const pt = getLocalPoint(list[i]);
        eraseStroke(lastPoint, pt);
        lastPoint = pt;
      }
      evaluateProgress(false);
    }

    function onPointerUp(e) {
      if (!drawing) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;

      drawing = false;
      lastPoint = null;
      if (activePointerId !== null) {
        try {
          canvas.releasePointerCapture(activePointerId);
        } catch {
          /* ignore */
        }
        activePointerId = null;
      }
      evaluateProgress(true);
    }

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    return {
      init() {
        if (cleared) return true;
        return measureAndSetup({ preserveBitmap: hasScratched });
      },
      resize() {
        if (cleared || !initialized) return;
        measureAndSetup({ preserveBitmap: true });
      },
      reset() {
        drawing = false;
        hasScratched = false;
        cleared = false;
        initialized = false;
        lastPoint = null;
        lastCheckTs = 0;
        activePointerId = null;
        cssWidth = 0;
        cssHeight = 0;
        canvas.classList.remove('is-cleared');
        if (ctx && canvas.width > 0 && canvas.height > 0) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      },
      isCleared() {
        return cleared;
      }
    };
  }

  const frontScratch = createScratchPad({
    canvas: dom.scratchFront,
    promptText: 'RASCA AQUÍ ✨',
    foilPalette: ['#FCE79A', '#D9A12B', '#F9DE7E', '#B87E14', '#F5C451'],
    threshold: 0.45,
    brushRadius: 26,
    onProgress(ratio) {
      if (state.cardFlipped) return;
      const pct = Math.min(99, Math.round(ratio * 100));
      if (pct >= 5) {
        setText(dom.scratchProgressText, `Rascado: ${pct}% — sigue un poco más…`);
      }
    },
    onComplete() {
      audio.troll();
      vibrate([30, 40, 30]);
      setText(dom.scratchInstruction, '¡Mira eso! Dale la vuelta a la tarjeta 🔄');
      setText(dom.scratchProgressText, '');
      if (dom.btnFlip) dom.btnFlip.classList.remove('is-hidden');
    }
  });

  const backScratch = createScratchPad({
    canvas: dom.scratchBack,
    promptText: 'RASCA AQUÍ 👀',
    foilPalette: ['#F3E5AB', '#C5A059', '#F8E7A2', '#A8792A', '#E6C25A'],
    threshold: 0.40,
    brushRadius: 28,
    onProgress(ratio) {
      const pct = Math.min(99, Math.round(ratio * 100));
      if (pct >= 5) {
        setText(dom.scratchProgressText, `Rascado: ${pct}% — ¡ya casi lo tienes!`);
      }
    },
    onComplete() {
      audio.fanfare();
      vibrate([40, 40, 80, 40, 120]);
      confetti.burst(125);
      setText(dom.scratchInstruction, '🎉 ¡¡LO ENCONTRASTE!!');
      setText(dom.scratchProgressText, 'Abriendo tu entrada VIP…');
      if (dom.btnRevealNow) dom.btnRevealNow.classList.remove('is-hidden');

      if (state.autoAdvanceTimer !== null) {
        window.clearTimeout(state.autoAdvanceTimer);
      }
      state.autoAdvanceTimer = window.setTimeout(() => {
        state.autoAdvanceTimer = null;
        if (state.currentScene === 'scene-scratch') {
          showScene('scene-ticket');
        }
      }, 1200);
    }
  });

  function initScratchCanvasesWithRetry(attemptsLeft = 6) {
    window.requestAnimationFrame(() => {
      if (state.currentScene !== 'scene-scratch') return;
      const frontOk = frontScratch.init();
      const backOk = backScratch.init();
      if ((!frontOk || !backOk) && attemptsLeft > 0) {
        schedule(() => initScratchCanvasesWithRetry(attemptsLeft - 1), 80);
      }
    });
  }

  /* =========================================================================
   * 9. Scene 1, 2, 3, 4 Event Handlers
   * ========================================================================= */
  function triggerBoxShake() {
    if (!dom.giftBox) return;
    dom.giftBox.classList.remove('is-shaking');
    void dom.giftBox.offsetWidth; // force reflow to replay animation
    dom.giftBox.classList.add('is-shaking');
  }

  function handleBox1Tap() {
    if (state.isTransitioning || state.currentScene !== 'scene-box1' || state.box1Taps >= 3) {
      return;
    }

    state.box1Taps += 1;
    vibrate(25);

    if (dom.box1Progress) {
      const dots = dom.box1Progress.querySelectorAll('.tap-dot');
      dots.forEach((dot, idx) => {
        dot.classList.toggle('is-filled', idx < state.box1Taps);
      });
    }

    if (state.box1Taps === 1) {
      audio.pop(1);
      triggerBoxShake();
      setText(dom.box1Hint, '¡Un poco más! (2/3)');
    } else if (state.box1Taps === 2) {
      audio.pop(2);
      triggerBoxShake();
      setText(dom.box1Hint, '¡Último toque!');
    } else if (state.box1Taps === 3) {
      audio.openChime();
      if (dom.box1Btn) dom.box1Btn.disabled = true;
      if (dom.giftBox) {
        dom.giftBox.classList.remove('is-shaking');
        dom.giftBox.classList.add('is-opening');
      }
      setText(dom.box1Hint, '¡Abriendo…!');

      schedule(() => {
        showScene('scene-box2');
      }, 650);
    }
  }

  function handleSealClick(sealKey, btnEl) {
    if (!btnEl || state.isTransitioning || state.currentScene !== 'scene-box2') return;
    if (state.brokenSeals.has(sealKey)) return;

    state.brokenSeals.add(sealKey);
    btnEl.classList.add('is-broken');
    btnEl.disabled = true;
    audio.sealSnap();
    vibrate(30);

    if (state.brokenSeals.size === 1) {
      setText(dom.box2Hint, '¡Bien! Rompe el otro precinto (1/2)');
    } else if (state.brokenSeals.size >= 2) {
      audio.openChime();
      setText(dom.box2Hint, '¡Abriendo la caja interior…!');
      if (dom.box2Wrap) dom.box2Wrap.classList.add('is-opening');

      schedule(() => {
        showScene('scene-envelope');
      }, 650);
    }
  }

  function handleEnvelopeClick() {
    if (state.envelopeOpened || state.isTransitioning || state.currentScene !== 'scene-envelope') {
      return;
    }

    state.envelopeOpened = true;
    if (dom.envelopeBtn) {
      dom.envelopeBtn.disabled = true;
      dom.envelopeBtn.classList.add('is-opening');
    }
    audio.envelopeOpen();
    vibrate([20, 30, 40]);
    setText(dom.envHint, '¡Rompiendo el sello de cera…!');

    schedule(() => {
      showScene('scene-scratch', {
        onShown: () => {
          window.requestAnimationFrame(() => initScratchCanvasesWithRetry(6));
        }
      });
    }, 900);
  }

  function handleFlipCard() {
    if (!dom.scratchCard || state.cardFlipped) return;
    state.cardFlipped = true;
    dom.scratchCard.classList.add('is-flipped');
    audio.flip();
    vibrate(25);
    setText(dom.scratchInstruction, 'Ahora sí… rasca la cara de atrás 👀');
    setText(dom.scratchProgressText, '');

    window.requestAnimationFrame(() => {
      backScratch.init();
    });
    // Ensure fresh sizing after the 3D transform settles (without wiping progress)
    schedule(() => {
      backScratch.resize();
      if (!backScratch.isCleared()) {
        backScratch.init();
      }
    }, 820);
  }

  function handleRevealNow() {
    if (state.autoAdvanceTimer !== null) {
      window.clearTimeout(state.autoAdvanceTimer);
      state.autoAdvanceTimer = null;
    }
    if (state.currentScene === 'scene-scratch') {
      showScene('scene-ticket');
    }
  }

  /* =========================================================================
   * 10. Scene 5: Live Countdown, Holographic Tilt, Calendar (.ics), Replay
   * ========================================================================= */
  function updateCountdown() {
    const diff = CONCERT_TARGET_MS - Date.now();
    if (diff <= 0) {
      setText(dom.cdDays, '00');
      setText(dom.cdHours, '00');
      setText(dom.cdMins, '00');
      setText(dom.cdSecs, '00');
      setText(dom.cdNote, '¡Ha llegado el gran día! ¡A disfrutar en el Movistar Arena! 🦁');
      return;
    }

    const totalSecs = Math.floor(diff / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    setText(dom.cdDays, pad2(days));
    setText(dom.cdHours, pad2(hours));
    setText(dom.cdMins, pad2(mins));
    setText(dom.cdSecs, pad2(secs));
    setText(dom.cdNote, DEFAULT_TEXTS.cdNote);
  }

  function resetTicketTilt() {
    if (!dom.vipTicket) return;
    dom.vipTicket.style.setProperty('--rx', '0deg');
    dom.vipTicket.style.setProperty('--ry', '0deg');
    dom.vipTicket.style.setProperty('--mx', '50%');
    dom.vipTicket.style.setProperty('--my', '50%');
  }

  function initTicketTilt() {
    const ticket = dom.vipTicket;
    if (!ticket) return;

    resetTicketTilt();

    ticket.addEventListener('pointermove', (e) => {
      if (prefersReducedMotion()) return;
      const rect = ticket.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      const rx = clamp((0.5 - py) * 16, -8, 8);
      const ry = clamp((px - 0.5) * 16, -8, 8);

      ticket.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      ticket.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      ticket.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      ticket.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });

    ticket.addEventListener('pointerleave', resetTicketTilt);
    ticket.addEventListener('pointercancel', resetTicketTilt);
  }

  function formatUtcTimestamp(date) {
    const y = date.getUTCFullYear();
    const m = pad2(date.getUTCMonth() + 1);
    const d = pad2(date.getUTCDate());
    const hh = pad2(date.getUTCHours());
    const mm = pad2(date.getUTCMinutes());
    const ss = pad2(date.getUTCSeconds());
    return `${y}${m}${d}T${hh}${mm}${ss}Z`;
  }

  function buildIcsContent() {
    const nowStamp = formatUtcTimestamp(new Date());
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Reyes Magos//Paulo Londra Madrid 2027//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:paulo-londra-madrid-2027-${profile.key}@reyes`,
      `DTSTAMP:${nowStamp}`,
      'DTSTART:20270321T193000Z',
      'DTEND:20270321T223000Z',
      'SUMMARY:Concierto Paulo Londra — Movistar Arena',
      'LOCATION:Movistar Arena\\, Av. de Felipe II\\, s/n\\, 28009 Madrid',
      'DESCRIPTION:¡Regalo de Reyes! Recuerda que el QR oficial sale 3 días antes.',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:¡El QR oficial de Paulo Londra sale en la ticketera!',
      'TRIGGER:-P3D',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:¡En 2 horas empieza Paulo Londra en el Movistar Arena!',
      'TRIGGER:-PT2H',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return `${lines.join('\r\n')}\r\n`;
  }

  function handleCalendarDownload() {
    try {
      const ics = buildIcsContent();
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'paulo-londra-madrid-2027.ics';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          /* ignore */
        }
      }, 1500);

      audio.pop(3);

      if (dom.btnCalendar) {
        if (!dom.btnCalendar.dataset.defaultLabel) {
          dom.btnCalendar.dataset.defaultLabel = dom.btnCalendar.textContent;
        }
        dom.btnCalendar.textContent = '✅ Evento descargado';
        if (state.calendarResetTimer !== null) {
          window.clearTimeout(state.calendarResetTimer);
        }
        state.calendarResetTimer = window.setTimeout(() => {
          state.calendarResetTimer = null;
          if (dom.btnCalendar && dom.btnCalendar.dataset.defaultLabel) {
            dom.btnCalendar.textContent = dom.btnCalendar.dataset.defaultLabel;
          }
        }, 2200);
      }
    } catch {
      /* gracefully ignore download failure */
    }
  }

  function handleReplay() {
    clearScheduledTimers();
    confetti.clear();
    document.body.classList.remove('mode-concert');

    // Reset Scene 1
    state.box1Taps = 0;
    if (dom.box1Btn) dom.box1Btn.disabled = false;
    if (dom.giftBox) {
      dom.giftBox.classList.remove('is-shaking', 'is-opening');
    }
    if (dom.box1Progress) {
      dom.box1Progress.querySelectorAll('.tap-dot').forEach((dot) => {
        dot.classList.remove('is-filled');
      });
    }
    setText(dom.box1Hint, DEFAULT_TEXTS.box1Hint);

    // Reset Scene 2
    state.brokenSeals.clear();
    [dom.sealLeft, dom.sealRight].forEach((seal) => {
      if (!seal) return;
      seal.disabled = false;
      seal.classList.remove('is-broken');
    });
    if (dom.box2Wrap) dom.box2Wrap.classList.remove('is-opening');
    setText(dom.box2Hint, DEFAULT_TEXTS.box2Hint);

    // Reset Scene 3
    state.envelopeOpened = false;
    if (dom.envelopeBtn) {
      dom.envelopeBtn.disabled = false;
      dom.envelopeBtn.classList.remove('is-opening');
    }
    setText(dom.envHint, DEFAULT_TEXTS.envHint);

    // Reset Scene 4
    state.cardFlipped = false;
    if (dom.scratchCard) dom.scratchCard.classList.remove('is-flipped');
    if (dom.btnFlip) dom.btnFlip.classList.add('is-hidden');
    if (dom.btnRevealNow) dom.btnRevealNow.classList.add('is-hidden');
    setText(dom.scratchInstruction, DEFAULT_TEXTS.scratchInstruction);
    setText(dom.scratchProgressText, '');
    frontScratch.reset();
    backScratch.reset();

    // Reset Scene 5
    resetTicketTilt();

    // Back to Scene 1
    showScene('scene-box1', { instant: false });
  }

  /* =========================================================================
   * 11. Initialization & Event Binding
   * ========================================================================= */
  let resizeTimer = null;
  function handleResize() {
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      if (state.currentScene === 'scene-scratch') {
        frontScratch.resize();
        backScratch.resize();
      }
    }, 150);
  }

  function bindEvents() {
    if (dom.btnSound) {
      dom.btnSound.addEventListener('click', () => {
        state.soundEnabled = !state.soundEnabled;
        updateSoundButton();
        if (state.soundEnabled) {
          audio.pop(2);
        }
      });
    }

    if (dom.box1Btn) {
      dom.box1Btn.addEventListener('click', handleBox1Tap);
    }

    if (dom.sealLeft) {
      dom.sealLeft.addEventListener('click', () => handleSealClick('left', dom.sealLeft));
    }
    if (dom.sealRight) {
      dom.sealRight.addEventListener('click', () => handleSealClick('right', dom.sealRight));
    }

    if (dom.envelopeBtn) {
      dom.envelopeBtn.addEventListener('click', handleEnvelopeClick);
    }

    if (dom.btnFlip) {
      dom.btnFlip.addEventListener('click', handleFlipCard);
    }

    if (dom.btnRevealNow) {
      dom.btnRevealNow.addEventListener('click', handleRevealNow);
    }

    if (dom.btnCalendar) {
      dom.btnCalendar.addEventListener('click', handleCalendarDownload);
    }

    if (dom.btnReplay) {
      dom.btnReplay.addEventListener('click', handleReplay);
    }

    window.addEventListener('resize', handleResize);
  }

  function init() {
    hydrateProfile();
    updateSoundButton();
    initTicketTilt();
    updateCountdown();
    state.countdownInterval = window.setInterval(updateCountdown, 1000);
    bindEvents();
    showScene('scene-box1', { instant: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
