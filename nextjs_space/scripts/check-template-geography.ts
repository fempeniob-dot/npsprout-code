/**
 * NPS-BUG-002 guard — no gallery template may render another state's place name.
 *
 *   cd nextjs_space && yarn tsx --require dotenv/config scripts/check-template-geography.ts
 *
 * Builds every template preview twice: once personalized to an Alaska practice and once with no
 * personalization at all. Neither may contain a US state name other than the real one, nor the
 * template's own demo city. This is the regression gate for the hardcoded "Austin and Texas" copy.
 */
import assert from 'node:assert/strict';
import { GALLERY_TEMPLATES } from '../lib/website-template-gallery';
import { buildPreviewSettings } from '../lib/template-preview-settings';
import { US_STATES } from '../lib/us-states';

const REAL = { city: 'Anchorage', states: ['AK'] };

function copyOf(settings: { heroSubtitle?: string | null; aboutContent?: string | null }) {
  return `${settings.heroSubtitle ?? ''} ${settings.aboutContent ?? ''}`;
}

function main() {
  let checked = 0;
  for (const template of GALLERY_TEMPLATES) {
    const personalized = copyOf(buildPreviewSettings(template, REAL));
    for (const state of US_STATES) {
      if (state.code === 'AK') continue;
      assert.ok(
        !new RegExp(`\\b${state.name}\\b`).test(personalized),
        `${template.id}: hero/about copy still names ${state.name} when previewed for Alaska`,
      );
    }
    if (template.demo.city && template.demo.city !== REAL.city) {
      assert.ok(
        !new RegExp(`\\b${template.demo.city}\\b`).test(personalized),
        `${template.id}: demo city ${template.demo.city} leaked into hero/about copy`,
      );
    }

    const anonymous = copyOf(buildPreviewSettings(template));
    if (template.demo.city) {
      assert.ok(
        !new RegExp(`\\b${template.demo.city}\\b`).test(anonymous),
        `${template.id}: demo city ${template.demo.city} leaked with no personalization`,
      );
    }
    checked += 1;
  }
  console.log(`PASS: ${checked} templates render no foreign state name or demo city in hero/about copy, personalized and unpersonalized.`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
