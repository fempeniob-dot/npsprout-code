// Personality + build sheet for every NP Sprout mascot. The forms reproduce the
// existing clay designs (soft matte bodies, stub arms and feet, black oval eyes
// with a highlight, small smile) as articulated 3D rigs instead of flat PNGs.
import type { AiAgent } from '@/lib/ai-team/agents';

export type CharacterId = AiAgent['id'];
export type CharacterForm = 'sprout' | 'folder' | 'envelope' | 'star' | 'blob' | 'sleeper';
export type Quirk = 'wink' | 'scan' | 'tidy' | 'bounce' | 'shy' | 'doze';

export type Personality = {
  /** 0..1 — scales reaction amplitude and speed. */
  energy: number;
  blinkEvery: [number, number];
  doubleBlink: number;
  breathRate: number;
  breathDepth: number;
  /** How often the gaze wanders and how far. */
  curiosity: number;
  gazeRange: number;
  tilt: number;
  shiftEvery: [number, number];
  yawnEvery: [number, number] | null;
  smile: number;
  brow: number;
  eyesOpen: number;
  quirk: Quirk;
  quirkEvery: [number, number];
};

export type CharacterProfile = {
  id: CharacterId;
  form: CharacterForm;
  palette: { body: string; shade: string; accent: string; accent2: string; feature: string; cheek: string };
  personality: Personality;
};

export const CHARACTER_PROFILES: Record<CharacterId, CharacterProfile> = {
  sage: {
    id: 'sage', form: 'sprout',
    palette: { body: '#3f6b4f', shade: '#2d4f3a', accent: '#6f9a63', accent2: '#4f7d52', feature: '#1b1f1c', cheek: '#9fbf8c' },
    personality: { energy: 0.72, blinkEvery: [2.8, 5.5], doubleBlink: 0.18, breathRate: 0.26, breathDepth: 0.55, curiosity: 0.7, gazeRange: 0.6, tilt: 0.7, shiftEvery: [7, 13], yawnEvery: null, smile: 0.55, brow: 0.1, eyesOpen: 1, quirk: 'wink', quirkEvery: [12, 24] },
  },
  webster: {
    id: 'webster', form: 'folder',
    palette: { body: '#4b6a8a', shade: '#3a5673', accent: '#9fb6cc', accent2: '#5f7f9f', feature: '#1b1f24', cheek: '#8fa8c2' },
    personality: { energy: 0.55, blinkEvery: [3.5, 6.5], doubleBlink: 0.1, breathRate: 0.22, breathDepth: 0.4, curiosity: 0.85, gazeRange: 0.75, tilt: 0.35, shiftEvery: [9, 16], yawnEvery: null, smile: 0.4, brow: 0, eyesOpen: 1, quirk: 'scan', quirkEvery: [8, 16] },
  },
  maildred: {
    id: 'maildred', form: 'envelope',
    palette: { body: '#6f5a8f', shade: '#574572', accent: '#8d78ad', accent2: '#5e4b7a', feature: '#1d1a22', cheek: '#a48fc4' },
    personality: { energy: 0.62, blinkEvery: [3, 6], doubleBlink: 0.12, breathRate: 0.24, breathDepth: 0.45, curiosity: 0.5, gazeRange: 0.5, tilt: 0.45, shiftEvery: [6, 11], yawnEvery: null, smile: 0.42, brow: -0.45, eyesOpen: 0.92, quirk: 'tidy', quirkEvery: [10, 20] },
  },
  revi: {
    id: 'revi', form: 'star',
    palette: { body: '#9a4f4a', shade: '#7a3b38', accent: '#b86a62', accent2: '#8a443f', feature: '#1f1818', cheek: '#d08a80' },
    personality: { energy: 0.92, blinkEvery: [2.2, 4.5], doubleBlink: 0.25, breathRate: 0.3, breathDepth: 0.65, curiosity: 0.8, gazeRange: 0.7, tilt: 0.8, shiftEvery: [4, 8], yawnEvery: null, smile: 0.6, brow: 0.15, eyesOpen: 1, quirk: 'bounce', quirkEvery: [9, 17] },
  },
  desi: {
    id: 'desi', form: 'blob',
    palette: { body: '#8a5a2b', shade: '#6d4621', accent: '#d9c3a3', accent2: '#5c3a1b', feature: '#1f1812', cheek: '#c98f5e' },
    personality: { energy: 0.45, blinkEvery: [3.2, 6.5], doubleBlink: 0.1, breathRate: 0.21, breathDepth: 0.45, curiosity: 0.4, gazeRange: 0.45, tilt: 0.4, shiftEvery: [8, 14], yawnEvery: null, smile: 0.38, brow: 0.1, eyesOpen: 0.9, quirk: 'shy', quirkEvery: [11, 22] },
  },
  ava: {
    id: 'ava', form: 'sleeper',
    palette: { body: '#a48ec4', shade: '#846fa8', accent: '#5e6fa8', accent2: '#efe6f6', feature: '#231c2b', cheek: '#d7a6b8' },
    personality: { energy: 0.25, blinkEvery: [6, 11], doubleBlink: 0, breathRate: 0.14, breathDepth: 0.8, curiosity: 0.1, gazeRange: 0.2, tilt: 0.3, shiftEvery: [10, 18], yawnEvery: [14, 26], smile: 0.3, brow: 0.05, eyesOpen: 0.22, quirk: 'doze', quirkEvery: [7, 14] },
  },
};

export function characterProfile(id: CharacterId): CharacterProfile { return CHARACTER_PROFILES[id]; }
