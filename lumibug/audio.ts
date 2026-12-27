// Every sound is made here with the Web Audio API; there are no files to load.

type Wave = OscillatorType;

// The tune that plays along, and the notes sparks pluck: both minor pentatonic,
// so whatever sounds together fits
const TUNE = [220, 0, 330, 262, 0, 392, 330, 0, 196, 0, 294, 262, 0, 330, 294, 0];
const PLUCKS = [523, 587, 659, 784, 880, 784, 659, 587];

export class LumibugAudio {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private plucks = 0;
  private step = 0;
  private nextNote = 0;

  constructor(private muted: boolean) {}

  /** Must be called from a click or key press, or browsers stay silent. */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 1;
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.out) this.out.gain.value = muted ? 0 : 1;
  }

  spark(): void {
    const note = PLUCKS[this.plucks++ % PLUCKS.length];
    this.slide(note, note, 0.12, 0.05, "sine");
  }

  flower(): void {
    this.tune([330, 440, 523, 659, 880], 0.05, 0.06, "triangle");
  }

  catchBat(): void {
    this.slide(300, 1200, 0.3, 0.06, "triangle");
  }

  eatFruit(): void {
    this.tune([660, 880, 1320], 0.07, 0.07, "triangle");
  }

  extraLife(): void {
    this.tune([784, 988, 1175, 1568, 1175, 1568], 0.09, 0.07, "triangle");
  }

  start(): void {
    this.tune([392, 523, 659, 784, 659, 784, 1047], 0.13, 0.06, "square");
  }

  cleared(): void {
    this.tune([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.06, "square");
  }

  died(): void {
    this.tune([440, 392, 330, 262, 220, 165], 0.17, 0.08, "triangle");
  }

  /** Call every frame while playing; keeps the tune going a little ahead. */
  playTune(urgent: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.nextNote < now) this.nextNote = now;
    while (this.nextNote < now + 0.1) {
      const note = TUNE[this.step++ % TUNE.length] * (urgent ? 1.5 : 1);
      if (note) this.slide(note, note, 0.3, 0.022, "triangle", this.nextNote - now);
      this.nextNote += urgent ? 0.13 : 0.22;
    }
  }

  private tune(notes: number[], length: number, volume: number, wave: Wave): void {
    notes.forEach((note, i) =>
      this.slide(note, note, length * 1.4, volume, wave, i * length),
    );
  }

  private slide(
    from: number,
    to: number,
    length: number,
    volume: number,
    wave: Wave,
    delay = 0,
  ): void {
    if (!this.ctx || !this.out) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + length);
    osc.connect(gain).connect(this.out);
    osc.start(start);
    osc.stop(start + length);
  }
}
