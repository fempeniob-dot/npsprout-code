import assert from 'node:assert/strict';
import { allowedPage, normalizeAppPath, VISION_POLICY } from '../lib/browser-vision/policy';
assert.equal(normalizeAppPath('/website'), '/my-website');
assert.equal(normalizeAppPath('/website/'), '/my-website');
assert.equal(normalizeAppPath('/website-builder/site123/stage'), '/my-website');
for (const path of ['/dashboard','/practice-info','/settings','/reviews','/listings','/referrals','/referrals/outreach','/learning/example/lesson','/content-studio']) assert.equal(allowedPage(path),true,path);
for (const path of [...VISION_POLICY.protectedRoots,'/unknown','/inbox','/inbox/thread','/website','/my-website','/my-website/settings','/website-builder','/website-builder/site123/stage','//evil.test','/website-builder/../admin','/website-builder/site%2fadmin/stage','/settings/../../admin','/api/auth','/workspace?x=1']) assert.equal(allowedPage(path),false,path);
console.log('PASS: website alias, member screens, route syntax and retained credential/payment boundaries');
