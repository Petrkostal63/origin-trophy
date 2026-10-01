/** Local synthesis only: no audio downloads, telemetry or persisted sound data. */
export type InterfaceTone = "glass" | "metal";
export class InterfaceAudio {
  private context: AudioContext | null = null;
  private enabled = false;
  private disposed = false;
  private generation = 0;
  private lastPlayed = -Infinity;
  private note = 0;
  private readonly voices = new Map<OscillatorNode, GainNode>();
  private silenceVoices() {
    for (const [oscillator,gain] of this.voices) {
      oscillator.onended=null;
      try { oscillator.stop(); } catch { /* An ended voice is already silent. */ }
      oscillator.disconnect(); gain.disconnect();
    }
    this.voices.clear();
  }
  private readonly createContext: () => AudioContext;
  constructor(createContext: () => AudioContext) { this.createContext = createContext; }
  /** Call only from a trusted user gesture, never from mount or hover. */
  async enable(): Promise<boolean> {
    if (this.disposed) return false;
    const generation = ++this.generation;
    this.enabled = true;
    try {
      this.context ??= this.createContext();
      if (this.context.state !== "running") await this.context.resume();
      return this.enabled && generation === this.generation && this.context.state === "running";
    } catch {
      if (generation === this.generation) this.enabled = false;
      return false;
    }
  }
  disable() {
    this.enabled = false;
    this.generation++;
    this.silenceVoices();
    if (this.context && this.context.state !== "closed") void this.context.suspend().catch(() => {});
  }
  play(tone: InterfaceTone, now: number, visible = true): boolean {
    const ctx = this.context;
    if (!this.enabled || !ctx || ctx.state !== "running" || !visible || now - this.lastPlayed < 180) return false;
    this.lastPlayed = now;
    // Plucked harmonics in C major, staggered like a small harp. A quiet delayed
    // repeat supplies room depth without samples, network requests or a reverb tail.
    const notes = tone === "glass" ? [[523.251,659.255,783.991,1046.502][this.note++ % 4]] : [261.626,391.995,523.251];
    notes.forEach((note, index) => {
      [1,2,3,4].forEach(harmonic => {
        [0,1].forEach(echo => {
          const oscillator = ctx.createOscillator(), gain = ctx.createGain();
          const start = ctx.currentTime + index * .055 + echo * .12;
          const length = .58 / Math.sqrt(harmonic);
          oscillator.type = "sine";
          oscillator.frequency.setValueAtTime(note * harmonic, start);
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(.014 / Math.pow(harmonic, 1.8) * (echo ? .14 : 1), start + .005);
          gain.gain.exponentialRampToValueAtTime(.00001, start + length);
          oscillator.connect(gain); gain.connect(ctx.destination);
          this.voices.set(oscillator,gain);
          oscillator.onended = () => {
            if(this.voices.delete(oscillator)){oscillator.disconnect();gain.disconnect();}
          };
          oscillator.start(start); oscillator.stop(start + length + .015);
        });
      });
    });
    return true;
  }
  dispose() {
    this.enabled = false;
    this.disposed = true;
    this.generation++;
    this.silenceVoices();
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => {});
  }
}
