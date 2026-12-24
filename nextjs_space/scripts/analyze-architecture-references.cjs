// Build-time inventory of the user's saved HTML references. Never execute their scripts.
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');
const names = [
'Florida Telehealth Psychiatry | PMHNP-BC Statewide Care | New Leaf Mental Health (10_29_2026 12:21:14 AM).html',
'Telehealth Psychiatry in Orlando, FL | Psychiatric Nurse Practitioner Near Me (10_29_2026 12:21:20 AM).html',
'Psychiatry in Atlanta, GA (Start Mental Health Treatment Today) (10_29_2026 12:23:52 AM).html',
'Telepsychiatry in Florida | Online Psychiatry (10_29_2026 12:24:16 AM).html',
'Psychiatrist In Florida | Telehealth & In-person | One Stop Psychiatry (10_29_2026 12:22:04 AM).html',
'Psychiatrist, Medication Management (10_29_2026 12:22:37 AM).html',
'About SolCare Clinic | Personalized Psychiatric Care in Houston, TX (10_29_2026 12:23:29 AM).html',
'Homepage - Hightop Health | Premier Mental Health Group (10_29_2026 12:22:41 AM).html',
];
const dir = path.join(process.cwd(), 'data/website-references');
fs.mkdirSync(dir, { recursive: true });
const inventory = names.map((name) => {
 const input = path.join('/home/ubuntu/Uploads', name);
 const html = fs.readFileSync(input, 'utf8');
 const $ = cheerio.load(html);
 const clean = s => s.replace(/\s+/g,' ').trim();
 $('script,style,svg,noscript').remove();
 const seen = new Set();
 const links = [];
 $('a[href]').each((_, el) => {
  const a=$(el), href=a.attr('href')||'', label=clean(a.text());
  if(!label || /^(data:|javascript:)/i.test(href) || seen.has(label+'|'+href))return;
  seen.add(label+'|'+href);
  links.push({label:label.slice(0,160),href,area:a.closest('header,nav,[role=navigation]').length?'navigation':a.closest('footer').length?'footer':'body'});
 });
 const headings = $('h1,h2,h3').map((_,el)=>({level:el.tagName,text:clean($(el).text())})).get().filter(x=>x.text);
 const palettes = [...html.matchAll(/#[0-9a-fA-F]{6}\b/g)].reduce((m,x)=>(m[x[0].toLowerCase()]=(m[x[0].toLowerCase()]||0)+1,m),{});
 return {file:name,bytes:Buffer.byteLength(html),title:$('title').text(),canonical:$('link[rel=canonical]').attr('href')||null,headings,links,palette:Object.entries(palettes).sort((a,b)=>b[1]-a[1]).slice(0,12)};
});
fs.writeFileSync(path.join(dir,'inventory.json'),JSON.stringify(inventory,null,2));
fs.writeFileSync(path.join(dir,'architecture-extraction.md'),inventory.map(r=>`### ${r.title}\nSource: ${r.file}\nCanonical: ${r.canonical}\n\n#### Headings\n${r.headings.map(h=>`- ${h.level}: ${h.text}`).join('\n')}\n\n#### Links\n${r.links.map(a=>`- [${a.area}] ${a.label} → ${a.href}`).join('\n')}\n`).join('\n'));
console.log(JSON.stringify(inventory.map(r=>({title:r.title,headings:r.headings.length,links:r.links.length,bytes:r.bytes})),null,2));
