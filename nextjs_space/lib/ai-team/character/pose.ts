// Pose channels shared by the pure animation controller and the WebGL rig.
// Every value is in "character units": scales around 1, rotations in radians,
// openness/intensity in 0..1. Nothing here touches the DOM or WebGL so the
// controller can be exercised in node tests.
export type Pose = {
  /** 1 = rest; <1 squashed (wider, shorter), >1 stretched (taller, thinner). Volume-preserving in the rig. */
  squash: number;
  /** Vertical lift in body radii (jumps, hops, landings). */
  lift: number;
  /** Whole-body sway around the feet (radians). */
  lean: number;
  headTilt: number;
  headYaw: number;
  headPitch: number;
  gazeX: number;
  gazeY: number;
  eyeL: number;
  eyeR: number;
  browL: number;
  browR: number;
  /** -1 frown .. 1 broad smile. */
  smile: number;
  mouthOpen: number;
  /** Arm raise, radians from resting-at-side. */
  armL: number;
  armR: number;
  /** 0..1 chest expansion used for breathing and sighs. */
  breath: number;
  blush: number;
};

export const POSE_CHANNELS = ['squash', 'lift', 'lean', 'headTilt', 'headYaw', 'headPitch', 'gazeX', 'gazeY', 'eyeL', 'eyeR', 'browL', 'browR', 'smile', 'mouthOpen', 'armL', 'armR', 'breath', 'blush'] as const satisfies readonly (keyof Pose)[];

export const NEUTRAL_POSE: Pose = { squash: 1, lift: 0, lean: 0, headTilt: 0, headYaw: 0, headPitch: 0, gazeX: 0, gazeY: 0, eyeL: 1, eyeR: 1, browL: 0, browR: 0, smile: 0.45, mouthOpen: 0, armL: 0, armR: 0, breath: 0, blush: 0 };

export const ZERO_POSE: Pose = { squash: 0, lift: 0, lean: 0, headTilt: 0, headYaw: 0, headPitch: 0, gazeX: 0, gazeY: 0, eyeL: 0, eyeR: 0, browL: 0, browR: 0, smile: 0, mouthOpen: 0, armL: 0, armR: 0, breath: 0, blush: 0 };

export function clonePose(pose: Pose): Pose { return { ...pose }; }

/** Final clamp so additive layers can never produce impossible geometry. */
export function clampPose(p: Pose): Pose {
  const c = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return {
    squash: c(p.squash, 0.62, 1.42), lift: c(p.lift, -0.2, 1.6), lean: c(p.lean, -0.5, 0.5),
    headTilt: c(p.headTilt, -0.6, 0.6), headYaw: c(p.headYaw, -0.8, 0.8), headPitch: c(p.headPitch, -0.55, 0.6),
    gazeX: c(p.gazeX, -1, 1), gazeY: c(p.gazeY, -1, 1), eyeL: c(p.eyeL, 0, 1), eyeR: c(p.eyeR, 0, 1),
    browL: c(p.browL, -1, 1), browR: c(p.browR, -1, 1), smile: c(p.smile, -1, 1), mouthOpen: c(p.mouthOpen, 0, 1),
    armL: c(p.armL, -0.6, 1.6), armR: c(p.armR, -0.6, 1.6), breath: c(p.breath, -0.5, 1.5), blush: c(p.blush, 0, 1),
  };
}

/* ── Easing + keyframe tracks (nonlinear motion for every reaction) ── */
export const ease = {
  linear: (t: number) => t,
  inOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  outBack: (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBounce: (t: number) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};
export type Easing = (t: number) => number;
export type Key = [time: number, value: number, easing?: Easing];

/** Piecewise keyframe curve on u∈[0,1]; each segment eases into its own key. */
export function track(keys: Key[], fallback: Easing = ease.inOut): (u: number) => number {
  return (u: number) => {
    if (u <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i];
      if (u <= t1) {
        const [t0, v0] = keys[i - 1];
        const span = Math.max(1e-6, t1 - t0);
        return v0 + (v1 - v0) * (e ?? fallback)((u - t0) / span);
      }
    }
    return keys[keys.length - 1][1];
  };
}

/** Critically damped spring step: smooth, overshoot-free blending toward a moving target. */
export function springStep(x: number, v: number, target: number, omega: number, dt: number): [number, number] {
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const nx = (f * x + dt * v + hhoo * target) * detInv;
  const nv = (v + hoo * (target - x)) * detInv;
  return [nx, nv];
}
