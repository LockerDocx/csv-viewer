/**
 * RetroAudio: Procedural Sound Synthesizer via Web Audio API.
 * Zero external audio file dependencies.
 */
class RetroAudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ambientNode = null;
    this.ambientGain = null;
    this.footstepToggle = false;
    this.showerActive = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.startAmbient();
  }

  toggleMute() {
    this.enabled = !this.enabled;
    if (this.ambientGain) {
      this.ambientGain.gain.setValueAtTime(this.enabled ? 0.025 : 0, this.ctx ? this.ctx.currentTime : 0);
    }
    if (this.showerNodes) {
      this.showerNodes.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.showerNodes.gain.gain.setValueAtTime(this.enabled ? 0.055 : 0, this.ctx.currentTime);
    } else if (this.enabled && this.showerActive) {
      this.setShowerSound(true);
    }
    return this.enabled;
  }

  startAmbient() {
    if (!this.ctx || this.ambientNode) return;
    try {
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, this.ctx.currentTime);

      const humOsc = this.ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.setValueAtTime(120, this.ctx.currentTime); // 120Hz mains/fan hum

      const humGain = this.ctx.createGain();
      humGain.gain.setValueAtTime(0.015, this.ctx.currentTime);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(this.enabled ? 0.025 : 0, this.ctx.currentTime);

      whiteNoise.connect(filter);
      filter.connect(this.ambientGain);
      humOsc.connect(humGain);
      humGain.connect(this.ambientGain);
      this.ambientGain.connect(this.ctx.destination);

      whiteNoise.start();
      humOsc.start();
      this.ambientNode = whiteNoise;
    } catch (e) {
      console.warn('Ambient audio could not start:', e);
    }
  }

  playFootstep(isSprinting = false) {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      this.footstepToggle = !this.footstepToggle;
      const pitchBase = this.footstepToggle ? 75 : 85;
      const pitchMod = pitchBase + (Math.random() * 10 - 5);

      // Low thump
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitchMod, t);
      osc.frequency.exponentialRampToValueAtTime(35, t + 0.08);

      const vol = isSprinting ? 0.12 : 0.08;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);

      // Wood floor creak / friction tap
      const tapBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.04, this.ctx.sampleRate);
      const data = tapBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.012));
      }
      const tap = this.ctx.createBufferSource();
      tap.buffer = tapBuffer;
      const tapFilter = this.ctx.createBiquadFilter();
      tapFilter.type = 'bandpass';
      tapFilter.frequency.setValueAtTime(450 + Math.random() * 150, t);
      tapFilter.Q.setValueAtTime(3.0, t);

      const tapGain = this.ctx.createGain();
      tapGain.gain.setValueAtTime(vol * 0.7, t);
      tapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

      tap.connect(tapFilter);
      tapFilter.connect(tapGain);
      tapGain.connect(this.ctx.destination);
      tap.start(t);
    } catch (e) {}
  }

  playChairSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      // Mechanical chair spring / swivel creak
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.linearRampToValueAtTime(380, t + 0.15);
      osc.frequency.linearRampToValueAtTime(190, t + 0.35);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(18, t);
      modGain.gain.setValueAtTime(40, t);
      mod.connect(osc.frequency);

      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      mod.start(t);
      osc.start(t);
      mod.stop(t + 0.38);
      osc.stop(t + 0.38);
    } catch (e) {}
  }

  playPcBootSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;

      // 1. Degauss coil punch / thump
      const degaussOsc = this.ctx.createOscillator();
      const degaussGain = this.ctx.createGain();
      degaussOsc.type = 'sawtooth';
      degaussOsc.frequency.setValueAtTime(90, t);
      degaussOsc.frequency.exponentialRampToValueAtTime(30, t + 0.3);
      degaussGain.gain.setValueAtTime(0.18, t);
      degaussGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      degaussOsc.connect(degaussGain);
      degaussGain.connect(this.ctx.destination);
      degaussOsc.start(t);
      degaussOsc.stop(t + 0.35);

      // 2. High CRT flyback whine rising
      const whineOsc = this.ctx.createOscillator();
      const whineGain = this.ctx.createGain();
      whineOsc.type = 'sine';
      whineOsc.frequency.setValueAtTime(2000, t + 0.1);
      whineOsc.frequency.exponentialRampToValueAtTime(11000, t + 0.6);
      whineGain.gain.setValueAtTime(0.001, t + 0.1);
      whineGain.gain.linearRampToValueAtTime(0.04, t + 0.4);
      whineGain.gain.exponentialRampToValueAtTime(0.005, t + 0.8);

      whineOsc.connect(whineGain);
      whineGain.connect(this.ctx.destination);
      whineOsc.start(t + 0.1);
      whineOsc.stop(t + 0.8);

      // 3. Classic IBM PC POST Beep
      const beepOsc = this.ctx.createOscillator();
      const beepGain = this.ctx.createGain();
      beepOsc.type = 'square';
      beepOsc.frequency.setValueAtTime(880, t + 0.65);
      beepGain.gain.setValueAtTime(0.07, t + 0.65);
      beepGain.gain.setValueAtTime(0.07, t + 0.80);
      beepGain.gain.exponentialRampToValueAtTime(0.001, t + 0.84);

      beepOsc.connect(beepGain);
      beepGain.connect(this.ctx.destination);
      beepOsc.start(t + 0.65);
      beepOsc.stop(t + 0.84);
    } catch (e) {}
  }

  playPcOffSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(8000, t);
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.25);

      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    } catch (e) {}
  }

  // --------------------------------------------------- world simulation SFX

  /** Continuous filtered street noise; level is set every frame by WorldSimulator. */
  startStreetNoise() {
    if (!this.ctx || this.streetGain) return;
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(500, t);
      const rumble = this.ctx.createOscillator();
      rumble.type = 'sine';
      rumble.frequency.setValueAtTime(58, t);
      const rumbleGain = this.ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.35, t);
      rumble.connect(rumbleGain);
      rumbleGain.connect(lowpass);
      rumble.start();
      this.streetGain = this.ctx.createGain();
      this.streetGain.gain.setValueAtTime(0, t);
      source.connect(lowpass);
      lowpass.connect(this.streetGain);
      this.streetGain.connect(this.ctx.destination);
      source.start();
    } catch (e) {}
  }

  setStreetLevel(level) {
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    this.startStreetNoise();
    if (!this.streetGain) return;
    const target = this.enabled ? level : 0;
    this.streetGain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 0.4);
  }

  playFlushSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 2.2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.exp(-i / (this.ctx.sampleRate * 0.75));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(700, t);
      filter.frequency.linearRampToValueAtTime(1800, t + 0.9);
      filter.Q.setValueAtTime(0.8, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.linearRampToValueAtTime(0.001, t + 2.2);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(t);
    } catch (e) {}
  }

  /** Looping shower/water sound; call again with false to stop. */
  setShowerSound(active) {
    this.showerActive = active;
    // Stopping an existing loop must work even when sound has been muted.
    if (!this.ctx || (active && !this.enabled)) return;
    this.init();
    try {
      if (active && !this.showerNodes) {
        const t = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(900, t);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0, t);
        gain.gain.linearRampToValueAtTime(0.055, t + 0.8);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start(t);
        this.showerNodes = { source, gain };
      } else if (!active && this.showerNodes) {
        const { source, gain } = this.showerNodes;
        const t = this.ctx.currentTime;
        gain.gain.linearRampToValueAtTime(0, t + 0.6);
        setTimeout(() => { try { source.stop(); } catch (e) {} }, 700);
        this.showerNodes = null;
      }
    } catch (e) {}
  }

  playSizzleSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 1.6;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const crackle = Math.random() > 0.97 ? 3 : 1;
        data[i] = (Math.random() * 2 - 1) * crackle;
      }
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2400, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.linearRampToValueAtTime(0.02, t + 1.5);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(t);
    } catch (e) {}
  }

  playDingSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      for (const [freq, delay] of [[1320, 0], [1980, 0.04]]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + delay);
        gain.gain.setValueAtTime(0.09, t + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.9);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t + delay);
        osc.stop(t + delay + 0.9);
      }
    } catch (e) {}
  }

  playWaterFillSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 1.2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.min(1, i / (this.ctx.sampleRate * 0.3));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t);
      filter.Q.setValueAtTime(1.2, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(t);
    } catch (e) {}
  }

  /** Beso suave y caricaturesco en la mejilla (sin samples ni contenido explícito). */
  playKissSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      // Dos notas cortas y dulces, como un "muac" de dibujos animados.
      for (const [freq, start, duration, volume] of [[740, 0, 0.12, 0.055], [980, 0.13, 0.18, 0.05]]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + start);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + start + duration);
        gain.gain.setValueAtTime(0.001, t + start);
        gain.gain.linearRampToValueAtTime(volume, t + start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, t + start + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t + start);
        osc.stop(t + start + duration + 0.02);
      }
      // Aire muy suave para redondear el gesto.
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / bufferSize);
      }
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(0.7, t);
      const air = this.ctx.createGain();
      air.gain.setValueAtTime(0.025, t);
      source.connect(filter);
      filter.connect(air);
      air.connect(this.ctx.destination);
      source.start(t);
    } catch (e) {}
  }

  /** Acorde cálido para un abrazo o un cumplido. */
  playWarmGestureSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      for (const [freq, delay] of [[523.25, 0], [659.25, 0.04], [783.99, 0.08]]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + delay);
        gain.gain.setValueAtTime(0.001, t + delay);
        gain.gain.linearRampToValueAtTime(0.035, t + delay + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.85);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t + delay);
        osc.stop(t + delay + 0.9);
      }
    } catch (e) {}
  }

  playClickSound() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600, t);
      osc.frequency.exponentialRampToValueAtTime(150, t + 0.03);

      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.03);
    } catch (e) {}
  }
}

window.RetroAudio = new RetroAudioManager();
