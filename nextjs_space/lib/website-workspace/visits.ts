import { clone, type WebsiteDocument } from '@/lib/visual-builder/types';
import { metricToken } from '@/lib/website-metrics';
import { eachLink } from './settings';

/**
 * Counting on a live website from this builder: page views, presses on booking buttons and phone links, and contact
 * messages that were sent. Totals per day only. Nothing about the visitor is kept, and nothing is kept in the browser.
 * The numbers go to /api/website-metrics/collect, which checks everything again.
 */
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|pingdom|uptime|preview|facebookexternalhit|curl|wget|python|axios|go-http|node-fetch/i;

/** Visitors who ask not to be tracked, and robots, do not even get the counter. */
export function mayCount(headers: Headers): boolean {
  if (headers.get('dnt') === '1' || headers.get('sec-gpc') === '1') return false;
  const browser = headers.get('user-agent');
  return !!browser && !ROBOT.test(browser);
}

/** On the links that count as a booking button in the finished page. */
export const VISIT_ATTRIBUTE = 'data-vb-visit';
/** Marks the booking buttons, with the same meaning as in the settings. In the finished page a link holds the website's own address, which may have "book" in it. */
export function withVisitMarks(document: WebsiteDocument): WebsiteDocument {
  const next = clone(document);
  eachLink(next, ({ href, books, mark }) => { if (books && !/^(#?$|tel:|mailto:|sms:)/i.test(href)) mark(VISIT_ATTRIBUTE, 'booking'); });
  return next;
}

/**
 * Runs in the visitor's page. It only listens: it never stops or delays a press, and a failure stays silent.
 * The contact form is sent by the page's own script, so this looks at the answer to that one request, never at what
 * was typed. It is text, not a function, because a build may rewrite a function so that it no longer works on its own.
 */
const counter = (token: string) => `(()=>{try{
const n=navigator,asked=[n.doNotTrack,window.doNotTrack];
if(asked.includes('1')||asked.includes('yes')||n.globalPrivacyControl||n.webdriver)return;
const to='/api/website-metrics/collect',real=window.fetch;
const send=event=>{try{const body=JSON.stringify({token:${JSON.stringify(token)},event});if(n.sendBeacon&&n.sendBeacon(to,body))return;real.call(window,to,{method:'POST',body,keepalive:true}).catch(()=>{})}catch{}};
if(document.prerendering)document.addEventListener('prerenderingchange',()=>send('views'),{once:true});else send('views');
let last=0;
document.addEventListener('click',e=>{try{const a=e.isTrusted&&e.target.closest('a[href]');if(!a)return;const kind=/^tel:/i.test(a.getAttribute('href'))?'phone':a.getAttribute('${VISIT_ATTRIBUTE}')==='booking'?'booking':'';if(!kind||Date.now()-last<800)return;last=Date.now();send(kind)}catch{}},{capture:true,passive:true});
window.fetch=function(...request){const answer=real.apply(window,request);if(request[0]==='/api/website-contact')answer.then(r=>{if(r.ok)send('contact')},()=>{});return answer};
}catch{}})();`;

/** Puts the counter at the end of a finished visitor page. Without a key to sign with, the page stays as it is. */
export function withCounter(html: string, websiteId: string, nonce?: string): string {
  const token = metricToken(websiteId), end = html.lastIndexOf('</body>');
  const mark = nonce && /^[A-Za-z0-9+/=_-]+$/.test(nonce) ? ` nonce="${nonce}"` : '';
  return token && end >= 0 ? `${html.slice(0, end)}<script${mark}>${counter(token)}</script>${html.slice(end)}` : html;
}
