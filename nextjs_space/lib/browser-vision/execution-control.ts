/** Pauses at action boundaries, never repeats an in-flight action. Resume always reinspects. */
export class ExecutionControl {
  private paused = false;
  private needsInspection = false;
  private wake: (() => void) | null = null;
  private note = '';
  private generation = 0;
  private active = 0;
  private idle = new Set<() => void>();
  constructor(private signal: AbortSignal, private inspect: () => Promise<void>) {}
  get isPaused() { return this.paused; }
  get version() { return this.generation; }
  pause() { this.generation++; this.paused = true; this.needsInspection = true; }
  /** A takeover is acknowledged only after the currently executing tool has settled. */
  enter() { this.signal.throwIfAborted(); this.active++; }
  leave() { this.active--; if (!this.active) { for (const resolve of this.idle) resolve(); this.idle.clear(); } }
  async whenIdle() {
    this.signal.throwIfAborted();
    if (!this.active) return;
    await new Promise<void>((resolve, reject) => {
      const done = () => { this.signal.removeEventListener('abort', abort); this.idle.delete(done); resolve(); };
      const abort = () => { this.idle.delete(done); reject(new Error('Stopped')); };
      this.idle.add(done); this.signal.addEventListener('abort', abort, { once: true });
    });
    this.signal.throwIfAborted();
  }
  /** `note` is handed to the model with the next skipped tool result. */
  resume(note = '') { this.note = note; this.paused = false; this.wake?.(); this.wake = null; }
  takeNote() { const n = this.note; this.note = ''; return n; }
  async boundary() {
    this.signal.throwIfAborted();
    if (!this.paused && !this.needsInspection) return false;
    while (this.paused || this.needsInspection) {
      if (this.paused) await new Promise<void>((resolve, reject) => {
        const cleanup = () => this.signal.removeEventListener('abort', abort);
        const abort = () => { cleanup(); this.wake = null; reject(new Error('Stopped')); };
        this.wake = () => { cleanup(); resolve(); };
        this.signal.addEventListener('abort', abort, { once: true });
      });
      this.signal.throwIfAborted();
      if (this.paused) continue;
      const generation = this.generation;
      await this.inspect();
      this.signal.throwIfAborted();
      if (generation === this.generation && !this.paused) this.needsInspection = false;
    }
    return true;
  }
}
