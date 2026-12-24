// Pure character animation controller: layered, priority-aware, deterministic
// given an injected RNG. Layers (lowest to highest):
//   1. mood posture  — truthful status pose (ready/thinking/working/…)
//   2. idle          — breathing, blinking, gaze wander, tilt, posture shifts, yawns, quirks
//   3. attention     — cursor gaze / hold anticipation
//   4. reactions     — one-shot clips (tap, jump, landing, celebration, sigh, speak, glance)
// Base targets are blended through critically damped springs; reactions are
// additive keyframe clips so anticipation, overshoot and follow-through overlap
// the underlying motion instead of snapping it.
import { clampPose, clonePose, ease, NEUTRAL_POSE, POSE_CHANNELS, springStep, track, ZERO_POSE, type Pose } from './pose';
import type { CharacterProfile } from './profiles';

export type Mood = 'ready' | 'thinking' | 'working' | 'waiting' | 'paused' | 'completed' | 'failed' | 'stopped' | 'standby' | 'unavailable';
export type Reaction = 'tap' | 'hold-start' | 'hold-cancel' | 'hold-fire' | 'join' | 'glance' | 'speak' | 'celebrate' | 'sigh' | 'wave' | 'yawn';
export type ReactionOptions = { toward?: { x: number; y: number }; delay?: number };
type Lane = 'body' | 'head' | 'face';
type Clip = { name: Reaction | 'blink' | 'quirk'; lane: Lane; priority: number; t: number; delay: number; duration: number; sample: (u: number) => Partial<Pose> };

const OMEGA: Record<keyof Pose, number> = { squash: 16, lift: 14, lean: 7, headTilt: 6.5, headYaw: 7, headPitch: 7, gazeX: 13, gazeY: 13, eyeL: 24, eyeR: 24, browL: 9, browR: 9, smile: 5.5, mouthOpen: 11, armL: 7.5, armR: 7.5, breath: 6, blush: 3 };
const PRIORITY: Record<Clip['name'], number> = { 'hold-fire': 4, celebrate: 4, join: 3, tap: 3, sigh: 3, yawn: 2, speak: 2, wave: 2, glance: 1, quirk: 1, blink: 0, 'hold-start': 0, 'hold-cancel': 0 };

export class CharacterController {
  readonly profile: CharacterProfile;
  private rng: () => number;
  private time = 0;
  private mood: Mood = 'ready';
  private moodAge = 0;
  private cur: Pose = clonePose(NEUTRAL_POSE);
  private vel: Pose = clonePose(ZERO_POSE);
  private clips: Clip[] = [];
  private pointer: { x: number; y: number; strength: number } | null = null;
  private hold: number | null = null;
  private reduced = false;
  private quiet = false;
  private idle = { blinkAt: 0, gazeAt: 0, gaze: { x: 0, y: 0 }, shiftAt: 0, shift: { lean: 0, squash: 0 }, yawnAt: 0, quirkAt: 0, seed: 0 };
  private celebrations = 0;
  private lastReaction: Reaction | null = null;

  constructor(profile: CharacterProfile, rng: () => number = Math.random) {
    this.profile = profile;
    this.rng = rng;
    this.idle.seed = this.rng() * 100;
    const p = profile.personality;
    this.cur.smile = p.smile; this.cur.browL = this.cur.browR = p.brow; this.cur.eyeL = this.cur.eyeR = p.eyesOpen;
    this.scheduleIdle(0);
  }

  /* ── inputs ── */
  get currentMood() { return this.mood; }
  get celebrationCount() { return this.celebrations; }
  get activeClips() { return this.clips.map(c => c.name); }
  get last() { return this.lastReaction; }
  setReducedMotion(on: boolean) { this.reduced = on; if (on) this.clips = []; }
  setQuiet(on: boolean) { this.quiet = on; if (on) this.clips = this.clips.filter(c => c.lane !== 'face' || c.name === 'blink'); }
  setPointer(pointer: { x: number; y: number; strength: number } | null) { this.pointer = pointer && pointer.strength > 0 ? pointer : null; }
  setHold(progress: number | null) { this.hold = progress === null ? null : Math.min(1, Math.max(0, progress)); }

  /** Mood changes are driven by real status; a celebration only fires on a genuine working→completed transition. */
  setMood(next: Mood) {
    if (next === this.mood) return;
    const previous = this.mood;
    this.mood = next; this.moodAge = 0;
    if (next === 'completed' && (previous === 'working' || previous === 'thinking')) this.react('celebrate');
    else if (next === 'failed' && previous !== 'failed') this.react('sigh');
    else if (next === 'waiting' && (previous === 'working' || previous === 'thinking')) this.react('wave', { delay: 0.25 });
  }

  react(reaction: Reaction, options: ReactionOptions = {}) {
    this.lastReaction = reaction;
    if (reaction === 'hold-start') { this.setHold(0); return; }
    if (reaction === 'hold-cancel') { this.setHold(null); return; }
    if (this.reduced) { if (reaction === 'hold-fire') this.setHold(null); return; }
    if (this.quiet && (reaction === 'glance' || reaction === 'speak' || reaction === 'wave' || reaction === 'yawn')) return;
    if (reaction === 'hold-fire') this.setHold(null);
    const clip = this.buildClip(reaction, options);
    if (clip) this.push(clip);
  }

  /* ── simulation ── */
  update(dtRaw: number): Pose {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    this.time += dt; this.moodAge += dt;
    const target = this.moodPose();
    if (!this.reduced && !this.quiet) this.applyIdle(target, dt);
    else if (!this.reduced) this.applyBreath(target);
    this.applyAttention(target);
    if (this.reduced) {
      // Static expressions only: settle instantly, no clips.
      this.cur = clampPose(target); this.vel = clonePose(ZERO_POSE);
      return clonePose(this.cur);
    }
    for (const key of POSE_CHANNELS) {
      const [x, v] = springStep(this.cur[key], this.vel[key], target[key], OMEGA[key], dt);
      this.cur[key] = x; this.vel[key] = v;
    }
    const out = clonePose(this.cur);
    for (const clip of this.clips) {
      if (clip.delay > 0) { clip.delay -= dt; continue; }
      clip.t += dt;
      const u = Math.min(1, clip.t / clip.duration);
      const add = clip.sample(u);
      for (const key in add) out[key as keyof Pose] += add[key as keyof Pose]!;
    }
    this.clips = this.clips.filter(c => c.delay > 0 || c.t < c.duration);
    return clampPose(out);
  }

  /* ── layer 1: mood posture ── */
  private moodPose(): Pose {
    const p = this.profile.personality;
    const t: Pose = { ...NEUTRAL_POSE, smile: p.smile, browL: p.brow, browR: p.brow, eyeL: p.eyesOpen, eyeR: p.eyesOpen };
    switch (this.mood) {
      case 'thinking': Object.assign(t, { gazeX: 0.35, gazeY: 0.55, headTilt: 0.12, headYaw: -0.08, browL: p.brow + 0.3, browR: p.brow - 0.1, smile: Math.min(p.smile, 0.12), mouthOpen: 0.04 }); break;
      case 'working': Object.assign(t, { headPitch: 0.14, gazeY: -0.4, gazeX: 0.1, browL: p.brow - 0.18, browR: p.brow - 0.18, smile: Math.min(p.smile, 0.25), armR: 0.35, armL: 0.12, eyeL: p.eyesOpen * 0.92, eyeR: p.eyesOpen * 0.92 }); break;
      case 'waiting': Object.assign(t, { browL: p.brow + 0.6, browR: p.brow + 0.6, eyeL: 1, eyeR: 1, smile: 0.2, mouthOpen: 0.1, headTilt: 0.18, headPitch: -0.04 }); break;
      case 'paused': Object.assign(t, { eyeL: p.eyesOpen * 0.6, eyeR: p.eyesOpen * 0.6, smile: 0.15, headPitch: 0.06, browL: p.brow, browR: p.brow }); break;
      case 'completed': Object.assign(t, { smile: 0.95, browL: p.brow + 0.3, browR: p.brow + 0.3, eyeL: p.eyesOpen * 0.88, eyeR: p.eyesOpen * 0.88, blush: 0.5 }); break;
      case 'failed': Object.assign(t, { headPitch: 0.3, smile: -0.5, browL: 0.45, browR: 0.45, eyeL: p.eyesOpen * 0.8, eyeR: p.eyesOpen * 0.8, armL: -0.1, armR: -0.1, gazeY: -0.3 }); break;
      case 'stopped': Object.assign(t, { smile: 0.1, eyeL: p.eyesOpen * 0.9, eyeR: p.eyesOpen * 0.9 }); break;
      case 'standby': Object.assign(t, { eyeL: 0.22, eyeR: 0.22, smile: 0.3, headTilt: -0.15, headPitch: 0.12, armL: 0.55, armR: 0.55, browL: 0.05, browR: 0.05 }); break;
      case 'unavailable': Object.assign(t, { gazeX: -0.25, gazeY: -0.15, smile: 0.35, headYaw: -0.08, eyeL: 0.88, eyeR: 0.88 }); break;
    }
    if (this.mood === 'standby' && this.profile.personality.quirk !== 'doze') Object.assign(t, { armL: 0, armR: 0 });
    return t;
  }

  /* ── layer 2: idle ── */
  private between([a, b]: [number, number]) { return a + (b - a) * this.rng(); }
  private scheduleIdle(now: number) {
    const p = this.profile.personality;
    this.idle.blinkAt = now + this.between(p.blinkEvery);
    this.idle.gazeAt = now + this.between([1.5, 4]) / Math.max(0.2, p.curiosity);
    this.idle.shiftAt = now + this.between(p.shiftEvery);
    this.idle.yawnAt = p.yawnEvery ? now + this.between(p.yawnEvery) : Infinity;
    this.idle.quirkAt = now + this.between(p.quirkEvery);
  }
  private applyBreath(target: Pose) {
    const p = this.profile.personality;
    const rate = this.mood === 'standby' || this.mood === 'paused' ? p.breathRate * 0.75 : this.mood === 'working' ? p.breathRate * 1.25 : p.breathRate;
    target.breath = (Math.sin(this.time * rate * Math.PI * 2) * 0.5 + 0.5) * p.breathDepth;
  }
  private applyIdle(target: Pose, dt: number) {
    const p = this.profile.personality;
    const now = this.time;
    this.applyBreath(target);
    const s = this.idle.seed;
    // Head drift: layered sines so no two mascots nod in sync.
    target.headTilt += p.tilt * (Math.sin(now * 0.37 + s) * 0.045 + Math.sin(now * 0.91 + s * 1.7) * 0.02);
    target.headYaw += p.curiosity * Math.sin(now * 0.23 + s * 0.6) * 0.05;
    if (this.mood === 'working') target.lift += Math.sin(now * 2.3) * 0.012 + 0.004;
    if (this.mood === 'waiting' && Math.floor(now / 4.5) % 2 === 1) target.armR = 0.9 + Math.sin(now * 7) * 0.25;
    if (this.mood === 'standby') { target.headPitch += 0.08 * (Math.sin(now * 0.4 + s) * 0.5 + 0.5); target.eyeL = target.eyeR = 0.14 + 0.12 * (Math.sin(now * 0.33 + s) * 0.5 + 0.5); }
    // Gaze wander (overridden by cursor attention when present).
    if (now >= this.idle.gazeAt) {
      const r = p.gazeRange;
      this.idle.gaze = this.rng() < 0.3 ? { x: 0, y: 0 } : { x: (this.rng() * 2 - 1) * r, y: (this.rng() * 2 - 1) * r * 0.7 };
      this.idle.gazeAt = now + this.between([1.2, 3.5]) / Math.max(0.2, p.curiosity);
    }
    target.gazeX += this.idle.gaze.x; target.gazeY += this.idle.gaze.y;
    target.headYaw += this.idle.gaze.x * 0.12; target.headPitch -= this.idle.gaze.y * 0.05;
    // Posture shifts: weight moves to one foot, then back.
    if (now >= this.idle.shiftAt) {
      this.idle.shift = this.rng() < 0.4 ? { lean: 0, squash: 0 } : { lean: (this.rng() * 2 - 1) * 0.05, squash: (this.rng() - 0.5) * 0.02 };
      this.idle.shiftAt = now + this.between(p.shiftEvery);
    }
    target.lean += this.idle.shift.lean; target.squash += this.idle.shift.squash;
    // Blinks run as fast clips so they keep their timing even while expressions change.
    if (now >= this.idle.blinkAt && !this.clips.some(c => c.name === 'blink' || c.name === 'yawn')) {
      this.push(this.blinkClip(this.rng() < p.doubleBlink));
      this.idle.blinkAt = now + this.between(p.blinkEvery);
    }
    if (now >= this.idle.yawnAt) { this.react('yawn'); this.idle.yawnAt = now + this.between(p.yawnEvery!); }
    if (now >= this.idle.quirkAt) {
      if (this.mood !== 'working' && this.mood !== 'thinking' && this.mood !== 'failed' && this.hold === null) this.push(this.quirkClip());
      this.idle.quirkAt = now + this.between(p.quirkEvery);
    }
    void dt;
  }

  /* ── layer 3: attention ── */
  private applyAttention(target: Pose) {
    if (this.pointer && this.mood !== 'standby') {
      const { x, y, strength } = this.pointer;
      const k = ease.out(strength);
      target.gazeX = target.gazeX * (1 - k) + x * k; target.gazeY = target.gazeY * (1 - k) + y * k;
      target.headYaw = target.headYaw * (1 - k) + x * 0.28 * k; target.headPitch = target.headPitch * (1 - k) + -y * 0.14 * k;
      target.browL += 0.18 * k; target.browR += 0.18 * k; target.eyeL = Math.max(target.eyeL, Math.min(1, target.eyeL + 0.1 * k)); target.eyeR = Math.max(target.eyeR, Math.min(1, target.eyeR + 0.1 * k));
      target.smile += 0.12 * k;
    }
    if (this.hold !== null) {
      // Anticipation: crouch deepens with the hold ring, eyes narrow, arms draw back.
      const h = ease.out(this.hold);
      target.squash -= 0.17 * h; target.lean -= 0.03 * h; target.headPitch -= 0.1 * h;
      target.eyeL *= 1 - 0.3 * h; target.eyeR *= 1 - 0.3 * h; target.browL -= 0.25 * h; target.browR -= 0.25 * h;
      target.armL -= 0.3 * h; target.armR -= 0.3 * h; target.mouthOpen += 0.06 * h; target.smile -= 0.2 * h;
    }
  }

  /* ── layer 4: reactions ── */
  private push(clip: Clip) {
    const blocking = this.clips.find(c => c.lane === clip.lane && c.priority > clip.priority && c.delay <= 0);
    if (blocking) return;
    this.clips = this.clips.filter(c => !(c.lane === clip.lane && c.priority <= clip.priority && c.name !== 'blink'));
    this.clips.push(clip);
  }
  private clip(name: Clip['name'], lane: Lane, duration: number, sample: Clip['sample'], delay = 0): Clip {
    const e = this.profile.personality.energy;
    return { name, lane, priority: PRIORITY[name], t: 0, delay, duration: duration * (1.18 - 0.32 * e), sample };
  }
  private amp() { return 0.72 + 0.5 * this.profile.personality.energy; }
  private blinkClip(double: boolean): Clip {
    const open = this.profile.personality.eyesOpen;
    const shut = track(double ? [[0, 0], [0.18, -open], [0.34, -open * 0.1], [0.5, -open], [0.72, 0]] : [[0, 0], [0.32, -open, ease.in], [0.5, -open], [1, 0, ease.out]]);
    return { name: 'blink', lane: 'face', priority: 0, t: 0, delay: 0, duration: double ? 0.5 : 0.26, sample: u => ({ eyeL: shut(u), eyeR: shut(u) }) };
  }
  private quirkClip(): Clip {
    const a = this.amp();
    switch (this.profile.personality.quirk) {
      case 'wink': { const w = track([[0, 0], [0.2, -1, ease.in], [0.6, -1], [1, 0, ease.out]]); const s = track([[0, 0], [0.3, 0.3], [1, 0]]); return this.clip('quirk', 'face', 0.9, u => ({ eyeR: w(u), smile: s(u), headTilt: s(u) * 0.3 * a })); }
      case 'scan': { const g = track([[0, 0], [0.25, -0.7], [0.5, -0.7], [0.75, 0.7], [1, 0]]); return this.clip('quirk', 'head', 2.2, u => ({ gazeX: g(u), headYaw: g(u) * 0.2, browL: Math.abs(g(u)) * 0.2 })); }
      case 'tidy': { const l = track([[0, 0], [0.25, -0.05], [0.5, 0.05], [0.75, -0.02], [1, 0]]); const arm = track([[0, 0], [0.3, 0.45], [0.7, 0.45], [1, 0]]); return this.clip('quirk', 'body', 1.3, u => ({ lean: l(u) * a, armL: arm(u) * a, armR: arm(1 - u) * a * 0.6, headTilt: l(u) * 0.8 })); }
      case 'bounce': { const sq = track([[0, 0], [0.18, -0.1, ease.in], [0.4, 0.12, ease.out], [0.62, -0.05], [0.8, 0.02], [1, 0]]); const lift = track([[0, 0], [0.2, 0], [0.45, 0.25, ease.out], [0.68, 0, ease.in], [1, 0]]); return this.clip('quirk', 'body', 0.9, u => ({ squash: sq(u) * a, lift: lift(u) * a, smile: lift(u) * 0.8 })); }
      case 'shy': { const y = track([[0, 0], [0.3, 0.45], [0.7, 0.45], [1, 0]]); return this.clip('quirk', 'head', 1.8, u => ({ headYaw: -y(u) * 0.5, gazeX: -y(u), gazeY: -y(u) * 0.4, blush: y(u) * 0.7, smile: y(u) * 0.3 })); }
      case 'doze': { const n = track([[0, 0], [0.55, 0.26, ease.in], [0.62, -0.06, ease.out], [0.8, 0.02], [1, 0]]); const eye = track([[0, 0], [0.5, -0.2], [0.62, 0.45, ease.out], [0.8, 0.1], [1, 0]]); return this.clip('quirk', 'head', 3.2, u => ({ headPitch: n(u), headTilt: n(u) * -0.4, eyeL: eye(u), eyeR: eye(u), browL: Math.max(0, eye(u)) * 0.6, browR: Math.max(0, eye(u)) * 0.6 })); }
    }
  }
  private buildClip(reaction: Reaction, options: ReactionOptions): Clip | null {
    const a = this.amp();
    const dir = options.toward ?? { x: 0, y: 0 };
    const delay = options.delay ?? 0;
    switch (reaction) {
      case 'tap': {
        // Anticipation squash → stretch pop → settle with overshoot; eyes pop with the stretch.
        const sq = track([[0, 0], [0.12, -0.16, ease.in], [0.34, 0.13, ease.out], [0.56, -0.05], [0.78, 0.02], [1, 0]]);
        const eye = track([[0, 0], [0.12, -0.3], [0.34, 0.15], [1, 0]]);
        return this.clip('tap', 'body', 0.6, u => ({ squash: sq(u) * a, lift: Math.max(0, sq(u)) * 0.15 * a, eyeL: eye(u), eyeR: eye(u), smile: Math.max(0, sq(u)) * 1.5, browL: Math.max(0, sq(u)) * 1.2, browR: Math.max(0, sq(u)) * 1.2 }));
      }
      case 'hold-fire': {
        const sq = track([[0, -0.1], [0.14, 0.22, ease.out], [0.42, 0.1], [0.56, -0.18, ease.in], [0.7, 0.08, ease.out], [0.86, -0.03], [1, 0]]);
        const lift = track([[0, 0], [0.14, 0.4, ease.out], [0.36, 0.62, ease.out], [0.56, 0, ease.in], [1, 0]]);
        const arms = track([[0, -0.2], [0.2, 1.1, ease.out], [0.5, 1.0], [0.68, -0.05], [1, 0]]);
        return this.clip('hold-fire', 'body', 1.05, u => ({ squash: sq(u) * a, lift: lift(u) * a, armL: arms(u), armR: arms(u), mouthOpen: Math.max(0, lift(u)) * 0.6, smile: Math.max(0, lift(u)) * 0.8, headPitch: -lift(u) * 0.18, eyeL: lift(u) * 0.1, eyeR: lift(u) * 0.1, browL: lift(u) * 0.6, browR: lift(u) * 0.6 }));
      }
      case 'join': {
        // Soft landing: drop in, compress on contact, rebound, settle; leaves/cap follow through in the rig.
        const lift = track([[0, 1.2], [0.42, 0, ease.in], [1, 0]]);
        const sq = track([[0, 0.1], [0.42, 0.1], [0.5, -0.2, ease.out], [0.66, 0.07], [0.82, -0.02], [1, 0]]);
        const arms = track([[0, 0.8], [0.42, 0.6], [0.6, -0.1], [1, 0]]);
        return this.clip('join', 'body', 0.95, u => ({ lift: lift(u), squash: sq(u) * a, armL: arms(u), armR: arms(u), eyeL: u < 0.42 ? 0.05 : 0, eyeR: u < 0.42 ? 0.05 : 0, smile: 0.25 * (1 - u) }), delay);
      }
      case 'celebrate': {
        this.celebrations++;
        const hop = (u: number) => Math.max(0, Math.sin(u * Math.PI * 2)) * (u < 0.5 ? 1 : 0.7);
        const sq = track([[0, -0.12, ease.in], [0.1, 0.14, ease.out], [0.25, -0.1], [0.35, 0.1], [0.5, -0.14], [0.6, 0.1], [0.75, -0.06], [0.88, 0.02], [1, 0]]);
        return this.clip('celebrate', 'body', 1.5, u => ({ lift: hop(u) * 0.3 * a, squash: sq(u) * a, armL: Math.min(1.1, hop(u) * 1.4 + 0.3) * (1 - ease.in(u)), armR: Math.min(1.1, hop(u) * 1.4 + 0.4) * (1 - ease.in(u)), smile: 0.4 * (1 - u), mouthOpen: hop(u) * 0.4, eyeL: -0.25 * (1 - u), eyeR: -0.25 * (1 - u), headTilt: Math.sin(u * Math.PI * 3) * 0.12, blush: 0.3 * (1 - u) }));
      }
      case 'sigh': {
        // Failure: one deep breath, then a slump. Never a bounce.
        const b = track([[0, 0], [0.3, 1, ease.out], [0.62, -0.3, ease.in], [1, 0]]);
        const slump = track([[0, 0], [0.3, -0.04], [0.62, 0.12, ease.in], [1, 0.06]]);
        return this.clip('sigh', 'body', 1.7, u => ({ breath: b(u), headPitch: slump(u), lift: -Math.max(0, slump(u)) * 0.15, squash: -Math.max(0, slump(u)) * 0.2, armL: -Math.max(0, slump(u)), armR: -Math.max(0, slump(u)), mouthOpen: Math.max(0, b(u)) * 0.12 }));
      }
      case 'wave': {
        const arm = track([[0, 0], [0.2, 1.0, ease.out], [0.35, 0.75], [0.5, 1.05], [0.65, 0.75], [0.8, 1.0], [1, 0, ease.inOut]]);
        return this.clip('wave', 'body', 1.3, u => ({ armR: arm(u), headTilt: arm(u) * 0.15, smile: arm(u) * 0.3 }), delay);
      }
      case 'glance': {
        // Group acknowledgment: look toward the teammate who just joined, small smile, return.
        const g = track([[0, 0], [0.22, 1, ease.out], [0.7, 1], [1, 0, ease.inOut]]);
        return this.clip('glance', 'head', 1.1, u => ({ headYaw: g(u) * 0.45 * Math.sign(dir.x || 1) * Math.min(1, Math.abs(dir.x) + 0.4), headPitch: -g(u) * dir.y * 0.2, gazeX: g(u) * Math.max(-1, Math.min(1, dir.x * 1.5)), gazeY: g(u) * Math.max(-1, Math.min(1, dir.y)), smile: g(u) * 0.25, browL: g(u) * 0.15, browR: g(u) * 0.15 }), delay);
      }
      case 'yawn': {
        const m = track([[0, 0], [0.35, 1, ease.inOut], [0.6, 0.95], [1, 0, ease.inOut]]);
        return this.clip('yawn', 'face', 2.4, u => ({ mouthOpen: m(u) * 0.9, eyeL: -m(u), eyeR: -m(u), headPitch: -m(u) * 0.2, browL: m(u) * 0.5, browR: m(u) * 0.5, armR: m(u) * 0.7, squash: m(u) * 0.04 }));
      }
      case 'speak': return this.speakClip();
      default: return null;
    }
  }
  private speakClip(): Clip {
    const a = this.amp();
    switch (this.profile.personality.quirk) {
      case 'wink': { const k = track([[0, 0], [0.4, 1, ease.outBack], [1, 0]]); return this.clip('speak', 'body', 0.75, u => ({ lift: k(u) * 0.08, headTilt: -k(u) * 0.12, browL: k(u) * 0.5, browR: k(u) * 0.5, smile: k(u) * 0.4, armR: k(u) * 0.5 })); }
      case 'scan': { const n = track([[0, 0], [0.3, 0.16], [0.55, -0.04], [0.8, 0.1], [1, 0]]); return this.clip('speak', 'head', 0.9, u => ({ headPitch: n(u) * a, browL: 0.2, browR: -0.1 })); }
      case 'tidy': { const l = track([[0, 0], [0.3, -0.05], [0.6, 0.05], [1, 0]]); return this.clip('speak', 'body', 0.8, u => ({ lean: l(u) * a, headTilt: l(u) * 0.7, armL: Math.max(0, -l(u)) * 6, armR: Math.max(0, l(u)) * 6 })); }
      case 'bounce': { const sq = track([[0, 0], [0.2, -0.08, ease.in], [0.5, 0.1, ease.out], [0.75, -0.02], [1, 0]]); const lift = track([[0, 0], [0.2, 0], [0.5, 0.22, ease.out], [0.8, 0, ease.in], [1, 0]]); return this.clip('speak', 'body', 0.8, u => ({ squash: sq(u), lift: lift(u) * a, armL: lift(u) * 2, armR: lift(u) * 2, smile: lift(u) })); }
      case 'shy': { const y = track([[0, 0], [0.35, 1], [0.65, 1], [1, 0]]); return this.clip('speak', 'head', 1.0, u => ({ headYaw: y(u) * 0.3, gazeX: y(u) * 0.6, blush: y(u) * 0.8, smile: y(u) * 0.25 })); }
      case 'doze': { const w = track([[0, 0], [0.2, 1, ease.out], [0.55, 0.8], [0.9, 0, ease.in], [1, 0]]); return this.clip('speak', 'head', 1.9, u => ({ eyeL: w(u) * 0.4, eyeR: w(u) * 0.4, headPitch: -w(u) * 0.2, headTilt: w(u) * 0.12, browL: w(u) * 0.5, browR: w(u) * 0.5, mouthOpen: w(u) * 0.1 })); }
    }
  }
}
