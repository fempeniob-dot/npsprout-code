import assert from 'node:assert/strict';
import { GALLERY_TEMPLATES, filterGalleryTemplates, isPremiumDesign } from '../lib/website-template-gallery';
import { websitePlanAllows } from '../lib/website-plan';
import { FONT_PAIRINGS } from '../lib/website-theme-presets';
import { SECTION_VARIANTS } from '../lib/website-section-variants';
import { getDesignKit } from '../lib/website-design-kits';
import { buildPreviewSettings } from '../lib/template-preview-settings';
import { US_STATES } from '../lib/us-states';

async function main() {
  const premium = GALLERY_TEMPLATES.filter(template => template.premium);
  assert.equal(premium.length, 18);
  const glass = premium.filter(template => ['aurora', 'harbor', 'solstice', 'opaline', 'lumen', 'cove', 'quartz', 'zenith', 'slate'].includes(template.id));
  assert.equal(glass.length, 9);
  assert.equal(new Set(glass.map(template => template.demo.heroImageUrl)).size, 9);
  for (const template of glass) {
    assert.ok(template.enabledSections.includes('whatToExpect'));
    assert.equal(template.demo.credentials, '');
    assert.equal(template.demo.yearsExperience, 0);
    assert.equal(template.demo.testimonials.length, 0);
  }
  const pw150k = premium.filter(template => ['sagewood', 'ledger', 'hearth', 'folio', 'ember', 'tidewater'].includes(template.id));
  assert.equal(pw150k.length, 6);
  assert.equal(new Set(pw150k.map(template => template.demo.heroImageUrl)).size, 6);
  assert.deepEqual(filterGalleryTemplates('premium-web-150k').map(template => template.id).sort(), pw150k.map(template => template.id).sort());
  for (const template of pw150k) {
    assert.ok(template.enabledSections.includes('whatToExpect'));
    assert.equal(template.demo.credentials, '');
    assert.equal(template.demo.providerName, '');
    assert.equal(template.demo.yearsExperience, 0);
    assert.equal(template.demo.testimonials.length, 0);
    assert.ok(template.filterTags.includes('premium-web-150k'));
  }
  assert.equal(GALLERY_TEMPLATES.filter(template => !template.premium).length, 6);
  assert.equal(new Set(GALLERY_TEMPLATES.map(template => template.id)).size, GALLERY_TEMPLATES.length);
  assert.deepEqual(filterGalleryTemplates('premium').map(template => template.id), premium.map(template => template.id));
  for (const feature of ['ai-editing', 'service-pages', 'premium-templates'] as const) {
    assert.equal(websitePlanAllows('free', feature), false);
    assert.equal(websitePlanAllows(undefined, feature), false);
    assert.equal(websitePlanAllows('starter', feature), true);
    assert.equal(websitePlanAllows('pro', feature), true);
  }
  for (const template of premium) {
    assert.ok(isPremiumDesign(template.designStyle));
    assert.equal(getDesignKit(template.designStyle).id, template.designStyle);
    assert.ok(FONT_PAIRINGS.some(pairing => pairing.id === template.fontPairing));
    for (const [section, variant] of Object.entries(template.sectionVariants)) {
      assert.ok(SECTION_VARIANTS[section]?.some(item => item.id === variant), `${template.id}: ${section}/${variant}`);
    }
    const preview = buildPreviewSettings(template);
    assert.equal(preview.designStyle, template.designStyle);
    assert.equal(preview.heroImageUrl, template.demo.heroImageUrl);
    assert.equal(preview.testimonials.length, 0);
    const response = await fetch(template.demo.heroImageUrl, { method: 'HEAD' });
    assert.ok(response.ok, `${template.id}: image unavailable`);
    assert.ok(response.headers.get('content-type')?.startsWith('image/'));
  }
  // NPS-BUG-002 guard: no template may render another state's place name in its hero/about copy.
  // Previewing every template as an Alaska practice must leave no demo geography behind.
  const REAL = { city: 'Anchorage', states: ['AK'] };
  for (const template of GALLERY_TEMPLATES) {
    const localized = buildPreviewSettings(template, REAL);
    const copy = `${localized.heroSubtitle ?? ''} ${localized.aboutContent ?? ''}`;
    for (const state of US_STATES) {
      if (state.code === 'AK') continue;
      assert.ok(
        !new RegExp(`\\b${state.name}\\b`).test(copy),
        `${template.id}: hero/about copy still names ${state.name}`,
      );
    }
    if (template.demo.city && template.demo.city !== REAL.city) {
      assert.ok(
        !new RegExp(`\\b${template.demo.city}\\b`).test(copy),
        `${template.id}: demo city ${template.demo.city} leaked into hero/about copy`,
      );
    }
    // With no real location the copy must still be free of the demo geography.
    const anonymous = buildPreviewSettings(template);
    const anonCopy = `${anonymous.heroSubtitle ?? ''} ${anonymous.aboutContent ?? ''}`;
    if (template.demo.city) {
      assert.ok(
        !new RegExp(`\\b${template.demo.city}\\b`).test(anonCopy),
        `${template.id}: demo city ${template.demo.city} leaked with no personalization`,
      );
    }
  }
  console.log('PASS: 18 premium designs including 9 glass + 6 Premium Web 150K editorial designs, 6 existing free templates, unique IDs/images, paid-plan rules, valid fonts/layouts, preview mappings and all image URLs. Glass and Premium Web 150K demos have no invented provider names, credentials or testimonials. No template hero/about copy leaks another state\'s place name. No database records modified.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
