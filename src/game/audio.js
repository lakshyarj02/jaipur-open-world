// Procedural Web Audio Engine for Jaipur GP
// Synthesizes multi-harmonic supercar engine, gear shift crackle, tire drift screech,
// wind rush, nitro jet, countdown tones, checkpoint chimes, bump thud, and finish fanfare.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ready = false;

    this.engOsc1 = null;
    this.engOsc2 = null;
    this.engSub = null;
    this.engFilter = null;
    this.engGain = null;

    this.screechFilter = null;
    this.screechGain = null;

    this.windFilter = null;
    this.windGain = null;

    this.nitroFilter = null;
    this.nitroGain = null;
    this.lastGear = 1;
  }

  unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;
    this.master.connect(this.ctx.destination);

    // Engine synth (saw + triangle + sub)
    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 380;
    this.engFilter.Q.value = 2.4;

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0;

    this.engOsc1 = this.ctx.createOscillator();
    this.engOsc1.type = 'sawtooth';
    this.engOsc1.frequency.value = 62;

    this.engOsc2 = this.ctx.createOscillator();
    this.engOsc2.type = 'triangle';
    this.engOsc2.frequency.value = 124;

    this.engSub = this.ctx.createOscillator();
    this.engSub.type = 'sine';
    this.engSub.frequency.value = 31;

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;
    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.45;

    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(osc2Gain);
    osc2Gain.connect(this.engFilter);
    this.engSub.connect(subGain);
    subGain.connect(this.engFilter);

    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.master);

    this.engOsc1.start();
    this.engOsc2.start();
    this.engSub.start();

    // Shared looping noise buffer
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

    // Tire screech
    const screechSrc = this.ctx.createBufferSource();
    screechSrc.buffer = noiseBuf;
    screechSrc.loop = true;
    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1480;
    this.screechFilter.Q.value = 9.0;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    screechSrc.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.master);
    screechSrc.start();

    // Wind rush
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.7;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();

    // Nitro jet
    const nitroSrc = this.ctx.createBufferSource();
    nitroSrc.buffer = noiseBuf;
    nitroSrc.loop = true;
    this.nitroFilter = this.ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.value = 680;
    this.nitroFilter.Q.value = 1.6;
    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;
    nitroSrc.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.master);
    nitroSrc.start();

    this.ready = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  silenceContinuous() {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.engGain.gain.setTargetAtTime(0, t, 0.08);
    this.screechGain.gain.setTargetAtTime(0, t, 0.06);
    this.windGain.gain.setTargetAtTime(0, t, 0.08);
    this.nitroGain.gain.setTargetAtTime(0, t, 0.06);
  }

  update({ active, speedKmh, rpmNorm, gear, throttle, driftAmount, nitroActive }) {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (!active) {
      this.silenceContinuous();
      return;
    }

    const baseFreq = 52 + rpmNorm * 145 + gear * 12;
    this.engOsc1.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.engOsc2.frequency.setTargetAtTime(baseFreq * 1.995, t, 0.04);
    this.engSub.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(340 + rpmNorm * 1150 + (nitroActive ? 550 : 0), t, 0.05);
    const engVol = 0.09 + (throttle ? 0.14 : 0.04) + rpmNorm * 0.09;
    this.engGain.gain.setTargetAtTime(engVol, t, 0.05);

    if (gear > this.lastGear && speedKmh > 30) {
      this.playShiftPop();
    }
    this.lastGear = gear;

    const sAmt = Math.min(1, Math.max(0, driftAmount));
    this.screechGain.gain.setTargetAtTime(sAmt * 0.11, t, 0.04);
    this.screechFilter.frequency.setTargetAtTime(1250 + speedKmh * 2.5, t, 0.05);

    const windNorm = Math.min(1, speedKmh / 240);
    this.windGain.gain.setTargetAtTime(windNorm * 0.09, t, 0.08);
    this.windFilter.frequency.setTargetAtTime(280 + windNorm * 950, t, 0.08);

    this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.22 : 0, t, 0.05);
    this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 920 + windNorm * 420 : 400, t, 0.06);
  }

  playShiftPop() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playCountdown(go = false) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 440, t);
    if (go) osc.frequency.exponentialRampToValueAtTime(1174, t + 0.18);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (go ? 0.48 : 0.22));
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + (go ? 0.5 : 0.24));
  }

  playCheckpoint() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const st = t + i * 0.065;
      g.gain.setValueAtTime(0.12, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.28);
    });
  }

  playBump(intensity = 0.5) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.13);
    g.gain.setValueAtTime(Math.min(0.32, 0.12 + intensity * 0.2), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playFinish() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.1;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.18, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.65);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.68);
    });
  }
}
