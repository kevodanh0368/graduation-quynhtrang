/**
 * Gentle porcelain music box synthesizer using Web Audio API.
 * Plays a warm, dreamy arpeggio inspired by classic graduation music boxes.
 */
class MusicBoxPlayer {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private step = 0;
  private playing = false;

  // Delicate C-major / A-minor nostalgic music box phrase
  private readonly melody: Array<{ note: number; bass?: number }> = [
    { note: 523.25, bass: 261.63 }, // C5 + C4
    { note: 659.25 }, // E5
    { note: 783.99 }, // G5
    { note: 659.25 }, // E5
    { note: 587.33, bass: 220.0 }, // D5 + A3
    { note: 698.46 }, // F5
    { note: 880.0 }, // A5
    { note: 783.99 }, // G5
    { note: 659.25, bass: 174.61 }, // E5 + F3
    { note: 783.99 }, // G5
    { note: 1046.5 }, // C6
    { note: 880.0 }, // A5
    { note: 783.99, bass: 196.0 }, // G5 + G3
    { note: 659.25 }, // E5
    { note: 587.33 }, // D5
    { note: 523.25 }, // C5
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    volume: number,
    duration: number,
    type: OscillatorType = 'sine'
  ) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Subtle bell-like shimmer at 2x harmonic
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(volume * 0.22, now + 0.012);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.5);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    gain.connect(ctx.destination);
    overtoneGain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration * 0.6);
  }

  private triggerStep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const item = this.melody[this.step % this.melody.length];
    this.playTone(ctx, item.note, 0.045, 0.95, 'sine');
    if (item.bass) {
      this.playTone(ctx, item.bass, 0.022, 1.4, 'sine');
    }
    this.step += 1;
  }

  start(): boolean {
    if (this.playing) return true;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.playing = true;
    this.triggerStep();
    this.timerId = window.setInterval(() => {
      this.triggerStep();
    }, 620);
    return true;
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.playing = false;
  }

  toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start();
  }

  isPlaying(): boolean {
    return this.playing;
  }
}

export const musicBox = new MusicBoxPlayer();
