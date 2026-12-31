import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanPageCss, readPageHtml, valueProblem, type PageRules } from '../lib/visual-builder/page-code';
import { cleanNode, renderNode } from '../lib/visual-builder/render';

const rules: PageRules = {
  link: href => (/^(page:[\w-]+|#[\w-]+|tel:|mailto:|https:\/\/)/.test(href) ? { use: href } : { why: 'is not an address that can be used' }),
  image: src => (src === '/api/visual-media/one' ? { use: src } : { why: 'is not in the library' }),
};
/** The way a visitor gets it: read, saved, checked again and written out. */
const shown = (html: string) => { const read = readPageHtml(html, rules); return { ...read, html: read.nodes.map(node => renderNode(cleanNode(JSON.parse(JSON.stringify(node))))).join('') }; };

test('a whole page keeps its structure, drawing, classes and ids', () => {
  const page = shown(`<header class="top"><nav id="site-menu" aria-label="Main"><a href="page:home">Home</a></nav></header>
    <main><section id="start" class="hero" style="padding: 4rem 1rem; background: linear-gradient(in oklch, #fff, #cde)"><h1>Calm care in <em>Tampa</em></h1>
    <svg viewBox="0 0 100 40" aria-hidden="true"><defs><linearGradient id="sky" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="var(--primary)"/></linearGradient><mask id="m"><rect width="100" height="40" fill="#fff"/></mask></defs><path d="M0 0L10 10" fill="url(#sky)" mask="url(#m)"/><use href="#m"/></svg>
    <figure><img src="/api/visual-media/one" alt="The office"><figcaption>Our <small>small</small> office</figcaption></figure></section></main><footer>Bye</footer>`);
  assert.deepEqual(page.left, []);
  for (const part of ['<header class="top">', 'id="site-menu"', 'id="start"', '<em>Tampa</em>', 'linear-gradient(in oklch', '<linearGradient', 'viewBox="0 0 100 40"', 'fill="url(#sky)"', 'mask="url(#m)"', 'href="#m"', '<figcaption>', '<small>small</small>', '<main>', '<footer']) assert.ok(page.html.includes(part), `${part}\n${page.html}`);
});

test('nothing that runs or loads from outside gets through, and Webster is told', () => {
  const attacks = [
    '<img src="x" onerror="steal()">', '<p onclick="steal()">Hi</p>', '<a href="javascript:steal()">Go</a>', '<a href=" java&#10;script:steal()">Go</a>', '<a href="data:text/html,<b>x">Go</a>',
    '<iframe src="https://evil.example"></iframe>', '<object data="https://evil.example"></object>', '<embed src="https://evil.example">', '<link rel="stylesheet" href="https://evil.example/a.css">', '<base href="https://evil.example/">',
    '<svg><foreignObject><iframe src="https://evil.example"></iframe></foreignObject></svg>', '<svg><animate attributeName="href" to="javascript:steal()"/></svg>', '<svg><set attributeName="onclick" to="steal()"/></svg>', '<svg><image href="https://evil.example/a.png"/></svg>', '<svg><use href="https://evil.example/a.svg#x"/></svg>', '<svg><use xlink:href="data:image/svg+xml,x#x"/></svg>', '<svg><script>steal()</script></svg>', '<svg onload="steal()"></svg>',
    '<svg><rect fill="url(https://evil.example/a)"/></svg>', '<div style="background:url(https://evil.example/a.png)">x</div>', '<div style="background:u\\72l(https://evil.example)">x</div>', '<div style="--x:url(//evil.example)">x</div>', '<img src="/api/visual-media/one" srcset="https://evil.example/a 2x" alt="x">',
    '<math><mtext><img src=x onerror=steal()></mtext></math>', '<video src="https://evil.example/a.mp4" autoplay></video>', '<input name="diagnosis">', '<meta http-equiv="refresh" content="0;url=https://evil.example">', '<noscript><p title="</noscript><img src=x onerror=steal()>"></noscript>',
    '<svg><style>*{background:url(https://evil.example)}</style></svg>', '<svg><desc><img src=x onerror=steal()></desc></svg>', '<svg><title><style><img src=x onerror=steal()></style></title></svg>', '<p title="x&quot; onmouseover=&quot;steal()">Hi</p>', '<template><img src=x onerror=steal()></template>', '<button formaction="javascript:steal()" type="submit">Go</button>', '<a href="https://ok.example" ping="https://evil.example">Go</a>',
  ];
  for (const attack of attacks) {
    const page = shown(attack);
    // Text that was escaped is only text, so the check looks at real tags.
    const tags = page.html.replace(/"[^"]*"/g, value => (/^"(javascript|data|https:\/\/evil|\/\/evil)/i.test(value) ? value : '""'));
    assert.ok(!/<(script|iframe|object|embed|link|base|meta|foreignObject|animate|set|image|video|input|math|style|template)\b/i.test(tags), `${attack}\n${page.html}`);
    assert.ok(!/<[^>]*\s(on\w+|srcset|ping|formaction)=/i.test(tags), `${attack}\n${page.html}`);
    assert.ok(!/<[^>]*(evil\.example|javascript:|data:)/i.test(page.html), `${attack}\n${page.html}`);
  }
  assert.ok(shown('<p onclick="x()">Hi</p>').left[0].includes('sealed frame'));
  assert.ok(shown('<a href="nowhere">Book</a>').left[0].includes('Book'));
});

test('his own styles and scripts are taken out of the HTML and handed over', () => {
  const page = shown('<style>.a{color:red}</style><p class="a">Hi</p><script>draw()</script>');
  assert.equal(page.css, '.a{color:red}'); assert.deepEqual(page.scripts, ['draw()']); assert.equal(page.html, '<p class="a">Hi</p>');
});

test('the contact form and the pause button are the app’s own', () => {
  const page = shown('<form action="https://evil.example"><input name="symptoms"><button>Send</button></form><np-pause></np-pause>');
  assert.ok(!page.html.includes('symptoms') && !page.html.includes('evil')); assert.ok(page.html.includes('<form')); assert.ok(page.html.includes('data-vb-pause')); assert.equal(page.left.length, 1);
  assert.ok(shown('<np-form></np-form>').html.includes('<form'));
});

test('names that belong to the builder can’t be used', () => assert.ok(!/vb-code|vbd-|data-vb-ref|data-vb-missing/.test(shown('<div class="vb-code-1 vbd-pic mine" data-vb-ref="x" data-vb-missing="y">x</div>').html)));

test('a full stylesheet stays, with movement, layers of rules and measured colours', () => {
  const css = `:root{--primary:#123456;--mine:3px} /* note */ @media (width < 700px){.a{display:grid}} @supports (display:grid){.b{color:color-mix(in oklch, var(--primary) 40%, white)}}
    @property --turn{syntax:"<angle>";inherits:false;initial-value:0deg} @keyframes drift{to{transform:translateX(20px)}} .c{animation:drift 14s linear infinite;&:hover{opacity:.9}} .d::before{content:"";background:url("/api/visual-media/one");mask-image:url(#m)} .e:not(.f):nth-child(2n+1)>a{position:sticky;top:0} @container (min-width:20rem){.g{padding:clamp(1rem,2vw,3rem)}}`;
  const read = cleanPageCss(css, rules.image);
  assert.deepEqual(read.left, []); assert.deepEqual(read.tokens, { primary: '#123456' }); assert.equal(read.moves, true);
  for (const part of ['--mine', '@media (width < 700px)', '@supports', 'color-mix(in oklch', '@property --turn', '<angle>', '@keyframes drift', '&:hover', 'url("/api/visual-media/one")', ':nth-child(2n+1)>a', 'sticky', '@container', 'clamp(']) assert.ok(read.css.includes(part), `${part}\n${read.css}`);
  assert.ok(!read.css.includes('--primary:') && !read.css.includes('note'));
});

test('a stylesheet can’t load, run, break out or put facts in the design', () => {
  for (const bad of ['@import "https://evil.example/a.css";', '@import url(//evil.example);', '@font-face{font-family:x;src:url(https://evil.example/a.woff2)}', '.a{background:url(https://evil.example/a.png)}', '.a{background:URL( "//evil.example/a" )}', '.a{background:u\\72l(https://evil.example)}', '.a{background:image-set("https://evil.example/a" 1x)}', '.a{background:-webkit-image-set("https://evil.example/a" 1x)}', '.a{background:src("https://evil.example/a")}', '.a{--x:url(https://evil.example)}',
    '.a{color:red}</style><script>steal()</script>', '.a::after{content:"</style><script>steal()</script>"}', '.a[title="</style><img src=x onerror=steal()>"]{color:red}', '@media screen{</style><script>steal()</script>{color:red}}', '.a{behavior:url(x)}', '.a{width:expression(steal())}', '@namespace url(https://evil.example);', '@charset "x";', '.a{background:url(/api/visual-media/other)}', '.a{color:red;/*</style><script>steal()</script>*/}', '.a{color:/*</style><script>*/red}', '.a/*</style><script>*/{color:red}', '@media /*</style><script>*/ screen{.a{color:red}}',
    'input[value^="a"]{background:url(https://evil.example/?a)}', '.a{background:url(https://evil.example/a.png']) {
    const { css } = cleanPageCss(bad, rules.image);
    assert.ok(!/evil|<\/style|<script|steal|@import|@font-face|visual-media\/other/i.test(css), `${bad}\n${css}`);
  }
  assert.ok(valueProblem('content', '"Call 555 0100"', rules.image)); assert.equal(valueProblem('content', '"→"', rules.image), null); assert.equal(valueProblem('content', 'counter(step)', rules.image), null);
  assert.ok(cleanPageCss('.vb-pause{display:none}.vb-pause:hover{opacity:0}[data-vb-pause]{opacity:0}').left.length >= 2);
});

test('one broken line does not lose the rest', () => {
  const read = cleanPageCss('.a{color:red;background:url(https://evil.example)}.b{color:blue}', rules.image);
  assert.ok(read.css.includes('red') && read.css.includes('blue')); assert.equal(read.left.length, 1);
  const page = shown('<section><h2>One</h2><video></video><p>Two</p></section>');
  assert.ok(page.html.includes('One') && page.html.includes('Two')); assert.equal(page.left.length, 1);
});

test('his CSS is saved, cleaned again, and wins over the app’s starting styles on its page only', async () => {
  const { renderDocument, validateDocument } = await import('../lib/visual-builder/render');
  const page = (id: string, extra = {}) => ({ id, name: id, slug: id === 'home' ? '' : id, frames: [{ component: { type: 'wrapper', components: readPageHtml(`<section class="hero"><h2>${id}</h2><div class="mist"></div></section>`, rules).nodes } }], ...extra });
  const raw = { version: 1, name: 'x', homePage: 'home', context: {}, tokens: { 'heading-font': 'Fraunces, serif' }, project: { styles: [], pages: [page('home', { ownCss: '.mist{animation:drift 20s linear infinite}@keyframes drift{to{opacity:.5}}h2{font-weight:900;font-family:Sora,sans-serif;background:url(https://evil.example)}' }), page('about')] }, ownCss: '.hero{color:red}</style><script>steal()</script>', reusable: [] };
  const saved = validateDocument(raw), home = renderDocument(saved, 'home', 's'), about = renderDocument(saved, 'about', 's');
  assert.ok(!/evil|steal/.test(home)); assert.ok(home.includes('@layer vb-base{')); assert.ok(home.includes('font-weight:900') || home.includes('font-weight: 900')); assert.ok(!about.includes('drift'));
  assert.ok(home.includes('family=Fraunces:') && home.includes('family=Sora:') && home.includes('900')); assert.ok(!about.includes('Sora'));
  assert.equal(home.match(/<label data-vb-pause/g)?.length, 1); assert.ok(/class="hero vb-moving"/.test(home)); assert.ok(!about.includes('<label data-vb-pause'));
  const none = validateDocument({ ...raw, ownCss: undefined, project: { styles: [], pages: [page('home')] } });
  assert.ok(!('ownCss' in none) && !renderDocument(none, 'home', 's').includes('@layer'));
});

test('any Google Font can be chosen, and an unknown one is refused', async () => {
  const { fontCount, fontSetting, googleFontsUrl } = await import('../lib/visual-builder/google-fonts');
  assert.ok(fontCount() > 1500); assert.equal(fontSetting('playfair display'), 'Playfair Display, serif'); assert.equal(fontSetting('No Such Font'), null); assert.equal(fontSetting('Georgia, serif'), 'Georgia, serif');
  assert.ok(googleFontsUrl(['Kapakana'], [500, 800]).includes('wght@400&')); assert.equal(googleFontsUrl(['No Such Font']), '');
});

// ── Part 1a: nothing disappears without a word, and cleaning twice gives the same text ──
const twice = (css: string) => { const one = cleanPageCss(css, rules.image), two = cleanPageCss(one.css, rules.image, true); assert.equal(two.css, one.css, `cleaning again changed it\n${css}`); return one; };
const WAVE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='32'%3E%3Cpath d='M0 16c20-14 60-14 80 0s60 14 80 0' fill='none' stroke='%23000' stroke-width='1.5'/%3E%3C/svg%3E")`;

test('cleaning twice gives the same text', () => {
  twice('.h{--a:1px\n}'); twice('.h{--a: 1px ;\n --b:\n 2px\n}\n\n.i{color:red}'); twice('@media print{.a{--x:3px\n\n}}'); twice('.a{&:hover{--b:2px }}');
  twice(`.p::before{background:var(--p-ink,#1c5a5d);-webkit-mask:${WAVE} 0 0/160px 32px;mask:${WAVE} 0 0/160px 32px}`);
});

test('a page that is too deep or too long is cut, named, and can still be saved', () => {
  const deep = shown('<div>'.repeat(60) + 'deep' + '</div>'.repeat(60)); assert.ok(deep.left.some(line => /levels/.test(line)), deep.left.join());
  const long = shown(`<section>${'<p>a</p>'.repeat(6000)}</section>`); assert.ok(long.left.some(line => /parts/.test(line)));
  assert.ok(shown(`<p>${'a'.repeat(200_001)}</p>`).left.some(line => /too long/.test(line)));
});

test('short endings, spaces, wrappers and own data names stay', () => {
  const form = shown('<div><np-form/><p>After</p></div>'); assert.ok(form.html.includes('<form') && /<\/form>.*<p>After<\/p>/s.test(form.html));
  assert.ok(shown('<div><span id="a">Calm</span> <span id="b">care</span></div>').html.includes('</span> <span')); assert.ok(shown('<nav><a href="page:a">A</a>\n<a href="page:b">B</a></nav>').html.includes('</a> <a'));
  const wrap = shown('<hgroup class="head" id="top"><h1>Hi</h1></hgroup><my-card class="card"><p>One</p></my-card><menu class="m"><li>Two</li></menu>');
  for (const part of ['<div id="top" class="head"><h1>Hi</h1></div>', 'class="card"', '<ul class="m"><li>Two</li></ul>']) assert.ok(wrap.html.includes(part) || wrap.html.includes(part.replace('id="top" class="head"', 'class="head" id="top"')), `${part}\n${wrap.html}`);
  assert.ok(wrap.left.some(line => line.includes('my-card')));
  const data = shown('<div data-tone="warm" data-vb-ref="x" data-form-status="y">x</div><template><p>t</p></template><noscript>n</noscript>');
  assert.ok(data.html.includes('data-tone="warm"') && !/data-vb-ref|data-form-status/.test(data.html)); assert.ok(data.left.some(line => line.includes('<template>')) && data.left.some(line => line.includes('<noscript>')));
});

test('styles for paper stay on paper, and the page’s own class and style are handed over', () => {
  assert.ok(shown('<style media="print">.a{color:red}</style>').css.startsWith('@media print{')); assert.ok(!shown('<style media="x{}">.a{color:red}</style>').css);
  const page = readPageHtml('<!doctype html><html><head><title>x</title></head><body class="night" style="background: #123456"><p>Hi</p></body></html>', rules);
  assert.deepEqual(page.root, { attributes: { class: 'night' }, style: { background: '#123456' } }); assert.equal(page.nodes.length, 1);
});

test('two drawings with the same names keep their own colours', () => {
  const svg = (color: string) => `<svg aria-labelledby="t"><title id="t">${color}</title><defs><linearGradient id="g"><stop stop-color="${color}"/></linearGradient></defs><rect fill="url(#g)" style="filter:url(#g)"/><use href="#g"/></svg>`;
  const { html } = shown(svg('red') + svg('blue')), second = html.slice(html.indexOf('<svg', 5)), id = /linearGradient id="([^"]+)"/.exec(second)![1];
  assert.notEqual(id, 'g'); assert.ok(second.includes(`fill="url(#${id})"`) && second.includes(`href="#${id}"`) && second.includes(`filter:url(#${id})`)); assert.ok(!/aria-labelledby="t"/.test(second));
});

test('signs written as codes and drawings inside the CSS work, and carry nothing else', () => {
  assert.ok(twice('.a::after{content:"\\2192"}').css.includes('"→"')); assert.ok(cleanPageCss('.a::after{content:"\\43 all us"}').left.length, 'words as codes are still words');
  const wave = twice(`.p::before{background:#1c5a5d;mask:${WAVE} 0 0/160px 32px}`); assert.deepEqual(wave.left, []); assert.ok(/mask: url\("data:image\/svg\+xml,%3Csvg[\w%.~-]+"\) 0 0\/160px 32px/.test(wave.css), wave.css);
  assert.ok(twice(`.g{--w:url('data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="3" height="3"/></svg>').toString('base64')}')}`).css.includes('%3Crect'));
  for (const bad of ['<svg xmlns="http://www.w3.org/2000/svg" onload="steal()"><script>steal()</script><rect/></svg>', '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/a"/><rect style="fill:url(https://evil.example/b)" fill="url(https://evil.example/c)"/><foreignObject><p>evil</p></foreignObject><style>*{fill:url(https://evil.example)}</style><rect/></svg>']) {
    const out = decodeURIComponent(cleanPageCss(`.a{background:url("data:image/svg+xml,${encodeURIComponent(bad)}")}`).css); assert.ok(out.includes('<rect') && !/evil|steal|script|onload|foreignObject|<style/.test(out), out);
  }
  for (const bad of ['data:text/html,<b>x', 'data:image/svg+xml,not a drawing', 'data:image/png;base64,AAAA']) assert.ok(!cleanPageCss(`.a{background:url("${bad}")}`).css.includes('data:'), bad);
  const lost = cleanPageCss('.w{background:#123456;mask:url(https://evil.example/w.svg);height:3rem}'); assert.ok(!/background|evil/.test(lost.css) && lost.css.includes('height'), 'no solid block where a pattern was meant');
});

test('settings are worked out, and codes other tools cannot read become six signs', () => {
  const read = twice(':root{--brand:#0a5;--primary:var(--brand);--accent:oklch(0.7 0.1 200);--wash:linear-gradient(90deg, var(--brand), #fff)}body{--text:#111111;margin:0}');
  assert.equal(read.tokens.primary, '#00AA55'); assert.match(read.tokens.accent, /^#[0-9A-F]{6}$/); assert.equal(read.tokens.wash, 'linear-gradient(90deg, #00AA55, #FFFFFF)'); assert.equal(read.tokens.text, '#111111');
  assert.ok(read.css.includes('--brand') && read.css.includes('margin') && !/--(primary|accent|wash|text):/.test(read.css));
  const dark = cleanPageCss('.dark{--background:#000}:root{--tint:var(--nothing)}'); assert.ok(!/--(background|tint)/.test(dark.css) && dark.left.length === 2, dark.left.join());
});

test('his CSS can’t get above the app’s own rules', () => {
  const read = twice('label{display:none!important}@layer vb-guard{*{opacity:1}}@layer vb-base.x, mine;[class*="vb-"]{opacity:0}@layer mine{.a{color:red}}');
  assert.ok(!/!important|vb-/.test(read.css) && read.css.includes('@layer mine') && read.css.includes('display: none')); assert.ok(read.left.some(line => line.includes('!important')));
});

test('long movement is found where it really is', async () => {
  const { movingSelectors } = await import('../lib/visual-builder/movement');
  assert.deepEqual(movingSelectors('.a{animation:var(--slow)}'), ['.a']); assert.deepEqual(movingSelectors('.a:hover{animation:x 9s infinite}.b:focus-visible i{animation:x 9s}'), []); assert.deepEqual(movingSelectors('.a{animation:x 1s}'), []);
  assert.deepEqual(movingSelectors('.vb-code-1{p{animation:x 9s}&.on{animation:x 9s}& > i::before{animation:x 1s infinite}@media (width>1px){animation:x 7s}}'), ['.vb-code-1 p', '.vb-code-1.on', '.vb-code-1 > i', '.vb-code-1']);
  assert.deepEqual(movingSelectors('.a{animation-name:x;animation-duration:var(--t)}'), ['.a']); assert.deepEqual(movingSelectors('.a{animation:none}'), []);
});
