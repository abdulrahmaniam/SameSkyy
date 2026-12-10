/**
 * Tiny Web Audio synth. No external audio files, no copyright headaches.
 * Music starts after the first user gesture (mobile browser rules).
 */

type OscType = OscillatorType;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private started = false;
  private _muted = false;

  get muted(): boolean {
    return this._muted;
  }

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }

    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this._muted ? 0 : 0.65;
      master.connect(ctx.destination);
      this.master = master;

      const musicBus = ctx.createGain();
      musicBus.gain.value = 0.22;
      musicBus.connect(master);
      this.musicBus = musicBus;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.6;
      sfxBus.connect(master);
      this.sfxBus = sfxBus;

      if (ctx.state === 'suspended') void ctx.resume();
      this.started = true;
      this.startMusic();
    } catch {
      // Audio is a nice-to-have. The game must work without it.
    }
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (!this.ctx || !this.master) return;
    const target = muted ? 0 : 0.65;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  toggleMuted(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscType = 'sine',
    volume = 0.15,
    slideTo?: number,
    delay = 0,
  ): void {
    if (!this.ctx || !this.sfxBus || this._muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private noise(duration: number, volume = 0.12, filterFreq = 900, delay = 0): void {
    if (!this.ctx || !this.sfxBus || this._muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  private pad(freq: number, start: number, duration: number, volume = 0.025): void {
    if (!this.ctx || !this.musicBus || this._muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 1.1);
    gain.gain.linearRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private pluck(freq: number, start: number, volume = 0.04): void {
    if (!this.ctx || !this.musicBus || this._muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(start);
    osc.stop(start + 1.2);
  }

  private startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    this.musicStep = 0;
    this.musicTimer = window.setInterval(() => this.musicTick(), 1000);
  }

  private musicTick(): void {
    if (!this.ctx || !this.musicBus || this._muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + 0.05;
    const chords: number[][] = [
      [220.0, 261.63, 329.63], // A minor
      [174.61, 220.0, 261.63], // F major
      [261.63, 329.63, 392.0], // C major
      [196.0, 246.94, 293.66], // G major
    ];
    const melody = [440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

    if (this.musicStep % 4 === 0) {
      const chord = chords[Math.floor(this.musicStep / 4) % chords.length];
      for (const note of chord) this.pad(note, now, 4.2, 0.02);
      this.pad(chord[0] / 4, now, 4.0, 0.035);
    }

    if (Math.random() < 0.7) {
      const note = melody[Math.floor(Math.random() * melody.length)];
      this.pluck(note, now + Math.random() * 0.4, 0.025);
    }

    this.musicStep += 1;
  }

  jump(): void {
    this.tone(380, 0.09, 'square', 0.075, 620);
  }

  land(): void {
    this.noise(0.06, 0.07, 420);
  }

  death(): void {
    this.tone(190, 0.38, 'sawtooth', 0.12, 55);
    this.noise(0.22, 0.12, 700);
  }

  star(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((note, i) => this.tone(note, 0.28, 'triangle', 0.085, undefined, i * 0.075));
  }

  click(): void {
    this.tone(760, 0.035, 'square', 0.045, 920);
  }

  select(): void {
    this.tone(520, 0.06, 'triangle', 0.06, 680);
  }

  trap(): void {
    this.tone(110, 0.12, 'square', 0.1, 70);
    this.noise(0.08, 0.08, 500);
  }

  win(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((note, i) => this.tone(note, 0.55, 'triangle', 0.09, undefined, i * 0.1));
  }

  fakeWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((note, i) => this.tone(note, 0.3, 'square', 0.07, undefined, i * 0.11));
    this.noise(0.35, 0.1, 1800, 0.5);
  }

  glitch(): void {
    this.noise(0.18, 0.13, 2400);
    this.tone(90, 0.18, 'sawtooth', 0.08, 40);
  }

  chime(): void {
    this.tone(880, 0.5, 'sine', 0.08, 1320);
    this.tone(660, 0.7, 'sine', 0.05, 990, 0.1);
  }

  mercy(): void {
    const notes = [440, 392, 329.63, 261.63];
    notes.forEach((note, i) => this.tone(note, 0.35, 'triangle', 0.06, undefined, i * 0.09));
  }

  swoosh(): void {
    this.noise(0.2, 0.06, 1200);
  }

  isStarted(): boolean {
    return this.started;
  }
}
