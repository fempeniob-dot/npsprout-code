// Procedural clay rigs built in three.js. Each mascot is reconstructed from the
// existing flat designs as an articulated 3D character: a soft matte body that
// squashes and stretches with preserved volume, a face group that tilts/yaws/
// pitches, eyes that blink and look around, brows, a smile that can frown, a
// mouth that opens, arms that swing, and form-specific attachments (leaves,
// folder tab, envelope flap, star points, headset, nightcap + pillow) with their
// own follow-through. Browser-only: never import from server code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Pose } from './pose';
import type { CharacterProfile } from './profiles';

export type CharacterRig = {
  root: THREE.Group;
  /** Vertical framing: centre height and total height in character units. */
  frame: { center: number; height: number };
  apply(pose: Pose, dt: number): void;
  dispose(): void;
};

type FaceSpec = { y: number; z: number; gap: number; scale: number; yawScale: number; curve: number };

const clay = (hex: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.88, metalness: 0, ...extra });

function lathe(points: [number, number][], segments = 40) {
  const curve = new THREE.CatmullRomCurve3(points.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const pts = curve.getPoints(28).map(p => new THREE.Vector2(Math.max(0, p.x), p.y));
  return new THREE.LatheGeometry(pts, segments);
}

function starShape(outer: number, inner: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export function buildRig(profile: CharacterProfile): CharacterRig {
  const { palette, form } = profile;
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const mat = (hex: string, extra?: Partial<THREE.MeshStandardMaterialParameters>) => keep(clay(hex, extra));
  const geo = <T extends THREE.BufferGeometry>(g: T) => keep(g);

  const root = new THREE.Group();
  const body = new THREE.Group(); // scaled for squash/breath, origin at the ground
  root.add(body);
  const bodyMat = mat(palette.body);
  const shadeMat = mat(palette.shade);
  const accentMat = mat(palette.accent);
  const accent2Mat = mat(palette.accent2);
  const featureMat = mat(palette.feature, { roughness: 0.55 });

  let face: FaceSpec = { y: 0.66, z: 0.44, gap: 0.19, scale: 1, yawScale: 1, curve: 0.5 };
  let shoulder = { x: 0.5, y: 0.5, z: 0.08 };
  let frame = { center: 0.68, height: 1.6 };
  let feet = true;
  let arms = true;
  let armRest = 0.22;
  let armPitch = 0;
  const followers: ((pose: Pose, dt: number) => void)[] = [];

  /* ── form-specific bodies ── */
  if (form === 'sprout') {
    const bodyMesh = new THREE.Mesh(geo(lathe([[0, 0.02], [0.36, 0.05], [0.54, 0.4], [0.5, 0.78], [0.33, 1.08], [0.14, 1.24], [0, 1.28]])), bodyMat);
    body.add(bodyMesh);
    const stem = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.035, 0.05, 0.14, 12)), accent2Mat);
    stem.position.set(0, 1.3, 0);
    const leafGeo = geo(new THREE.SphereGeometry(1, 20, 14));
    const makeLeaf = (dir: number, color: THREE.Material) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.34, 0);
      const leaf = new THREE.Mesh(leafGeo, color);
      leaf.scale.set(0.17, 0.3, 0.06);
      leaf.position.set(dir * 0.17, 0.24, 0);
      leaf.rotation.z = -dir * 0.75;
      pivot.add(leaf);
      return pivot;
    };
    const leafL = makeLeaf(-1, accentMat), leafR = makeLeaf(1, mat('#58845a'));
    const crown = new THREE.Group();
    crown.add(stem, leafL, leafR);
    body.add(crown);
    // Leaves lag behind the head: a light spring that overshoots on tilt and settles.
    let lag = 0, lagV = 0;
    followers.push((pose, dt) => {
      const target = pose.headTilt + pose.lean * 0.6;
      const k = 90, c = 2 * Math.sqrt(k) * 0.45;
      lagV += (-k * (lag - target) - c * lagV) * dt; lag += lagV * dt;
      crown.rotation.z = pose.headTilt * 0.4 + (lag - target) * 1.4;
      crown.rotation.x = -pose.headPitch * 0.35 - pose.breath * 0.04;
      leafL.rotation.z = (lag - target) * 0.8 - pose.lift * 0.12;
      leafR.rotation.z = (lag - target) * 0.8 + pose.lift * 0.12;
    });
    face = { y: 0.74, z: 0.5, gap: 0.19, scale: 1, yawScale: 1, curve: 0.55 };
    shoulder = { x: 0.5, y: 0.52, z: 0.1 };
    frame = { center: 0.84, height: 1.95 };
  } else if (form === 'folder') {
    const main = new THREE.Mesh(geo(new RoundedBoxGeometry(1.14, 0.96, 0.52, 5, 0.15)), bodyMat);
    main.position.y = 0.56;
    const tab = new THREE.Mesh(geo(new RoundedBoxGeometry(0.5, 0.2, 0.48, 4, 0.08)), mat('#5a7a9a'));
    tab.position.set(-0.3, 1.08, -0.01);
    body.add(main, tab);
    const dotGeo = geo(new THREE.SphereGeometry(0.028, 10, 8));
    for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(dotGeo, accentMat); d.position.set(-0.44 + i * 0.09, 1.1, 0.24); body.add(d); }
    face = { y: 0.6, z: 0.27, gap: 0.19, scale: 1, yawScale: 0.55, curve: 0.08 };
    shoulder = { x: 0.56, y: 0.56, z: 0.04 };
    frame = { center: 0.62, height: 1.5 };
  } else if (form === 'envelope') {
    const main = new THREE.Mesh(geo(new RoundedBoxGeometry(1.18, 0.86, 0.42, 5, 0.1)), bodyMat);
    main.position.y = 0.52;
    body.add(main);
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.56, 0.93); flapShape.lineTo(0.56, 0.93); flapShape.lineTo(0.02, 0.56); flapShape.lineTo(-0.02, 0.56); flapShape.closePath();
    const flap = new THREE.Mesh(geo(new THREE.ExtrudeGeometry(flapShape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 })), accentMat);
    flap.position.z = 0.205;
    body.add(flap);
    face = { y: 0.46, z: 0.22, gap: 0.2, scale: 1, yawScale: 0.5, curve: 0.08 };
    shoulder = { x: 0.58, y: 0.5, z: 0.04 };
    frame = { center: 0.56, height: 1.42 };
  } else if (form === 'star') {
    const star = new THREE.Mesh(geo(new THREE.ExtrudeGeometry(starShape(0.6, 0.4), { depth: 0.1, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 9, curveSegments: 6 })), bodyMat);
    star.position.set(0, 0.7, -0.05);
    body.add(star);
    feet = false; arms = false;
    face = { y: 0.66, z: 0.3, gap: 0.17, scale: 0.9, yawScale: 0.5, curve: 0.25 };
    frame = { center: 0.7, height: 1.66 };
  } else if (form === 'blob') {
    const blob = new THREE.Mesh(geo(lathe([[0, 0.02], [0.4, 0.06], [0.56, 0.42], [0.52, 0.86], [0.3, 1.14], [0, 1.2]])), bodyMat);
    body.add(blob);
    const head = new THREE.Group();
    const band = new THREE.Mesh(geo(new THREE.TorusGeometry(0.55, 0.045, 10, 36, Math.PI)), accentMat);
    band.position.set(0, 0.7, 0); band.rotation.z = 0;
    const cupGeo = geo(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 20));
    const cupL = new THREE.Mesh(cupGeo, accentMat); cupL.rotation.z = Math.PI / 2; cupL.position.set(-0.57, 0.7, 0.02);
    const cupR = cupL.clone(); cupR.position.x = 0.57;
    const boom = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8)), accentMat);
    boom.position.set(0.42, 0.52, 0.3); boom.rotation.z = 1.1; boom.rotation.x = 0.4;
    const mic = new THREE.Mesh(geo(new THREE.SphereGeometry(0.045, 12, 10)), accentMat);
    mic.position.set(0.22, 0.44, 0.42);
    head.add(band, cupL, cupR, boom, mic);
    body.add(head);
    followers.push(pose => { head.rotation.z = pose.headTilt * 0.6; head.rotation.y = pose.headYaw * 0.6; head.rotation.x = pose.headPitch * 0.6; });
    face = { y: 0.72, z: 0.5, gap: 0.19, scale: 1, yawScale: 1, curve: 0.55 };
    shoulder = { x: 0.54, y: 0.46, z: 0.12 };
    frame = { center: 0.66, height: 1.56 };
  } else {
    // sleeper (Ava): soft lavender body, drooping nightcap, pillow hugged in front.
    const blob = new THREE.Mesh(geo(lathe([[0, 0.02], [0.38, 0.06], [0.52, 0.44], [0.48, 0.86], [0.26, 1.12], [0, 1.18]])), bodyMat);
    body.add(blob);
    const cap = new THREE.Group();
    const cone = new THREE.Mesh(geo(new THREE.ConeGeometry(0.44, 0.7, 24)), accentMat);
    cone.position.set(0.12, 0.3, 0); cone.rotation.z = -0.55;
    const brim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.4, 0.07, 10, 32)), mat(palette.accent2));
    brim.rotation.x = Math.PI / 2; brim.position.set(0, 0.02, 0);
    const pom = new THREE.Mesh(geo(new THREE.SphereGeometry(0.1, 14, 12)), mat(palette.accent2));
    pom.position.set(0.46, 0.52, 0);
    cap.add(cone, brim, pom);
    cap.position.set(0, 1.04, 0);
    cap.rotation.z = -0.12;
    body.add(cap);
    const pillow = new THREE.Mesh(geo(new RoundedBoxGeometry(0.5, 0.42, 0.14, 4, 0.08)), mat(palette.accent2, { roughness: 0.95 }));
    pillow.position.set(0.02, 0.36, 0.46); pillow.rotation.z = -0.12;
    body.add(pillow);
    let bob = 0;
    followers.push((pose, dt) => {
      bob += dt;
      cap.rotation.z = -0.12 + pose.headTilt * 0.5 + Math.sin(bob * 1.1) * 0.015;
      pom.position.y = 0.52 + Math.sin(bob * 1.4) * 0.012 - pose.lift * 0.05;
      pillow.position.y = 0.36 + pose.breath * 0.012;
    });
    face = { y: 0.7, z: 0.46, gap: 0.17, scale: 0.95, yawScale: 1, curve: 0.5 };
    shoulder = { x: 0.4, y: 0.5, z: 0.36 };
    armRest = -1.15; armPitch = -0.5;
    frame = { center: 0.72, height: 1.7 };
  }

  /* ── feet + arms (shared) ── */
  if (feet) {
    const footGeo = geo(new THREE.SphereGeometry(0.15, 18, 12));
    for (const dir of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, shadeMat);
      foot.scale.set(1, 0.5, 0.9);
      foot.position.set(dir * 0.27, 0.07, 0.2);
      body.add(foot);
    }
  }
  const armPivots: THREE.Group[] = [];
  if (arms) {
    const armGeo = geo(new THREE.CapsuleGeometry(0.095, 0.14, 6, 12));
    for (const dir of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(dir * shoulder.x, shoulder.y, shoulder.z);
      const arm = new THREE.Mesh(armGeo, bodyMat);
      arm.position.set(dir * 0.03, -0.12, 0);
      pivot.add(arm);
      pivot.rotation.z = -dir * armRest;
      pivot.rotation.x = armPitch;
      body.add(pivot);
      armPivots.push(pivot);
    }
  }

  /* ── face group ── */
  const head = new THREE.Group();
  head.position.set(0, face.y, 0);
  body.add(head);
  const s = face.scale;
  const eyeGeo = geo(new THREE.SphereGeometry(0.115 * s, 18, 14));
  const glintGeo = geo(new THREE.SphereGeometry(0.034 * s, 10, 8));
  const glintMat = mat('#ffffff', { roughness: 0.3, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.55 });
  const eyes: THREE.Group[] = [];
  const eyeZ = (x: number) => face.z - face.curve * x * x;
  for (const dir of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(dir * face.gap, 0, eyeZ(dir * face.gap));
    const ball = new THREE.Mesh(eyeGeo, featureMat);
    ball.scale.set(0.8, 1, 0.45);
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(-0.032 * s, 0.04 * s, 0.056 * s);
    eye.add(ball, glint);
    head.add(eye);
    eyes.push(eye);
  }
  const browGeo = geo(new THREE.CapsuleGeometry(0.016 * s, 0.1 * s, 4, 8));
  const browMat = mat(palette.feature, { transparent: true, opacity: 0.85, roughness: 0.6 });
  const brows: THREE.Mesh[] = [];
  for (const dir of [-1, 1]) {
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(dir * face.gap, 0.2 * s, eyeZ(dir * face.gap) - 0.01);
    brow.rotation.z = Math.PI / 2;
    head.add(brow);
    brows.push(brow);
  }
  const smileArc = 0.62 * Math.PI;
  const mouth = new THREE.Mesh(geo(new THREE.TorusGeometry(0.095 * s, 0.017 * s, 8, 24, smileArc)), featureMat);
  mouth.position.set(0, -0.17 * s, face.z + 0.005);
  mouth.rotation.z = -Math.PI / 2 - smileArc / 2;
  const mouthHole = new THREE.Mesh(geo(new THREE.SphereGeometry(0.07 * s, 14, 10)), mat('#2a1f24', { roughness: 0.7 }));
  mouthHole.position.set(0, -0.19 * s, face.z + 0.002);
  mouthHole.visible = false;
  head.add(mouth, mouthHole);
  const cheekGeo = geo(new THREE.SphereGeometry(0.075 * s, 14, 10));
  const cheekMat = mat(palette.cheek, { transparent: true, opacity: 0, roughness: 1 });
  const baseBlush = form === 'sleeper' ? 0.4 : form === 'blob' ? 0.2 : 0.08;
  for (const dir of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.1, 0.7, 0.3);
    cheek.position.set(dir * (face.gap + 0.13 * s), -0.09 * s, eyeZ(dir * (face.gap + 0.13 * s)) - 0.015);
    head.add(cheek);
  }

  /* ── contact shadow ── */
  const shadowMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#14362a'), transparent: true, opacity: 0.16, depthWrite: false }));
  const shadow = new THREE.Mesh(geo(new THREE.CircleGeometry(0.46, 28)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  root.add(shadow);

  const baseArm = arms ? [armPivots[0].rotation.z, armPivots[1].rotation.z] : [0, 0];
  const volume = (sq: number) => ({ y: sq, xz: 1 / Math.sqrt(sq) });

  function apply(pose: Pose, dt: number) {
    const v = volume(pose.squash);
    const breath = 1 + pose.breath * 0.028;
    body.scale.set(v.xz * (1 + pose.breath * 0.012), v.y * breath, v.xz * (1 + pose.breath * 0.012));
    root.position.y = pose.lift * 0.5;
    root.rotation.z = -pose.lean;
    head.rotation.set(pose.headPitch, pose.headYaw * face.yawScale, pose.headTilt);
    for (let i = 0; i < 2; i++) {
      const open = i === 0 ? pose.eyeL : pose.eyeR;
      const eye = eyes[i];
      eye.scale.y = Math.max(0.06, open);
      eye.position.x = (i === 0 ? -1 : 1) * face.gap + pose.gazeX * 0.05;
      eye.position.y = pose.gazeY * 0.035 - (1 - open) * 0.015;
      const brow = brows[i];
      const b = i === 0 ? pose.browL : pose.browR;
      brow.position.y = 0.2 * s + b * 0.04 + (1 - open) * -0.02;
      brow.rotation.z = Math.PI / 2 + (i === 0 ? -1 : 1) * b * 0.42;
      const emphasis = Math.min(1, Math.max(0, Math.abs(b) - 0.08) * 1.8 + (profile.personality.brow < -0.2 ? 0.9 : 0));
      brow.visible = emphasis > 0.02;
      (brow.material as THREE.MeshStandardMaterial).opacity = emphasis;
    }
    const sm = pose.smile;
    mouth.scale.set(1 + Math.max(0, sm) * 0.45, Math.sign(sm || 1) * (0.2 + 0.8 * Math.min(1, Math.abs(sm))), 1);
    mouth.visible = pose.mouthOpen < 0.35;
    mouthHole.visible = pose.mouthOpen > 0.04;
    mouthHole.scale.set(0.9 + sm * 0.2, 0.3 + pose.mouthOpen * 0.9, 0.35);
    cheekMat.opacity = Math.min(1, baseBlush + pose.blush * 0.8);
    if (arms) {
      armPivots[0].rotation.z = baseArm[0] - pose.armL;
      armPivots[1].rotation.z = baseArm[1] + pose.armR;
      armPivots[0].rotation.x = armPitch - pose.armL * 0.35; armPivots[1].rotation.x = armPitch - pose.armR * 0.35;
    }
    shadow.scale.setScalar(Math.max(0.3, 1 - pose.lift * 0.35) * v.xz);
    shadowMat.opacity = 0.16 * Math.max(0.25, 1 - pose.lift * 0.5);
    for (const f of followers) f(pose, dt);
  }

  return { root, frame, apply, dispose: () => { for (const d of disposables) d.dispose(); } };
}
