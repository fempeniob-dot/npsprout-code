/**
 * Buckets for search results (spec §4.2, adapted to referral partners):
 *  blocked   — NPI mirrors, people-search/data brokers, job boards, .gov: discarded
 *  social    — social / review / hosting-platform pages: discarded (namesake noise)
 *  directory — provider directories: kept as evidence, never used as the website
 *  candidate — everything else (health systems allowed: partners often work there)
 */
export type UrlBucket = 'blocked' | 'social' | 'directory' | 'candidate';

const BLOCKED = [
  // NPI aggregators / mirrors
  'npino.com', 'npidb.org', 'npiprofile.com', 'npinumberlookup.org', 'opennpi.com', 'npi.report', 'hipaaspace.com', 'npiregistry.cms.hhs.gov', 'nppes.cms.hhs.gov', 'npilookup.org', 'health-data.org',
  // people-search / data brokers / business-data
  'whitepages.com', 'spokeo.com', 'beenverified.com', 'truepeoplesearch.com', 'fastpeoplesearch.com', 'radaris.com', 'mylife.com', 'peoplefinders.com', 'intelius.com', 'instantcheckmate.com', 'zabasearch.com', 'thatsthem.com', 'usphonebook.com', 'clustrmaps.com', 'peoplelooker.com', 'truthfinder.com', 'zoominfo.com', 'rocketreach.co', 'signalhire.com', 'contactout.com', 'apollo.io', 'lusha.com', 'dnb.com', 'manta.com', 'buzzfile.com', 'bizapedia.com', 'opencorporates.com', 'corporationwiki.com', 'bloomberg.com',
  // job boards
  'indeed.com', 'glassdoor.com', 'ziprecruiter.com', 'simplyhired.com', 'monster.com', 'careerbuilder.com', 'vivian.com', 'incrediblehealth.com', 'nurse.com', 'healthecareers.com', 'practicelink.com', 'doccafe.com',
  // reference / maps
  'wikipedia.org', 'mapquest.com', 'google.com', 'bing.com', 'apple.com',
];

const SOCIAL = [
  'facebook.com', 'instagram.com', 'twitter.com', 'x.com', 'tiktok.com', 'youtube.com', 'pinterest.com', 'reddit.com', 'nextdoor.com', 'threads.net', 'yelp.com', 'tripadvisor.com', 'medium.com', 'patch.com',
  // hosting-platform marketing pages (customer sites on *.wixsite.com etc. stay candidates)
  'wix.com', 'squarespace.com', 'godaddy.com', 'weebly.com', 'wordpress.com',
];

const DIRECTORY = [
  'healthgrades.com', 'zocdoc.com', 'vitals.com', 'webmd.com', 'doximity.com', 'psychologytoday.com', 'ratemds.com', 'caredash.com', 'wellness.com', 'linkedin.com', 'sharecare.com', 'md.com', 'castleconnolly.com', 'usnews.com', 'goodtherapy.org', 'therapyden.com', 'zencare.co', 'mentalhealthmatch.com', 'headway.co', 'helloalma.com', 'growtherapy.com', 'yellowpages.com', 'bbb.org', 'birdeye.com', 'solv.com', 'doctor.com', 'findatopdoc.com', 'medicare.gov', 'health.com', 'carecredit.com', 'zencare.com', 'betterdoctor.com', 'kyruus.com', 'opencare.com', 'npiprofile.org',
  // local-business listing aggregators
  'rymaps.com', 'rymaps.xyz', 'cylex.us.com', 'chamberofcommerce.com', 'brownbook.net', 'hotfrog.com', 'merchantcircle.com', 'loc8nearme.com', 'yably.com', 'n49.com', 'showmelocal.com', 'citysquares.com', 'superpages.com', 'dexknows.com', 'local.com', 'provenexpert.com', 'nicelocal.com', 'storeboard.com', 'opendi.us', 'find-us-here.com', 'medifind.com', 'docspot.com', 'healthprofs.com', 'mapcarta.com', 'allbiz.com', 'cybo.com', 'tuugo.us', 'yelp.ca',
];

function hostIn(host: string, list: string[]): boolean {
  return list.some((d) => host === d || host.endsWith(`.${d}`));
}

export function classifyUrl(raw: string): UrlBucket {
  let url: URL;
  try { url = new URL(raw); } catch { return 'blocked'; }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (/\.(gov|mil)$/.test(host) && !hostIn(host, DIRECTORY)) return 'blocked';
  if (hostIn(host, BLOCKED)) return 'blocked';
  if (hostIn(host, DIRECTORY)) return 'directory';
  if (hostIn(host, SOCIAL)) return 'social';
  if (/\.(pdf|docx?|xlsx?|pptx?)$/i.test(url.pathname)) return 'blocked';
  return 'candidate';
}

/** A listing's website only when it is the provider's own site (not a directory/aggregator/social page). */
export function ownWebsite(raw: string | null | undefined): string {
  return raw && classifyUrl(raw) === 'candidate' ? raw : '';
}

/** Directory-listing paths are never accepted as "the" site (spec §4.3). */
export function looksLikeListingPath(url: URL): boolean {
  const p = url.pathname.toLowerCase();
  return /\/(directory|search|find-a-|find-a-doctor|find-a-provider|doctors\/?$|providers\/?$|physicians\/?$)/.test(p) || /^\/(providers|doctors|physicians)\/?$/.test(p) || (/\/(providers|doctors|physicians)/.test(p) && url.search.length > 1);
}
