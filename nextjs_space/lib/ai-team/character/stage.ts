// One shared WebGL context for every mounted character. Each character owns a
// tiny 2D canvas in the DOM; the stage renders its rig into the shared
// offscreen renderer and blits the pixels across. One rAF loop drives every
// controller, pauses when the tab is hidden, and skips characters that are
// offscreen or (in reduced motion) have not changed pose.
import * as THREE from 'three';
import type { Pose } from './pose';
import { POSE_CHANNELS } from './pose';
import { CharacterController } from './controller';
import { buildRig, type CharacterRig } from './rig';
import type { CharacterProfile } from './profiles';

export type StageHandle = {
  controller: CharacterController;
  setVisible(visible: boolean): void;
  setSize(px: number): void;
  setReducedMotion(on: boolean): void;
  dispose(): void;
};

type Entry = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  rig: CharacterRig;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controller: CharacterController;
  size: number;
  visible: boolean;
  reduced: boolean;
  lastSignature: string;
  dirty: boolean;
};

const MAX_DPR = 2;
const FOV = 26;

class CharacterStage {
  private renderer: THREE.WebGLRenderer | null = null;
  private entries = new Set<Entry>();
  private raf = 0;
  private last = 0;
  private lost = false;
  private bufferW = 0;
  private bufferH = 0;

  static instance: CharacterStage | null | undefined;
  static get(): CharacterStage | null {
    if (CharacterStage.instance !== undefined) return CharacterStage.instance;
    if (typeof window === 'undefined') return null;
    // Let the actual renderer detect support in mount(); a probe canvas would
    // allocate a second WebGL context just to test for the first one.
    CharacterStage.instance = new CharacterStage();
    return CharacterStage.instance;
  }

  private ensureRenderer(): THREE.WebGLRenderer | null {
    if (this.renderer) return this.renderer;
    try {
      const canvas = document.createElement('canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setScissorTest(true);
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.lost = true; }, false);
      canvas.addEventListener('webglcontextrestored', () => { this.lost = false; for (const e of this.entries) e.dirty = true; this.schedule(); }, false);
      this.renderer = renderer;
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.last = 0; this.schedule(); } });
      return renderer;
    } catch { return null; }
  }

  mount(canvas: HTMLCanvasElement, profile: CharacterProfile, options: { size: number; reduced: boolean; quiet: boolean; rng?: () => number }): StageHandle | null {
    const ctx = canvas.getContext('2d');
    const renderer = this.ensureRenderer();
    if (!ctx || !renderer) return null;
    const rig = buildRig(profile);
    const scene = new THREE.Scene();
    scene.add(rig.root);
    const hemi = new THREE.HemisphereLight(new THREE.Color('#fff6ea'), new THREE.Color('#9fb3a6'), 1.6);
    const key = new THREE.DirectionalLight(new THREE.Color('#fff4e4'), 2.1);
    key.position.set(-1.6, 2.6, 2.4);
    const fill = new THREE.DirectionalLight(new THREE.Color('#dfe8ff'), 0.55);
    fill.position.set(1.8, 0.6, 1.6);
    const rim = new THREE.DirectionalLight(new THREE.Color('#ffffff'), 0.35);
    rim.position.set(0.4, 1.2, -2.2);
    scene.add(hemi, key, fill, rim);
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 20);
    const distance = (rig.frame.height * 1.1) / (2 * Math.tan((FOV * Math.PI) / 360));
    camera.position.set(0, rig.frame.center + 0.08, distance);
    camera.lookAt(0, rig.frame.center - 0.02, 0);
    const controller = new CharacterController(profile, options.rng);
    controller.setReducedMotion(options.reduced);
    controller.setQuiet(options.quiet);
    const entry: Entry = { canvas, ctx, rig, scene, camera, controller, size: options.size, visible: true, reduced: options.reduced, lastSignature: '', dirty: true };
    this.entries.add(entry);
    this.applySize(entry);
    this.schedule();
    return {
      controller,
      setVisible: visible => { if (entry.visible !== visible) { entry.visible = visible; entry.dirty = true; this.last = 0; this.schedule(); } },
      setSize: px => { if (entry.size !== px) { entry.size = px; this.applySize(entry); entry.dirty = true; this.schedule(); } },
      setReducedMotion: on => { entry.reduced = on; controller.setReducedMotion(on); entry.dirty = true; this.schedule(); },
      dispose: () => {
        this.entries.delete(entry);
        scene.remove(rig.root);
        rig.dispose();
        if (this.entries.size === 0 && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      },
    };
  }

  private applySize(entry: Entry) {
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(entry.size * dpr));
    if (entry.canvas.width !== px || entry.canvas.height !== px) { entry.canvas.width = px; entry.canvas.height = px; }
  }

  private schedule() {
    if (this.raf || typeof document === 'undefined' || document.hidden) return;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (document.hidden) { this.last = 0; return; }
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let anyAnimating = false;
    const renderer = this.renderer;
    if (renderer && !this.lost) {
      for (const entry of this.entries) {
        if (!entry.visible) continue;
        const pose = entry.controller.update(dt);
        if (entry.reduced) {
          const signature = signatureOf(pose);
          if (!entry.dirty && signature === entry.lastSignature) continue;
          entry.lastSignature = signature;
        } else anyAnimating = true;
        entry.dirty = false;
        this.draw(renderer, entry, pose, dt);
      }
    }
    if (anyAnimating || this.lost) this.schedule();
    else {
      // Reduced motion: poll slowly so status changes still redraw without a hot loop.
      const stillReduced = [...this.entries].some(e => e.visible);
      if (stillReduced) this.raf = requestAnimationFrame(() => { this.raf = 0; setTimeout(() => this.schedule(), 120); });
    }
  };

  private draw(renderer: THREE.WebGLRenderer, entry: Entry, pose: Pose, dt: number) {
    const w = entry.canvas.width, h = entry.canvas.height;
    if (w > this.bufferW || h > this.bufferH) {
      this.bufferW = Math.max(this.bufferW, w); this.bufferH = Math.max(this.bufferH, h);
      renderer.setSize(this.bufferW, this.bufferH, false);
    }
    entry.rig.apply(pose, dt);
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.clear(true, true, false);
    renderer.render(entry.scene, entry.camera);
    const source = renderer.domElement;
    entry.ctx.clearRect(0, 0, w, h);
    entry.ctx.drawImage(source, 0, source.height - h, w, h, 0, 0, w, h);
  }
}

function signatureOf(pose: Pose): string {
  let out = '';
  for (const key of POSE_CHANNELS) out += Math.round(pose[key] * 40) + ',';
  return out;
}

export function characterStage(): CharacterStage | null { return CharacterStage.get(); }
