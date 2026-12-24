import assert from 'node:assert/strict';
import { CharacterController, type Mood } from '../lib/ai-team/character/controller';
import { CHARACTER_PROFILES } from '../lib/ai-team/character/profiles';
import { characterMood, moodFromActivity } from '../lib/ai-team/character/mood';
import { clampPose, NEUTRAL_POSE, springStep, track, type Pose } from '../lib/ai-team/character/pose';
import { AI_AGENTS, getAiAgent } from '../lib/ai-team/agents';

let checks = 0;
function check(name: string, run: () => void) { run(); checks++; console.log(`PASS: ${name}`); }
function seeded(seed = 7) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
function run(c: CharacterController, seconds: number, step = 1 / 60) { let last: Pose = NEUTRAL_POSE; for (let t = 0; t < seconds; t += step) last = c.update(step); return last; }
function sample(c: CharacterController, seconds: number, step = 1 / 60) { const out: Pose[] = []; for (let t = 0; t < seconds; t += step) out.push(c.update(step)); return out; }
const range = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

check('Keyframe tracks ease between keys and clamp outside', () => {
  const t = track([[0, 0], [0.5, 1], [1, 0]]);
  assert.equal(t(-1), 0); assert.equal(t(0.5), 1); assert.equal(t(2), 0);
  assert.ok(t(0.25) > 0 && t(0.25) < 1);
});
check('Critically damped springs converge without overshoot', () => {
  let x = 0, v = 0, maxX = 0;
  for (let i = 0; i < 600; i++) { [x, v] = springStep(x, v, 1, 12, 1 / 60); maxX = Math.max(maxX, x); }
  assert.ok(Math.abs(x - 1) < 1e-3); assert.ok(maxX <= 1.0001);
});
check('Clamp keeps every channel inside rig-safe bounds', () => {
  const p = clampPose({ ...NEUTRAL_POSE, squash: 9, eyeL: -2, lift: 99, smile: -8 });
  assert.equal(p.squash, 1.42); assert.equal(p.eyeL, 0); assert.equal(p.lift, 1.6); assert.equal(p.smile, -1);
});

check('Idle characters breathe, blink and shift gaze independently of each other', () => {
  const a = new CharacterController(CHARACTER_PROFILES.sage, seeded(1));
  const b = new CharacterController(CHARACTER_PROFILES.webster, seeded(2));
  const sa = sample(a, 12), sb = sample(b, 12);
  assert.ok(range(sa.map(p => p.breath)) > 0.3, 'breathing amplitude');
  assert.ok(sa.some(p => p.eyeL < 0.2) && sb.some(p => p.eyeL < 0.2), 'both blink within 12s');
  assert.ok(range(sa.map(p => p.gazeX)) > 0.1 && range(sa.map(p => p.headTilt)) > 0.02, 'gaze wander and head drift');
  const sameFrames = sa.filter((p, i) => Math.abs(p.eyeL - sb[i].eyeL) < 1e-6 && p.eyeL < 0.5).length;
  assert.ok(sameFrames < 5, 'blinks are not synchronized across mascots');
});
check('Deterministic with the same seed', () => {
  const a = new CharacterController(CHARACTER_PROFILES.revi, seeded(3));
  const b = new CharacterController(CHARACTER_PROFILES.revi, seeded(3));
  assert.deepEqual(sample(a, 5), sample(b, 5));
});

check('Cursor attention steers gaze and head toward the pointer, then releases', () => {
  const c = new CharacterController(CHARACTER_PROFILES.webster, seeded(4));
  run(c, 1);
  c.setPointer({ x: 1, y: 0.4, strength: 1 });
  const looked = run(c, 1.2);
  assert.ok(looked.gazeX > 0.6 && looked.headYaw > 0.15, `gaze ${looked.gazeX} yaw ${looked.headYaw}`);
  c.setPointer(null);
  const released = run(c, 2);
  assert.ok(Math.abs(released.headYaw) < 0.15);
});
check('Ava ignores cursor gaze while on standby and keeps heavy lids', () => {
  const c = new CharacterController(CHARACTER_PROFILES.ava, seeded(5));
  c.setMood('standby'); run(c, 2);
  c.setPointer({ x: 1, y: 0, strength: 1 });
  const p = run(c, 1.5);
  assert.ok(p.gazeX < 0.3 && p.eyeL < 0.45, `gaze ${p.gazeX} eye ${p.eyeL}`);
});

check('Tap plays anticipation squash then a stretch and settles back', () => {
  const c = new CharacterController(CHARACTER_PROFILES.sage, seeded(6));
  c.setQuiet(true); run(c, 1);
  c.react('tap');
  const s = sample(c, 1.2);
  const minIdx = s.findIndex(p => p.squash === Math.min(...s.map(q => q.squash)));
  const maxIdx = s.findIndex(p => p.squash === Math.max(...s.map(q => q.squash)));
  assert.ok(s[minIdx].squash < 0.92 && s[maxIdx].squash > 1.06 && minIdx < maxIdx, 'squash precedes stretch');
  assert.ok(Math.abs(s[s.length - 1].squash - 1) < 0.02, 'settles');
});
check('Hold progress deepens the crouch; cancel springs back; firing jumps and lands', () => {
  const c = new CharacterController(CHARACTER_PROFILES.revi, seeded(7));
  c.setQuiet(true); run(c, 1);
  c.react('hold-start'); c.setHold(0.3); const early = run(c, 0.5); c.setHold(1); const deep = run(c, 0.6);
  assert.ok(deep.squash < early.squash && early.squash < 0.99, `crouch ${early.squash} → ${deep.squash}`);
  c.react('hold-cancel'); const back = run(c, 1.2); assert.ok(Math.abs(back.squash - 1) < 0.03);
  c.react('hold-start'); c.setHold(1); run(c, 0.6); c.react('hold-fire');
  const s = sample(c, 1.6);
  assert.ok(Math.max(...s.map(p => p.lift)) > 0.4, 'jump height');
  const apex = s.findIndex(p => p.lift === Math.max(...s.map(q => q.lift)));
  assert.ok(Math.min(...s.slice(apex).map(p => p.squash)) < 0.9, 'landing squash after apex');
  assert.ok(s.slice(apex).some(p => p.armL > 0.6), 'arms up in the air');
  assert.ok(Math.abs(s[s.length - 1].lift) < 0.03, 'back on the ground');
});
check('Join drops in from above and compresses on landing', () => {
  const c = new CharacterController(CHARACTER_PROFILES.maildred, seeded(8));
  c.setQuiet(true); run(c, 0.5); c.react('join');
  const s = sample(c, 1.3);
  assert.ok(s[1].lift > 0.8, 'starts lifted');
  const land = s.findIndex(p => p.lift < 0.02);
  assert.ok(land > 5 && Math.min(...s.slice(land, land + 20).map(p => p.squash)) < 0.9, 'compression at contact');
});

check('Higher-priority reactions win their lane; lower ones do not interrupt', () => {
  const c = new CharacterController(CHARACTER_PROFILES.sage, seeded(9));
  c.react('hold-fire'); c.react('tap');
  assert.deepEqual(c.activeClips.filter(n => n !== 'blink'), ['hold-fire']);
  c.react('glance', { toward: { x: 1, y: 0 } });
  assert.deepEqual(c.activeClips.filter(n => n !== 'blink').sort(), ['glance', 'hold-fire'], 'head lane glance overlaps a body jump');
  c.setQuiet(true); c.react('glance', { toward: { x: 1, y: 0 } });
  assert.ok(c.activeClips.filter(n => n === 'glance').length <= 1, 'quiet never stacks extra glances');
});

check('Truthful status: celebration only on a genuine working→completed transition', () => {
  const c = new CharacterController(CHARACTER_PROFILES.webster, seeded(10));
  c.setMood('completed'); run(c, 0.5);
  assert.equal(c.celebrationCount, 0, 'completed at mount is a calm content pose, not a party');
  c.setMood('working'); run(c, 1); c.setMood('completed');
  assert.equal(c.celebrationCount, 1);
  const s = sample(c, 1.5);
  assert.ok(Math.max(...s.map(p => p.lift)) > 0.1 && Math.max(...s.map(p => p.armR)) > 0.6 && s[s.length - 1].smile > 0.8);
  c.setMood('ready'); c.setMood('completed');
  assert.equal(c.celebrationCount, 1, 'reload/idle never celebrates');
});
check('Failure droops and sighs; it never bounces', () => {
  const c = new CharacterController(CHARACTER_PROFILES.revi, seeded(11));
  c.setQuiet(true); c.setMood('working'); run(c, 1); c.setMood('failed');
  const s = sample(c, 2.5);
  assert.ok(Math.max(...s.map(p => p.lift)) < 0.03, 'no hop');
  const end = s[s.length - 1];
  assert.ok(end.headPitch > 0.2 && end.smile < -0.3 && end.browL > 0.3, `droop ${end.headPitch} ${end.smile}`);
  assert.ok(Math.max(...s.map(p => p.breath)) > 0.6, 'one deep sigh');
});
check('Mood postures are distinct and readable', () => {
  const poses: Record<string, Pose> = {};
  for (const mood of ['ready', 'thinking', 'working', 'waiting', 'paused', 'failed'] as Mood[]) {
    const c = new CharacterController(CHARACTER_PROFILES.sage, seeded(12)); c.setReducedMotion(true); c.setMood(mood); poses[mood] = run(c, 1);
  }
  assert.ok(poses.thinking.gazeY > 0.4 && poses.working.gazeY < -0.3, 'thinking looks up, working looks down at the work');
  assert.ok(poses.waiting.browL > 0.5 && poses.paused.eyeL < 0.7, 'waiting is alert, paused is relaxed');
  assert.ok(poses.working.armR > 0.3 && poses.failed.headPitch > 0.25);
});

check('Reduced motion returns static expressions with no clips; quiet suppresses decorative gestures', () => {
  const c = new CharacterController(CHARACTER_PROFILES.revi, seeded(13));
  c.setReducedMotion(true); c.setMood('working'); c.react('tap'); c.react('celebrate');
  const s = sample(c, 3);
  assert.deepEqual(c.activeClips, []);
  assert.ok(range(s.map(p => p.squash)) < 1e-6 && range(s.map(p => p.eyeL)) < 1e-6, 'no motion at all');
  assert.ok(s[0].headPitch > 0.1, 'still shows the working expression');
  const q = new CharacterController(CHARACTER_PROFILES.sage, seeded(14));
  q.setQuiet(true); q.react('speak'); q.react('glance'); q.react('wave');
  assert.deepEqual(q.activeClips, []);
  q.react('tap'); assert.deepEqual(q.activeClips, ['tap'], 'direct interaction feedback still works when quiet');
  const qs = sample(q, 8);
  assert.ok(range(qs.slice(120).map(p => p.gazeX)) < 1e-6, 'no gaze wander while quiet');
});
check('Speaking gestures differ per personality and Ava only wakes briefly', () => {
  const seen = new Set<string>();
  for (const id of ['sage', 'webster', 'maildred', 'revi', 'desi', 'ava'] as const) {
    const c = new CharacterController(CHARACTER_PROFILES[id], seeded(15)); c.setMood(id === 'ava' ? 'standby' : 'ready'); run(c, 0.2);
    c.react('speak'); const s = sample(c, 1.2);
    seen.add(['lift', 'headPitch', 'lean', 'squash', 'headYaw', 'eyeL'].map(k => (range(s.map(p => p[k as keyof Pose])) > 0.05 ? k : '')).join());
    if (id === 'ava') { assert.ok(Math.max(...s.map(p => p.eyeL)) > 0.4 && Math.max(...s.map(p => p.eyeL)) < 0.8, 'eyes open a little, not fully'); assert.ok(run(c, 3).eyeL < 0.4, 'back to dozing'); }
  }
  assert.ok(seen.size >= 4, `distinct gesture signatures: ${[...seen].join(' | ')}`);
});
check('Standby Ava yawns and nods off on her own schedule', () => {
  const c = new CharacterController(CHARACTER_PROFILES.ava, seeded(16)); c.setMood('standby');
  const s = sample(c, 40, 1 / 30);
  assert.ok(Math.max(...s.map(p => p.mouthOpen)) > 0.6, 'yawn');
  assert.ok(Math.max(...s.map(p => p.headPitch)) > 0.25, 'nod-off');
  assert.ok(s.every(p => p.eyeL < 0.9), 'never fully alert');
});

check('characterMood mirrors the real presence model and never invents success', () => {
  const sage = getAiAgent('sage'), ava = getAiAgent('ava'), desi = getAiAgent('desi');
  const none = { jobs: [] as never[], sessions: [] as never[] };
  assert.equal(characterMood(ava, 'ready', none.jobs, none.sessions, false), 'standby');
  assert.equal(characterMood(desi, 'ready', none.jobs, none.sessions, false), 'unavailable');
  assert.equal(characterMood(sage, 'ready', none.jobs, none.sessions, false), 'ready');
  assert.equal(characterMood(sage, 'ready', none.jobs, none.sessions, true), 'thinking');
  const job = (extra: object) => [{ agentId: 'team-sage', running: true, control: 'auto', question: '', startedAt: 1, ...extra }] as never[];
  assert.equal(characterMood(sage, 'ready', job({ phase: 'editing' }), none.sessions, false), 'working');
  assert.equal(characterMood(sage, 'ready', job({ control: 'paused' }), none.sessions, false), 'paused');
  assert.equal(characterMood(sage, 'ready', job({ question: 'Publish?' }), none.sessions, false), 'waiting');
  const done = [{ agentId: 'team-sage', running: false, control: 'auto', question: '', startedAt: 5, outcome: 'completed' }] as never[];
  assert.equal(characterMood(sage, 'ready', done, none.sessions, false), 'completed');
  const failed = [{ agentId: 'team-sage', running: false, control: 'auto', question: '', startedAt: 5, outcome: 'failed' }] as never[];
  assert.equal(characterMood(sage, 'ready', failed, none.sessions, false), 'failed');
  const unverified = [{ agentId: 'team-sage', running: false, control: 'auto', question: '', startedAt: 5, outcome: 'unverified' }] as never[];
  assert.equal(characterMood(sage, 'ready', unverified, none.sessions, false), 'failed', 'unverified is never shown as done');
  assert.equal(moodFromActivity({ label: 'Done', tone: 'done', detail: '' }, sage), 'completed');
  assert.equal(moodFromActivity({ label: 'Needs you', tone: 'attention', detail: 'Paused — resume when you\'re ready' }, sage), 'paused');
  assert.equal(moodFromActivity({ label: 'Done', tone: 'done', detail: '' }, ava), 'standby', 'Ava stays on standby whatever a header says');
  assert.ok(AI_AGENTS.every(a => CHARACTER_PROFILES[a.id]), 'every registered agent has a build sheet');
});

console.log(`\n${checks} character engine checks passed`);
