/** Session-local idle detection. It never resumes explicit Pause, questions, or stopped tasks. */
export const HUMAN_IDLE_RESUME_MS = 15_000;
type Clock = { set: (fn: () => void, ms: number) => unknown; clear: (timer: unknown) => void };
const clock: Clock = { set: (fn, ms) => setTimeout(fn, ms), clear: timer => clearTimeout(timer as ReturnType<typeof setTimeout>) };
export class HumanIdleResume {
  private armed = false;
  private visible = true;
  private held = new Set<string>();
  private timer: unknown;
  constructor(private resume: () => void, private scheduler: Clock = clock) {}
  private clear() { if (this.timer !== undefined) this.scheduler.clear(this.timer); this.timer = undefined; }
  private schedule() {
    this.clear();
    if (!this.armed || !this.visible || this.held.size) return;
    this.timer = this.scheduler.set(() => {
      this.timer = undefined;
      if (!this.armed || !this.visible || this.held.size) return;
      this.armed = false;
      this.resume();
    }, HUMAN_IDLE_RESUME_MS);
  }
  arm() { this.armed = true; this.schedule(); }
  touch() { this.schedule(); }
  hold(id: string) { this.held.add(id); this.schedule(); }
  release(id: string) { if (this.held.delete(id)) this.schedule(); }
  setVisible(visible: boolean) {
    this.visible = visible;
    // Releases can be lost while the tab is unfocused. Returning starts a full quiet interval.
    if (!visible) this.held.clear();
    this.schedule();
  }
  disarm() { this.armed = false; this.clear(); this.held.clear(); }
}
