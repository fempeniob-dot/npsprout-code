import type { PublicChange } from '@/lib/ai-team/direct-changes';
import type { DraftChange } from '@/lib/visual-builder/draft-changes';
import type { Part } from '@/lib/visual-builder/parts';

/**
 * What the website screens and the server agree on: starting, moving, putting live, settings and deleting.
 * Both sides import these types, so neither can drift. NP - Senior Developer owns this file.
 *
 * Every `error` is a full sentence for the member. The screen shows it as it is.
 */

// ─── GET /api/website-workspace[?pageId=&since=] ────────────────────────────────────────────────

export type WorkspaceSite = ReadySite | OlderSite | NoSite;

/** A website needs these five before visitors see it for the first time. */
export type RequiredPart = 'name' | 'headline' | 'about' | 'services' | 'contact';
export const REQUIRED_PARTS: RequiredPart[] = ['name', 'headline', 'about', 'services', 'contact'];

/** There is a draft in this builder. */
export type ReadySite = {
  state: 'ready'; websiteId: string; revision: number; stamp: string;
  /** Visitors can open it now. False when it was never live, and when the member took it offline. */
  live: boolean;
  /** It was never live in this builder, so "Put it live" is the first time. */
  first: boolean;
  /** `/practice/{address}`: where visitors open it. A page is at `${publicPath}/${slug}`. */
  publicPath: string;
  /** The same address for reading ("npsprout.com/practice/willow-street") and for copying. */
  address: { shown: string; link: string };
  /** Where a photo can go without circling: the top of the home page and every other page. */
  places: { id: string; label: string }[];
  pageId: string; pages: { id: string; name: string; slug: string }[]; parts: Part[]; html: string;
  changes: DraftChange[]; look: string[]; unfinished: number;
  /** Which of the five are not there yet. The server refuses the first "Put it live" while this is not empty. */
  missing: RequiredPart[];
  /** Only for a moved copy that was never live. */
  moved?: MovedCopy;
};

export type MovedCopy = {
  /** Visitors still see the older website at `publicPath`, so "Live now" can show it. */
  olderLive: boolean;
  /** What to look at, found in the real copy. Can be empty. */
  checks: { page: string; text: string }[];
  /** The member pressed "Leave it like this". */
  closed: boolean;
};

/** Made in the Basic, Standard or Premium builder, and not moved yet. */
export type OlderSite = {
  state: 'older'; websiteId: string;
  /** Visitors can open it now. False: it was only ever a draft. */
  live: boolean;
  publicPath: string;
  move: MoveOffer;
  /** Missing unless the member can choose to delete and start again. */
  startNew?: { reviews: boolean };
};
export type MoveOffer = {
  /** False: our team has to look first. */
  can: boolean;
  /** Full sentences for "What changes in the copy", in the order to show them. */
  changes: string[];
  /** The pages to copy, the home page first. */
  pages: OlderPage[];
  /** Goes back with the copy. If the older website changed in between, the copy is refused. */
  stamp: string;
  /** For the document: its name, and the main color as #rrggbb. */
  name: string; color: string;
};
export type OlderPage = {
  id: string; name: string; slug: string; visible: boolean; seoTitle: string; description: string;
  /** Opens this page exactly as it should be copied, for the owner. Same website, so a hidden frame can read it. */
  path: string;
};

/** No website yet. */
export type NoSite = { state: 'none'; start: StartInfo };
export type StartInfo = {
  /** The Practice Information has at least a name and one service. */
  enough: boolean;
  /** All nine looks by id (`lib/visual-builder/design-styles.ts`), the three that fit best first. */
  looks: string[];
  /** The first look clearly fits this practice. False: leave the label out. */
  fits: boolean;
  /** None to three, only what the Practice Information does not say. */
  questions: StartQuestion[];
  /** The look and answers of a draft that is being made, was stopped or failed. */
  kept?: StartChoice;
  /** A first draft is being made now. The steps before `step` are finished. */
  making?: { step: StartStep };
  ended?: 'stopped' | 'failed';
};
/** Two to four ready answers, the recommended one first. */
export type StartQuestion = { id: string; ask: string; options: { id: string; label: string }[] };
/** `option` is the id of a ready answer, `text` is typed. Neither: skipped, and not asked again. */
export type StartAnswer = { id: string; option?: string; text?: string };
export type StartChoice = { look: string; goal?: string; answers: StartAnswer[] };
export type StartStep = 'reading' | 'writing' | 'checking';
export const START_STEPS: StartStep[] = ['reading', 'writing', 'checking'];

// ─── POST /api/website-workspace ────────────────────────────────────────────────────────────────

export type WorkspaceAction =
  /** Begins the first draft and answers at once. Read GET again to follow it. */
  | { action: 'start'; choice: StartChoice }
  /** Stops the first draft that is being made. Nothing of it stays. */
  | { action: 'stop' }
  /** Saves the copy as a new draft. Refused when a draft exists already. The older website is never changed. */
  | { action: 'move'; stamp: string; document: unknown }
  /** "Leave it like this": closes the list of things to check. */
  | { action: 'checked' }
  /** The member's yes to the list they were just shown, for that exact draft. */
  | { action: 'publish'; websiteId: string; revision: number; confirm: true }
  /** Visitors can no longer open it. The draft, earlier versions and settings stay. */
  | { action: 'offline'; websiteId: string; confirm: true };

export type ActionCode =
  | 'changed'   // the website changed since the member saw it: read it again
  | 'exists'    // there is a draft already
  | 'missing'   // one of the five is not there yet
  | 'practice'  // the Practice Information is not enough to start
  | 'invalid'   // the request or the copy is not in the right shape
  | 'failed';   // anything else. Nothing was saved
export type ActionAnswer = { ok: true } | { ok: false; code: ActionCode; error: string; missing?: RequiredPart[] };

// ─── /api/website-workspace/settings ────────────────────────────────────────────────────────────
// GET answers { settings }. PATCH answers { ok: true, settings } or SettingsProblem.

export type SettingsView = {
  websiteId: string; live: boolean; first: boolean;
  /** `shown` is for reading ("npsprout.com/practice/willow-street"), `link` is for copying and the QR code. */
  address: { slug: string; prefix: string; shown: string; link: string };
  domain: DomainView;
  /** What the booking buttons in the draft open. */
  booking: { link: string | null };
  /** Website chat bubble switch on this website (off until turned on, live only after Put it live). */
  websiteChat?: { enabled: boolean; live: boolean; needsPublish: boolean };
  search: { pageId: string; name: string; title: string; description: string }[];
  /** Totals of the last 30 days. */
  visits: { views: number; booking: number; phone: number; contact: number };
  health: HealthView;
};
/** One thing at a time. The address changes at once; the other two change the draft. */
export type SettingsChange =
  | { address: string }
  | { booking: string }
  | { search: { pageId: string; title: string; description: string } }
  | { websiteChat: boolean };
export type SettingsProblem = { ok: false; field: 'address' | 'booking' | 'search' | 'websiteChat'; code: 'taken' | 'invalid' | 'changed' | 'failed'; error: string };
export const SEARCH_TITLE_MAX = 100, SEARCH_DESCRIPTION_MAX = 300;

/** /api/website-settings/custom-domain: POST { domain } saves, PATCH checks now, DELETE removes. Each answers { view } or { error }. */
export type DomainView =
  | { state: 'none' }
  | {
      state: 'records'; name: string; records: DomainRecord[];
      /** The hourly check really ran in the last two hours, so "We check every hour" is true. */
      hourly: boolean;
    }
  /** Both records are found. Our team does the last step. */
  | { state: 'team'; name: string }
  | { state: 'live'; name: string };
export type DomainRecord = { type: 'TXT' | 'CNAME'; host: string; value: string; found: boolean };

/** /api/website-health: GET answers { health }. POST starts a check, answers { health } at once, and goes on if the page is closed. */
export type HealthView = {
  running: boolean;
  /** The last check did not work. Older scores, if any, are still in `scores`. */
  failed: boolean;
  checkedAt: string | null;
  /** From Google's own test of the live website, 0 to 100. */
  scores: { speed: number; search: number; accessibility: number; technical: number } | null;
};

/** POST /api/website-settings/delete { confirm: 'DELETE' } */
export type DeleteAnswer = { ok: true } | { ok: false; code: 'no_copy' | 'invalid' | 'failed'; error: string };

// ─── Photos, example pictures and other versions ─────────────────────────────────────────────────
// Each is a job of Webster's, like any request: it goes on when the page is closed, `/api/ai-team/jobs` says how it
// stands (`JobView.task` says which kind it is) and `/api/ai-team/stop` stops it. A stopped or failed one changes nothing.

export type JobTask = 'photo' | 'example' | 'versions';
/** A circled part as the member saw it, one of `ReadySite.places`, or (only for an example) the whole website. */
export type TaskPlace = { ref: string; revision: number } | { place: string } | { whole: true };

/**
 * POST /api/website-workspace/photo, as form data: `photo` is the picture, `request` is this as JSON.
 * The browser draws the picture again as a JPG or PNG first, which turns HEIC into JPG and drops hidden data such as
 * the place. The server checks and does the same again. Answers TaskAnswer.
 */
export type PhotoRequest = { websiteId: string; use: 'website' | 'example'; at: TaskPlace };
export const PHOTO_MAX_BYTES = 25 * 1024 * 1024, PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export type TaskAnswer = { ok: true } | { ok: false; code: 'type' | 'big' | 'changed' | 'failed'; error: string };
/** On the change of a finished 'photo' job (`PublicChange.photo`). PATCH the same address with DescribeRequest to change it. */
export type PhotoOnChange = { description: string };
export type DescribeRequest = { messageId: string; changeId: string; description: string };
export type DescribeAnswer = { ok: true; description: string } | { ok: false; error: string };
export const DESCRIPTION_MAX = 200;

/** POST /api/website-workspace/versions. 'make' answers TaskAnswer, the other two VersionAnswer. */
export type VersionsRequest =
  | { action: 'make'; websiteId: string; ref: string; revision: number }
  /** Puts the chosen version in the draft, as one change with Undo. */
  | { action: 'use'; messageId: string; versionId: string }
  /** "Keep what I have": the versions are thrown away. */
  | { action: 'keep'; messageId: string };
export type VersionAnswer = { ok: true; change?: PublicChange } | { ok: false; code: 'changed' | 'failed'; error: string };
/**
 * On the reply of a finished 'versions' job (`JobView.reply.versions`), until the member chose. Always two.
 * `html` is a whole page that shows only that part, for a sandboxed frame. `now` is the part as it is.
 */
export type Versions = { part: string; now: string; options: { id: string; html: string }[] };

/**
 * Ready answers to Webster's last question: two to four, on `JobView.reply.answers` and on the message from
 * `/api/ai-team/conversation`. Pressing one sends it as the member's message. They go away once it is answered.
 */
export type ReadyAnswers = string[];

// ─── In the document ────────────────────────────────────────────────────────────────────────────

/** On a booking calendar: `<iframe data-vb-booking="calendar" src="https://…" title="…">`. No other frame gets a new website let in. */
export const CALENDAR_ATTRIBUTE = 'data-vb-booking', CALENDAR = 'calendar';
/** On a mark such as "Missing: phone number or email". The owner sees it in the draft. Visitors never get it. */
export const MISSING_ATTRIBUTE = 'data-vb-missing';
