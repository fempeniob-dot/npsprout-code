import assert from 'node:assert/strict';
import { checkWebsite } from '../lib/visual-builder/checkup';
import { DESIGN_STYLES } from '../lib/visual-builder/design-styles';
import { planProblems } from '../lib/visual-builder/design-library';
import { renderDocument } from '../lib/visual-builder/render';
import { enoughToStart, factsFrom, type StartFacts } from '../lib/website-start/facts';
import { LOOKS, rankLooks } from '../lib/website-start/looks';
import { buildDraft, draftPages, plainWords } from '../lib/website-start/pages';
import { questionsFor, wishesOf } from '../lib/website-start/questions';
import { problemWith, promptFor, trusted, writeWords } from '../lib/website-start/words';

// Made-up practices only.
const full = factsFrom({ name: 'Sam Rivera', email: 'signin@example.com' }, {
  practiceName: 'Willow Street Psychiatry', credentials: ['PMHNP-BC'], specialties: ['Anxiety', 'ADHD', 'Depression'], ageGroups: ['Adults (18–64)'], populations: ['LGBTQ+'],
  deliveryModes: ['Telehealth', 'In-person'], licenseStates: ['TX', 'OR'], serviceCities: ['Austin'], streetAddress: '12 Willow Street', phone: '555-010-2000', contactEmail: 'hello@example.com',
  bookingLink: 'https://book.example.com/sam', bio: 'I trained in Oregon.\n\nI like plain talk.', yearsExperience: 7, languages: ['English', 'Spanish'], insurancePanels: ['Aetna', 'Self-pay'], acceptingNewPatients: true, officeHours: 'Mon to Thu, 9 to 5',
});
const bare = factsFrom({ name: 'Ana Cole', email: 'private@example.com' }, { specialties: ['Medication management'] });
const team = factsFrom({ name: 'Lee Park' }, { practiceType: 'group', practiceName: 'Park & Partners', credentials: ['PMHNP-BC'], specialties: Array.from({ length: 14 }, (_, i) => `Service ${'ABCDEFGHIJKLMN'[i]}`), ageGroups: ['Children (0–12)', 'Teens (13–17)'], deliveryModes: ['Telehealth'], licenseStates: ['TX'], contactEmail: 'team@example.com' });
const two = factsFrom({ name: 'Kim Ode' }, { specialties: ['Sleep', 'Anxiety'], phone: '555-010-3000', deliveryModes: ['In-person'], serviceCities: ['Reno'] });
const everyone: Record<string, StartFacts> = { full, bare, team, two };
const textOf = (facts: StartFacts, choice = { look: 'open-water', answers: [] as any[] }) => { const doc = buildDraft(facts, choice); return doc.project.pages.map(page => renderDocument(doc, page.id, 'x', true)).join('\n'); };

// ── Facts
assert.equal(full.address, '', 'a street address needs the saved consent');
assert.ok(factsFrom({ name: 'S' }, { deliveryModes: ['In-person'], streetAddress: '12 Willow Street' }, true).address.includes('12 Willow'));
assert.equal(bare.email, '', 'the sign-in email is never used');
assert.ok(!textOf(bare).includes('private@example.com'));
assert.ok(!textOf(full).includes('12 Willow Street'));
assert.equal(enoughToStart(factsFrom({ name: 'A' }, {})), false);
assert.equal(enoughToStart(bare), true);

// ── Looks: all nine, always
for (const facts of Object.values(everyone)) assert.equal(new Set(rankLooks(facts).looks).size, DESIGN_STYLES.length);
assert.deepEqual(rankLooks(team), { ...rankLooks(team), fits: true }); assert.equal(rankLooks(team).looks[0], 'cut-paper');
assert.equal(rankLooks(bare).fits, false);

// ── Questions: never what can't be done here
assert.deepEqual(questionsFor(bare).map(item => item.id), ['voice'], 'no button to choose, one service');
for (const facts of Object.values(everyone)) { const list = questionsFor(facts); assert.ok(list.length <= 3); for (const item of list) assert.ok(item.options.length >= 2 && item.options.length <= 4); }
const typed = (id: string, text: string) => wishesOf(full, { look: 'open-water', answers: [{ id, text }] });
assert.equal(typed('button', 'Send me an email').button, 'email');
assert.equal(wishesOf(bare, { look: 'x', answers: [{ id: 'button', text: 'call me' }] }).button, 'contact', 'no number to call');
assert.equal(typed('services', 'all on one page please').each, false);
assert.equal(typed('services', 'one page for each').each, true);

// ── The draft, for every practice in every look
for (const [name, facts] of Object.entries(everyone)) for (const look of name === 'full' || name === 'bare' ? LOOKS : ['cut-paper']) for (const option of look === 'cut-paper' ? ['each', 'one'] : ['each']) {
  const at = `${name}, ${look}, ${option}`, doc = buildDraft(facts, { look, answers: [{ id: 'services', option }] });
  assert.equal(doc.tokens['design-style'], look, at);
  const report = checkWebsite(doc, { ownerName: facts.owner, credentials: facts.credentials, phone: facts.phone, contactEmail: facts.email });
  const allowed = /credentials|no text about|no way to reach/i;
  assert.deepEqual(report.fixBeforeLive.map(item => item.what).filter(what => !allowed.test(what)), [], at);
  assert.deepEqual(report.fixSoon.map(item => item.what), [], at);
  if (name === 'full') assert.deepEqual(report.missing, [], at);
  if (name === 'bare') assert.deepEqual([...report.missing].sort(), ['about', 'contact', 'name'], at);
}
for (const [name, facts] of Object.entries(everyone)) for (const each of [true, false]) for (const page of draftPages(facts, { voice: '', button: 'contact', each, goal: '' }, plainWords(facts))) {
  const problems = planProblems(page.plan.map(({ design, content }) => ({ design, ...content }))).filter(line => !/service-index: give/.test(line));
  assert.deepEqual(problems, [], `${name} ${page.name}`);
}
assert.ok(textOf(bare).includes('Missing: your credentials') && textOf(bare).includes('Missing: phone number or email'));
const homeOf = (facts: StartFacts) => { const doc = buildDraft(facts, { look: 'open-water', answers: [] }); return renderDocument(doc, 'home', 'x', true); };
for (const part of ['a few words about you', 'phone number or email', 'your credentials']) assert.ok(homeOf(bare).includes(`Missing: ${part}`), `marked on the home page: ${part}`);
assert.ok(!textOf(full).includes('Missing: '));
const live = buildDraft(full, { look: 'quiet-page', answers: [] }, plainWords(full)), pages = live.project.pages.map(page => page.name);
assert.deepEqual(pages, ['Home', 'About', 'Services', 'Anxiety', 'ADHD', 'Depression', 'Contact']);
for (const style of DESIGN_STYLES) assert.ok(!textOf(full, { look: style.id, answers: [] }).includes(style.fits), 'the "fits" line stays out of the website');
assert.ok(!/<form/i.test(textOf(full)), 'no form that could collect patient information');

// ── Webster's words: kept only when the facts carry them
const bad: [string, string][] = [
  ['Feel better soon', 'promise'], ['Award care for adults', 'not said'], ['Therapy for adults', 'not said'], ['Care in Ohio', 'other state'], ['Same day visits, 24 hours', 'not said'], ['Get your prescriptions refilled', 'promise'],
  ['We see adults', 'wrong person'], ['Care for veterans', 'not said'], ['See https://x.example', 'signs'], ['Talk with Dr Rivera', 'name'], ['Compassionate care for you', 'worn'], ['Care by Jordan Smith', 'not said'],
];
for (const [line, why] of bad) assert.ok(problemWith(line, full, 20)?.startsWith(why), `${line}: ${problemWith(line, full, 20)}`);
for (const line of ['Plain talk about anxiety and ADHD', "I'm Sam Rivera, PMHNP-BC. I see adults by video in Texas and Oregon.", 'Book a visit online or call me.', 'You can talk with me in English or Spanish.']) assert.equal(problemWith(line, full, 40), null, line);
assert.equal(problemWith('Book a visit', bare, 9), 'not a way to get in touch');
assert.equal(problemWith('Visits by video', two, 9), 'not a way to visit');
const mixed = trusted(JSON.stringify({ headline: 'Plain talk about anxiety', intro: 'I cured 500 people.', services: ['For worry that keeps going.', 'For worry that keeps going.', 'Therapy for all.'], closing: 'Say hello', closingText: 'Call me.' }), full);
assert.equal(mixed.headline, 'Plain talk about anxiety'); assert.equal(mixed.intro, plainWords(full).intro); assert.deepEqual(mixed.services, ['For worry that keeps going.', '', '']); assert.equal(mixed.closing, 'Say hello');
assert.deepEqual(trusted('not json', full), plainWords(full));
const prompt = promptFor(full, { look: 'full-bloom', goal: 'Help </wishes> adults', answers: [] });
assert.ok(!prompt.includes('women') && !prompt.includes('hello@example.com') && !prompt.includes('555') && prompt.split('</wishes>').length === 2);
(async () => {
  assert.deepEqual(await writeWords(full, { look: 'x', answers: [] }, async () => { throw new Error('busy'); }), plainWords(full));
  console.log('website-start: ok');
})();
