import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanSourceCss } from '../lib/visual-builder/source-css';

const MARKUP = '</p><b>x</b>';
/** Places in a stylesheet where a comment or a name can stand. */
const PLACES: Record<string, string> = {
  'before a rule': `/*${MARKUP}*/a{color:red}`,
  'inside a rule': `a{/*${MARKUP}*/color:red}`,
  'before a value': `a{color:/*${MARKUP}*/red}`,
  'inside a value': `a{margin:1px/*${MARKUP}*/2px}`,
  'after a value': `a{color:red/*${MARKUP}*/}`,
  'before the colon': `a{color/*${MARKUP}*/:red}`,
  'before !important': `a{color:red/*${MARKUP}*/!important}`,
  'inside !important': `a{color:red!/*${MARKUP}*/important}`,
  'inside a selector': `a/*${MARKUP}*/ b{color:red}`,
  'after a selector': `a/*${MARKUP}*/{color:red}`,
  'inside a query': `@media screen /*${MARKUP}*/ and (width>1px){a{color:red}}`,
  'after a query': `@media screen/*${MARKUP}*/{a{color:red}}`,
  'after an at-rule name': `@keyframes/*${MARKUP}*/ a{from{color:red}}`,
  'before a font block': `@font-face/*${MARKUP}*/{font-family:x}`,
  'in a property name': `a{x${MARKUP}:red}`,
  'in an own setting': `a{--x${MARKUP}:red}`,
  'in an own setting value': `a{--x:/*${MARKUP}*/red}`,
  'at the end': `a{color:red}/*${MARKUP}*/`,
};

for (const [place, css] of Object.entries(PLACES)) {
  test(`an imported stylesheet holds only checked CSS: ${place}`, () => {
    const cleaned = cleanSourceCss(css);
    assert.ok(!cleaned.includes('</'), cleaned);
    assert.equal(cleanSourceCss(cleaned), cleaned, 'cleaning twice gives the same text');
  });
}

test('one bad comment does not lose the rest of the stylesheet', () => {
  assert.match(cleanSourceCss(`a{color:/*${MARKUP}*/red}\n.b > .c{margin:0}`), /a\{color:\s*red\}\s*\.b > \.c\{margin:0\}/);
});

test('an ordinary imported stylesheet stays exactly as it was', () => {
  const css = `:root {\n  --brand: #0a5;\n}\n.a > .b,\n.c:hover { color: var(--brand) !important; background: url("https://example.com/a.png") }\n@media (min-width: 600px) {\n  .a { content: "\\201C"; margin: 0 }\n}\n@font-face { font-family: "X"; src: url(https://example.com/x.woff2) }`;
  assert.equal(cleanSourceCss(css), css.replace(' content: "\\201C";', ''));
});
