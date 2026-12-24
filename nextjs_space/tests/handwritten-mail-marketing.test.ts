import assert from 'node:assert/strict';
import { load } from 'cheerio';
import { readFileSync } from 'node:fs';

async function main() {
  const base = 'http://localhost:3000';
  const homeResponse = await fetch(`${base}/?v=redesign`);
  const referralResponse = await fetch(`${base}/referral-network`);
  assert.equal(homeResponse.status, 200);
  assert.equal(referralResponse.status, 200);
  const home = load(await homeResponse.text());
  const referral = load(await referralResponse.text());
  assert.equal(home('#handwritten-mail').length, 1);
  assert.match(home('#handwritten-mail h2').text(), /Make your next introduction personal.*with handwritten mail/);
  assert(home('#handwritten-mail').find('a[href="/referral-network#cards"]').length);
  assert(home('nav a[href="/referral-network#cards"]').text().includes('Handwritten Mail'));
  assert(home('a[href="/practice-websites"]').length, 'Keep the website entry point');
  assert.match(home('main').text(), /directory listings/, 'Keep directories visible');
  assert.equal(referral('#cards').length, 1);
  assert.equal(referral('#mail-examples').length, 1);
  assert.equal(referral('#mail-steps').length, 1);
  assert.deepEqual(referral('#mail-examples button').map((_, el) => referral(el).text()).get(), ['Introduction', 'Follow-up', 'Thank-you']);
  assert.equal(referral('#mail-examples button[aria-pressed="true"]').text(), 'Introduction');
  const studioSource = readFileSync('components/postcard-studio.tsx', 'utf8');
  const labels = studioSource.match(/const STEPS = \[(.*?)\] as const/)?.[1].match(/'([^']+)'/g)?.map(s => s.slice(1, -1));
  assert.deepEqual(referral('#mail-steps ol li > p:first-of-type').map((_, el) => referral(el).text()).get(), labels, 'Public explanation must match the member studio step order');
  const mailCopy = referral('#cards').text();
  assert.match(mailCopy, /not an NP Sprout customer mailing/);
  assert.match(mailCopy, /Visual approximation, not a production proof/);
  assert.match(mailCopy, /approval box before sending/);
  assert.match(mailCopy, /Keep patient details out of outreach/);
  assert(referral('#cards a[href="/pricing"]').length);
  assert(referral('#cards a[href="/?getstarted=1&intent=referrals"]').length);
  for (const claim of ['99%', '37×', '135%', '509%', '4.09%', 'one business day', 'AI-handwriting option', 'Cards are the only add-on']) {
    assert(!referral('body').text().includes(claim), `Outdated mail claim: ${claim}`);
  }
  for (const selector of ['a[href="#cards"]', 'a[href="#mail-steps"]']) {
    assert(referral(selector).length, `Missing mail anchor link: ${selector}`);
  }
  console.log('PASS: homepage spotlight/navigation, provider-sample disclosure, interactive-example markup, five steps matching the real studio, pricing/signup links, and removed unsupported mail claims. No mail was sent.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
