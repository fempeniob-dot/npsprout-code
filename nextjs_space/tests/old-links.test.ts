// No button, menu, tour, email or text may lead to an older website builder. New code that does so fails here.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
/** Files (or folders, ending in /) that may name the old address, each with the reason. Keep this list short. */
const EXCEPTIONS: Record<string, string> = {
  'lib/ai-team/': 'the agents recognise the old address in saved chats and tasks; changed separately from this work',
  'lib/browser-vision/': 'the agents recognise the old address in saved chats and tasks; changed separately from this work',
  'proxy.ts': 'guards the old addresses until they are gone; it opens nothing',
  'lib/task-links.ts': 'turns a saved old address into the new one',
  'lib/feature-access.ts': 'routeToFeature: an old bookmark still gets the right access check',
};

const files: string[] = [];
const walk = (dir: string) => {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const path = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) walk(path); else if (/\.(tsx?|jsx?|mjs|cjs|json|py)$/.test(e.name)) files.push(path);
  }
};
for (const dir of ['app', 'components', 'lib', 'hooks', 'scripts', 'prisma', 'types']) walk(dir);
files.push('proxy.ts');

/** An address in code: after a quote, a bracket, a domain or a template value. Not a file path or an API address. */
const OLD_LINK = /(?<![\w@.-])\/website-builder(?![\w-])/;
const isLink = (line: string) => OLD_LINK.test(line.replace(/@\/[\w./()[\]-]*|\.{1,2}\/[\w./()[\]-]*|\/(?:api|tools|components|app|lib)\/[\w./()[\]${}-]*/g, ''));
const excepted = (file: string, list: Record<string, string>) => Object.keys(list).some((k) => (k.endsWith('/') ? file.startsWith(k) : file === k));

for (const yes of ["href: '/website-builder'", 'href="/website-builder?view=domain"', '`${appUrl}/website-builder"', 'router.push(`/website-builder/${id}/stage`)', "'/website-builder#easy-start'"]) assert(isLink(yes), yes);
for (const no of ["import x from '@/components/website-builder/look'", "fetch('/api/website-builder/1/save')", "'/tools/website-builder'", "'website-builder'", "'/my-website'"]) assert(!isLink(no), no);

const found = files.flatMap((file) => readFileSync(join(root, file), 'utf8').split('\n').map((line, i) => ({ file, line, at: `${file}:${i + 1}  ${line.trim().slice(0, 140)}` }))).filter((l) => isLink(l.line));
const wrong = found.filter((l) => !excepted(l.file, EXCEPTIONS));
assert.deepEqual(wrong.map((l) => l.at), [], 'These lines lead to an older website builder. Use /my-website, or /my-website/settings for the address, domain, search details and visits.');
const unused = Object.keys(EXCEPTIONS).filter((k) => !found.some((l) => excepted(l.file, { [k]: '' })));
assert.deepEqual(unused, [], 'These exceptions are no longer needed: take them off the list.');
console.log(`PASS: ${files.length} source files hold no link to an older website builder outside ${Object.keys(EXCEPTIONS).length} exceptions.`);
