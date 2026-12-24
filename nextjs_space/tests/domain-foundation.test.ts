import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act, create } from 'react-test-renderer';
import { domainSettingsPresence, domainSalesEnabled, domainPracticeAllowed } from '../lib/domains/config';

// Real modules, isolated auth/database boundaries. No live writes or provider requests.
(globalThis as any).React = React;
const savedEnv = { ...process.env };
let session: any = null;
let owner: any = { role: 'user', websiteSettings: { slug: 'saved-practice', published: false, customDomain: null } };
let reads = 0;
let authCalls = 0;
let adminAllowed = false;
const loader = Module as unknown as { _load: (id: string, ...args: any[]) => any };
const originalLoad = loader._load;
const stubs: Record<string, any> = {
  'server-only': {},
  '@/auth': { auth: async () => { authCalls++; return session; } },
  '@/lib/db': { prisma: { user: { findUnique: async (query: any) => { reads++; assert.equal(query.where.id, session.user.id); return owner; } } } },
  '@/lib/admin/auth': { requireAdmin: async () => adminAllowed ? { admin: { id: 'owner-a' } } : {} },
  'next/navigation': { redirect: (path: string) => { throw new Error(`redirect:${path}`); } },
};
loader._load = function (id, ...args) { return id in stubs ? stubs[id] : originalLoad.call(this, id, ...args); };
const { getDomainAccess } = require('../lib/domains/access');
const { DomainSettingsStatus } = require('../components/domains/settings-status');
const { DomainStartPanel, CustomDomainPanel } = require('../components/custom-domain-panel');
const { default: DomainsPage } = require('../app/domains/page');
loader._load = originalLoad;

async function main() {
  delete process.env.DOMAIN_SALES_ENABLED;
  delete process.env.DOMAIN_SALES_PRACTICE_ALLOWLIST;
  assert.equal(domainSalesEnabled(), false);
  assert.equal(domainPracticeAllowed('owner-a'), false);
  assert.deepEqual(await getDomainAccess(), { state: 'disabled' });
  assert.equal(authCalls, 0);
  await assert.rejects(DomainsPage(), /redirect:\//);
  for (const flag of ['false', '1', 'yes', '']) {
    process.env.DOMAIN_SALES_ENABLED = flag;
    assert.equal(domainSalesEnabled(), false);
  }
  process.env.DOMAIN_SALES_ENABLED = ' TRUE ';
  process.env.DOMAIN_SALES_PRACTICE_ALLOWLIST = ' owner-a, owner-b ';
  assert(domainPracticeAllowed('owner-a'));
  for (const id of ['owner', 'owner-aa', '', '*', 'OWNER-A']) assert(!domainPracticeAllowed(id));
  assert.deepEqual(await getDomainAccess(), { state: 'anonymous' });
  const anonymous = renderToStaticMarkup(await DomainsPage());
  assert(anonymous.includes('domain-account-entry'));
  assert(anonymous.includes('returnTo=%2Fdomains'));
  assert(!anonymous.includes('domain-start'));
  assert.equal(reads, 0);
  session = { user: { id: 'outsider', role: 'admin' } };
  assert.deepEqual(await getDomainAccess(), { state: 'restricted' });
  assert.equal(reads, 0, 'No admin allowlist bypass');
  session = { user: { id: 'owner-a', previewActor: 'free_new_user' } };
  assert.deepEqual(await getDomainAccess(), { state: 'restricted' });
  assert.equal(reads, 0, 'Preview actor never exposes owner data');
  session.user.previewActor = null;
  const allowed = await getDomainAccess();
  assert.deepEqual(allowed, { state: 'allowed', site: { sharedUrl: 'https://npsprout.com/practice/saved-practice', published: false, hasLegacyDomain: false } });
  const html = renderToStaticMarkup(await DomainsPage());
  assert(html.includes('domain-start'));
  assert(html.includes('saved-practice'));
  assert(html.includes('Not published yet'));
  assert(!html.includes('target="_blank"'), 'Do not link an unpublished site as live');
  owner.websiteSettings = null;
  const missing = await getDomainAccess();
  assert.equal(missing.site.sharedUrl, null);
  const empty = renderToStaticMarkup(await DomainsPage());
  assert(empty.includes('Save your website draft'));
  assert(!empty.includes('/practice/your-practice'));
  owner.websiteSettings = { slug: 'saved-practice', published: true, customDomain: 'owned.example' };
  assert((await getDomainAccess()).site.hasLegacyDomain);
  assert(renderToStaticMarkup(await DomainsPage()).includes('Manage your domain'));
  for (const role of ['fulfillment', 'fulfillment_disabled', 'unknown']) {
    owner.role = role;
    assert.deepEqual(await getDomainAccess(), { state: 'restricted' });
  }
  owner = null;
  assert.deepEqual(await getDomainAccess(), { state: 'restricted' });
  assert.equal(await DomainSettingsStatus(), null);
  adminAllowed = true;
  const status = renderToStaticMarkup(await DomainSettingsStatus());
  assert(status.includes('domain-settings-status'));
  assert(!status.includes('owner-a'));
  for (const row of domainSettingsPresence()) {
    assert.deepEqual(Object.keys(row).sort(), ['configured', 'name']);
    assert.equal(typeof row.configured, 'boolean');
  }
  const site = allowed.site;
  assert.equal(CustomDomainPanel({ slug: 'draft-unsaved', published: true, domainStartSite: site }).type, DomainStartPanel);
  assert.notEqual(CustomDomainPanel({ slug: 'saved-practice', published: false }).type, DomainStartPanel);
  assert.notEqual(CustomDomainPanel({ slug: 'saved-practice', published: true, domainStartSite: { ...site, hasLegacyDomain: true } }).type, DomainStartPanel);
  let backs = 0;
  // The existing renderer package carries its own React typings; runtime versions match.
  const tree = create(React.createElement(DomainStartPanel, { site, onBack: () => { backs++; } }) as Parameters<typeof create>[0]);
  const button = (text: string) => tree.root.findAllByType('button').find((node: any) => node.children.join('') === text)!;
  act(() => button('Buy a domain').props.onClick());
  assert(JSON.stringify(tree.toJSON()).includes('Domain purchasing is not enabled yet'));
  act(() => button('Back to domain options').props.onClick());
  assert(!JSON.stringify(tree.toJSON()).includes('domain-availability-notice'));
  act(() => button('Connect a domain').props.onClick());
  assert(JSON.stringify(tree.toJSON()).includes('Automatic domain connection is not enabled yet'));
  act(() => button('My Website').props.onClick());
  assert.equal(backs, 1);
  tree.unmount();
  console.log('PASS: flag off/on, exact allowlist, anonymous/restricted/preview/owner/role gates, persisted/missing addresses, admin redaction, legacy selection, Start button interactions. No database writes or provider calls.');
}
main().finally(() => {
  for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
  Object.assign(process.env, savedEnv);
}).catch(error => { console.error(error); process.exitCode = 1; });
