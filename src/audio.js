/**
 * 墨音 · SUMI-NE (Ink, Gold & Resonance)
 * Procedural Web Audio Physical-Modeling & Soundscape Synthesis Engine
 *
 * Pure ES Module — zero external dependencies or external audio assets.
 * Synthesizes Karplus-Strong koto strings, modal hollow bamboo marimba,
 * shakuhachi breath-formant swells, inharmonic bronze temple rin bells + taiko sub,
 * suikinkutsu subterranean water-harp chimes, Kyoto hinoki temple hall convolution reverb,
 * and interactive horsehair-on-washi calligraphy brush foley.
 */

export const SCALES = ['yo', 'miyakobushi', 'ryukyu', 'lydian', 'wholetone'];

export const SCALE_LABELS = {
  yo: '陽 · Yo Pentatonic',
  miyakobushi: '都節 · Miyako-bushi',
  ryukyu: '琉球 · Ryukyu',
  lydian: '天籟 · Lydian',
  wholetone: '夢浮 · Whole-Tone',
};

/** Traditional five-tone Goon (五音) calligraphic pitch glyphs */
const PITCH_GLYPHS = ['宮', '商', '角', '徵', '羽'];

/** Semitone offsets per octave relative to D root (D3 = MIDI 50 .. D6 = MIDI 86) */
const SCALE_INTERVALS = {
  yo: [0, 2, 5, 7, 9],                 // D, E, G, A, B
  miyakobushi: [0, 1, 5, 7, 8],        // D, Eb, G, A, Bb (classic Edo koto tuning)
  ryukyu: [0, 4, 5, 7, 11],            // D, F#, G, A, C# (luminous Okinawan mode)
  lydian: [0, 2, 4, 6, 7, 9, 11],      // D, E, F#, G#, A, B, C#
  wholetone: [0, 2, 4, 6, 8, 10],      // D, E, F#, G#, Bb, C
};

/** Enharmonically clean note spellings across all 5 D-rooted modal scales */
const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

const ROOT_MIDI = 50; // D3 (~146.83 Hz)
const OCTAVE_SPAN = 3; // D3 -> D6 (3 octaves + top tonic)
const MAX_ACTIVE_VOICES = 44;

function clamp(v, min, max) {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function midiToNoteName(midi) {
  const rounded = Math.round(midi);
  const pitchClass = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

/** Deterministic PRNG (Mulberry32) for repeatable, smooth temple hall IR & noise */
function createRng(seed = 0x53554d49) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pre-build full 3-octave MIDI pitch ladders for each scale */
const SCALE_LADDERS = {};
for (const scaleId of SCALES) {
  const intervals = SCALE_INTERVALS[scaleId];
  const notes = [];
  for (let oct = 0; oct < OCTAVE_SPAN; oct++) {
    for (let deg = 0; deg < intervals.length; deg++) {
      notes.push({
        midi: ROOT_MIDI + oct * 12 + intervals[deg],
        degree: deg,
      });
    }
  }
  // Top crystalline octave tonic (D6)
  notes.push({
    midi: ROOT_MIDI + OCTAVE_SPAN * 12,
    degree: 0,
  });
  SCALE_LADDERS[scaleId] = notes;
}

export class SumiAudioEngine {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    this._initialized = false;
    this._initPromise = null;
    this._lastGestureAttempt = 0;

    // Musical & mixer state (safe to configure prior to user gesture)
    this.scale = 'yo';
    this.masterVolume = 0.84;
    this.muted = false;
    this.ambientEnabled = false;

    // Master graph nodes
    this.instrumentBus = null;
    this.ambientBus = null;
    this.dryBus = null;
    this.reverbSend = null;
    this.delaySend = null;
    this.convolver = null;
    this.compressor = null;
    this.softClipper = null;
    this.analyser = null;
    this.masterGain = null;

    // Cached buffers
    this._noiseBuffer = null;
    this._pinkNoiseBuffer = null;
    this._waveScratch = new Uint8Array(256);

    // Polyphony & anti-click throttling trackers
    this._activeVoices = 0;
    this._lastNoteStamp = new Map();
    this._lastWindTime = 0;
    this._activeWindVoices = 0;
    this._lastSpawnTime = 0;
    this._lastHoverTime = 0;
    this._lastVictoryTime = 0;

    // Generative suikinkutsu ambient state
    this._ambientNodes = null;
    this._ambientTimer = null;

    // Interactive calligraphy brush foley state
    this._brush = null;
  }

  /**
   * Lazily constructs the Web Audio context and full Kyoto temple mastering chain.
   * Safe and idempotent across multiple or concurrent invocations, and safe in headless environments.
   */
  async init() {
    this._lastGestureAttempt = Date.now();

    if (this._initialized && this.ctx) {
      await this._tryResumeContext();
      return true;
    }

    if (this._initPromise) {
      return this._initPromise;
    }

    this._initPromise = (async () => {
      const AudioCtx =
        typeof globalThis !== 'undefined'
          ? globalThis.AudioContext || globalThis.webkitAudioContext
          : null;

      if (!AudioCtx) {
        this._initPromise = null;
        return false;
      }

      let ctx;
      try {
        ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        try {
          ctx = new AudioCtx();
        } catch {
          this._initPromise = null;
          return false;
        }
      }

      this.ctx = ctx;
      this._buildMasterChain(ctx);
      this._noiseBuffer = this._createNoiseBuffer(ctx, 2.5, false);
      this._pinkNoiseBuffer = this._createNoiseBuffer(ctx, 3.2, true);
      this._initialized = true;

      await this._tryResumeContext();

      if (this.ambientEnabled) {
        this._ensureAmbientRunning();
      }

      return true;
    })();

    return this._initPromise;
  }

  /**
   * Creates (if needed) and resumes the AudioContext upon user interaction.
   */
  async resume() {
    this._lastGestureAttempt = Date.now();
    if (!this._initialized || !this.ctx) {
      return this.init();
    }
    await this._tryResumeContext();
    if (this.ambientEnabled) {
      this._ensureAmbientRunning();
    }
    return this.ctx.state === 'running';
  }

  async _tryResumeContext() {
    if (!this.ctx || this.ctx.state === 'running' || this.ctx.state === 'closed') {
      return;
    }
    try {
      const resumeCall = this.ctx.resume();
      if (resumeCall && typeof resumeCall.then === 'function') {
        // Guard against browsers holding ctx.resume() pending when called pre-gesture
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 65);
          if (timer && typeof timer.unref === 'function') timer.unref();
          resumeCall.then(
            () => {
              clearTimeout(timer);
              resolve();
            },
            () => {
              clearTimeout(timer);
              resolve();
            }
          );
        });
      }
    } catch {
      // Ignore pre-gesture autoplay restrictions
    }
  }

  /**
   * Checks whether voices can safely schedule right now without piling up while suspended.
   */
  _canScheduleAudio() {
    if (!this._initialized || !this.ctx || this.ctx.state === 'closed') {
      return false;
    }
    if (this.ctx.state === 'running') {
      return true;
    }
    // Kick a non-blocking resume attempt and allow immediate scheduling during an active gesture window
    if (this.ctx.state === 'suspended') {
      try {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // Ignore
      }
      return Date.now() - this._lastGestureAttempt < 300;
    }
    return false;
  }

  _buildMasterChain(ctx) {
    const now = ctx.currentTime;

    // Primary buses
    this.instrumentBus = ctx.createGain();
    this.instrumentBus.gain.setValueAtTime(0.92, now);

    this.ambientBus = ctx.createGain();
    this.ambientBus.gain.setValueAtTime(0.0001, now);

    this.dryBus = ctx.createGain();
    this.dryBus.gain.setValueAtTime(1.0, now);

    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.setValueAtTime(1.0, now);

    this.delaySend = ctx.createGain();
    this.delaySend.gain.setValueAtTime(1.0, now);

    // Sub-bass DC / rumble highpass filter
    const dcBlocker = ctx.createBiquadFilter();
    dcBlocker.type = 'highpass';
    dcBlocker.frequency.setValueAtTime(24, now);
    dcBlocker.Q.setValueAtTime(0.707, now);

    // Pre-limiter summing bus
    const preMasterSum = ctx.createGain();
    preMasterSum.gain.setValueAtTime(0.9, now);

    this.dryBus.connect(preMasterSum);

    // --- Parallel FX 1: Algorithmic Kyoto Wooden Temple Hall Stereo Reverb (~2.4s) ---
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this._buildTempleReverbIR(ctx, 2.4);

    const reverbPreDelay = ctx.createDelay(0.1);
    reverbPreDelay.delayTime.setValueAtTime(0.016, now);

    const reverbWarmth = ctx.createBiquadFilter();
    reverbWarmth.type = 'lowpass';
    reverbWarmth.frequency.setValueAtTime(5400, now);
    reverbWarmth.Q.setValueAtTime(0.6, now);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.72, now);

    this.reverbSend.connect(reverbPreDelay);
    reverbPreDelay.connect(this.convolver);
    this.convolver.connect(reverbWarmth);
    reverbWarmth.connect(reverbReturn);
    reverbReturn.connect(preMasterSum);

    // --- Parallel FX 2: Subtle Stereo Ping-Pong Delay ---
    const delayFilterIn = ctx.createBiquadFilter();
    delayFilterIn.type = 'bandpass';
    delayFilterIn.frequency.setValueAtTime(1250, now);
    delayFilterIn.Q.setValueAtTime(0.65, now);

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.setValueAtTime(0.276, now);

    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.setValueAtTime(0.414, now);

    const fbLtoR = ctx.createGain();
    fbLtoR.gain.setValueAtTime(0.29, now);

    const fbRtoL = ctx.createGain();
    fbRtoL.gain.setValueAtTime(0.25, now);

    const fbDamp = ctx.createBiquadFilter();
    fbDamp.type = 'lowpass';
    fbDamp.frequency.setValueAtTime(2200, now);

    const panL = this._createPanner(ctx, -0.68);
    const panR = this._createPanner(ctx, 0.68);

    const delayReturn = ctx.createGain();
    delayReturn.gain.setValueAtTime(0.24, now);

    this.delaySend.connect(delayFilterIn);
    delayFilterIn.connect(delayL);

    delayL.connect(panL);
    panL.connect(delayReturn);

    delayL.connect(fbLtoR);
    fbLtoR.connect(delayR);

    delayR.connect(panR);
    panR.connect(delayReturn);

    delayR.connect(fbRtoL);
    fbRtoL.connect(fbDamp);
    fbDamp.connect(delayL);

    delayReturn.connect(preMasterSum);

    // Instrument & ambient bus routing
    this.instrumentBus.connect(this.dryBus);
    this.ambientBus.connect(this.dryBus);

    // --- Transparent Mastering Limiter (DynamicsCompressorNode + soft saturation ceiling) ---
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-11, now);
    this.compressor.knee.setValueAtTime(12, now);
    this.compressor.ratio.setValueAtTime(9, now);
    this.compressor.attack.setValueAtTime(0.003, now);
    this.compressor.release.setValueAtTime(0.16, now);

    this.softClipper = ctx.createWaveShaper();
    this.softClipper.curve = this._createSoftClipCurve();
    this.softClipper.oversample = '2x';

    // AnalyserNode (fftSize = 256) -> masterGain -> ctx.destination
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;

    this.masterGain = ctx.createGain();
    const initialGain = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setValueAtTime(initialGain, now);

    preMasterSum.connect(dcBlocker);
    dcBlocker.connect(this.compressor);
    this.compressor.connect(this.softClipper);
    this.softClipper.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);
  }

  _createSoftClipCurve() {
    const samples = 1024;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      // Transparent linear region up to ±0.72, silky tanh ceiling approaching ±0.97
      curve[i] = Math.tanh(x * 1.12) / Math.tanh(1.12) * 0.97;
    }
    return curve;
  }

  /**
   * Synthesizes a 2.4s stereo Kyoto hinoki-wood temple hall impulse response:
   * - Asymmetric stereo discrete early pillar/wall reflections (11ms..89ms)
   * - Smoothly blooming diffuse late decay
   * - Time-dependent progressive air & timber HF absorption + low-frequency mud clearing
   */
  _buildTempleReverbIR(ctx, durationSec = 2.4) {
    const sr = ctx.sampleRate;
    const length = Math.floor(sr * durationSec);
    const buffer = ctx.createBuffer(2, length, sr);
    const outL = buffer.getChannelData(0);
    const outR = buffer.getChannelData(1);
    const rand = createRng(0x53554d49);

    // Discrete early reflections modeled on a traditional wooden temple hall
    const earlyTaps = [
      { t: 0.011, l: 0.42, r: 0.18 },
      { t: 0.018, l: -0.16, r: 0.39 },
      { t: 0.026, l: 0.33, r: -0.22 },
      { t: 0.035, l: 0.19, r: 0.31 },
      { t: 0.046, l: -0.27, r: 0.14 },
      { t: 0.058, l: 0.15, r: -0.25 },
      { t: 0.072, l: 0.21, r: 0.17 },
      { t: 0.088, l: -0.14, r: 0.19 },
    ];

    for (const tap of earlyTaps) {
      const idx = Math.floor(tap.t * sr);
      // Spread each wooden reflection softly across a 1.4ms micro-cluster
      const spread = Math.max(2, Math.floor(0.0014 * sr));
      for (let k = 0; k < spread && idx + k < length; k++) {
        const w = Math.sin((Math.PI * (k + 0.5)) / spread) * (0.75 + 0.5 * rand());
        outL[idx + k] += (tap.l * w) / (spread * 0.35);
        outR[idx + k] += (tap.r * w) / (spread * 0.35);
      }
    }

    // Diffuse late reverberation with progressive HF air absorption
    let lpL = 0;
    let lpR = 0;
    let hpStateL = 0;
    let hpStateR = 0;
    const hpAlpha = 1 - Math.exp((-2 * Math.PI * 105) / sr);
    const twoPiOverSr = (2 * Math.PI) / sr;

    for (let i = 0; i < length; i++) {
      const t = i / sr;
      // Smooth late bloom behind dry attack
      const bloom = t < 0.01 ? 0 : 1 - Math.exp(-(t - 0.01) / 0.022);
      // Dual-decay wooden hall body + spacious upper ceiling tail
      const decay = 0.64 * Math.exp(-t / 0.48) + 0.36 * Math.exp(-t / 0.84);
      // Cosine tail taper on final 140ms so IR terminates at exact zero
      const endFade =
        t > durationSec - 0.14
          ? 0.5 * (1 + Math.cos((Math.PI * (t - (durationSec - 0.14))) / 0.14))
          : 1;

      const env = bloom * decay * endFade;

      // Progressive HF wood/air absorption: 7200 Hz -> 1250 Hz over tail
      const cutoff = 1250 + 5950 * Math.exp(-t / 0.62);
      const lpAlpha = 1 - Math.exp(-twoPiOverSr * cutoff);

      const nL = (rand() * 2 - 1) * env;
      const nR = (rand() * 2 - 1) * env;

      lpL += lpAlpha * (nL - lpL);
      lpR += lpAlpha * (nR - lpR);

      // Gentle 105 Hz highpass so low frequencies remain tight and clear
      hpStateL += hpAlpha * (lpL - hpStateL);
      hpStateR += hpAlpha * (lpR - hpStateR);

      outL[i] = (outL[i] + (lpL - hpStateL)) * 0.34;
      outR[i] = (outR[i] + (lpR - hpStateR)) * 0.34;
    }

    return buffer;
  }

  _createNoiseBuffer(ctx, durationSec = 2.5, pink = false) {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * durationSec);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    const rand = createRng(pink ? 0x4b4f544f : 0x57415348);

    if (!pink) {
      for (let i = 0; i < len; i++) {
        data[i] = rand() * 2 - 1;
      }
    } else {
      // Paul Kellet's refined pink noise filter for organic breeze/paper grain
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = rand() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }

    // Crossfade endpoints over 32ms so looped noise has zero seam click
    const fade = Math.min(Math.floor(sr * 0.032), Math.floor(len / 4));
    for (let i = 0; i < fade; i++) {
      const a = i / fade;
      data[i] = data[i] * a + data[len - fade + i] * (1 - a);
    }

    return buf;
  }

  _createPanner(ctx, pan = 0) {
    const clampedPan = clamp(pan, -1, 1);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clampedPan, ctx.currentTime);
      return panner;
    }
    const fallback = ctx.createGain();
    return fallback;
  }

  /**
   * Routes a voice's output node through stereo panner to dry, temple reverb, and ping-pong delay sends.
   */
  _routeVoice(sourceNode, pan = 0, dryAmt = 0.9, reverbAmt = 0.35, delayAmt = 0.12) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const panner = this._createPanner(ctx, pan);
    sourceNode.connect(panner);

    if (dryAmt > 0 && this.instrumentBus) {
      const dryGain = ctx.createGain();
      dryGain.gain.setValueAtTime(dryAmt, now);
      panner.connect(dryGain);
      dryGain.connect(this.instrumentBus);
    }

    if (reverbAmt > 0 && this.reverbSend) {
      const revGain = ctx.createGain();
      revGain.gain.setValueAtTime(reverbAmt, now);
      panner.connect(revGain);
      revGain.connect(this.reverbSend);
    }

    if (delayAmt > 0 && this.delaySend) {
      const delGain = ctx.createGain();
      delGain.gain.setValueAtTime(delayAmt, now);
      panner.connect(delGain);
      delGain.connect(this.delaySend);
    }

    return panner;
  }

  /**
   * Tracks active voice lifecycle and guards against same-millisecond duplicate bursts.
   */
  _acquireVoice(tagKey = '', minGapMs = 14) {
    if (!this._canScheduleAudio()) return false;
    if (this._activeVoices >= MAX_ACTIVE_VOICES) return false;

    if (tagKey) {
      const nowMs = performance.now();
      const prev = this._lastNoteStamp.get(tagKey) || 0;
      if (nowMs - prev < minGapMs) return false;
      this._lastNoteStamp.set(tagKey, nowMs);
      if (this._lastNoteStamp.size > 128) {
        for (const [k, t] of this._lastNoteStamp) {
          if (nowMs - t > 2000) this._lastNoteStamp.delete(k);
        }
      }
    }

    this._activeVoices++;
    return true;
  }

  _bindVoiceCleanup(endSourceNode, nodesToDisconnect = []) {
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      this._activeVoices = Math.max(0, this._activeVoices - 1);
      for (const n of nodesToDisconnect) {
        try {
          n.disconnect();
        } catch {
          // Ignore already disconnected
        }
      }
    };
    endSourceNode.onended = cleanup;
  }

  // ============================================================================
  // Scale, Volume, Mute & Ambient Controls
  // ============================================================================

  setScale(scaleId) {
    if (SCALES.includes(scaleId)) {
      this.scale = scaleId;
    }
    return this.scale;
  }

  getScale() {
    return this.scale;
  }

  setMasterVolume(v0to1) {
    this.masterVolume = clamp(v0to1, 0, 1);
    if (this._initialized && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.masterVolume;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.024);
    }
  }

  getMasterVolume() {
    return this.masterVolume;
  }

  setMuted(bool) {
    this.muted = Boolean(bool);
    if (this._initialized && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.masterVolume;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  setAmbient(enabled) {
    const next = Boolean(enabled);
    this.ambientEnabled = next;
    if (!this._initialized || !this.ctx) {
      return;
    }
    if (next) {
      this._ensureAmbientRunning();
    } else {
      this._fadeOutAmbient();
    }
  }

  isAmbientEnabled() {
    return this.ambientEnabled;
  }

  _ensureAmbientRunning() {
    if (!this._initialized || !this.ctx || !this.ambientBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (!this._ambientNodes) {
      // Soft breeze / garden mist rain bed
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = this._pinkNoiseBuffer;
      breezeSrc.loop = true;

      const lowFilter = ctx.createBiquadFilter();
      lowFilter.type = 'lowpass';
      lowFilter.frequency.setValueAtTime(520, now);
      lowFilter.Q.setValueAtTime(0.85, now);

      const leafFormant = ctx.createBiquadFilter();
      leafFormant.type = 'bandpass';
      leafFormant.frequency.setValueAtTime(1320, now);
      leafFormant.Q.setValueAtTime(1.8, now);

      const leafGain = ctx.createGain();
      leafGain.gain.setValueAtTime(0.22, now);

      // Slow organic breathing LFO (~0.085 Hz)
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.085, now);

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(190, now);

      lfo.connect(lfoDepth);
      lfoDepth.connect(lowFilter.frequency);

      const breezeBedGain = ctx.createGain();
      breezeBedGain.gain.setValueAtTime(0.042, now);

      breezeSrc.connect(lowFilter);
      lowFilter.connect(breezeBedGain);

      breezeSrc.connect(leafFormant);
      leafFormant.connect(leafGain);
      leafGain.connect(breezeBedGain);

      breezeBedGain.connect(this.ambientBus);

      // Subtle reverb send from ambient bed
      const ambRevSend = ctx.createGain();
      ambRevSend.gain.setValueAtTime(0.35, now);
      this.ambientBus.connect(ambRevSend);
      ambRevSend.connect(this.reverbSend);

      breezeSrc.start(now);
      lfo.start(now);

      this._ambientNodes = {
        breezeSrc,
        lfo,
        lowFilter,
        leafFormant,
        leafGain,
        lfoDepth,
        breezeBedGain,
        ambRevSend,
      };
    }

    // Smoothly fade ambient bus in
    this.ambientBus.gain.cancelScheduledValues(now);
    this.ambientBus.gain.setTargetAtTime(0.75, now, 0.55);

    if (!this._ambientTimer) {
      this._scheduleNextSuikinkutsuDrop(650);
    }
  }

  _fadeOutAmbient() {
    if (this._ambientTimer) {
      clearTimeout(this._ambientTimer);
      this._ambientTimer = null;
    }
    if (!this._initialized || !this.ctx || !this.ambientBus) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.ambientBus.gain.cancelScheduledValues(now);
    this.ambientBus.gain.setTargetAtTime(0.0001, now, 0.35);

    const nodes = this._ambientNodes;
    this._ambientNodes = null;
    if (nodes) {
      const stopTime = now + 1.4;
      try {
        nodes.breezeSrc.stop(stopTime);
        nodes.lfo.stop(stopTime);
      } catch {
        // Ignore
      }
      nodes.breezeSrc.onended = () => {
        for (const n of Object.values(nodes)) {
          try {
            n.disconnect();
          } catch {
            // Ignore
          }
        }
      };
    }
  }

  _scheduleNextSuikinkutsuDrop(delayMs) {
    if (!this.ambientEnabled) return;
    this._ambientTimer = setTimeout(() => {
      this._ambientTimer = null;
      if (!this.ambientEnabled) return;

      if (this._canScheduleAudio() && !this.muted) {
        this._playSuikinkutsuAmbientDrop();
        // Occasional natural double-droplet echo from moss into the underground clay jar
        if (Math.random() < 0.28) {
          const followTimer = setTimeout(() => {
            if (this.ambientEnabled && this._canScheduleAudio() && !this.muted) {
              this._playSuikinkutsuAmbientDrop(true);
            }
          }, 135 + Math.random() * 140);
          if (followTimer && typeof followTimer.unref === 'function') followTimer.unref();
        }
      }

      const nextMs = 1500 + Math.random() * 2900;
      this._scheduleNextSuikinkutsuDrop(nextMs);
    }, delayMs);

    if (this._ambientTimer && typeof this._ambientTimer.unref === 'function') {
      this._ambientTimer.unref();
    }
  }

  _playSuikinkutsuAmbientDrop(isClusterEcho = false) {
    if (this._activeVoices >= MAX_ACTIVE_VOICES - 4) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const pitchNorm = 0.42 + Math.random() * 0.52;
    const { freq } = this.getPitchGlyph(pitchNorm);
    const pan = (Math.random() * 2 - 1) * 0.68;
    const level = isClusterEcho ? 0.032 : 0.048;

    this._activeVoices++;

    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    // 1. Subterranean water-bubble upward chirp
    const dropOsc = ctx.createOscillator();
    dropOsc.type = 'sine';
    const startF = Math.min(1800, Math.max(420, freq * 0.72));
    dropOsc.frequency.setValueAtTime(startF, now);
    dropOsc.frequency.exponentialRampToValueAtTime(startF * 1.92, now + 0.034);

    const dropEnv = ctx.createGain();
    dropEnv.gain.setValueAtTime(0.0001, now);
    dropEnv.gain.linearRampToValueAtTime(level * 0.85, now + 0.005);
    dropEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    dropOsc.connect(dropEnv);
    dropEnv.connect(out);

    // 2. Buried clay jar harmonic chime ring
    const chimeOsc = ctx.createOscillator();
    chimeOsc.type = 'sine';
    chimeOsc.frequency.setValueAtTime(freq * 2, now);

    const chimeEnv = ctx.createGain();
    chimeEnv.gain.setValueAtTime(0.0001, now);
    chimeEnv.gain.linearRampToValueAtTime(level * 0.6, now + 0.014);
    chimeEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    chimeOsc.connect(chimeEnv);
    chimeEnv.connect(out);

    // Route through ambient bus + deep Kyoto temple hall reverb
    const panner = this._createPanner(ctx, pan);
    out.connect(panner);
    panner.connect(this.ambientBus);

    const revSend = ctx.createGain();
    revSend.gain.setValueAtTime(0.75, now);
    panner.connect(revSend);
    revSend.connect(this.reverbSend);

    dropOsc.start(now);
    dropOsc.stop(now + 0.08);
    chimeOsc.start(now);
    chimeOsc.stop(now + 1.2);

    this._bindVoiceCleanup(chimeOsc, [
      dropOsc,
      dropEnv,
      chimeOsc,
      chimeEnv,
      out,
      panner,
      revSend,
    ]);
  }

  // ============================================================================
  // Pitch Mapping & Calligraphic Pitch Quantization
  // ============================================================================

  /**
   * Maps stroke length in world pixels to normalized pitch [0..1]
   * (1 = short high crystalline note, 0 = long deep resonant note).
   */
  lengthToPitchNorm(lengthPx, minLen = 40, maxLen = 420) {
    if (!Number.isFinite(lengthPx)) return 0.5;
    const span = Math.max(1e-6, maxLen - minLen);
    const clamped = clamp(lengthPx, Math.min(minLen, maxLen), Math.max(minLen, maxLen));
    return clamp(1 - (clamped - minLen) / span, 0, 1);
  }

  /**
   * Quantizes pitchNorm [0..1] into the active modal scale across 3 octaves (D3..D6).
   * Returns `{ glyph, noteName, freq }` where `glyph` cycles '宮' | '商' | '角' | '徵' | '羽'.
   */
  getPitchGlyph(pitchNorm) {
    const norm = clamp(Number.isFinite(pitchNorm) ? pitchNorm : 0.5, 0, 1);
    const ladder = SCALE_LADDERS[this.scale] || SCALE_LADDERS.yo;
    const idx = Math.min(ladder.length - 1, Math.max(0, Math.round(norm * (ladder.length - 1))));
    const entry = ladder[idx];
    const glyph = PITCH_GLYPHS[entry.degree % PITCH_GLYPHS.length];
    const noteName = midiToNoteName(entry.midi);
    const freq = midiToFreq(entry.midi);
    return { glyph, noteName, freq };
  }

  // ============================================================================
  // Physical-Modeling Musical Instruments
  // ============================================================================

  /**
   * Modal hollow bamboo / rosewood marimba:
   * - Warm hollow fundamental with subtle mallet-compression pitch drop
   * - Arch-carved 3.98x rosewood/bamboo bar bending overtone
   * - Hollow bamboo tube 2.01x air-chamber partial
   * - Crisp woody bandpass mallet strike transient
   */
  playBamboo(pitchNorm, velocity = 0.8, pan = 0) {
    const vel = clamp(velocity, 0.05, 1);
    const { freq, noteName } = this.getPitchGlyph(pitchNorm);
    if (!this._acquireVoice(`bamboo_${noteName}`, 12)) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    const decayFund = clamp(0.72 - clamp(pitchNorm, 0, 1) * 0.34, 0.3, 0.75);
    const amp = (0.14 + 0.28 * Math.pow(vel, 0.85));

    // 1. Fundamental mode (1.0x) with subtle +18 cent wooden impact bend
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq * 1.011, now);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.015);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.linearRampToValueAtTime(amp, now + 0.0035);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + decayFund);

    osc1.connect(env1);
    env1.connect(out);

    // 2. Characteristic marimba/bamboo bar overtone (3.98x)
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 3.98, now);

    const overtoneDecay = Math.min(0.21, decayFund * 0.36);
    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now);
    env2.gain.linearRampToValueAtTime(amp * 0.36 * Math.pow(vel, 1.25), now + 0.002);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + overtoneDecay);

    osc2.connect(env2);
    env2.connect(out);

    // 3. Hollow bamboo tube cavity resonance (2.01x)
    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(freq * 2.01, now);

    const env3 = ctx.createGain();
    env3.gain.setValueAtTime(0.0001, now);
    env3.gain.linearRampToValueAtTime(amp * 0.12 * vel, now + 0.003);
    env3.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.16, decayFund * 0.28));

    osc3.connect(env3);
    env3.connect(out);

    // 4. Crisp woody bandpass mallet transient
    const malletSrc = ctx.createBufferSource();
    malletSrc.buffer = this._noiseBuffer;

    const malletBp = ctx.createBiquadFilter();
    malletBp.type = 'bandpass';
    malletBp.frequency.setValueAtTime(clamp(freq * 2.75, 520, 6200), now);
    malletBp.Q.setValueAtTime(5.2, now);

    const malletEnv = ctx.createGain();
    malletEnv.gain.setValueAtTime(0.0001, now);
    malletEnv.gain.linearRampToValueAtTime(amp * 0.42 * vel, now + 0.0015);
    malletEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    malletSrc.connect(malletBp);
    malletBp.connect(malletEnv);
    malletEnv.connect(out);

    const panner = this._routeVoice(out, pan, 0.88, 0.34, 0.11);

    const offset = Math.random() * 1.2;
    malletSrc.start(now, offset, 0.04);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    osc1.stop(now + decayFund + 0.03);
    osc2.stop(now + overtoneDecay + 0.02);
    osc3.stop(now + 0.19);

    this._bindVoiceCleanup(osc1, [
      osc1, env1, osc2, env2, osc3, env3, malletSrc, malletBp, malletEnv, out, panner,
    ]);
  }

  /**
   * Authentic Karplus-Strong plucked waveguide koto string:
   * - Synthesizes a phase-compensated fractional-delay waveguide AudioBuffer
   * - Tsume ivory-plectrum excitation + initial tension pitch-bend grace
   * - Routed through a warm paulownia (kiri) wooden soundboard resonant filter
   */
  playKoto(pitchNorm, velocity = 0.85, pan = 0) {
    const vel = clamp(velocity, 0.05, 1);
    const { freq, noteName } = this.getPitchGlyph(pitchNorm);
    if (!this._acquireVoice(`koto_${noteName}`, 14)) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const ksBuffer = this._synthesizeKarplusStrongBuffer(ctx, freq, vel);
    const src = ctx.createBufferSource();
    src.buffer = ksBuffer;

    // Subtle initial tsume pluck string-tension pitch-bend grace (~18..32 cents relaxing over 68ms)
    const bendRatio = Math.pow(2, (0.15 + 0.16 * vel) / 12);
    src.playbackRate.setValueAtTime(bendRatio, now);
    src.playbackRate.exponentialRampToValueAtTime(1.0, now + 0.068);

    // Warm kiri (paulownia wood) koto body resonance filter
    const bodyResonator = ctx.createBiquadFilter();
    bodyResonator.type = 'peaking';
    bodyResonator.frequency.setValueAtTime(295, now);
    bodyResonator.Q.setValueAtTime(1.65, now);
    bodyResonator.gain.setValueAtTime(4.5, now);

    const airSheen = ctx.createBiquadFilter();
    airSheen.type = 'highshelf';
    airSheen.frequency.setValueAtTime(3600, now);
    airSheen.gain.setValueAtTime(-1.8 + vel * 3.2, now);

    const out = ctx.createGain();
    const gainLevel = 0.20 + 0.30 * Math.pow(vel, 0.82);
    out.gain.setValueAtTime(gainLevel, now);

    src.connect(bodyResonator);
    bodyResonator.connect(airSheen);
    airSheen.connect(out);

    const panner = this._routeVoice(out, pan, 0.90, 0.46, 0.20);

    src.start(now);
    this._bindVoiceCleanup(src, [src, bodyResonator, airSheen, out, panner]);
  }

  _synthesizeKarplusStrongBuffer(ctx, freq, velocity) {
    const sr = ctx.sampleRate;
    const safeFreq = clamp(freq, 65, 2400);
    const t60 = clamp(2.35 - (safeFreq - 140) / 1350, 1.35, 2.35);
    const dur = Math.min(2.45, t60 + 0.15);
    const totalSamples = Math.floor(sr * dur);
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const data = buffer.getChannelData(0);

    // Calibrate one-pole damping filter H(z) = (1 - g) / (1 - g * z^-1)
    // Higher notes and higher velocities use lighter damping so treble strings sparkle
    const g = clamp(0.42 - safeFreq / 5000 - velocity * 0.13, 0.08, 0.42);
    const w = (2 * Math.PI * safeFreq) / sr;
    const cosW = Math.cos(w);
    const sinW = Math.sin(w);

    // Exact phase delay & fundamental magnitude of the one-pole loop filter
    const phaseDelay = Math.atan2(g * sinW, 1 - g * cosW) / w;
    const filterMag = (1 - g) / Math.hypot(1 - g * cosW, g * sinW);

    const delayExact = Math.max(3, sr / safeFreq - phaseDelay);
    const delayInt = Math.floor(delayExact);
    const frac = delayExact - delayInt;

    // Account for linear fractional interpolation magnitude at fundamental so T60 stays lush at D6
    const interpMag = Math.hypot(1 - frac + frac * cosW, frac * sinW);
    const targetLoopGain = Math.pow(0.001, 1 / (safeFreq * t60));
    const feedback = Math.min(0.9994, targetLoopGain / Math.max(0.75, filterMag * interpMag));

    // Seed initial period with ivory tsume plectrum pluck profile + bridge-comb noise burst
    const combOffset = Math.max(1, Math.floor(delayInt * (0.14 + (1 - velocity) * 0.11)));
    const rawExcite = new Float32Array(delayInt + 1);
    for (let i = 0; i <= delayInt; i++) {
      const arch = Math.sin((Math.PI * i) / delayInt);
      const noise = Math.random() * 2 - 1;
      rawExcite[i] = arch * 0.55 + noise * (0.45 + 0.35 * velocity);
    }

    let mean = 0;
    for (let i = 0; i <= delayInt; i++) {
      const combIdx = i >= combOffset ? i - combOffset : i + delayInt - combOffset;
      const shaped = rawExcite[i] - 0.55 * rawExcite[combIdx];
      data[i] = shaped;
      mean += shaped;
    }
    mean /= delayInt + 1;
    for (let i = 0; i <= delayInt; i++) {
      data[i] -= mean;
    }

    // Run waveguide loop
    let lpState = 0;
    const oneMinusG = 1 - g;
    const oneMinusFrac = 1 - frac;

    for (let i = delayInt + 1; i < totalSamples; i++) {
      const idxA = i - delayInt;
      const idxB = idxA - 1;
      const delayed = oneMinusFrac * data[idxA] + frac * data[idxB];
      lpState = oneMinusG * delayed + g * lpState;
      data[i] = feedback * lpState;
    }

    // Click-free cosine taper on final 40ms
    const fadeSamples = Math.min(Math.floor(sr * 0.04), Math.floor(totalSamples * 0.2));
    const fadeStart = totalSamples - fadeSamples;
    for (let i = 0; i < fadeSamples; i++) {
      data[fadeStart + i] *= 0.5 * (1 + Math.cos((Math.PI * i) / fadeSamples));
    }

    return buffer;
  }

  /**
   * Airy shakuhachi breath-formant bandpass noise + soft harmonic fifth swell.
   * Built-in voice throttling & pillow-soft envelope ensure continuous pearl streamlines
   * sound lush and musical, never clicky.
   */
  playWindSwell(pitchNorm, intensity = 0.6, pan = 0) {
    if (!this._canScheduleAudio()) return;
    const nowMs = performance.now();
    if (nowMs - this._lastWindTime < 95 || this._activeWindVoices >= 5) {
      return;
    }

    const level = clamp(intensity, 0.08, 1);
    const { freq, noteName } = this.getPitchGlyph(pitchNorm);
    if (!this._acquireVoice(`wind_${noteName}`, 175)) return;

    this._lastWindTime = nowMs;
    this._activeWindVoices++;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const attack = 0.14;
    const hold = 0.18;
    const release = 0.58;
    const totalDur = attack + hold + release;

    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    // 1. Shakuhachi muraiki breath formant noise
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = this._pinkNoiseBuffer;
    breathSrc.loop = true;

    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    const formantFreq = clamp(freq * 2, 340, 2600);
    formant1.frequency.setValueAtTime(formantFreq * 0.96, now);
    formant1.frequency.exponentialRampToValueAtTime(formantFreq * 1.03, now + attack + hold);
    formant1.Q.setValueAtTime(7.2, now);

    const breathEnv = ctx.createGain();
    const breathAmp = (0.06 + 0.13 * level);
    breathEnv.gain.setValueAtTime(0.0001, now);
    breathEnv.gain.linearRampToValueAtTime(breathAmp, now + attack);
    breathEnv.gain.setValueAtTime(breathAmp * 0.92, now + attack + hold);
    breathEnv.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);

    breathSrc.connect(formant1);
    formant1.connect(breathEnv);
    breathEnv.connect(out);

    // 2. Bamboo flute fundamental + soft harmonic fifth swell + subtle yuri vibrato
    const oscFund = ctx.createOscillator();
    oscFund.type = 'triangle';
    oscFund.frequency.setValueAtTime(freq, now);

    const oscFifth = ctx.createOscillator();
    oscFifth.type = 'sine';
    oscFifth.frequency.setValueAtTime(freq * 1.4983, now);

    const vibrato = ctx.createOscillator();
    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(4.7, now);

    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(freq * 0.0045, now);
    vibrato.connect(vibGain);
    vibGain.connect(oscFund.frequency);

    const fluteToneLp = ctx.createBiquadFilter();
    fluteToneLp.type = 'lowpass';
    fluteToneLp.frequency.setValueAtTime(clamp(freq * 2.3, 450, 3200), now);

    const toneEnv = ctx.createGain();
    const toneAmp = (0.032 + 0.068 * level);
    toneEnv.gain.setValueAtTime(0.0001, now);
    toneEnv.gain.linearRampToValueAtTime(toneAmp, now + attack + 0.04);
    toneEnv.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);

    const fifthEnv = ctx.createGain();
    fifthEnv.gain.setValueAtTime(0.0001, now);
    fifthEnv.gain.linearRampToValueAtTime(toneAmp * 0.48, now + attack + 0.09);
    fifthEnv.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);

    oscFund.connect(fluteToneLp);
    fluteToneLp.connect(toneEnv);
    toneEnv.connect(out);

    oscFifth.connect(fifthEnv);
    fifthEnv.connect(out);

    const panner = this._routeVoice(out, pan, 0.76, 0.64, 0.28);

    const offset = Math.random() * 1.5;
    breathSrc.start(now, offset);
    oscFund.start(now);
    oscFifth.start(now);
    vibrato.start(now);

    const stopAt = now + totalDur + 0.04;
    breathSrc.stop(stopAt);
    oscFund.stop(stopAt);
    oscFifth.stop(stopAt);
    vibrato.stop(stopAt);

    oscFund.onended = () => {
      this._activeWindVoices = Math.max(0, this._activeWindVoices - 1);
      this._activeVoices = Math.max(0, this._activeVoices - 1);
      for (const n of [
        breathSrc, formant1, breathEnv, oscFund, oscFifth,
        vibrato, vibGain, fluteToneLp, toneEnv, fifthEnv, out, panner,
      ]) {
        try {
          n.disconnect();
        } catch {
          // Ignore
        }
      }
    };
  }

  /**
   * Bronze temple rin singing-bell + warm taiko sub pulse
   * (inharmonic bronze partials 1 : 2.0 : 2.76 : 4.18 with spatial rim-beat shimmer).
   */
  playBell(pitchNorm, velocity = 0.9, pan = 0) {
    const vel = clamp(velocity, 0.08, 1);
    const { freq, noteName } = this.getPitchGlyph(pitchNorm);
    if (!this._acquireVoice(`bell_${noteName}`, 18)) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    // Center bell base frequency into an authoritative temple rin register
    const bellBase = clamp(freq, 146, 880);
    const masterAmp = 0.12 + 0.21 * Math.pow(vel, 0.85);

    const partials = [
      { ratio: 1.0, weight: 1.0, decay: 2.55 },
      { ratio: 1.0, detuneHz: 1.45, weight: 0.34, decay: 2.4 }, // Orthogonal rim-mode shimmer beat
      { ratio: 2.0, weight: 0.45, decay: 1.75 },
      { ratio: 2.76, weight: 0.32 * vel, decay: 1.25 },
      { ratio: 4.18, weight: 0.20 * Math.pow(vel, 1.3), decay: 0.72 },
    ];

    const nodes = [out];
    let longestOsc = null;
    let maxStop = 0;

    for (const p of partials) {
      const pFreq = bellBase * p.ratio + (p.detuneHz || 0);
      if (pFreq > ctx.sampleRate * 0.44) continue;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pFreq, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(Math.max(0.0002, masterAmp * p.weight), now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(env);
      env.connect(out);
      osc.start(now);
      const stopT = now + p.decay + 0.04;
      osc.stop(stopT);

      if (stopT > maxStop) {
        maxStop = stopT;
        longestOsc = osc;
      }
      nodes.push(osc, env);
    }

    // Warm Taiko drum sub pulse
    const taikoOsc = ctx.createOscillator();
    taikoOsc.type = 'sine';
    const subStart = clamp(bellBase * 0.52, 82, 175);
    const subEnd = clamp(bellBase * 0.24, 48, 86);
    taikoOsc.frequency.setValueAtTime(subStart, now);
    taikoOsc.frequency.exponentialRampToValueAtTime(subEnd, now + 0.11);

    const taikoEnv = ctx.createGain();
    taikoEnv.gain.setValueAtTime(0.0001, now);
    taikoEnv.gain.linearRampToValueAtTime(masterAmp * 0.95, now + 0.006);
    taikoEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    taikoOsc.connect(taikoEnv);
    taikoEnv.connect(out);
    taikoOsc.start(now);
    taikoOsc.stop(now + 0.39);
    nodes.push(taikoOsc, taikoEnv);

    // Wooden striker contact click
    const strikeSrc = ctx.createBufferSource();
    strikeSrc.buffer = this._noiseBuffer;

    const strikeFilter = ctx.createBiquadFilter();
    strikeFilter.type = 'bandpass';
    strikeFilter.frequency.setValueAtTime(2100, now);
    strikeFilter.Q.setValueAtTime(3.2, now);

    const strikeEnv = ctx.createGain();
    strikeEnv.gain.setValueAtTime(0.0001, now);
    strikeEnv.gain.linearRampToValueAtTime(masterAmp * 0.35 * vel, now + 0.0015);
    strikeEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    strikeSrc.connect(strikeFilter);
    strikeFilter.connect(strikeEnv);
    strikeEnv.connect(out);
    strikeSrc.start(now, Math.random() * 1.0, 0.03);
    nodes.push(strikeSrc, strikeFilter, strikeEnv);

    const panner = this._routeVoice(out, pan, 0.86, 0.56, 0.20);
    nodes.push(panner);

    this._bindVoiceCleanup(longestOsc || taikoOsc, nodes);
  }

  /**
   * Crystalline suikinkutsu water-drop upward chirp + fūrin chime harmonic scaled by progress (0..1).
   */
  playLanternHit(harmonicIndex = 0, progress = 1, pan = 0) {
    const prog = clamp(Number.isFinite(progress) ? progress : 1, 0, 1);
    const hIdx = Number.isFinite(harmonicIndex) ? Math.abs(Math.round(harmonicIndex)) : 0;

    // Step harmoniously upward through the active scale as lantern progress rises toward 1.0
    const pitchNorm = clamp(0.38 + (hIdx % 5) * 0.085 + prog * 0.38, 0.2, 0.98);
    const { freq, noteName } = this.getPitchGlyph(pitchNorm);
    if (!this._acquireVoice(`lantern_${hIdx}_${noteName}`, 15)) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    const amp = 0.14 + 0.14 * prog;
    const chimeDecay = 0.65 + 0.95 * prog;

    // 1. Suikinkutsu water-droplet upward bubble chirp
    const chirpOsc = ctx.createOscillator();
    chirpOsc.type = 'sine';
    const chirpBase = clamp(freq * 0.85, 480, 1500);
    chirpOsc.frequency.setValueAtTime(chirpBase, now);
    chirpOsc.frequency.exponentialRampToValueAtTime(chirpBase * 1.96, now + 0.03);

    const chirpEnv = ctx.createGain();
    chirpEnv.gain.setValueAtTime(0.0001, now);
    chirpEnv.gain.linearRampToValueAtTime(amp * 0.72, now + 0.004);
    chirpEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    chirpOsc.connect(chirpEnv);
    chirpEnv.connect(out);

    // 2. Luminous bronze/glass fūrin chime fundamental + crystalline octave & twelfth partials
    const chime1 = ctx.createOscillator();
    chime1.type = 'sine';
    chime1.frequency.setValueAtTime(freq, now);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.linearRampToValueAtTime(amp, now + 0.005);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + chimeDecay);

    chime1.connect(env1);
    env1.connect(out);

    const chime2 = ctx.createOscillator();
    chime2.type = 'sine';
    chime2.frequency.setValueAtTime(freq * 2.0, now);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now);
    env2.gain.linearRampToValueAtTime(amp * (0.28 + 0.32 * prog), now + 0.004);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + chimeDecay * 0.72);

    chime2.connect(env2);
    env2.connect(out);

    const chime3 = ctx.createOscillator();
    chime3.type = 'sine';
    chime3.frequency.setValueAtTime(Math.min(ctx.sampleRate * 0.44, freq * 2.997), now);

    const env3 = ctx.createGain();
    env3.gain.setValueAtTime(0.0001, now);
    env3.gain.linearRampToValueAtTime(amp * 0.22 * prog, now + 0.003);
    env3.gain.exponentialRampToValueAtTime(0.0001, now + chimeDecay * 0.48);

    chime3.connect(env3);
    env3.connect(out);

    const panner = this._routeVoice(out, pan, 0.85, 0.58, 0.26);

    chirpOsc.start(now);
    chirpOsc.stop(now + 0.065);
    chime1.start(now);
    chime2.start(now);
    chime3.start(now);

    chime1.stop(now + chimeDecay + 0.04);
    chime2.stop(now + chimeDecay * 0.72 + 0.04);
    chime3.stop(now + chimeDecay * 0.48 + 0.04);

    this._bindVoiceCleanup(chime1, [
      chirpOsc, chirpEnv, chime1, env1, chime2, env2, chime3, env3, out, panner,
    ]);
  }

  /**
   * Warm golden fifth bloom played when a lantern transitions to fully lit (`lantern_lit`).
   */
  _playLanternLitBloom(harmonicIndex = 0, pan = 0) {
    if (!this._canScheduleAudio()) return;
    const hIdx = Number.isFinite(harmonicIndex) ? Math.abs(Math.round(harmonicIndex)) : 0;
    const norm = clamp(0.62 + (hIdx % 5) * 0.075, 0.45, 0.96);
    const timer = setTimeout(() => {
      if (!this._canScheduleAudio()) return;
      this.playKoto(norm, 0.72, clamp(pan * 0.85, -1, 1));
    }, 45);
    if (timer && typeof timer.unref === 'function') timer.unref();
  }

  /**
   * Radiant 6-note pentatonic/modal koto + temple bell + water-harp victory arpeggio.
   */
  playLevelComplete() {
    if (!this._canScheduleAudio()) return;
    const nowMs = performance.now();
    if (nowMs - this._lastVictoryTime < 750) return;
    this._lastVictoryTime = nowMs;

    // 6 ascending positions spanning the active modal scale with expressive Japanese ma (rubato)
    const notes = [
      { norm: 0.30, delayMs: 0, pan: -0.42, bell: true, lantern: false, vel: 0.82 },
      { norm: 0.42, delayMs: 110, pan: -0.24, bell: false, lantern: false, vel: 0.80 },
      { norm: 0.54, delayMs: 225, pan: -0.06, bell: false, lantern: true, vel: 0.84 },
      { norm: 0.66, delayMs: 350, pan: 0.12, bell: false, lantern: false, vel: 0.86 },
      { norm: 0.78, delayMs: 490, pan: 0.28, bell: false, lantern: true, vel: 0.88 },
      { norm: 0.94, delayMs: 665, pan: 0.42, bell: true, lantern: true, vel: 0.95 },
    ];

    notes.forEach((step, idx) => {
      const execute = () => {
        if (!this._canScheduleAudio()) return;
        this.playKoto(step.norm, step.vel, step.pan);
        if (step.bell) {
          this.playBell(Math.max(0.18, step.norm - 0.28), step.vel * 0.82, step.pan * 0.5);
        }
        if (step.lantern) {
          this.playLanternHit(idx, 1.0, -step.pan * 0.65);
        }
      };

      if (step.delayMs === 0) {
        execute();
      } else {
        const t = setTimeout(execute, step.delayMs);
        if (t && typeof t.unref === 'function') t.unref();
      }
    });
  }

  /**
   * Soft dry charcoal-on-stone 'tok' thud when a dry sumi stone absorbs a pearl.
   */
  playStoneAbsorb(pan = 0) {
    if (!this._acquireVoice('stone_absorb', 20)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    // Dampened mineral stone thud
    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(168, now);
    thudOsc.frequency.exponentialRampToValueAtTime(60, now + 0.052);

    const thudLp = ctx.createBiquadFilter();
    thudLp.type = 'lowpass';
    thudLp.frequency.setValueAtTime(340, now);

    const thudEnv = ctx.createGain();
    thudEnv.gain.setValueAtTime(0.0001, now);
    thudEnv.gain.linearRampToValueAtTime(0.22, now + 0.003);
    thudEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    thudOsc.connect(thudLp);
    thudLp.connect(thudEnv);
    thudEnv.connect(out);

    // Matte dry charcoal dust puff
    const dustSrc = ctx.createBufferSource();
    dustSrc.buffer = this._pinkNoiseBuffer;

    const dustBp = ctx.createBiquadFilter();
    dustBp.type = 'bandpass';
    dustBp.frequency.setValueAtTime(520, now);
    dustBp.Q.setValueAtTime(1.5, now);

    const dustEnv = ctx.createGain();
    dustEnv.gain.setValueAtTime(0.0001, now);
    dustEnv.gain.linearRampToValueAtTime(0.16, now + 0.004);
    dustEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);

    dustSrc.connect(dustBp);
    dustBp.connect(dustEnv);
    dustEnv.connect(out);

    // Primarily dry so stone obstacles sound contrastingly matte & absorptive
    const panner = this._routeVoice(out, pan, 0.92, 0.12, 0.0);

    dustSrc.start(now, Math.random() * 1.2, 0.08);
    thudOsc.start(now);
    thudOsc.stop(now + 0.09);

    this._bindVoiceCleanup(thudOsc, [
      thudOsc, thudLp, thudEnv, dustSrc, dustBp, dustEnv, out, panner,
    ]);
  }

  /**
   * Shimmering octave moon-water harmonic glide for twin crescent-moon portals.
   */
  playPortalWarp(pitchNorm = 0.6, pan = 0) {
    if (!this._acquireVoice('portal_warp', 28)) return;
    const { freq } = this.getPitchGlyph(pitchNorm);
    const baseFreq = clamp(freq, 220, 880);

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(1, now);

    // Octave lunar harmonic glide
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 2.0, now + 0.24);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 1.498, now);
    osc2.frequency.exponentialRampToValueAtTime(baseFreq * 2.996, now + 0.26);

    const shimmerLp = ctx.createBiquadFilter();
    shimmerLp.type = 'lowpass';
    shimmerLp.frequency.setValueAtTime(3400, now);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.linearRampToValueAtTime(0.16, now + 0.03);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now);
    env2.gain.linearRampToValueAtTime(0.075, now + 0.05);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);

    osc1.connect(env1);
    env1.connect(out);

    osc2.connect(shimmerLp);
    shimmerLp.connect(env2);
    env2.connect(out);

    const panner = this._routeVoice(out, pan, 0.78, 0.62, 0.36);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.66);
    osc2.stop(now + 0.60);

    this._bindVoiceCleanup(osc1, [osc1, osc2, shimmerLp, env1, env2, out, panner]);
  }

  /**
   * Whisper-soft tsukubai bamboo-spout water droplet tick on pearl emission.
   */
  playSpawn(pan = 0) {
    if (!this._canScheduleAudio()) return;
    const nowMs = performance.now();
    if (nowMs - this._lastSpawnTime < 45) return;
    if (!this._acquireVoice('', 0)) return;
    this._lastSpawnTime = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const f0 = 880 + Math.random() * 140;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.022);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.042, now + 0.0025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(env);
    const panner = this._routeVoice(env, pan, 0.85, 0.25, 0.0);

    osc.start(now);
    osc.stop(now + 0.04);

    this._bindVoiceCleanup(osc, [osc, env, panner]);
  }

  // ============================================================================
  // Physics Event Router
  // ============================================================================

  /**
   * Deep Japanese Odaiko war-drum: rapid pitch-dropping membrane thump + taut hide snap + keyaki barrel resonance.
   */
  playTaiko(pitchNorm, velocity = 0.9, pan = 0) {
    if (!this._canScheduleAudio()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vel = clamp(Number.isFinite(velocity) ? velocity : 0.9, 0.08, 1);
    const pNorm = clamp(Number.isFinite(pitchNorm) ? pitchNorm : 0.5, 0, 1);
    const panVal = clamp(Number.isFinite(pan) ? pan : 0, -1, 1);

    // Map pitchNorm to deep taiko fundamental (54 Hz .. 108 Hz)
    const baseFreq = clamp(54 + pNorm * 54, 48, 120);
    const panner = this._createPanner(ctx, panVal * 0.7);
    panner.connect(this.instrumentBus);

    const revSend = ctx.createGain();
    revSend.gain.setValueAtTime(0.32, now);
    panner.connect(revSend);
    revSend.connect(this.reverbSend);

    // 1. Primary drumhead membrane with characteristic pitch drop
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(baseFreq * 2.15, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, now + 0.055);
    bodyOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.55);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.46 * vel, now + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.14 * vel, now + 0.18);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(panner);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.75);

    // 2. Wooden barrel overtone (1.58x membrane mode)
    const rimOsc = ctx.createOscillator();
    rimOsc.type = 'triangle';
    rimOsc.frequency.setValueAtTime(baseFreq * 1.62, now);
    rimOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.24);

    const rimFilter = ctx.createBiquadFilter();
    rimFilter.type = 'lowpass';
    rimFilter.frequency.setValueAtTime(680 + vel * 520, now);

    const rimGain = ctx.createGain();
    rimGain.gain.setValueAtTime(0.0001, now);
    rimGain.gain.linearRampToValueAtTime(0.18 * vel, now + 0.004);
    rimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    rimOsc.connect(rimFilter);
    rimFilter.connect(rimGain);
    rimGain.connect(panner);
    rimOsc.start(now);
    rimOsc.stop(now + 0.3);

    // 3. Bachi wooden mallet hide-snap transient
    const snapSrc = ctx.createBufferSource();
    snapSrc.buffer = this._whiteNoiseBuffer;
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(820 + pNorm * 620, now);
    snapFilter.Q.setValueAtTime(1.4, now);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.0001, now);
    snapGain.gain.linearRampToValueAtTime(0.26 * vel, now + 0.003);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

    snapSrc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(panner);
    snapSrc.start(now, Math.random() * 0.5);
    snapSrc.stop(now + 0.06);

    bodyOsc.onended = () => {
      for (const n of [bodyOsc, bodyGain, rimOsc, rimFilter, rimGain, snapSrc, snapFilter, snapGain, panner, revSend]) {
        try { n.disconnect(); } catch (_) {}
      }
    };
  }

  /**
   * Traditional Silk-Strung Mulberry-Wood Biwa (桑木絲弦琵琶):
   * - Velvety baritone silk-damped Karplus-Strong waveguide (zero harsh sawtooth buzz)
   * - Warm wooden pear-body chest resonance (220 Hz) + gentle 1180 Hz velvet top-end rolloff
   * - Expressive fret-relaxation glide and soft round thumb/wood pluck warmth
   */
  playBiwa(pitchNorm, velocity = 0.85, pan = 0) {
    if (!this._canScheduleAudio()) return;
    const vel = clamp(Number.isFinite(velocity) ? velocity : 0.85, 0.06, 1);
    const pNorm = clamp(Number.isFinite(pitchNorm) ? pitchNorm : 0.5, 0, 1);
    const panVal = clamp(Number.isFinite(pan) ? pan : 0, -1, 1);

    const { freq, noteName } = this.getPitchGlyph(pNorm);
    if (!this._acquireVoice(`biwa_${noteName}`, 16)) return;

    // Warm baritone silk-lute register (one octave deeper, never piercing)
    const luteFreq = clamp(freq * 0.5, 98, 415);
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const silkBuf = this._synthesizeSilkBiwaBuffer(ctx, luteFreq, vel);
    const src = ctx.createBufferSource();
    src.buffer = silkBuf;

    // Gentle silk-string tension sigh (~18 cents relaxing over 58ms)
    src.playbackRate.setValueAtTime(1.011, now);
    src.playbackRate.exponentialRampToValueAtTime(1.0, now + 0.058);

    // Mulberry wood pear-shaped body chest warmth
    const woodChest = ctx.createBiquadFilter();
    woodChest.type = 'peaking';
    woodChest.frequency.setValueAtTime(220, now);
    woodChest.Q.setValueAtTime(1.25, now);
    woodChest.gain.setValueAtTime(5.2, now);

    // Velvet silk high-frequency rolloff so Biwa is always mellow, round, and soothing
    const silkVelvetLp = ctx.createBiquadFilter();
    silkVelvetLp.type = 'lowpass';
    silkVelvetLp.frequency.setValueAtTime(clamp(880 + vel * 480, 760, 1380), now);
    silkVelvetLp.frequency.exponentialRampToValueAtTime(540, now + 1.1);
    silkVelvetLp.Q.setValueAtTime(0.68, now);

    // Warm fundamental sine body bloom
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(luteFreq * 1.006, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(luteFreq, now + 0.045);

    const bodyEnv = ctx.createGain();
    bodyEnv.gain.setValueAtTime(0.0001, now);
    bodyEnv.gain.linearRampToValueAtTime(0.11 * vel, now + 0.012);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    const out = ctx.createGain();
    const gainLevel = 0.22 + 0.26 * Math.pow(vel, 0.85);
    out.gain.setValueAtTime(gainLevel, now);

    src.connect(woodChest);
    woodChest.connect(silkVelvetLp);
    silkVelvetLp.connect(out);

    bodyOsc.connect(bodyEnv);
    bodyEnv.connect(out);

    const panner = this._routeVoice(out, panVal, 0.88, 0.42, 0.16);

    src.start(now);
    bodyOsc.start(now);
    bodyOsc.stop(now + 1.0);
    this._bindVoiceCleanup(src, [src, woodChest, silkVelvetLp, bodyOsc, bodyEnv, out, panner]);
  }

  _synthesizeSilkBiwaBuffer(ctx, freq, velocity) {
    const sr = ctx.sampleRate;
    const safeFreq = clamp(freq, 80, 620);
    const t60 = 1.65;
    const dur = 1.75;
    const totalSamples = Math.floor(sr * dur);
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const data = buffer.getChannelData(0);

    // Heavy silk-thread loop damping melts sharp upper partials into a round wooden tone
    const g = clamp(0.64 - velocity * 0.11, 0.48, 0.68);
    const w = (2 * Math.PI * safeFreq) / sr;
    const cosW = Math.cos(w);
    const sinW = Math.sin(w);

    const phaseDelay = Math.atan2(g * sinW, 1 - g * cosW) / w;
    const filterMag = (1 - g) / Math.hypot(1 - g * cosW, g * sinW);

    const delayExact = Math.max(4, sr / safeFreq - phaseDelay);
    const delayInt = Math.floor(delayExact);
    const frac = delayExact - delayInt;

    const interpMag = Math.hypot(1 - frac + frac * cosW, frac * sinW);
    const targetLoopGain = Math.pow(0.001, 1 / (safeFreq * t60));
    const feedback = Math.min(0.9992, targetLoopGain / Math.max(0.72, filterMag * interpMag));

    // Smooth rounded half-sine + soft lowpassed noise excitation (zero harsh spike)
    let smoothNoise = 0;
    let mean = 0;
    for (let i = 0; i <= delayInt; i++) {
      const u = i / Math.max(1, delayInt);
      const arch = Math.sin(Math.PI * u) * (1 - 0.25 * u);
      smoothNoise = 0.76 * smoothNoise + 0.24 * (Math.random() * 2 - 1);
      const sample = arch * 0.78 + smoothNoise * (0.18 + 0.14 * velocity);
      data[i] = sample;
      mean += sample;
    }
    mean /= delayInt + 1;
    for (let i = 0; i <= delayInt; i++) {
      data[i] -= mean;
    }

    let lpState = 0;
    const oneMinusG = 1 - g;
    const oneMinusFrac = 1 - frac;
    for (let i = delayInt + 1; i < totalSamples; i++) {
      const idxA = i - delayInt;
      const delayed = oneMinusFrac * data[idxA] + frac * data[idxA - 1];
      lpState = oneMinusG * delayed + g * lpState;
      data[i] = feedback * lpState;
    }

    const fadeSamples = Math.min(Math.floor(sr * 0.045), Math.floor(totalSamples * 0.2));
    const fadeStart = totalSamples - fadeSamples;
    for (let i = 0; i < fadeSamples; i++) {
      const gain = 0.5 * (1 + Math.cos((Math.PI * i) / fadeSamples));
      data[fadeStart + i] *= gain;
    }
    return buffer;
  }

  /**
   * Sparkling Japanese Edo-Furin glass wind-chime / jade qing (玉磬) pass-through bell.
   */
  playChime(pitchNorm, velocity = 0.8, pan = 0) {
    if (!this._canScheduleAudio()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vel = clamp(Number.isFinite(velocity) ? velocity : 0.8, 0.06, 1);
    const pNorm = clamp(Number.isFinite(pitchNorm) ? pitchNorm : 0.6, 0, 1);
    const panVal = clamp(Number.isFinite(pan) ? pan : 0, -1, 1);

    const { freq } = this.getPitchGlyph(pNorm);
    // Shimmering crystalline upper octave (500 Hz .. 2200 Hz, gentle ear-pleasing ceiling)
    const chimeFreq = clamp(freq * 2, 500, 2200);

    const panner = this._createPanner(ctx, panVal);
    panner.connect(this.instrumentBus);

    const revSend = ctx.createGain();
    revSend.gain.setValueAtTime(0.55, now);
    panner.connect(revSend);
    revSend.connect(this.reverbSend);

    const partials = [
      { ratio: 1.0, amp: 0.14, dur: 1.65 },
      { ratio: 2.756, amp: 0.052, dur: 0.88 },
      { ratio: 5.404, amp: 0.018, dur: 0.42 },
    ];

    const nodes = [panner, revSend];
    let longestOsc = null;

    for (let i = 0; i < partials.length; i++) {
      const p = partials[i];
      const f = clamp(chimeFreq * p.ratio, 260, 9500);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.amp * vel, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

      osc.connect(g);
      g.connect(panner);
      osc.start(now);
      osc.stop(now + p.dur + 0.03);
      nodes.push(osc, g);
      if (i === 0) longestOsc = osc;
    }

    if (longestOsc) {
      longestOsc.onended = () => {
        for (const n of nodes) {
          try { n.disconnect(); } catch (_) {}
        }
      };
    }
  }

  /**
   * Resets idle ear-fatigue attenuation & phrase counters whenever the player draws, edits, or changes levels.
   */
  notifyUserInteraction() {
    this._idleHitCount = 0;
    this._idleNoiseCount = 0;
    this._strokePhraseMap = new Map();
  }

  /**
   * Transforms monotonous single-note loops into a gentle, evolving pentatonic phrase
   * and smoothly softens dynamics when the player spends a long time pondering a puzzle.
   */
  _shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity) {
    if (typeof this._idleHitCount !== 'number') this._idleHitCount = 0;
    if (!this._strokePhraseMap) this._strokePhraseMap = new Map();

    this._idleHitCount += 1;

    const key = ev.strokeId || ev.type || 'default';
    const prevCount = this._strokePhraseMap.get(key) || 0;
    this._strokePhraseMap.set(key, prevCount + 1);

    // Melodic variation: first 2 hits play the stroke's exact root pitch;
    // subsequent hits walk a consonant pentatonic motif so a single stroke sings a calm melody!
    const PHRASE_MOTIF = [0, 0, 2, 4, 1, -1, 2, 0, -2, 3, 1, -1];
    const degreeOffset = PHRASE_MOTIF[prevCount % PHRASE_MOTIF.length];

    const ladder = SCALE_LADDERS[this.scale] || SCALE_LADDERS.yo;
    const maxIdx = Math.max(1, ladder.length - 1);
    const baseIdx = Math.min(maxIdx, Math.max(0, Math.round(rawPitchNorm * maxIdx)));
    // Keep evolved notes away from extreme shrill top degrees during long idle loops
    const upperBound = this._idleHitCount > 8 ? Math.max(4, maxIdx - 3) : maxIdx;
    const variedIdx = clamp(baseIdx + degreeOffset, 0, upperBound);
    const shapedPitchNorm = variedIdx / maxIdx;

    // Zen dynamic softening: full clarity on hits 1..5, then smoothly eases down to a warm 34% background murmur
    const idleExcess = Math.max(0, this._idleHitCount - 5);
    const zenAtten = 0.34 + 0.66 * Math.exp(-idleExcess / 13);
    // Tame piercing high-register amplitude slightly
    const registerTame = shapedPitchNorm > 0.72 ? 0.82 : 1.0;
    const shapedVelocity = clamp(rawVelocity * zenAtten * registerTame, 0.06, 1.0);

    return { pitchNorm: shapedPitchNorm, velocity: shapedVelocity };
  }

  /**
   * Routes physics engine collision/environment events to physical-modeling voices.
   */
  handlePhysicsEvent(ev) {
    if (!ev || typeof ev !== 'object') return;

    const rawVelocity = Number.isFinite(ev.velocity) ? clamp(ev.velocity, 0.05, 1) : 0.8;
    const rawPitchNorm = Number.isFinite(ev.pitchNorm) ? clamp(ev.pitchNorm, 0, 1) : 0.5;
    const pan = Number.isFinite(ev.pan) ? clamp(ev.pan, -1, 1) : 0;
    const harmonicIndex = Number.isFinite(ev.harmonicIndex) ? ev.harmonicIndex : 0;
    const progress = Number.isFinite(ev.progress) ? clamp(ev.progress, 0, 1) : 1;

    switch (ev.type) {
      case 'hit_bamboo': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playBamboo(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'hit_koto': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playKoto(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'enter_wind': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playWindSwell(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'sustain_wind': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity * 0.75);
        this.playWindSwell(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'hit_bell': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playBell(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'hit_taiko': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playTaiko(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'hit_biwa': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playBiwa(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'hit_chime': {
        const s = this._shapePhysicsMusicalHit(ev, rawPitchNorm, rawVelocity);
        this.playChime(s.pitchNorm, s.velocity, pan);
        break;
      }
      case 'hit_lantern':
        this.playLanternHit(harmonicIndex, progress, pan);
        break;
      case 'lantern_lit':
        this._playLanternLitBloom(harmonicIndex, pan);
        break;
      case 'hit_stone':
        this._idleNoiseCount = (this._idleNoiseCount || 0) + 1;
        // Skip repetitive dry-stone thuds during long thinking phases so misses never annoy
        if (this._idleNoiseCount <= 4 || this._idleNoiseCount % 3 === 0) {
          this.playStoneAbsorb(pan);
        }
        break;
      case 'portal_warp':
        this.playPortalWarp(rawPitchNorm, pan);
        break;
      case 'spawn':
        this._idleNoiseCount = (this._idleNoiseCount || 0) + 1;
        if (this._idleNoiseCount <= 6 || this._idleNoiseCount % 3 === 0) {
          this.playSpawn(pan);
        }
        break;
      case 'level_win':
        this.notifyUserInteraction();
        this.playLevelComplete();
        break;
      default:
        break;
    }
  }

  // ============================================================================
  // Interactive Calligraphy Brush Foley
  // ============================================================================

  /**
   * Begins continuous tactile horsehair-on-washi friction texture + tool-specific harmonic resonance.
   */
  startBrush(tool = 'bamboo') {
    this.notifyUserInteraction();
    if (this._brush) {
      this.endBrush();
    }
    if (!this._canScheduleAudio()) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this._pinkNoiseBuffer;
    noiseSrc.loop = true;

    const frictionFilter = ctx.createBiquadFilter();
    frictionFilter.type = 'bandpass';
    const baseCutoff =
      tool === 'chime' ? 2400 :
      tool === 'koto' ? 1650 :
      tool === 'wind' ? 1050 :
      tool === 'biwa' ? 620 :
      tool === 'taiko' ? 380 :
      920;
    frictionFilter.frequency.setValueAtTime(baseCutoff, now);
    frictionFilter.Q.setValueAtTime(tool === 'koto' || tool === 'chime' ? 2.6 : tool === 'wind' ? 1.8 : 1.05, now);

    // Subtle crisp paper-tooth shimmer layer so the brush reads clearly even on laptop/phone speakers
    const bristleFilter = ctx.createBiquadFilter();
    bristleFilter.type = 'highshelf';
    bristleFilter.frequency.setValueAtTime(2200, now);
    bristleFilter.gain.setValueAtTime(tool === 'wind' || tool === 'chime' ? 5.5 : tool === 'biwa' ? 1.5 : 4.0, now);

    const paperBody = ctx.createBiquadFilter();
    paperBody.type = 'lowpass';
    paperBody.frequency.setValueAtTime(
      tool === 'taiko' ? 1800 : tool === 'biwa' ? 2100 : tool === 'wind' || tool === 'chime' ? 4600 : 3600,
      now
    );

    const frictionGain = ctx.createGain();
    frictionGain.gain.setValueAtTime(0.0001, now);

    const panner = this._createPanner(ctx, 0);

    noiseSrc.connect(frictionFilter);
    frictionFilter.connect(bristleFilter);
    bristleFilter.connect(paperBody);
    paperBody.connect(frictionGain);
    frictionGain.connect(panner);
    panner.connect(this.instrumentBus);

    const revSend = ctx.createGain();
    revSend.gain.setValueAtTime(tool === 'koto' || tool === 'wind' || tool === 'chime' ? 0.34 : 0.18, now);
    panner.connect(revSend);
    revSend.connect(this.reverbSend);

    noiseSrc.start(now, Math.random() * 1.5);

    // Tool-specific tonal filament / breath / bronze / drum resonance while drawing (soft triangle/sine, zero sawtooth)
    const tensionOsc = ctx.createOscillator();
    tensionOsc.type = tool === 'koto' || tool === 'biwa' ? 'triangle' : 'sine';
    tensionOsc.frequency.setValueAtTime(tool === 'taiko' ? 88 : 293.66, now);

    const tensionFilter = ctx.createBiquadFilter();
    tensionFilter.type = 'lowpass';
    tensionFilter.frequency.setValueAtTime(
      tool === 'chime' ? 3200 : tool === 'koto' ? 1800 : tool === 'biwa' ? 680 : tool === 'taiko' ? 320 : 1100,
      now
    );

    const tensionGain = ctx.createGain();
    tensionGain.gain.setValueAtTime(0.0001, now);

    tensionOsc.connect(tensionFilter);
    tensionFilter.connect(tensionGain);
    tensionGain.connect(panner);
    tensionOsc.start(now);

    this._brush = {
      tool,
      noiseSrc,
      frictionFilter,
      bristleFilter,
      paperBody,
      frictionGain,
      panner,
      revSend,
      tensionOsc,
      tensionFilter,
      tensionGain,
      lastNoteName: null,
      lastStepTime: 0,
    };
  }

  /**
   * Delicate musical scale-step shimmer when a drawn stroke crosses into a new pitch note.
   */
  _playBrushPitchTick(tool, freq, speed, pan) {
    if (!this._canScheduleAudio()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = this._createPanner(ctx, pan);

    const isKoto = tool === 'koto';
    const isWind = tool === 'wind';
    const isBell = tool === 'bell';
    const isTaiko = tool === 'taiko';
    const isBiwa = tool === 'biwa';
    const isChime = tool === 'chime';

    osc.type = isKoto ? 'triangle' : 'sine';
    const targetFreq = isChime
      ? clamp(freq * 2.5, 480, 4200)
      : isTaiko
        ? clamp(58 + (freq / 1200) * 60, 52, 140)
        : isBiwa
          ? clamp(freq * 0.5, 95, 580)
          : clamp(isKoto || isWind ? freq * 2 : freq, 140, 3200);
    osc.frequency.setValueAtTime(targetFreq, now);
    if (isWind) {
      osc.frequency.exponentialRampToValueAtTime(clamp(targetFreq * 1.03, 140, 3400), now + 0.14);
    } else if (isTaiko) {
      osc.frequency.exponentialRampToValueAtTime(clamp(targetFreq * 0.78, 44, 120), now + 0.14);
    }

    const peak =
      (isChime ? 0.08 : isTaiko ? 0.14 : isBiwa ? 0.065 : isKoto ? 0.085 : isBell ? 0.095 : isWind ? 0.065 : 0.075) *
      (0.65 + speed * 0.45);
    const decay = isChime ? 0.34 : isBell ? 0.28 : isKoto || isBiwa ? 0.20 : isWind ? 0.22 : isTaiko ? 0.18 : 0.13;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    const revSend = ctx.createGain();
    revSend.gain.setValueAtTime(isChime || isWind || isBell ? 0.45 : 0.26, now);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.instrumentBus);
    panner.connect(revSend);
    revSend.connect(this.reverbSend);

    osc.start(now);
    osc.stop(now + decay + 0.02);
    osc.onended = () => {
      for (const n of [osc, gain, panner, revSend]) {
        try { n.disconnect(); } catch (_) {}
      }
    };
  }

  /**
   * Updates brush filter cutoff, pan, pitch resonance, speed-tracked gain, and musical pitch-step chimes.
   * Schedules an automatic Web Audio decay 70ms ahead so pausing the pointer mid-stroke fades silently!
   */
  updateBrush(speedNorm, xNorm = 0.5, pitchNorm = 0.5) {
    if (!this._brush || !this._initialized || !this.ctx) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const speed = clamp(Number.isFinite(speedNorm) ? speedNorm : 0, 0, 1);
    const pan = clamp(Number.isFinite(xNorm) ? xNorm * 2 - 1 : 0, -1, 1);
    const pNorm = clamp(Number.isFinite(pitchNorm) ? pitchNorm : 0.5, 0, 1);
    const b = this._brush;

    if (b.panner && b.panner.pan) {
      b.panner.pan.cancelScheduledValues(now);
      b.panner.pan.setTargetAtTime(pan, now, 0.02);
    }

    let cutoff;
    let targetGain;
    if (b.tool === 'koto') {
      cutoff = 1150 + speed * 2400 + pNorm * 650;
      targetGain = 0.045 + Math.pow(speed, 0.65) * 0.16;
    } else if (b.tool === 'biwa') {
      cutoff = 680 + speed * 1700 + pNorm * 420;
      targetGain = 0.05 + Math.pow(speed, 0.66) * 0.18;
    } else if (b.tool === 'chime') {
      cutoff = 1650 + speed * 2600 + pNorm * 900;
      targetGain = 0.045 + Math.pow(speed, 0.64) * 0.17;
    } else if (b.tool === 'wind') {
      cutoff = 760 + speed * 2800 + pNorm * 480;
      targetGain = 0.065 + Math.pow(speed, 0.62) * 0.28;
    } else if (b.tool === 'bell' || b.tool === 'taiko') {
      cutoff = (b.tool === 'taiko' ? 320 : 520) + speed * 1450 + pNorm * 300;
      targetGain = 0.045 + Math.pow(speed, 0.68) * 0.18;
    } else {
      // 'bamboo' / 'erase': clearly audible horsehair-on-washi bristle friction
      cutoff = 620 + speed * 2450 + pNorm * 420;
      targetGain = 0.065 + Math.pow(speed, 0.62) * 0.27;
    }

    if (speed < 0.012) {
      targetGain = 0.0001;
    }

    b.frictionFilter.frequency.cancelScheduledValues(now);
    b.frictionFilter.frequency.setTargetAtTime(cutoff, now, 0.02);

    b.frictionGain.gain.cancelScheduledValues(now);
    b.frictionGain.gain.setTargetAtTime(targetGain, now, 0.016);
    // Automatic pause decay on the C++ audio timeline if pointer stops moving
    b.frictionGain.gain.setTargetAtTime(0.0001, now + 0.07, 0.048);

    const { noteName, freq } = this.getPitchGlyph(pNorm);

    if (b.tensionOsc && b.tensionGain) {
      const oscFreq =
        b.tool === 'taiko'
          ? clamp(54 + pNorm * 54, 48, 120)
          : b.tool === 'biwa'
            ? clamp(freq * 0.5, 92, 520)
            : b.tool === 'chime'
              ? clamp(freq * 2, 520, 2600)
              : freq;
      b.tensionOsc.frequency.cancelScheduledValues(now);
      b.tensionOsc.frequency.setTargetAtTime(oscFreq, now, 0.025);

      const baseHum =
        b.tool === 'taiko' ? 0.075 :
        b.tool === 'koto' || b.tool === 'biwa' ? 0.042 :
        b.tool === 'bell' ? 0.055 :
        b.tool === 'chime' ? 0.032 :
        b.tool === 'wind' ? 0.028 :
        0.018;
      const humLevel = speed > 0.012 ? baseHum + speed * (b.tool === 'koto' || b.tool === 'taiko' ? 0.065 : 0.042) : 0.0001;
      b.tensionGain.gain.cancelScheduledValues(now);
      b.tensionGain.gain.setTargetAtTime(humLevel, now, 0.022);
      b.tensionGain.gain.setTargetAtTime(0.0001, now + 0.085, 0.055);
    }

    // Musical scale-step glissando chime whenever stroke length crosses into a new note
    if (noteName !== b.lastNoteName) {
      const elapsed = now - b.lastStepTime;
      if (b.lastNoteName !== null && elapsed >= 0.068 && speed > 0.02) {
        this._playBrushPitchTick(b.tool, freq, speed, pan);
        b.lastStepTime = now;
      }
      b.lastNoteName = noteName;
    }
  }

  /**
   * Smoothly releases and tears down the active calligraphy brush foley nodes.
   */
  endBrush() {
    const b = this._brush;
    this._brush = null;
    if (!b || !this.ctx) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    try {
      b.frictionGain.gain.cancelScheduledValues(now);
      b.frictionGain.gain.setTargetAtTime(0.0001, now, 0.018);
      if (b.tensionGain) {
        b.tensionGain.gain.cancelScheduledValues(now);
        b.tensionGain.gain.setTargetAtTime(0.0001, now, 0.018);
      }

      const stopAt = now + 0.09;
      b.noiseSrc.stop(stopAt);
      if (b.tensionOsc) {
        b.tensionOsc.stop(stopAt);
      }

      b.noiseSrc.onended = () => {
        for (const n of [
          b.noiseSrc,
          b.frictionFilter,
          b.bristleFilter,
          b.paperBody,
          b.frictionGain,
          b.panner,
          b.revSend,
          b.tensionOsc,
          b.tensionFilter,
          b.tensionGain,
        ]) {
          if (n) {
            try {
              n.disconnect();
            } catch {
              // Ignore
            }
          }
        }
      };
    } catch {
      // Ignore teardown errors
    }
  }

  // ============================================================================
  // UI Micro-Sounds
  // ============================================================================

  /**
   * Tactile Japanese material UI click sounds ('tap' | 'seal' | 'erase' | 'mode').
   */
  playUiClick(kind = 'tap') {
    if (!this._acquireVoice('', 0)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (kind === 'seal') {
      // Firm vermilion hanko stamp press on handmade washi + faint bronze ring
      const out = ctx.createGain();
      out.gain.setValueAtTime(1, now);

      const thump = ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(195, now);
      thump.frequency.exponentialRampToValueAtTime(76, now + 0.055);

      const thumpEnv = ctx.createGain();
      thumpEnv.gain.setValueAtTime(0.0001, now);
      thumpEnv.gain.linearRampToValueAtTime(0.19, now + 0.003);
      thumpEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

      thump.connect(thumpEnv);
      thumpEnv.connect(out);

      const ring = ctx.createOscillator();
      ring.type = 'sine';
      const { freq } = this.getPitchGlyph(0.58);
      ring.frequency.setValueAtTime(freq * 2, now);

      const ringEnv = ctx.createGain();
      ringEnv.gain.setValueAtTime(0.0001, now);
      ringEnv.gain.linearRampToValueAtTime(0.055, now + 0.004);
      ringEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      ring.connect(ringEnv);
      ringEnv.connect(out);

      const panner = this._routeVoice(out, 0, 0.9, 0.25, 0);
      thump.start(now);
      ring.start(now);
      thump.stop(now + 0.10);
      ring.stop(now + 0.30);

      this._bindVoiceCleanup(ring, [thump, thumpEnv, ring, ringEnv, out, panner]);
      return;
    }

    if (kind === 'erase') {
      // Soft water-rinse brush wipe
      const src = ctx.createBufferSource();
      src.buffer = this._pinkNoiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750, now);
      bp.frequency.exponentialRampToValueAtTime(460, now + 0.095);
      bp.Q.setValueAtTime(1.8, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.13, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);

      src.connect(bp);
      bp.connect(env);
      const panner = this._routeVoice(env, 0, 0.9, 0.18, 0);

      src.start(now, Math.random() * 1.0, 0.13);
      this._bindVoiceCleanup(src, [src, bp, env, panner]);
      return;
    }

    if (kind === 'mode') {
      // Two-note wooden hyōshigi / harmonic fifth micro-chime
      const out = ctx.createGain();
      out.gain.setValueAtTime(1, now);

      const f1 = this.getPitchGlyph(0.52).freq;
      const f2 = this.getPitchGlyph(0.72).freq;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(f1, now);

      const env1 = ctx.createGain();
      env1.gain.setValueAtTime(0.0001, now);
      env1.gain.linearRampToValueAtTime(0.10, now + 0.003);
      env1.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc1.connect(env1);
      env1.connect(out);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(f2, now + 0.042);

      const env2 = ctx.createGain();
      env2.gain.setValueAtTime(0.0001, now);
      env2.gain.setValueAtTime(0.0001, now + 0.042);
      env2.gain.linearRampToValueAtTime(0.11, now + 0.046);
      env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc2.connect(env2);
      env2.connect(out);

      const panner = this._routeVoice(out, 0, 0.88, 0.30, 0);
      osc1.start(now);
      osc2.start(now + 0.042);
      osc1.stop(now + 0.16);
      osc2.stop(now + 0.26);

      this._bindVoiceCleanup(osc2, [osc1, env1, osc2, env2, out, panner]);
      return;
    }

    // Default 'tap': crisp bamboo/lacquer tactile click
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.026);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    osc.connect(env);
    const panner = this._routeVoice(env, 0, 0.92, 0.14, 0);

    osc.start(now);
    osc.stop(now + 0.045);

    this._bindVoiceCleanup(osc, [osc, env, panner]);
  }

  /**
   * Subtle bamboo-silk micro-tick on UI button hover.
   */
  playUiHover() {
    if (!this._canScheduleAudio()) return;
    const nowMs = performance.now();
    if (nowMs - this._lastHoverTime < 45) return;
    if (!this._acquireVoice('', 0)) return;
    this._lastHoverTime = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.014);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.025, now + 0.0015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(env);
    const panner = this._routeVoice(env, 0, 0.95, 0.05, 0);

    osc.start(now);
    osc.stop(now + 0.024);

    this._bindVoiceCleanup(osc, [osc, env, panner]);
  }

  // ============================================================================
  // HUD Oscilloscope Time-Domain Waveform
  // ============================================================================

  /**
   * Populates time-domain waveform bytes (0..255, centered at 128 when idle/uninitialized/muted).
   */
  getWaveformData(targetUint8Array) {
    const out =
      targetUint8Array instanceof Uint8Array
        ? targetUint8Array
        : new Uint8Array(128);

    if (
      !this._initialized ||
      !this.analyser ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.muted ||
      this.masterVolume <= 0.0001
    ) {
      out.fill(128);
      return out;
    }

    this.analyser.getByteTimeDomainData(this._waveScratch);
    const srcLen = this._waveScratch.length; // 256
    const dstLen = out.length;

    if (dstLen <= srcLen) {
      // Sample evenly across the 256-sample window so the full wave period fits any HUD buffer size
      const step = srcLen / Math.max(1, dstLen);
      for (let i = 0; i < dstLen; i++) {
        out[i] = this._waveScratch[Math.min(srcLen - 1, Math.floor(i * step))];
      }
    } else {
      for (let i = 0; i < dstLen; i++) {
        const idx = Math.min(srcLen - 1, Math.floor((i * srcLen) / dstLen));
        out[i] = this._waveScratch[idx];
      }
    }

    return out;
  }

  // ============================================================================
  // Live Studio Lossless Stereo WAV Recorder
  // ============================================================================

  isRecording() {
    return Boolean(this._rec && this._rec.active);
  }

  getRecordingDuration() {
    if (!this._rec || !this._rec.active) return 0;
    return Math.max(0, (performance.now() - this._rec.startedAtMs) / 1000);
  }

  /**
   * Begins capturing the live master stereo mix into 16-bit PCM buffers (works 100% offline).
   */
  startRecording() {
    if (!this._initialized || !this.ctx || !this.analyser) return false;
    if (this._rec && this._rec.active) return true;

    const ctx = this.ctx;
    const processor = ctx.createScriptProcessor(4096, 2, 2);
    const silentSink = ctx.createGain();
    silentSink.gain.setValueAtTime(0.0, ctx.currentTime);

    const rec = {
      active: true,
      startedAtMs: performance.now(),
      sampleRate: ctx.sampleRate || 44100,
      leftChunks: [],
      rightChunks: [],
      totalFrames: 0,
      maxFrames: (ctx.sampleRate || 44100) * 180, // up to 3 minutes safe cap
      processor,
      silentSink,
    };

    processor.onaudioprocess = (ev) => {
      if (!rec.active) return;
      if (rec.totalFrames >= rec.maxFrames) return;
      const inBuf = ev.inputBuffer;
      const ch0 = inBuf.getChannelData(0);
      const ch1 = inBuf.numberOfChannels > 1 ? inBuf.getChannelData(1) : ch0;
      rec.leftChunks.push(new Float32Array(ch0));
      rec.rightChunks.push(new Float32Array(ch1));
      rec.totalFrames += ch0.length;
    };

    try {
      this.analyser.connect(processor);
      processor.connect(silentSink);
      silentSink.connect(ctx.destination);
      this._rec = rec;
      return true;
    } catch (_) {
      try { processor.disconnect(); } catch (_) {}
      try { silentSink.disconnect(); } catch (_) {}
      this._rec = null;
      return false;
    }
  }

  /**
   * Stops recording and returns { blob, url, durationSec, sampleRate } for instant playback & local .wav download.
   */
  stopRecording() {
    const rec = this._rec;
    this._rec = null;
    if (!rec) return null;

    rec.active = false;
    try {
      if (this.analyser) this.analyser.disconnect(rec.processor);
    } catch (_) {}
    try { rec.processor.disconnect(); } catch (_) {}
    try { rec.silentSink.disconnect(); } catch (_) {}
    rec.processor.onaudioprocess = null;

    if (rec.totalFrames <= 0) {
      return null;
    }

    const wavBuffer = this._encodeStereoWav(rec.leftChunks, rec.rightChunks, rec.totalFrames, rec.sampleRate);
    const blob = new Blob([wavBuffer], { type: 'audio/wav' });
    const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(blob) : '';
    const durationSec = rec.totalFrames / rec.sampleRate;
    return {
      blob,
      url,
      durationSec,
      sampleRate: rec.sampleRate,
    };
  }

  _encodeStereoWav(leftChunks, rightChunks, totalFrames, sampleRate) {
    const numChannels = 2;
    const bytesPerSample = 2;
    const dataByteLength = totalFrames * numChannels * bytesPerSample;
    const buffer = new ArrayBuffer(44 + dataByteLength);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataByteLength, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
    view.setUint16(32, numChannels * bytesPerSample, true);
    view.setUint16(34, 16, true); // 16-bit
    writeStr(36, 'data');
    view.setUint32(40, dataByteLength, true);

    // Gentle 15ms fade-in and 25ms fade-out so exported WAV files never click
    const fadeInFrames = Math.min(totalFrames, Math.floor(sampleRate * 0.015));
    const fadeOutFrames = Math.min(totalFrames, Math.floor(sampleRate * 0.025));

    let offset = 44;
    let frameIdx = 0;
    for (let c = 0; c < leftChunks.length; c++) {
      const lArr = leftChunks[c];
      const rArr = rightChunks[c];
      for (let i = 0; i < lArr.length; i++) {
        let env = 1.0;
        if (frameIdx < fadeInFrames) {
          env = frameIdx / Math.max(1, fadeInFrames);
        } else if (frameIdx > totalFrames - fadeOutFrames) {
          env = Math.max(0, (totalFrames - frameIdx) / Math.max(1, fadeOutFrames));
        }
        const l = clamp(lArr[i] * env, -1, 1);
        const r = clamp(rArr[i] * env, -1, 1);
        view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
        offset += 2;
        view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
        offset += 2;
        frameIdx++;
      }
    }

    return buffer;
  }
}
