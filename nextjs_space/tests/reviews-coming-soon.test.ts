// The Reviews page is coming soon, but every review task, nudge and progress step stays. None of them opens /reviews:
// they say what to do on Google, and a button opens Sprout's chat with a request that the member sends.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { focusedMode, fullMode, memberDb, memberRow, MOVES, withStubs } from './fixtures/member-db';

const COURSES = ['psychology-today', 'community-groups', 'referral-relationships', 'practice-website', 'getting-reviews'].map((slug, i) => ({ id: `c-${slug}`, slug, title: slug, order: i, lessons: [{ id: `l-${slug}`, slug: 'one', title: 'One' }] }));
const lesson = (id: string, toolSpotlight: string | null, toolName: string | null) => ({ id, slug: id, courseId: 'c-getting-reviews', title: id, order: 1, content: '{}', keyTakeaway: '', toolSpotlight, toolName, quizQuestions: [] });
const db = memberDb({ user: [memberRow()], moveTemplate: MOVES, adminConfig: fullMode, course: COURSES, lesson: [
  lesson('old-builder', '/website-builder', 'Website Builder'), lesson('old-domain', '/website-builder?view=domain', 'Domain'), lesson('old-reviews', '/reviews', 'Review Booster'), lesson('other', '/referrals?tab=discover', 'Referral Builder'), lesson('none', null, null), lesson('lookalike', '/reviews-guide', 'Guide')] });
let session: any = { user: { id: 'u1', email: 'member@example.test', role: 'user' } };
(globalThis as any).fetch = async () => { throw new Error('No AI and no network'); };
const stubs = { '@/lib/db': { prisma: db.prisma }, '@/lib/auth': { authOptions: {} }, 'next-auth': { getServerSession: async () => session }, '@/lib/analytics/server': { recordEvent: async () => {} }, '@/lib/issue-program-certificates': { issueQualifiedProgramCertificates: async () => [] } };
const load = (path: string) => withStubs(stubs, () => require(`../${path}`));
const links = load('lib/task-links'), access = load('lib/feature-access');
const growth = load('app/api/growth-os/route').GET, channels = load('app/api/channels-status/route').GET, moves = load('app/api/daily-moves/route').GET, complete = load('app/api/daily-moves/complete/route').POST;
const nudges = load('app/api/nudges/route').GET, tips = load('app/api/recommendations/route').GET, lessons = load('app/api/learning/[courseSlug]/[lessonSlug]/route').GET, progressPost = load('app/api/learning/[courseSlug]/[lessonSlug]/progress/route').POST;
const { matchArticles } = load('lib/support/matcher'), agentArticles = load('app/api/support/agent/articles/route').GET;
const { computeDashboardSummary } = load('lib/home/dashboard-summary'), { NUDGE_RULES } = load('lib/nudge-rules');
const json = async (r: Response | Promise<Response>) => (await r).json();
const noReviews = (value: unknown, what: string) => { const text = JSON.stringify(value); assert(!/"\/reviews["?#/]/.test(text), `${what} opens /reviews`); assert(!/Review Booster/.test(text), `${what} names the old tool`); };
const academy = (over = {}) => memberRow({ plan: 'free', signupSource: 'academy', ...over });
const post = (body: unknown = {}) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });

async function main() {
  // The page and the two AI routes.
  const page = load('app/(dashboard)/reviews/page').default();
  const html = renderToStaticMarkup(createElement(page.type, page.props) as any);
  assert.match(html, /Coming soon/); assert.match(html, /Reviews/); assert.doesNotMatch(html, /Generate|Review Booster/);
  for (const route of ['app/api/reviews/generate-request/route', 'app/api/review-response/route']) {
    const { POST } = load(route), kept = session, before = db.writes.length;
    const answer = await POST(post({ reviewText: 'Made-up text', recipientFirstName: 'Test' })), body = await answer.json();
    assert.equal(answer.status, 503); assert.equal(body.comingSoon, true); assert.match(body.error, /coming soon/); assert.equal(body.message ?? body.response, undefined);
    session = null; assert.equal((await POST(post())).status, 401, 'signed out'); session = kept; assert.equal(db.writes.length, before);
    assert.doesNotMatch(readFileSync(join(__dirname, `../${route}.ts`), 'utf8'), /fetch\(|API_KEY|prisma/);
  }

  // The link: Sprout, the text typed in, under the limit, and no patient details or request to write a reply.
  for (const task of Object.values<any>(links.REVIEW_TASKS)) {
    const url = new URL(links.sproutChatHref(task.ask), 'http://x');
    assert.equal(url.pathname, '/agents'); assert.equal(url.searchParams.get('agent'), 'sage'); assert.equal(url.searchParams.get('ask'), task.ask); assert(task.ask.length < 2000);
    assert.doesNotMatch(task.ask.replace('I will write the reply myself.', ''), /(write|draft) (me |a |the |my )?(reply|response)/i);
    assert(task.text.split(/[.!?](?:\s|$)/).filter(Boolean).length <= 2, 'one or two sentences');
    assert.doesNotMatch(`${task.title} ${task.text} ${task.why}`, /happy|good (visit|session)|positive|satisfied|guarantee|discount|gift/i);
  }
  assert.match(links.REVIEW_TASKS.review_request.text, /every patient the same way/); assert.match(links.REVIEW_TASKS.review_request.text, /nothing in return/); assert.match(links.REVIEW_TASKS.review_respond.text, /Never say or suggest that the person is your patient/);
  const panel = readFileSync(join(__dirname, '../components/ai-team/agents-panel.tsx'), 'utf8');
  for (const part of ["get('ask')", "get('agent')", 'slice(0, 2000)']) assert(panel.includes(part), `the Agents page still reads the link: ${part}`);

  // Daily tasks: all three review tasks are there, also with the old text saved, and nothing saved changes.
  db.tables.moveTemplate = MOVES.filter((m) => m.category === 'Reviews & Reputation');
  const saved = JSON.stringify(db.tables.moveTemplate);
  let list = (await json(moves(new Request('http://x')))).moves;
  assert.deepEqual(list.map((m: any) => m.id), ['m-ask', 'm-reply', 'm-own']);
  assert.equal(list[0].title, links.REVIEW_TASKS.review_request.title); assert.equal(list[1].description, links.REVIEW_TASKS.review_respond.text); assert.equal(list[2].title, 'Print a review card');
  for (const m of list) { assert.match(m.review.href, /^\/agents\?agent=sage&ask=/); assert.equal(links.taskHref(m), m.review.href); }
  noReviews(list, 'a daily task'); assert.equal(JSON.stringify(db.tables.moveTemplate), saved);

  // A member without the agents' chat: the sentences and "mark as done", no button.
  db.tables.user = [academy()]; list = (await json(moves(new Request('http://x')))).moves;
  assert(list.every((m: any) => m.review.href === null && links.taskHref(m) === null && m.description));
  for (const [row, open] of [[academy(), false], [academy({ plan: 'pro' }), true], [memberRow({ plan: 'free' }), true], [memberRow({ role: 'fulfillment' }), false]] as const) { db.tables.user = [row]; assert.equal(await access.agentChatOpen('u1'), open); }
  db.tables.user = [academy()]; db.tables.userCourseProgress = ['a', 'b'].map((slug) => ({ userId: 'u1', completedAt: new Date(), course: { slug } })); assert.equal(await access.agentChatOpen('u1'), true, 'open after two courses'); db.tables.userCourseProgress = [];

  // Nudges: the rule stays, and one saved with a /reviews button is rewritten when read.
  const rule = NUDGE_RULES.find((r: any) => r.id === 'unused_feature_reviews' || r.triggerRule === 'unused_feature_reviews'); assert(rule); noReviews(rule, 'the nudge rule');
  db.tables.smartNudge = [{ id: 'n1', userId: 'u1', status: 'active', triggerRule: 'unused_feature_reviews', title: 'Boost', message: '3x more', ctaLabel: 'Review Booster', ctaUrl: '/reviews', priority: 1, createdAt: new Date() }, { id: 'n2', userId: 'u1', status: 'active', triggerRule: 'website', title: 'Site', message: 'Go', ctaLabel: 'Go', ctaUrl: '/website-builder', priority: 2, createdAt: new Date() }, { id: 'n3', userId: 'u1', status: 'active', triggerRule: 'x', title: 'Same', message: 'Same', ctaLabel: 'Same', ctaUrl: '/referrals', priority: 3, createdAt: new Date() }];
  const savedNudges = JSON.stringify(db.tables.smartNudge);
  let read = (await json(nudges())).nudges; assert.equal(read[0].title, links.REVIEW_NUDGE.title); assert.equal(read[0].ctaUrl, null, 'no chat, no button');
  db.tables.user = [memberRow()]; read = (await json(nudges())).nudges;
  assert.equal(read[0].ctaUrl, links.REVIEW_CHAT_HREF); assert.equal(read[1].ctaUrl, '/my-website'); assert.equal(read[2].ctaUrl, '/referrals'); noReviews(read, 'a saved nudge'); assert.equal(JSON.stringify(db.tables.smartNudge), savedNudges);

  // Tips.
  db.tables.learningRecommendation = [{ id: 'r1', userId: 'u1', status: 'active', recType: 'feature', targetId: 'reviews', targetLabel: 'Review Booster', reason: 'Try Review Booster', metadata: '{"url":"/reviews"}', score: 2, createdAt: new Date() }, { id: 'r2', userId: 'u1', status: 'active', recType: 'course', targetId: 'x', targetLabel: 'X', reason: 'X', metadata: null, score: 1, createdAt: new Date() }];
  let tip = (await json(tips())).recommendations; assert.equal(JSON.parse(tip[0].metadata).url, links.REVIEW_CHAT_HREF); noReviews(tip, 'a saved tip'); assert.equal(tip[1].metadata, null);
  db.tables.user = [academy()]; tip = (await json(tips())).recommendations; assert.equal(JSON.parse(tip[0].metadata).url, '/learning/getting-reviews'); db.tables.user = [memberRow()];

  // Lessons: each old address, and addresses that must not change.
  const button = async (slug: string) => { const l = await json(lessons(new Request('http://x'), { params: Promise.resolve({ courseSlug: 'getting-reviews', lessonSlug: slug }) })); return [l.toolSpotlight, l.toolName]; };
  const savedLessons = JSON.stringify(db.tables.lesson);
  assert.deepEqual(await button('old-builder'), ['/my-website', 'My Website']); assert.deepEqual(await button('old-domain'), ['/my-website/settings', 'My Website']); assert.deepEqual(await button('old-reviews'), [links.REVIEW_CHAT_HREF, 'Sprout']);
  assert.deepEqual(await button('other'), ['/referrals?tab=discover', 'Referral Builder']); assert.deepEqual(await button('none'), [null, null]); assert.deepEqual(await button('lookalike'), ['/reviews-guide', 'Guide']);
  db.tables.user = [academy()]; assert.deepEqual(await button('old-reviews'), [null, null], 'no dead button in the lesson'); assert.deepEqual(await button('old-builder'), ['/my-website', 'My Website']); db.tables.user = [memberRow()];
  assert.equal(JSON.stringify(db.tables.lesson), savedLessons);
  assert.equal(links.articlePath('/reviews'), '/get-found-on-google'); assert.equal(links.articlePath('/website-builder'), '/my-website'); assert.equal(links.articlePath('/listings'), '/listings'); assert.equal(links.articlePath(null), null);

  // Support articles (matcher + agent picker): translate only relatedPath when reading; nothing saved changes.
  db.tables.supportArticle = [
    { id: 'a1', slug: 's1', title: 'Google reviews guide', category: 'reviews', body: 'Ask for Google reviews.', relatedPath: '/reviews', keywords: ['reviews', 'google'], published: true, audience: 'all' },
    { id: 'a2', slug: 's2', title: 'Practice website guide', category: 'website', body: 'Edit your website.', relatedPath: '/website-builder', keywords: ['website', 'builder'], published: true, audience: 'all' },
    { id: 'a3', slug: 's3', title: 'Custom domain guide', category: 'website', body: 'Connect your domain.', relatedPath: '/website-builder?view=domain', keywords: ['domain'], published: true, audience: 'all' },
    { id: 'a4', slug: 's4', title: 'Directory listings guide', category: 'listings', body: 'Check your listings.', relatedPath: '/listings', keywords: ['listings'], published: true, audience: 'all' },
  ];
  const savedArticles = JSON.stringify(db.tables.supportArticle);
  const matchedReviews = await matchArticles('how to get google reviews', 'free');
  assert.equal(matchedReviews[0]?.relatedPath, '/get-found-on-google');
  const matchedSite = await matchArticles('edit my practice website builder', 'free');
  assert.equal(matchedSite[0]?.relatedPath, '/my-website');
  db.tables.user = [memberRow({ role: 'admin' })];
  const picked = (await json(agentArticles(new Request('http://x/api/support/agent/articles')))).articles;
  assert.deepEqual(Object.fromEntries(picked.map((a: any) => [a.id, a.relatedPath])), { a1: '/get-found-on-google', a2: '/my-website', a3: '/my-website/settings', a4: '/listings' });
  assert.equal(JSON.stringify(db.tables.supportArticle), savedArticles, 'reading support articles changes nothing');
  db.tables.user = [memberRow()];

  // Lesson progress: quick-unlock of getting-reviews shows Sprout chat only when agentChatOpen is true.
  const quizLesson = { ...lesson('q1', '/reviews', 'Review Booster'), quizQuestions: [{ id: 'qq1', question: 'Q?', options: '["A","B"]', correctIndex: 0, explanation: 'A', order: 1 }] };
  const extraLesson = lesson('q2', null, null);
  const savedLessonsBeforeQuiz = db.tables.lesson;
  db.tables.lesson = [quizLesson, extraLesson];
  db.tables.user = [academy()]; db.tables.userLessonProgress = [];
  const resNoChat = await json(progressPost(post({ action: 'submit_quiz', answers: [0] }), { params: Promise.resolve({ courseSlug: 'getting-reviews', lessonSlug: 'q1' }) }));
  assert.equal(resNoChat.passed, true); assert.equal(resNoChat.unlockedFeature, null, 'no Sprout chat button when chat is locked');
  db.tables.user = [memberRow()]; db.tables.userLessonProgress = [];
  const resWithChat = await json(progressPost(post({ action: 'submit_quiz', answers: [0] }), { params: Promise.resolve({ courseSlug: 'getting-reviews', lessonSlug: 'q1' }) }));
  assert.equal(resWithChat.passed, true); assert.equal(resWithChat.unlockedFeature?.href, links.REVIEW_CHAT_HREF);
  db.tables.lesson = savedLessonsBeforeQuiz; db.tables.userLessonProgress = []; db.tables.actionLog = [];

  // The five steps of the Grow page. The review step is finished by marking its task as done, and by nothing else.
  db.tables.moveTemplate = MOVES; const grow = async () => json(growth()); const reviewStep = (g: any) => g.pillars.find((p: any) => p.id === 'reviews');
  let g = await grow(); assert.deepEqual(g.pillars.map((p: any) => p.id), ['psych_today', 'google', 'referrals', 'website', 'reviews']); assert.equal(g.totalPillars, 5); assert.equal(g.journey.length, 5);
  assert.equal(reviewStep(g).acted, false); assert.equal(reviewStep(g).cta.href, links.REVIEW_CHAT_HREF); assert.equal(reviewStep(g).hint, links.REVIEW_TASKS.review_request.text); assert.deepEqual(reviewStep(g).task, { moveId: 'm-ask', text: links.REVIEW_TASKS.review_request.text, chat: true }); noReviews(g, 'the Grow page');
  db.tables.user = [academy()]; g = await grow(); assert.equal(reviewStep(g).task.chat, false); assert.equal(reviewStep(g).toolHref, '/academy/getting-reviews'); assert(!JSON.stringify(g).includes('/agents')); db.tables.user = [memberRow()];
  db.tables.actionLog = [{ id: 'x', userId: 'u1', actionType: 'review_request', completed: false, points: 1, createdAt: new Date() }, { id: 'y', userId: 'u1', actionType: 'lesson_complete', completed: true, points: 1, createdAt: new Date(), completedAt: new Date() }];
  assert.equal(reviewStep(await grow()).acted, false, 'only a task marked as done counts');
  assert.equal((await json(complete(post({ moveId: reviewStep(await grow()).task.moveId })))).success, true);
  g = await grow(); assert.equal(reviewStep(g).acted, true); assert.equal(reviewStep(g).task.moveId, null, 'nothing left to mark');
  assert.equal((await json(complete(post({ moveId: 'm-ask' })))).alreadyDone, true, 'marked on the Grow page counts on Home too'); assert.equal(db.tables.actionLog.filter((l) => l.actionType === 'review_request' && l.completed).length, 1);
  const channel = (await json(channels())).channels; assert.equal(channel.length, 6); assert.equal(channel.find((c: any) => c.id === 'reviews').active, true); noReviews(channel, 'the channels card');

  // Somebody who finished everything reaches 5 of 5, and a website that is offline is never called live.
  db.tables.userLessonProgress = COURSES.map((c) => ({ userId: 'u1', completed: true, lessonId: c.lessons[0].id, lesson: { course: { slug: c.slug } } }));
  db.tables.userMilestone = ['pt_profile_optimized', 'first_gbp_post', 'first_referral_added', 'website_published'].map((milestone) => ({ userId: 'u1', milestone }));
  g = await grow(); assert.equal(g.pillarsMastered, 5); assert.equal(g.currentPillarId, null); assert.match(g.nextStep.title, /All 5 pillars/); assert.equal(g.pillars.find((p: any) => p.id === 'website').live, false); assert.match(g.pillars.find((p: any) => p.id === 'website').hint, /not live right now/);
  assert.equal((await json(channels())).channels.find((c: any) => c.id === 'website').active, false);
  db.tables.websiteSettings = [{ userId: 'u1', published: true }]; assert.equal((await grow()).pillars.find((p: any) => p.id === 'website').live, true);
  db.tables.user = [memberRow({ preferredGoal: 'patients' })]; const home = await computeDashboardSummary('u1'); assert.equal(home.goalInsight.href, links.REVIEW_CHAT_HREF); noReviews(home, 'the Home summary');
  db.tables.adminConfig = focusedMode; noReviews(await grow(), 'the Grow page in the focused release'); assert.equal((await grow()).totalPillars, 5);

  // Reviews is parked in both modes, whatever the plan or course.
  for (const mode of [fullMode, focusedMode]) { db.tables.adminConfig = mode; const a = await access.getFeatureAccess('u1'); assert(!a.unlocked.includes('reviews')); assert.equal(a.locked.find((l: any) => l.feature === 'reviews').unlockMethod, 'coming-soon'); }

  // No text or button in the app still leads a member there, except the menu entries that say "coming soon".
  const may: Record<string, string> = { 'lib/journey.ts': 'the route behind the lock check', 'lib/feature-access.ts': 'the coming soon entry and the access check', 'components/command-search.tsx': 'search entry with a Soon tag', 'app/site-map/sitemap-client.tsx': 'reads "Coming soon"', 'components/coach-tour.tsx': 'hidden guides for when the page opens', 'lib/tool-marketing-data.ts': 'public tool page', 'components/website-health-panel.tsx': 'only shown in the older builder', 'components/admin-shell.tsx': 'admin', 'components/one-click-website.tsx': 'goes away with the older builders', 'components/dashboard-shell.tsx': 'menu entry with a Soon tag', 'lib/release-notes.ts': 'history', 'lib/nudge-rules.ts': 'recognises that a member has seen the page', 'lib/onboarding-strategy-data.ts': 'admin', 'lib/support/ava-actions/registry.ts': 'pages Ava may open; it reads "Coming soon"' };
  const { execFileSync } = require('node:child_process');
  let hits = ''; try { hits = execFileSync('grep', ['-rnE', "[\"'`(]/reviews[\"'`?#)]", 'app', 'components', 'lib', '--include=*.ts', '--include=*.tsx'], { cwd: join(__dirname, '..'), encoding: 'utf8' }); } catch (e: any) { hits = e.stdout || ''; }
  const wrong = hits.split('\n').filter(Boolean).filter((l) => !may[l.split(':')[0]] && !/^(lib\/(ai-team|copilot|browser-vision|visual-builder|tool-knowledge)|components\/(ai-team|website-builder))/.test(l));
  assert.deepEqual(wrong, []);
  console.log('PASS: the Reviews page and its two AI routes say "coming soon" and use no AI; every review task, nudge and all five steps are there, open Sprout\'s chat or nothing, can be finished, and count once.');
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
