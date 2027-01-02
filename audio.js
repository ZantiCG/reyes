/**
 * Audio & SFX Engine for Reyes Wrapped 2027 -> Paulo Londra (entre CIELOS Tour)
 * - Unlocks cleanly on first user interaction (iOS Safari / Android Chrome safe)
 * - Subtle celestial mystery ambient pad (zero spoilers before Cap. 6)
 * - Tactile synthesized Web Audio SFX for every interaction
 * - Official Apple Music preview playback for 3 tracks from "entre CIELOS" (2026)
 */

export const TRACKS = [
  {
    id: 'angelical',
    title: 'angelical',
    album: 'entre CIELOS',
    artist: 'Paulo Londra',
    previewUrl:
      'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/4f/4b/3d/4f4b3d86-adcb-372c-b48f-64790c812d1c/mzaf_8770816675061537685.plus.aac.p.m4a',
  },
  {
    id: 'highlights',
    title: 'hIGhLIGhTS',
    album: 'entre CIELOS',
    artist: 'Paulo Londra',
    previewUrl:
      'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/32/2e/08/322e08ac-f76b-9277-8856-36a5d442cae6/mzaf_18291801035947873029.plus.aac.p.m4a',
  },
  {
    id: 'ciudad',
    title: 'me asfixia LA CIUDAD',
    album: 'entre CIELOS',
    artist: 'Paulo Londra',
    previewUrl:
      'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/5e/62/1c/5e621c89-da06-07ba-14af-29004e00f885/mzaf_8117553540712689243.plus.aac.p.m4a',
  },
];

// Tiny valid silent PCM WAV (mono, 8kHz, 16-bit, 1 silent sample) to prime HTML5 <audio> on iOS Safari
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';

const TARGET_TRACK_VOLUME = 0.72;
const MASTER_VOLUME = 0.92;
const AMBIENT_VOLUME = 0.085;
const SCRATCH_THROTTLE_MS = 75;
const CROSSFADE_WINDOW_S = 1.6;

function findTrack(trackId) {
  return TRACKS.find((t) => t.id === trackId) || TRACKS[0];
}

export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let ambientBus = null;
  let noiseBuffer = null;

  // Ambient state
  let ambientNodes = [];
  let ambientShimmerTimer = null;
  let ambientRunning = false;

  // Engine state
  let muted = false;
  let unlocked = false;
  let playingTrack = false;
  let currentTrackId = TRACKS[0].id;
  let lastScratchAt = 0;

  // HTML5 Audio state for Apple Music previews (NOT routed via MediaElementSource
  // so missing CORS headers on CDN previews can never silence playback)
  let audioEl = null;
  let audioPrimed = false;
  let fadeTimer = null;
  let playToken = 0;
  let trackLoadedId = null;
  let inLoopFadeOut = false;

  const listeners = new Set();

  function getState() {
    return {
      muted,
      playingTrack,
      trackId: currentTrackId,
    };
  }

  function emitState() {
    const snapshot = getState();
    listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch {
        // Keep other listeners alive
      }
    });
  }

  function onStateChange(cb) {
    if (typeof cb !== 'function') return () => {};
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  }

  function ensureContext() {
    if (ctx) return ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : MASTER_VOLUME, ctx.currentTime);
      masterGain.connect(ctx.destination);

      // Soft dynamics limiter/compressor so stacked SFX never clip on mobile speakers
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);
      comp.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(0.95, ctx.currentTime);
      sfxGain.connect(comp);

      ambientBus = ctx.createGain();
      ambientBus.gain.setValueAtTime(0.0001, ctx.currentTime);
      ambientBus.connect(comp);

      // Reusable 1.5s white noise buffer for swooshes, seals, foil scratch, rattles
      const sampleCount = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function resumeContext() {
    const c = ensureContext();
    if (!c) return null;
    try {
      if (c.state === 'suspended') {
        const p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Ignore
    }
    return c;
  }

  function ensureAudioElement() {
    if (audioEl) return audioEl;
    try {
      audioEl = new Audio();
      audioEl.preload = 'auto';
      audioEl.loop = true;
      audioEl.volume = 0;
      audioEl.muted = muted;
      audioEl.setAttribute('playsinline', '');
      audioEl.setAttribute('webkit-playsinline', '');

      audioEl.addEventListener('play', () => {
        if (trackLoadedId && !playingTrack) {
          playingTrack = true;
          emitState();
        }
      });

      audioEl.addEventListener('pause', () => {
        // Ignore silent priming pauses and programmatic loop transitions
        if (trackLoadedId && playingTrack) {
          playingTrack = false;
          emitState();
        }
      });

      audioEl.addEventListener('ended', () => {
        // Fallback if a browser ignores loop
        if (trackLoadedId && playingTrack) {
          try {
            audioEl.currentTime = 0;
            const p = audioEl.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch {
            // Ignore
          }
        }
      });

      // Graceful volume dip & re-swell near loop seam
      audioEl.addEventListener('timeupdate', () => {
        if (!audioEl || !trackLoadedId || !playingTrack || muted) return;
        const dur = audioEl.duration;
        if (!Number.isFinite(dur) || dur <= 5) return;
        const t = audioEl.currentTime;
        const remaining = dur - t;

        if (remaining < CROSSFADE_WINDOW_S && !inLoopFadeOut) {
          inLoopFadeOut = true;
          fadeAudioVolume(0.08, Math.max(250, (remaining - 0.08) * 1000));
        } else if (t < 0.8 && inLoopFadeOut) {
          inLoopFadeOut = false;
          fadeAudioVolume(TARGET_TRACK_VOLUME, 900);
        }
      });
    } catch {
      audioEl = null;
    }
    return audioEl;
  }

  function clearFadeTimer() {
    if (fadeTimer !== null) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }

  function fadeAudioVolume(targetVol, durationMs = 700, onDone) {
    clearFadeTimer();
    if (!audioEl) {
      if (onDone) onDone();
      return;
    }
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const startVol = Number.isFinite(audioEl.volume) ? audioEl.volume : 0;
    const steps = Math.max(1, Math.round(durationMs / 35));
    let step = 0;

    if (durationMs <= 40 || Math.abs(clampedTarget - startVol) < 0.005) {
      try {
        audioEl.volume = muted ? 0 : clampedTarget;
      } catch {
        // Ignore
      }
      if (onDone) onDone();
      return;
    }

    fadeTimer = setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      // Smooth cosine easing
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * ratio);
      const next = startVol + (clampedTarget - startVol) * eased;
      try {
        if (audioEl) {
          audioEl.volume = muted ? 0 : Math.max(0, Math.min(1, next));
        }
      } catch {
        // Ignore
      }
      if (ratio >= 1) {
        clearFadeTimer();
        if (onDone) onDone();
      }
    }, 35);
  }

  function primeAudioElement() {
    if (audioPrimed) return;
    const el = ensureAudioElement();
    if (!el) return;
    const token = playToken;
    try {
      audioPrimed = true;
      if (!trackLoadedId) {
        el.src = SILENT_WAV_DATA_URI;
        el.volume = 0;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            // Only pause if playConcertTrack hasn't started since unlock()
            if (token === playToken && !trackLoadedId) {
              try {
                el.pause();
                el.currentTime = 0;
              } catch {
                // Ignore
              }
            }
          }).catch(() => {
            // Autoplay still blocked — will retry on next user tap
            audioPrimed = false;
          });
        }
      }
    } catch {
      audioPrimed = false;
    }
  }

  // Subtle warm celestial ambient pad (no spoilers, pure nocturnal Reyes magic)
  function startAmbient() {
    const c = resumeContext();
    if (!c || !ambientBus) return;
    if (ambientRunning) {
      const now = c.currentTime;
      ambientBus.gain.cancelScheduledValues(now);
      ambientBus.gain.setValueAtTime(Math.max(0.0001, ambientBus.gain.value), now);
      ambientBus.gain.exponentialRampToValueAtTime(AMBIENT_VOLUME, now + 1.8);
      return;
    }

    try {
      ambientRunning = true;
      const now = c.currentTime;

      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.Q.setValueAtTime(0.7, now);
      filter.connect(ambientBus);

      // Slow breathing LFO on filter cutoff
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.09, now);
      lfoGain.gain.setValueAtTime(190, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);

      // Warm suspended nocturnal chord: D3, A3, E4, F#4, C#5 (quiet & dreamy)
      const freqs = [146.83, 220.0, 329.63, 369.99];
      const nodes = [lfo, lfoGain, filter];

      freqs.forEach((baseFreq, idx) => {
        const oscA = c.createOscillator();
        const oscB = c.createOscillator();
        const oscGain = c.createGain();

        oscA.type = idx === 0 ? 'sine' : 'triangle';
        oscB.type = 'sine';
        oscA.frequency.setValueAtTime(baseFreq, now);
        // Gentle chorus detuning
        oscB.frequency.setValueAtTime(baseFreq * 1.0035, now);

        const weight = idx === 0 ? 0.36 : 0.19;
        oscGain.gain.setValueAtTime(weight, now);

        oscA.connect(oscGain);
        oscB.connect(oscGain);
        oscGain.connect(filter);

        oscA.start(now);
        oscB.start(now);

        nodes.push(oscA, oscB, oscGain);
      });

      ambientNodes = nodes;

      ambientBus.gain.cancelScheduledValues(now);
      ambientBus.gain.setValueAtTime(0.0001, now);
      ambientBus.gain.exponentialRampToValueAtTime(AMBIENT_VOLUME, now + 2.4);

      // Occasional soft high celestial star twinkle
      const twinkleNotes = [587.33, 659.25, 739.99, 880.0, 1108.73, 1174.66];
      const scheduleTwinkle = () => {
        if (!ambientRunning || !ctx || !ambientBus) return;
        const waitMs = 2600 + Math.random() * 2800;
        ambientShimmerTimer = setTimeout(() => {
          if (!ambientRunning || !ctx || !ambientBus || muted) {
            scheduleTwinkle();
            return;
          }
          try {
            const t = ctx.currentTime;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(
              twinkleNotes[Math.floor(Math.random() * twinkleNotes.length)],
              t
            );
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.055, t + 0.08);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
            osc.connect(g);
            g.connect(ambientBus);
            osc.start(t);
            osc.stop(t + 2.2);
          } catch {
            // Ignore
          }
          scheduleTwinkle();
        }, waitMs);
      };
      scheduleTwinkle();
    } catch {
      ambientRunning = false;
    }
  }

  function stopAmbient(fadeSeconds = 1.1) {
    if (ambientShimmerTimer !== null) {
      clearTimeout(ambientShimmerTimer);
      ambientShimmerTimer = null;
    }
    if (!ctx || !ambientBus || !ambientRunning) return;
    ambientRunning = false;
    const nodesToStop = ambientNodes;
    ambientNodes = [];
    try {
      const now = ctx.currentTime;
      const cur = Math.max(0.0001, ambientBus.gain.value);
      ambientBus.gain.cancelScheduledValues(now);
      ambientBus.gain.setValueAtTime(cur, now);
      ambientBus.gain.exponentialRampToValueAtTime(0.0001, now + fadeSeconds);

      setTimeout(() => {
        nodesToStop.forEach((node) => {
          try {
            if (typeof node.stop === 'function') node.stop();
          } catch {
            // Already stopped
          }
          try {
            node.disconnect();
          } catch {
            // Ignore
          }
        });
      }, Math.ceil((fadeSeconds + 0.25) * 1000));
    } catch {
      // Ignore
    }
  }

  function unlock() {
    const c = resumeContext();
    if (c && !unlocked) {
      unlocked = true;
      // 1-sample silent buffer unlocks Web Audio output on iOS Safari
      try {
        const buffer = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = buffer;
        src.connect(c.destination);
        src.start(0);
      } catch {
        // Ignore
      }
    }
    primeAudioElement();
    if (!playingTrack && !trackLoadedId) {
      startAmbient();
    }
  }

  // ---------- SFX Helpers ----------

  function playTone({
    freq,
    endFreq = null,
    type = 'sine',
    startTime,
    duration = 0.2,
    attack = 0.008,
    gain = 0.16,
    detune = 0,
  }) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    if (detune) osc.detune.setValueAtTime(detune, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  function playNoise({
    startTime,
    duration = 0.18,
    filterType = 'bandpass',
    freq = 1200,
    endFreq = null,
    q = 1.4,
    attack = 0.01,
    gain = 0.14,
  }) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), startTime + duration);
    }
    filter.Q.setValueAtTime(q, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(sfxGain);
    // Start at a random offset so repeated SFX sound organic
    const offset = Math.random() * Math.max(0.01, noiseBuffer.duration - duration - 0.05);
    src.start(startTime, offset, duration + 0.03);
  }

  function playSfx(name) {
    try {
      // Rate-limit scratch noise bursts BEFORE touching AudioContext
      if (name === 'scratch') {
        const nowMs =
          typeof performance !== 'undefined' && performance.now
            ? performance.now()
            : Date.now();
        if (nowMs - lastScratchAt < SCRATCH_THROTTLE_MS) return;
        lastScratchAt = nowMs;
      }

      if (muted) return;
      const c = resumeContext();
      if (!c || !sfxGain) return;

      const t = c.currentTime;

      switch (name) {
        case 'tap': {
          playTone({ freq: 880, endFreq: 520, type: 'triangle', startTime: t, duration: 0.065, attack: 0.003, gain: 0.14 });
          playTone({ freq: 1760, endFreq: 1320, type: 'sine', startTime: t, duration: 0.04, attack: 0.002, gain: 0.06 });
          break;
        }

        case 'wrapped': {
          // Sparkling rising pentatonic chime
          const notes = [587.33, 739.99, 880.0, 1174.66, 1318.51];
          notes.forEach((f, i) => {
            const st = t + i * 0.065;
            playTone({ freq: f, type: 'triangle', startTime: st, duration: 0.42, attack: 0.006, gain: 0.11 - i * 0.012 });
            playTone({ freq: f * 2, type: 'sine', startTime: st, duration: 0.3, attack: 0.006, gain: 0.035 });
          });
          playNoise({ startTime: t, duration: 0.32, filterType: 'highpass', freq: 3800, endFreq: 6800, q: 0.8, attack: 0.02, gain: 0.045 });
          break;
        }

        case 'ribbon': {
          // Silky swoop + bright golden chime
          playNoise({ startTime: t, duration: 0.28, filterType: 'bandpass', freq: 650, endFreq: 3200, q: 1.5, attack: 0.03, gain: 0.15 });
          playTone({ freq: 987.77, type: 'sine', startTime: t + 0.1, duration: 0.38, attack: 0.006, gain: 0.12 });
          playTone({ freq: 1479.98, type: 'sine', startTime: t + 0.17, duration: 0.45, attack: 0.006, gain: 0.1 });
          break;
        }

        case 'shake': {
          // Soft woody rattle + faint bell sparkle
          [0, 0.075, 0.15].forEach((offset, i) => {
            const st = t + offset;
            playTone({ freq: 210 + i * 25, endFreq: 120, type: 'triangle', startTime: st, duration: 0.055, attack: 0.003, gain: 0.16 });
            playNoise({ startTime: st, duration: 0.05, filterType: 'bandpass', freq: 1500 + i * 350, q: 2.8, attack: 0.002, gain: 0.09 });
          });
          playTone({ freq: 1318.51, type: 'sine', startTime: t + 0.16, duration: 0.34, attack: 0.005, gain: 0.065 });
          playTone({ freq: 1760.0, type: 'sine', startTime: t + 0.21, duration: 0.3, attack: 0.005, gain: 0.05 });
          break;
        }

        case 'seal': {
          // Crisp tape peel + snap pop
          playNoise({ startTime: t, duration: 0.13, filterType: 'bandpass', freq: 1100, endFreq: 4200, q: 2.2, attack: 0.005, gain: 0.16 });
          playTone({ freq: 520, endFreq: 160, type: 'triangle', startTime: t + 0.07, duration: 0.075, attack: 0.002, gain: 0.2 });
          playTone({ freq: 1174.66, type: 'sine', startTime: t + 0.09, duration: 0.26, attack: 0.004, gain: 0.08 });
          break;
        }

        case 'openBox': {
          // Magical ascending arpeggio + airy sparkle burst
          playTone({ freq: 180, endFreq: 390, type: 'sine', startTime: t, duration: 0.16, attack: 0.004, gain: 0.16 });
          const arp = [587.33, 739.99, 880.0, 1108.73, 1318.51, 1760.0];
          arp.forEach((f, i) => {
            const st = t + 0.04 + i * 0.058;
            playTone({ freq: f, type: i < 2 ? 'triangle' : 'sine', startTime: st, duration: 0.58, attack: 0.006, gain: 0.12 - i * 0.01 });
            playTone({ freq: f * 1.5, type: 'sine', startTime: st + 0.02, duration: 0.34, attack: 0.006, gain: 0.025 });
          });
          playNoise({ startTime: t + 0.02, duration: 0.55, filterType: 'highpass', freq: 2800, endFreq: 7500, q: 0.7, attack: 0.03, gain: 0.065 });
          break;
        }

        case 'wax': {
          // Crisp brittle crack + warm resonant chime
          playNoise({ startTime: t, duration: 0.065, filterType: 'highpass', freq: 2200, q: 1.8, attack: 0.001, gain: 0.24 });
          playNoise({ startTime: t + 0.028, duration: 0.045, filterType: 'bandpass', freq: 3400, q: 2.5, attack: 0.001, gain: 0.14 });
          playTone({ freq: 320, endFreq: 110, type: 'triangle', startTime: t, duration: 0.08, attack: 0.002, gain: 0.18 });
          playTone({ freq: 659.25, type: 'sine', startTime: t + 0.05, duration: 0.55, attack: 0.008, gain: 0.12 });
          playTone({ freq: 987.77, type: 'sine', startTime: t + 0.09, duration: 0.5, attack: 0.008, gain: 0.09 });
          break;
        }

        case 'cardSlide': {
          // Soft satin paper whoosh
          playNoise({ startTime: t, duration: 0.36, filterType: 'bandpass', freq: 520, endFreq: 2100, q: 1.15, attack: 0.06, gain: 0.15 });
          playTone({ freq: 783.99, endFreq: 1046.5, type: 'sine', startTime: t + 0.12, duration: 0.3, attack: 0.02, gain: 0.05 });
          break;
        }

        case 'scratch': {
          // Short realistic soft metallic-foil scrape burst
          const baseFreq = 2600 + Math.random() * 1900;
          const dur = 0.055 + Math.random() * 0.028;
          playNoise({
            startTime: t,
            duration: dur,
            filterType: 'bandpass',
            freq: baseFreq,
            endFreq: baseFreq * (0.8 + Math.random() * 0.45),
            q: 2.6 + Math.random() * 1.4,
            attack: 0.004,
            gain: 0.11,
          });
          playNoise({
            startTime: t,
            duration: dur * 0.85,
            filterType: 'highpass',
            freq: 4800,
            q: 0.9,
            attack: 0.003,
            gain: 0.045,
          });
          break;
        }

        case 'troll': {
          // Playful comical descending "wah-wah-wah-waaaah" + tiny spring boing
          const seq = [
            { f: 392.0, d: 0.18, o: 0.0 },
            { f: 369.99, d: 0.18, o: 0.21 },
            { f: 349.23, d: 0.18, o: 0.42 },
            { f: 329.63, end: 261.63, d: 0.58, o: 0.63 },
          ];
          seq.forEach((n) => {
            const st = t + n.o;
            const osc = c.createOscillator();
            const filter = c.createBiquadFilter();
            const env = c.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(n.f, st);
            if (n.end) {
              osc.frequency.linearRampToValueAtTime(n.end, st + n.d);
            }

            // Muted brass "wah" filter sweep
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1400, st);
            filter.frequency.exponentialRampToValueAtTime(480, st + n.d);
            filter.Q.setValueAtTime(4.2, st);

            env.gain.setValueAtTime(0.0001, st);
            env.gain.linearRampToValueAtTime(0.11, st + 0.02);
            env.gain.exponentialRampToValueAtTime(0.0001, st + n.d);

            osc.connect(filter);
            filter.connect(env);
            env.connect(sfxGain);
            osc.start(st);
            osc.stop(st + n.d + 0.04);
          });
          // Subtle cheeky boing tail
          playTone({ freq: 240, endFreq: 420, type: 'sine', startTime: t + 0.92, duration: 0.14, attack: 0.005, gain: 0.06 });
          break;
        }

        case 'flip': {
          // Airy 3D swoosh
          playNoise({ startTime: t, duration: 0.28, filterType: 'bandpass', freq: 420, endFreq: 2600, q: 1.3, attack: 0.04, gain: 0.14 });
          playNoise({ startTime: t + 0.14, duration: 0.2, filterType: 'bandpass', freq: 2400, endFreq: 680, q: 1.2, attack: 0.02, gain: 0.1 });
          playTone({ freq: 523.25, endFreq: 783.99, type: 'sine', startTime: t + 0.06, duration: 0.22, attack: 0.015, gain: 0.06 });
          break;
        }

        case 'gem0':
        case 'gem1':
        case 'gem2':
        case 'gem3': {
          // Pure crystalline harp notes for Gabriela's 4-level Simon Says (C5, E5, G5, B5)
          const notes = { gem0: 523.25, gem1: 659.25, gem2: 783.99, gem3: 987.77 };
          const f = notes[name] || 523.25;
          playTone({ freq: f, type: 'sine', startTime: t, duration: 0.42, attack: 0.008, gain: 0.16 });
          playTone({ freq: f * 2, type: 'triangle', startTime: t, duration: 0.24, attack: 0.006, gain: 0.05 });
          break;
        }

        case 'simonError': {
          // Gentle warm descending two-note nudge (non-harsh!)
          playTone({ freq: 311.13, endFreq: 277.18, type: 'triangle', startTime: t, duration: 0.18, attack: 0.01, gain: 0.12 });
          playTone({ freq: 246.94, endFreq: 220.0, type: 'sine', startTime: t + 0.14, duration: 0.24, attack: 0.01, gain: 0.11 });
          break;
        }

        case 'lever': {
          // Crisp mechanical vault dial/lever clack + gear ratchet
          playNoise({ startTime: t, duration: 0.06, filterType: 'bandpass', freq: 1800, endFreq: 900, q: 2.2, attack: 0.003, gain: 0.16 });
          playTone({ freq: 195, endFreq: 118, type: 'triangle', startTime: t, duration: 0.11, attack: 0.004, gain: 0.15 });
          playTone({ freq: 620, endFreq: 780, type: 'sine', startTime: t + 0.05, duration: 0.12, attack: 0.006, gain: 0.08 });
          break;
        }

        case 'lockClick': {
          // Tactile brass padlock symbol tumbler click
          playNoise({ startTime: t, duration: 0.035, filterType: 'bandpass', freq: 2600, endFreq: 1400, q: 3.0, attack: 0.002, gain: 0.13 });
          playTone({ freq: 440, endFreq: 587.33, type: 'triangle', startTime: t, duration: 0.07, attack: 0.003, gain: 0.11 });
          break;
        }

        case 'lockOpen': {
          // Crisp triple brass shackle spring-open cascade + golden chime
          const notes = [523.25, 659.25, 783.99, 1046.5];
          notes.forEach((f, idx) => {
            const st = t + idx * 0.095;
            playNoise({ startTime: st, duration: 0.04, filterType: 'highpass', freq: 2400, q: 1.8, attack: 0.002, gain: 0.10 });
            playTone({ freq: f, type: 'sine', startTime: st, duration: 0.34, attack: 0.006, gain: 0.14 });
            playTone({ freq: f * 2, type: 'triangle', startTime: st, duration: 0.18, attack: 0.005, gain: 0.045 });
          });
          break;
        }

        case 'fanfare': {
          // Epic celestial Dmaj9 reveal chord + shimmer + sub warmth
          playTone({ freq: 73.42, type: 'sine', startTime: t, duration: 1.8, attack: 0.08, gain: 0.22 });
          const chord = [293.66, 369.99, 440.0, 554.37, 659.25];
          chord.forEach((f, idx) => {
            const st = t + idx * 0.03;
            playTone({ freq: f, type: 'triangle', startTime: st, duration: 1.65, attack: 0.09, gain: 0.085, detune: -5 });
            playTone({ freq: f, type: 'sine', startTime: st, duration: 1.75, attack: 0.11, gain: 0.075, detune: 5 });
          });
          // Soaring sparkle chimes
          const sparkle = [880.0, 1108.73, 1318.51, 1479.98, 1760.0, 2217.46];
          sparkle.forEach((f, i) => {
            playTone({ freq: f, type: 'sine', startTime: t + 0.08 + i * 0.07, duration: 0.85, attack: 0.008, gain: 0.075 - i * 0.008 });
          });
          // Airy celestial shimmer wash
          playNoise({ startTime: t, duration: 1.35, filterType: 'highpass', freq: 3400, endFreq: 8200, q: 0.65, attack: 0.08, gain: 0.055 });
          break;
        }

        default:
          break;
      }
    } catch {
      // Never break UX on audio errors
    }
  }

  // ---------- Concert Music Player ----------

  function playConcertTrack(trackId = 'angelical') {
    const track = findTrack(trackId);
    currentTrackId = track.id;
    stopAmbient(0.9);

    const el = ensureAudioElement();
    if (!el) {
      playingTrack = false;
      emitState();
      return;
    }

    const token = ++playToken;
    clearFadeTimer();
    inLoopFadeOut = false;

    try {
      const needsLoad = trackLoadedId !== track.id || el.src !== track.previewUrl;
      if (needsLoad) {
        trackLoadedId = track.id;
        el.src = track.previewUrl;
        el.loop = true;
        el.currentTime = 0;
        el.load();
      }
      el.muted = muted;
      el.volume = 0;

      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (token !== playToken) return;
          playingTrack = true;
          emitState();
          fadeAudioVolume(TARGET_TRACK_VOLUME, 1100);
        }).catch(() => {
          if (token !== playToken) return;
          playingTrack = false;
          emitState();
        });
      } else {
        playingTrack = true;
        emitState();
        fadeAudioVolume(TARGET_TRACK_VOLUME, 1100);
      }
    } catch {
      playingTrack = false;
      emitState();
    }
  }

  function toggleTrackPlayback() {
    const el = ensureAudioElement();
    if (!el) return false;

    if (!trackLoadedId) {
      playConcertTrack(currentTrackId);
      return true;
    }

    if (playingTrack || !el.paused) {
      playToken += 1;
      clearFadeTimer();
      try {
        el.pause();
      } catch {
        // Ignore
      }
      playingTrack = false;
      emitState();
      return false;
    }

    const token = ++playToken;
    try {
      el.muted = muted;
      el.volume = 0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (token !== playToken) return;
          playingTrack = true;
          emitState();
          fadeAudioVolume(TARGET_TRACK_VOLUME, 450);
        }).catch(() => {
          if (token !== playToken) return;
          playingTrack = false;
          emitState();
        });
      } else {
        playingTrack = true;
        emitState();
        fadeAudioVolume(TARGET_TRACK_VOLUME, 450);
      }
      return true;
    } catch {
      playingTrack = false;
      emitState();
      return false;
    }
  }

  function selectTrack(trackId) {
    const track = findTrack(trackId);
    if (trackLoadedId === track.id && playingTrack && audioEl && !audioEl.paused) {
      return;
    }
    playConcertTrack(track.id);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);

    if (ctx && masterGain) {
      try {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(muted ? 0 : MASTER_VOLUME, now + 0.08);
      } catch {
        // Ignore
      }
    }

    if (audioEl) {
      try {
        audioEl.muted = muted;
        if (!muted && playingTrack && !inLoopFadeOut) {
          audioEl.volume = TARGET_TRACK_VOLUME;
        }
      } catch {
        // Ignore
      }
    }

    emitState();
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function resetToMystery() {
    playToken += 1;
    inLoopFadeOut = false;
    playingTrack = false;
    trackLoadedId = null;
    currentTrackId = TRACKS[0].id;

    if (audioEl) {
      const el = audioEl;
      fadeAudioVolume(0, 450, () => {
        try {
          el.pause();
          el.currentTime = 0;
        } catch {
          // Ignore
        }
      });
    }

    if (unlocked || ctx) {
      startAmbient();
    }
    emitState();
  }

  return {
    unlock,
    stopAmbient,
    playSfx,
    playConcertTrack,
    toggleTrackPlayback,
    selectTrack,
    setMuted,
    toggleMute,
    isMuted,
    getState,
    onStateChange,
    resetToMystery,
  };
}

export const SoundEngine = createSoundEngine;
