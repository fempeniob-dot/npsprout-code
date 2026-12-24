// Unit tests for the persona sandbox profile source (Phase 3, #4).
// Run: yarn tsx --require dotenv/config tests/persona-profile.test.ts
import {
  personaProfile,
  overlayFromProfile,
  PERSONA_FREE_NEW_USER,
  PERSONA_PRO_USER,
} from '../lib/preview/persona-profile';
import { buildPreviewSettings } from '../lib/template-preview-settings';
import { GALLERY_TEMPLATES } from '../lib/website-template-gallery';

let passed = 0;
function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error('FAIL: ' + msg);
  passed++;
}

// --- persona selection -----------------------------------------------------
assert(personaProfile('self') === null, "self persona reads the real account (null fixture)");
assert(personaProfile(undefined) === null, 'undefined actor falls back to real account');
assert(personaProfile('free_new_user') === PERSONA_FREE_NEW_USER, 'free_new_user -> empty fixture');
assert(personaProfile('advanced_user') === PERSONA_PRO_USER, 'advanced_user -> Pro fixture');

// --- New Free User is completely empty (no stale/junk values possible) ------
const freeP = PERSONA_FREE_NEW_USER.practiceProfile;
assert(PERSONA_FREE_NEW_USER.name === null, 'free user has no name');
assert(freeP.practiceName === null, 'free user has no practice name');
assert(freeP.states.length === 0, 'free user has no states');
assert(freeP.zipCode === null, 'free user has no ZIP');
assert(freeP.yearsExperience === null, 'free user has no years');

const freeOverlay = overlayFromProfile(PERSONA_FREE_NEW_USER);
assert(freeOverlay.practiceName === null, 'free overlay practiceName null');
assert(freeOverlay.states === null, 'free overlay states null (empty array -> null)');
assert(freeOverlay.specialties === null, 'free overlay specialties null');
assert(freeOverlay.yearsExperience === null, 'free overlay years null');

// A free-user preview falls back to the template demo, and NEVER contains any
// real-account junk value such as a "123123" ZIP or a mismatched state.
const tmpl = GALLERY_TEMPLATES[0];
const freeSettings: any = buildPreviewSettings(tmpl, freeOverlay);
const blob = JSON.stringify(freeSettings);
assert(!blob.includes('123123'), 'free preview contains no 123123 junk');
assert(!blob.includes('85920'), 'free preview contains no 85920 junk');
assert(freeSettings.user.practiceProfile.zipCode === null, 'free preview zip stays null (no demo zip injected)');

// --- Pro User is fully populated and self-consistent ------------------------
const proOverlay = overlayFromProfile(PERSONA_PRO_USER);
assert(proOverlay.practiceName === 'Rivera Mind Health', 'pro overlay practice name');
assert(Array.isArray(proOverlay.states) && proOverlay.states![0] === 'CO', 'pro overlay state CO');
assert(proOverlay.yearsExperience === 8, 'pro overlay years = 8');
assert(proOverlay.credentials === 'PMHNP-BC', 'pro overlay credentials from certifications');
assert(proOverlay.email === 'hello@riveramindhealth.example', 'pro overlay email');

const proSettings: any = buildPreviewSettings(tmpl, proOverlay);
assert(proSettings.user.practiceProfile.practiceName === 'Rivera Mind Health', 'pro preview uses fixture practice name');
assert(proSettings.user.practiceProfile.states[0] === 'CO', 'pro preview uses fixture state');
assert(proSettings.user.practiceProfile.yearsExperience === 8, 'pro preview uses fixture years');

// --- personas never share identity (no bleed-through) -----------------------
assert(
  PERSONA_FREE_NEW_USER.practiceProfile.practiceName !== PERSONA_PRO_USER.practiceProfile.practiceName,
  'free and pro personas are distinct data sets',
);

console.log(`persona-profile.test.ts: all ${passed} assertions passed`);
