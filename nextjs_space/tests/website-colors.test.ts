import assert from 'node:assert/strict';
import { applyChanges, WebsiteChangesSchema } from '../lib/visual-builder/edit';
import { COLOR_SETTINGS, colorCode, colorValue } from '../lib/visual-builder/colors';
import { DESIGN_STYLES, contrast } from '../lib/visual-builder/design-styles';
import { buildDraft } from '../lib/website-start/pages';
import { factsFrom } from '../lib/website-start/facts';

// "Make it light blue" has to change the whole page: the large areas, the gradients and the artwork too. Made-up practice.
const facts = factsFrom({ name: 'Robin Vale' }, { credentials: ['PMHNP-BC'], specialties: ['Anxiety', 'ADHD'], phone: '512-555-0142' });
const site = (look: string) => buildDraft(facts, { look, answers: [] });
const look = (document: any, tokens: object) => applyChanges(document, WebsiteChangesSchema.parse([{ op: 'set_look', tokens }]), {});
const hue = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b); return !d ? -1 : (60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360; };
const codes = (value: string) => value.match(/#[0-9a-f]{6}/gi) || [];
const readable = (t: Record<string, string>, name: string) => {
  for (const back of [t.background, t.surface, t.tint, ...codes(t.wash)]) assert.ok(contrast(t.text, back) >= 4.5, `${name}: text on ${back}`);
  for (const back of [t.secondary, ...codes(t['wash-deep'])]) assert.ok(contrast(t['on-dark'], back) >= 4.5, `${name}: light text on ${back}`);
  assert.ok(contrast(t.primary, t['on-primary']) >= 4.5, `${name}: button`); assert.ok(contrast(t['button-deep'], t['on-button-deep']) >= 4.5, `${name}: button on dark`);
};
const LARGE = ['tint', 'wash', 'wash-deep', 'art-a', 'art-b', 'art-c', 'art-d'];

for (const style of DESIGN_STYLES) {
  const start = site(style.id);
  for (const [name, main, from, to] of [['light blue', '#5AA9E6', 185, 245], ['yellow', '#F2B705', 25, 70], ['green', '#2E7D4F', 110, 180]] as const) {
    const { document, lines } = look(start, { main }), t = document.tokens;
    for (const key of LARGE) for (const color of codes(t[key])) if (key !== 'wash') assert.ok(hue(color) === -1 || hue(color) >= from && hue(color) <= to, `${style.id} ${name}: ${key} is ${color}`);
    readable(t, `${style.id} ${name}`); assert.deepEqual(lines, ['Changed the colors']);
    for (const key of ['heading-font', 'radius', 'design-style', 'finish']) assert.equal(t[key], start.tokens[key]);
  }
}

// The way Webster did it in the test copy: every small color by name, and no main color. City Grid stayed yellow and orange.
const named = { primary: '#1D5E8C', secondary: '#143C5A', accent: '#2F7FB5', background: '#FFFFFF', surface: '#E3F1FB', text: '#12324A', muted: '#45606C', border: '#BBD7EA' };
const blue = look(site('city-grid'), named).document.tokens;
for (const [key, value] of Object.entries(named)) assert.equal(blue[key], value);
for (const key of LARGE) for (const color of codes(blue[key])) if (key !== 'wash') assert.ok(hue(color) >= 185 && hue(color) <= 245, `named: ${key} is ${color}`);
readable(blue, 'named');

// Only the button: the large areas stay.
const start = site('city-grid').tokens, button = look(site('city-grid'), { primary: '#1C6D41' }).document.tokens;
for (const key of ['tint', 'wash', 'wash-deep', 'art-a', 'surface']) assert.equal(button[key], start[key]);
assert.equal(button['art-e'], '#1C6D41'); assert.equal(button['button-deep'] === '#1C6D41' || contrast(button['button-deep'], button['on-button-deep']) >= 4.5, true);

// Members read plain words.
assert.deepEqual(look(site('city-grid'), { main: '#5AA9E6', 'heading-font': 'Literata, serif' }).lines, ['Changed the colors and fonts']);
assert.deepEqual(look(site('city-grid'), { 'button-radius': '8px', 'section-spacing': '90px' }).lines, ['Changed the corners and spacing']);
const styled = applyChanges(site('city-grid'), WebsiteChangesSchema.parse([{ op: 'set_style', ref: 'home:1', style: { 'font-size': '20px', 'background-color': '#ffffff' } }]), {}).lines[0];
assert.match(styled, /^Changed the text size and background color of "/);

// Everything green: no old color is left, the buttons too. A color chosen before does not stay then.
const change = (document: any, tokens: object, everything = false) => applyChanges(document, WebsiteChangesSchema.parse([{ op: 'set_look', tokens, ...(everything ? { everything } : {}) }]), {});
for (const style of DESIGN_STYLES) {
  const before = change(site(style.id), { tint: '#FFD0D0' }).document, was = JSON.stringify(before), after = change(before, { main: 'green' }, true).document.tokens;
  for (const key of COLOR_SETTINGS) for (const color of codes(after[key])) assert.ok(hue(color) === -1 || hue(color) >= 60 && hue(color) <= 185, `${style.id} all green: ${key} is ${color}`);
  readable(after, `${style.id} all green`); assert.equal(JSON.stringify(before), was);
}

// Every color can be changed alone. It gets the asked value, and what does not belong to it stays.
const FAMILY: Record<string, string[]> = { primary: ['on-primary', 'button-deep', 'on-button-deep', 'art-e'], secondary: ['wash-deep', 'button-deep', 'on-button-deep', 'on-primary', 'soft-dark'], tint: ['wash'] };
const SHADE: Record<string, string> = { 'wash-deep': '#123A2A', primary: '#1C6D41', secondary: '#123A2A', text: '#101010', muted: '#404040', 'on-dark': '#FFFDF0', 'soft-dark': '#E8F5E9', 'on-primary': '#FFFDF5', 'on-button-deep': '', 'button-deep': '' };
for (const id of ['city-grid', 'living-green', 'full-bloom']) for (const key of COLOR_SETTINGS) {
  const first = site(id), value = SHADE[key] ?? '#F3F8F4'; if (!value) continue;
  const { document, lines } = change(first, { [key]: value }), moved = Object.keys(document.tokens).filter(name => name !== 'own-colors' && document.tokens[name] !== first.tokens[name]);
  assert.equal(document.tokens[key], value, `${id}: ${key}`); assert.equal(document.tokens['own-colors'], key);
  for (const name of moved) assert.ok(name === key || FAMILY[key]?.includes(name), `${id}: ${key} also changed ${name}`);
  if (first.tokens[key] !== value) assert.doesNotMatch(lines[0], /-|art |tint$|wash|primary|secondary|surface|muted/, lines[0]);
}

// A color chosen alone stays when the main color changes. The rest follows.
const kept = change(change(site('city-grid'), { 'art-c': 'gold' }).document, { main: 'light blue' }).document.tokens;
assert.equal(kept['art-c'], '#FFD700'); assert.ok(hue(kept.tint) > 185 && hue(kept.tint) < 245);

// Too hard to read: the nearest shade that works, and it says so.
const pale = change(site('city-grid'), { text: '#9FB4C8' });
assert.ok(contrast(pale.document.tokens.text, '#FFFFFF') >= 4.5); assert.match(pale.lines[1], /^Used a slightly darker shade than you asked for the text color/);
const dark = change(site('city-grid'), { surface: '#556677' });
assert.ok(contrast(dark.document.tokens.text, dark.document.tokens.surface) >= 4.5); assert.match(dark.lines[1], /lighter shade than you asked for the color of the soft areas/);

// Any color value works. Gradients are for the large areas only, and nothing else gets in.
for (const [value, code] of [['light blue', '#ADD8E6'], ['#abc', '#AABBCC'], ['rgb(47, 111, 94)', '#2F6F5E'], ['hsl(120 100% 25%)', '#008000'], ['RebeccaPurple', '#663399']]) assert.equal(colorCode(value), code);
for (const value of ['blurple', 'rgba(0,0,0,.5)', 'url(x)', '#12', 'red;}']) assert.equal(colorCode(value), undefined);
assert.equal(colorValue('linear-gradient(160deg, white 0%, rgb(173, 216, 230) 60%, #abc)', true), 'linear-gradient(160deg, #FFFFFF 0%, #ADD8E6 60%, #AABBCC)');
for (const value of ['linear-gradient(red, url(x))', 'linear-gradient(red)', 'linear-gradient(red, blue);}']) assert.equal(colorValue(value, true), undefined);
assert.equal(change(site('city-grid'), { wash: 'linear-gradient(160deg, white, lightblue)' }).document.tokens.wash, 'linear-gradient(160deg, #FFFFFF, #ADD8E6)');
assert.throws(() => change(site('city-grid'), { main: 'blurple' }), /solid colour/); assert.throws(() => change(site('city-grid'), { primary: 'linear-gradient(red, blue)' }), /solid colour/);
assert.throws(() => change(site('city-grid'), { background: '#FFFFFF' }), /already looks like that/);
console.log('website-colors: ok');
