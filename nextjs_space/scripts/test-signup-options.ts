import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/db';
import { buildOAuthProviders } from '../lib/auth-providers';
import { getAuthOptions } from '../lib/auth';
import { checkOAuthIdentity } from '../lib/auth-identity-policy';
import { requestEmailChallenge, completePasswordlessSignup, describeEmailLink, consumeEmailLoginTicket, emailDigest, limitEmailAuth } from '../lib/email-auth';

const base = 'http://localhost:3000';
const run = randomBytes(10).toString('hex');
const browser = randomBytes(32).toString('hex');
const otherBrowser = randomBytes(32).toString('hex');
const email = (label: string) => `auth-qa-${run}-${label}@example.invalid`;
const emails: string[] = [];
const buckets: string[] = [`auth-test-${run}`];
let assertions = 0;
let deliveries: any[] = [];
let rejectMail = false;
const realFetch = globalThis.fetch;
function check(condition: unknown, label: string): asserts condition { assert.ok(condition, label); assertions++; }
function fixture(label: string) { const value = email(label); emails.push(value); return value; }
function deliverySecret(method: 'link' | 'code') {
  const body = deliveries.at(-1)?.body || '';
  const secret = method === 'code' ? body.match(/letter-spacing:8px">([0-9]{6})</)?.[1] : new URL(body.match(/href="([^"]+)"/)?.[1]).hash.slice(1).split('.')[1];
  check(!!secret, 'Generated message contains the requested verification proof');
  return secret as string;
}
class Client {
  cookies = new Map<string, string>();
  constructor(binding: string) { this.cookies.set('np_email_browser', binding); }
  async call(path: string, init: RequestInit = {}) {
    const response = await realFetch(base + path, { ...init, redirect: 'manual', headers: { ...init.headers, 'x-forwarded-for': `auth-test-${run}`, cookie: [...this.cookies].map(([k,v]) => `${k}=${v}`).join('; ') } });
    for (const value of response.headers.getSetCookie()) {
      const first = value.split(';')[0]; const split = first.indexOf('=');
      this.cookies.set(first.slice(0, split), first.slice(split + 1));
    }
    return response;
  }
  async verify(id: string, proof: string, origin = base) {
    return this.call('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json', origin }, body: JSON.stringify({ method: 'email-verification', challengeId: id, proof }) });
  }
  async login(provider: string, fields: Record<string, string>) {
    const csrf = await (await this.call('/api/auth/csrf')).json();
    check(!!csrf.csrfToken, 'CSRF issued');
    const response = await this.call(`/api/auth/callback/${provider}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', origin: base }, body: new URLSearchParams({ ...fields, csrfToken: csrf.csrfToken, callbackUrl: '/dashboard', json: 'true' }) });
    const result = await response.json();
    check(response.ok && !result.url?.includes('error='), 'Real authentication callback accepted');
    return (await this.call('/api/auth/session')).json();
  }
}
async function issue(address: string, method: 'link' | 'code', binding = browser) {
  const ip = `test-${run}-${randomBytes(6).toString('hex')}`; buckets.push(ip);
  const request = await requestEmailChallenge(address, method, binding, ip, base);
  return { ...request, secret: deliverySecret(method) };
}
async function denied(action: () => Promise<unknown>, label: string) {
  let failed = false; try { await action(); } catch { failed = true; }
  check(failed, label);
}

async function main() {
  globalThis.fetch = async (input: any, init?: RequestInit) => {
    if (String(input) !== 'https://apps.abacus.ai/api/sendNotificationEmail') return realFetch(input, init);
    const payload = JSON.parse(String(init?.body)); deliveries.push(payload);
    return new Response(JSON.stringify({ success: !rejectMail }), { status: rejectMail ? 503 : 200 });
  };
  try {
    const providers = await (await realFetch(base + '/api/auth/providers')).json();
    check(!!providers.credentials && !!providers['email-verification'], 'Both credential flows registered');
    check(!providers.google && !providers.apple && !providers['microsoft-entra-id'], 'Unconfigured external providers remain disabled');
    check((await realFetch(base + '/auth/email')).ok, 'Passwordless page is public');
    check((await realFetch(base + '/auth/error?error=EmailOwnershipRequired')).ok, 'Actionable auth error page is public');

    const client = new Client(browser);
    const codeEmail = fixture('code');
    const code = await issue(codeEmail, 'code');
    check(!(await prisma.user.findUnique({ where: { email: codeEmail } })), 'Requesting email never creates an account');
    const stored = await prisma.emailAuthChallenge.findUniqueOrThrow({ where: { id: code.challengeId } });
    check(stored.secretHash !== code.secret && stored.browserHash !== browser, 'Only HMAC hashes stored');
    check((await client.verify(code.challengeId, code.secret, 'https://example.invalid')).status === 403, 'Cross-origin proof submission rejected');
    check((await new Client(otherBrowser).verify(code.challengeId, code.secret)).status === 400, 'Code bound to requesting browser');
    const wrongCode = code.secret === '000000' ? '000001' : '000000';
    check((await client.verify(code.challengeId, wrongCode)).status === 400, 'Wrong code rejected');
    const accepted = await client.verify(code.challengeId, code.secret);
    check(accepted.ok, 'Correct code accepted via real signup endpoint');
    const ticket = (await accepted.json()).ticket;
    check(await consumeEmailLoginTicket(ticket, otherBrowser) === null, 'Login ticket bound to confirming browser');
    const session = await client.login('email-verification', { ticket });
    check(session.user?.email === codeEmail && session.user?.signupSource === 'email_code' && session.user?.plan === 'free', 'Code signup establishes real session with correct source and free plan');
    check(session.user.onboardingStage === 'not_started', 'New email account follows onboarding');
    check(await consumeEmailLoginTicket(ticket, browser) === null, 'Session ticket replay rejected');
    check((await client.verify(code.challengeId, code.secret)).status === 400, 'Code replay rejected');
    const dashboard = await client.call('/dashboard');
    check(dashboard.status >= 300 && dashboard.headers.get('location')?.endsWith('/onboarding'), 'Authenticated new user is routed into existing onboarding');

    const linkEmail = fixture('link');
    const link = await issue(linkEmail, 'link');
    const linkUrl = new URL(deliveries.at(-1).body.match(/href="([^"]+)"/)[1]);
    check(linkUrl.search === '' && !!linkUrl.hash, 'Magic proof is fragment-only, not a query parameter');
    const desc = await describeEmailLink(link.challengeId, link.secret);
    check(desc.email === linkEmail, 'Confirmation identifies email owner');
    check(!(await prisma.emailAuthChallenge.findUniqueOrThrow({where:{id:link.challengeId}})).consumedAt, 'Opening/inspecting a link does not consume it');
    const other = new Client(otherBrowser);
    const linkResponse = await other.verify(link.challengeId, link.secret);
    check(linkResponse.ok, 'Magic link can be explicitly confirmed on another browser');
    const linkSession = await other.login('email-verification', { ticket: (await linkResponse.json()).ticket });
    check(linkSession.user?.email === linkEmail && linkSession.user?.signupSource === 'email_link', 'Magic-link signup creates real session');
    await denied(() => describeEmailLink(link.challengeId, link.secret), 'Used link no longer reveals email');

    const existingEmail = fixture('existing');
    const password = randomBytes(24).toString('base64url');
    const created = await client.call('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: existingEmail, password, name: 'Authentication QA' }) });
    check(created.status === 201, 'Original password signup remains available');
    const original = await client.login('credentials', { email: existingEmail, password });
    check(original.user?.email === existingEmail, 'Original password login establishes session');
    const existing = await issue(existingEmail, 'code');
    const existingResponse = await client.verify(existing.challengeId, existing.secret);
    const returned = await client.login('email-verification', { ticket: (await existingResponse.json()).ticket });
    check(returned.user?.id === original.user.id, 'Verified email returns to existing account, not a duplicate');
    check((await prisma.user.findUniqueOrThrow({where:{id:original.user.id}})).password !== null, 'Email verification preserves existing password');

    const exhausted = await issue(fixture('exhausted'), 'code');
    const bad = exhausted.secret === '000000' ? '000001' : '000000';
    for (let i=0; i<5; i++) await denied(() => completePasswordlessSignup(exhausted.challengeId, bad, browser), 'Wrong attempts rejected');
    await denied(() => completePasswordlessSignup(exhausted.challengeId, exhausted.secret, browser), 'Correct code rejected after guessing limit');
    const expired = await issue(fixture('expired'), 'link');
    await prisma.emailAuthChallenge.update({ where: { id: expired.challengeId }, data: { expiresAt: new Date(Date.now()-1000) } });
    await denied(() => completePasswordlessSignup(expired.challengeId, expired.secret, browser), 'Expired link rejected');
    const race = await issue(fixture('race'), 'link');
    const raced = await Promise.allSettled([completePasswordlessSignup(race.challengeId, race.secret, browser), completePasswordlessSignup(race.challengeId, race.secret, browser)]);
    check(raced.filter(item => item.status === 'fulfilled').length === 1, 'Concurrent redemption accepts exactly once');

    const disabledEmail = fixture('disabled');
    await prisma.user.create({ data: { email: disabledEmail, role: 'fulfillment_disabled' } });
    const disabled = await issue(disabledEmail, 'code');
    await denied(() => completePasswordlessSignup(disabled.challengeId, disabled.secret, browser), 'Disabled team accounts cannot use passwordless access');
    check(await checkOAuthIdentity({ email: disabledEmail }, {type:'oauth',provider:'apple',providerAccountId:run}, {email_verified:true}) === false, 'Disabled team accounts cannot use OAuth');
    check(await checkOAuthIdentity({ email: existingEmail }, {type:'oauth',provider:'google',providerAccountId:run}, {email_verified:false}) === false, 'Unverified Google email rejected');
    check(await checkOAuthIdentity({ email: existingEmail }, {type:'oauth',provider:'apple',providerAccountId:run}, {email_verified:'true'}) === true, 'Verified Apple email supports same-email linking');
    check(await checkOAuthIdentity({ email: existingEmail }, {type:'oauth',provider:'microsoft-entra-id',providerAccountId:run}) === '/auth/email?method=code&connect=microsoft', 'Unproven Microsoft email requires mailbox verification');
    const grant = client.cookies.get('np_oauth_email_proof');
    check(!!grant, 'Verified email issues an HttpOnly OAuth-link grant');
    const msAccount = {type:'oauth',provider:'microsoft-entra-id',providerAccountId:run};
    check(await checkOAuthIdentity({email:codeEmail}, msAccount, undefined, {grant,browser}) !== true, 'Email proof cannot link a different email');
    check(await checkOAuthIdentity({email:existingEmail}, msAccount, undefined, {grant,browser:otherBrowser}) !== true, 'OAuth-link proof cannot be moved to another browser');
    check(await checkOAuthIdentity({email:existingEmail}, msAccount, undefined, {grant,browser}) === true, 'Fresh verified mailbox permits same-email Microsoft linking');
    check(await checkOAuthIdentity({email:existingEmail}, msAccount, undefined, {grant,browser}) !== true, 'OAuth-link grant cannot be replayed');
    const rateKey = `rate-${run}`; buckets.push(rateKey);
    await limitEmailAuth('test-limit', rateKey, 1, 60_000);
    await denied(() => limitEmailAuth('test-limit', rateKey, 1, 60_000), 'Database-backed request rate limit enforced');
    rejectMail = true;
    const failedEmail = fixture('delivery-failure');
    await denied(() => issue(failedEmail, 'code'), 'Delivery failure reported honestly');
    check(await prisma.emailAuthChallenge.count({where:{email:failedEmail}}) === 0, 'Failed delivery invalidates challenge');

    const keys = ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','APPLE_CLIENT_ID','APPLE_TEAM_ID','APPLE_KEY_ID','APPLE_PRIVATE_KEY','AUTH_MICROSOFT_ENTRA_ID_ID','AUTH_MICROSOFT_ENTRA_ID_SECRET'];
    const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
    try {
      const keyPair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
      Object.assign(process.env, { GOOGLE_CLIENT_ID: 'qa-client', GOOGLE_CLIENT_SECRET: randomBytes(32).toString('hex'), APPLE_CLIENT_ID:'app.test.qa', APPLE_TEAM_ID:'QATEAM1234', APPLE_KEY_ID:'QAKEY12345', APPLE_PRIVATE_KEY:keyPair.privateKey.export({type:'pkcs8',format:'pem'}).toString(), AUTH_MICROSOFT_ENTRA_ID_ID:'qa-ms-client', AUTH_MICROSOFT_ENTRA_ID_SECRET:randomBytes(32).toString('hex') });
      const configured = buildOAuthProviders() as any[];
      check(configured.length === 3, 'All three OAuth providers register when configured');
      const apple = configured.find(p => p.id === 'apple');
      const claims = jwt.verify(apple.options.clientSecret, keyPair.publicKey, { algorithms:['ES256'], audience:'https://appleid.apple.com', subject:'app.test.qa' }) as jwt.JwtPayload;
      check(claims.iss === 'QATEAM1234' && claims.exp! - claims.iat! === 300, 'Apple secret signed with correct ES256 claims and short expiry');
      const options = getAuthOptions();
      check(options.cookies?.state?.options.sameSite === 'none' && options.cookies?.nonce?.options.secure === true, 'Apple cross-site callback uses secure transient state/nonce cookies');
      check(!options.cookies?.sessionToken, 'Session-cookie security defaults preserved');
    } finally { for (const key of keys) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; } }
    console.log(JSON.stringify({ status:'PASS', assertions, emailTransport:'captured test transport (not inbox delivery)', runtime:'real signup, authentication callback, session and onboarding routes', externalOAuth:'configuration and security tests only; live provider credentials still required' }));
  } finally {
    globalThis.fetch = realFetch;
    await prisma.emailAuthChallenge.deleteMany({ where: { email: { in: emails } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    // Remove only this run's hashed throttle buckets. Never clear shared/user rate limits.
    const ids: string[] = [];
    const scopes = [['send-ip',60*60_000],['send-email',15*60_000],['send-cooldown',60_000],['test-limit',60_000],['verify-ip',15*60_000]] as const;
    for (const [scope, ms] of scopes) for (const value of [...emails,...buckets]) for (const b of [Math.floor(Date.now()/ms),Math.floor(Date.now()/ms)-1]) ids.push(emailDigest(`${scope}:${value}:${b}`));
    await prisma.emailAuthRateLimit.deleteMany({where:{id:{in:ids}}});
    await prisma.$disconnect();
  }
}
main().catch(error => { console.error('Signup options test FAILED:', error instanceof assert.AssertionError ? error.message : error instanceof Error ? error.name : 'Unknown error'); process.exitCode=1; });
