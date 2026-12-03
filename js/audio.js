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
    this.streetGain = null;
    this.showerNode = null;
    this.footstepToggle = false;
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

  // Street ambience: traffic rumble whose loudness depends on the window.
  ensureStreet() {
    if (!this.ctx || this.streetGain) return;
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.03 * white) / 1.03; // brown-ish noise
        data[i] = last * 3 + (Math.random() * 2 - 1) * 0.15;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320;
      filter.Q.value = 0.7;
      this.streetGain = this.ctx.createGain();
      this.streetGain.gain.value = 0;
      src.connect(filter);
      filter.connect(this.streetGain);
      this.streetGain.connect(this.ctx.destination);
      src.start(t);
    } catch (e) {}
  }

  setStreetLevel(level) {
    this.ensureStreet();
    if (this.streetGain && this.ctx) {
      this.streetGain.gain.setTargetAtTime(this.enabled ? level * 0.16 : 0, this.ctx.currentTime, 0.4);
    }
  }

  startShowerNoise() {
    if (!this.enabled || !this.ctx || this.showerNode) return;
    this.init();
    try {
      const bufferSize = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 900;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.05;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.showerNode = { src, gain };
    } catch (e) {}
  }

  stopShowerNoise() {
    if (this.showerNode) {
      try { this.showerNode.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); this.showerNode.src.stop(this.ctx.currentTime + 0.6); } catch (e) {}
      this.showerNode = null;
    }
  }

  playFlush() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 2.2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const swell = Math.min(1, i / (this.ctx.sampleRate * 0.3)) * Math.exp(-i / (this.ctx.sampleRate * 0.8));
        data[i] = (Math.random() * 2 - 1) * swell;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.frequency.exponentialRampToValueAtTime(500, t + 1.6);
      const gain = this.ctx.createGain();
      gain.gain.value = 0.14;
      src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      src.start(t);
    } catch (e) {}
  }

  playSizzle() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 1.4;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.4 ? 1 : 0.3) * Math.exp(-i / (this.ctx.sampleRate * 0.9));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2600;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.07;
      src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      src.start(t);
    } catch (e) {}
  }

  playEat() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180 + Math.random() * 120, t + i * 0.18);
        gain.gain.setValueAtTime(0.05, t + i * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.18 + 0.12);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(t + i * 0.18); osc.stop(t + i * 0.18 + 0.12);
      }
    } catch (e) {}
  }

  playWater() {
    if (!this.enabled || !this.ctx) return;
    this.init();
    try {
      const t = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 1.2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.5));
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.08;
      src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      src.start(t);
    } catch (e) {}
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
