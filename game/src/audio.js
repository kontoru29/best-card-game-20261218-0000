// Lantern Duel — Nine Tides: WebAudio harbour sounds, no audio files.
//
// Every cue is a few oscillators: a paper snap when a card lands, a low
// bell for the Keeper, a splash of noise for a clash, a little lantern
// arpeggio for combos and the win. The context is created lazily on the
// first user gesture (browser autoplay rules) and M mutes everything.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // One soft tone with a quick decay, the building block of every cue.
  tone(freq, { type = 'sine', start = 0, length = 0.18, gain = 0.22 } = {}) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  }

  // A short filtered noise burst: card paper, water, storm wind.
  noise({ start = 0, length = 0.12, gain = 0.12, freq = 1800 } = {}) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * length));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(this.master);
    source.start(t0);
  }

  click() {
    this.tone(660, { type: 'triangle', length: 0.07, gain: 0.12 });
  }

  select() {
    this.tone(520, { type: 'triangle', length: 0.09, gain: 0.14 });
    this.tone(780, { type: 'triangle', start: 0.05, length: 0.09, gain: 0.1 });
  }

  // A card snapping onto the wet wood of the table.
  playCard() {
    this.noise({ length: 0.09, gain: 0.16, freq: 2400 });
    this.tone(220, { type: 'triangle', length: 0.12, gain: 0.16 });
  }

  keeperCard() {
    this.noise({ length: 0.09, gain: 0.12, freq: 1400 });
    this.tone(147, { type: 'sine', length: 0.28, gain: 0.2 });
    this.tone(294, { type: 'sine', start: 0.02, length: 0.2, gain: 0.07 });
  }

  refused() {
    this.tone(160, { type: 'square', length: 0.11, gain: 0.06 });
    this.tone(140, { type: 'square', start: 0.09, length: 0.13, gain: 0.06 });
  }

  draw() {
    this.noise({ length: 0.14, gain: 0.08, freq: 3000 });
  }

  // Lane clash: a splash, then a thump pitched by how hard it hit.
  clash(damage) {
    this.noise({ length: 0.22, gain: 0.18, freq: 900 });
    const base = 180 - Math.min(90, damage * 12);
    this.tone(base, { type: 'sine', length: 0.3, gain: 0.28 });
    if (damage >= 4) this.tone(base / 2, { type: 'sine', start: 0.05, length: 0.4, gain: 0.22 });
  }

  tie() {
    this.tone(392, { type: 'sine', length: 0.2, gain: 0.12 });
    this.tone(392, { type: 'sine', start: 0.14, length: 0.24, gain: 0.1 });
  }

  combo() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) =>
      this.tone(freq, { type: 'triangle', start: i * 0.09, length: 0.28, gain: 0.16 }),
    );
  }

  special() {
    this.tone(880, { type: 'sine', length: 0.3, gain: 0.14 });
    this.tone(1319, { type: 'sine', start: 0.08, length: 0.34, gain: 0.1 });
  }

  storm() {
    this.noise({ length: 0.5, gain: 0.22, freq: 600 });
    this.tone(98, { type: 'sawtooth', length: 0.45, gain: 0.08 });
  }

  win() {
    const notes = [392, 523, 659, 784, 1047, 1319];
    notes.forEach((freq, i) =>
      this.tone(freq, { type: 'triangle', start: i * 0.13, length: 0.5, gain: 0.18 }),
    );
    this.noise({ start: 0.2, length: 0.6, gain: 0.05, freq: 4000 });
  }

  lose() {
    const notes = [392, 330, 262, 196];
    notes.forEach((freq, i) =>
      this.tone(freq, { type: 'sine', start: i * 0.2, length: 0.55, gain: 0.18 }),
    );
    this.noise({ length: 1.1, gain: 0.1, freq: 500 });
  }
}
