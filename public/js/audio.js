// Web Audio API 1981 Arcade Synthesizer for Donkey Kong HD

export class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.35;
    this.master = null;
    this.marchStep = 0;
    this.marchTimer = 0;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.01);
    }
  }

  playTone(freqStart, freqEnd, duration, type = 'square', gainVal = 0.18, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, gainVal = 0.18, filterFreq = 800, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + delay;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  updateBackgroundPulse(dt, isPlaying, hasHammer) {
    if (!isPlaying || hasHammer || this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.marchTimer -= dt;
    if (this.marchTimer <= 0) {
      this.marchTimer = 0.42;
      const notes = [146.83, 130.81, 123.47, 130.81];
      const f = notes[this.marchStep % notes.length];
      this.marchStep += 1;
      this.playTone(f, f * 0.96, 0.09, 'triangle', 0.11);
    }
  }

  handleEvents(events) {
    if (!events || events.length === 0) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'intro_start':
          this.playIntroJingle();
          break;
        case 'how_high':
          this.playHowHighJingle();
          break;
        case 'walk_step':
          this.playTone(190, 140, 0.032, 'triangle', 0.07);
          break;
        case 'climb_step':
          this.playTone(260, 320, 0.038, 'square', 0.06);
          break;
        case 'jump':
          this.playTone(240, 660, 0.18, 'square', 0.14);
          break;
        case 'land':
          this.playTone(150, 95, 0.045, 'triangle', 0.08);
          break;
        case 'jump_score':
          this.playTone(587, 880, 0.09, 'square', 0.14);
          this.playTone(880, 1175, 0.12, 'square', 0.14, 0.07);
          break;
        case 'barrel_throw':
          this.playTone(110, 82, 0.09, 'sawtooth', 0.10);
          break;
        case 'oil_ignite':
          this.playNoise(0.28, 0.22, 650);
          this.playTone(180, 420, 0.22, 'sawtooth', 0.12);
          break;
        case 'hammer_pickup':
          this.playTone(392, 523, 0.08, 'square', 0.15);
          this.playTone(523, 659, 0.08, 'square', 0.15, 0.08);
          this.playTone(659, 784, 0.12, 'square', 0.15, 0.16);
          break;
        case 'hammer_beat': {
          const seq = [330, 392, 440, 392, 523, 440, 392, 330];
          const idx = Math.floor((Date.now() / 160) % seq.length);
          const f = seq[idx] * (ev.urgent ? 1.15 : 1);
          this.playTone(f, f * 0.98, 0.11, 'square', 0.11);
          break;
        }
        case 'smash':
          this.playNoise(0.14, 0.22, 900);
          this.playTone(440, 140, 0.14, 'sawtooth', 0.16);
          break;
        case 'item_pickup':
          this.playTone(523, 659, 0.07, 'square', 0.15);
          this.playTone(659, 784, 0.07, 'square', 0.15, 0.07);
          this.playTone(1046, 1046, 0.16, 'square', 0.16, 0.14);
          break;
        case 'rivet_pop':
          this.playTone(440, 880, 0.08, 'triangle', 0.16);
          this.playNoise(0.06, 0.12, 1400, 0.02);
          break;
        case 'spring_bounce':
          this.playTone(220, 460, 0.09, 'triangle', 0.07);
          break;
        case 'extra_life':
          [523, 659, 784, 1046, 784, 1046].forEach((n, i) => {
            this.playTone(n, n, 0.09, 'square', 0.16, i * 0.08);
          });
          break;
        case 'player_death':
          this.playDeathJingle();
          break;
        case 'stage_clear':
          this.playStageClearJingle();
          break;
        case 'finale_win':
          this.playFinaleJingle();
          break;
        default:
          break;
      }
    }
  }

  playIntroJingle() {
    const notes = [130.8, 130.8, 146.8, 164.8, 196, 164.8, 146.8, 130.8];
    notes.forEach((f, i) => {
      this.playTone(f, f * 0.98, 0.16, 'sawtooth', 0.14, i * 0.2);
    });
  }

  playHowHighJingle() {
    const notes = [261.6, 329.6, 392.0, 523.2];
    notes.forEach((f, i) => {
      this.playTone(f, f, 0.12, 'square', 0.13, i * 0.11);
    });
  }

  playDeathJingle() {
    const notes = [523, 494, 466, 440, 392, 349, 311, 261];
    notes.forEach((f, i) => {
      this.playTone(f, f * 0.92, 0.11, 'sawtooth', 0.16, i * 0.09);
    });
    this.playTone(140, 90, 0.35, 'triangle', 0.18, 0.8);
  }

  playStageClearJingle() {
    const notes = [392, 440, 494, 523, 587, 659, 784];
    notes.forEach((f, i) => {
      this.playTone(f, f, 0.11, 'square', 0.14, i * 0.09);
    });
  }

  playFinaleJingle() {
    this.playNoise(0.45, 0.22, 420);
    const notes = [523, 659, 784, 1046, 988, 1046, 1318];
    notes.forEach((f, i) => {
      this.playTone(f, f, 0.16, 'square', 0.16, 0.4 + i * 0.13);
    });
  }
}
