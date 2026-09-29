/** Local synthesis only: no audio downloads, telemetry or persisted sound data. */
export type InterfaceTone = "glass" | "metal";
export class InterfaceAudio {
  private context: AudioContext | null = null;
  private enabled = false;
  private disposed = false;
  private generation = 0;
  private lastPlayed = -Infinity;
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
    if (this.context && this.context.state !== "closed") void this.context.suspend().catch(() => {});
  }
  play(tone: InterfaceTone, now: number, visible = true): boolean {
    const ctx = this.context;
    if (!this.enabled || !ctx || ctx.state !== "running" || !visible || now - this.lastPlayed < 180) return false;
    this.lastPlayed = now;
    const frequencies = tone === "glass" ? [1046.5, 1569.75, 2490] : [220, 443, 682];
    const length = tone === "glass" ? .26 : .14;
    frequencies.forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * .995, ctx.currentTime + length);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(.018 / (index + 1), ctx.currentTime + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + length);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start();
      oscillator.stop(ctx.currentTime + length + .02);
    });
    return true;
  }
  dispose() {
    this.enabled = false;
    this.disposed = true;
    this.generation++;
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => {});
  }
}

