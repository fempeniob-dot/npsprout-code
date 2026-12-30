import { tool } from '@page-agent/core';
import { z } from 'zod/v4';
import { builderTools } from '@/lib/visual-builder/agent-tools';
import { type Look, type Review, reviewText } from '@/lib/visual-builder/review-page';
import { SCORES } from '@/lib/visual-builder/review-scores';
import { hasSensitiveRequest, websiteEditorPage } from './policy';

type Host = {
  readOnly: boolean;
  /** Throws when the task was stopped or left its page. */
  page: () => string;
  /** Approval gate. False means the member skipped this change. */
  before: (name: string, label: string) => Promise<boolean>;
  saved: (name: string) => Promise<void>;
  /** Scores the picture of the page. Throws when the picture check is not available. */
  look: (review: Review & { name: string }) => Promise<Look>;
};
export type BuilderToolState = { needsReview: Set<string> };
const id = z.string().min(1).max(120);
const text = z.string().min(1).max(3000);
const href = z.string().min(1).max(500);
const plan = z.object({
  design: z.string().max(60).describe('Section id from list_designs'),
  headline: z.string().max(300).optional(),
  text: text.optional().describe('A blank line starts a new paragraph'),
  items: z.array(z.object({ title: z.string().min(1).max(300), text: z.string().max(1200).optional() })).max(12).optional(),
  photo: z.object({ url: href, alt: z.string().min(1).max(300) }).optional().describe('From list_photos'),
  person: z.object({ name: z.string().max(120), role: z.string().max(160).optional() }).optional(),
  note: z.string().max(400).optional().describe('Small text'),
  buttons: z.array(z.object({ label: z.string().min(1).max(60), href })).max(3).optional().describe('Only when this section needs other buttons than booking and phone'),
  texts: z.array(text).max(40).optional().describe('Only for plain extras'),
});
const look = {
  style: z.string().max(40).optional().describe('Style name from list_designs'),
  finish: z.enum(['flat', 'minimal', 'lifted', 'glass', 'soft', 'clay', 'bold']).optional(),
  brand_color: z.string().max(9).optional().describe('The practice main color, like #1F4E79'),
  button_color: z.string().max(9).optional().describe('A color code, or opposite, neighbor or same'),
  gradient: z.boolean().optional(),
};

/** Work that changes how a whole page looks. Only this asks for a new picture check. */
const PAGE_WORK = new Set(['build_page', 'set_style_direction', 'set_design']);

/** Direct builder tools. Draft edits only: publishing stays behind the existing approval gate. */
export function createBuilderAgentTools(host: Host, state: BuilderToolState = { needsReview: new Set() }) {
  let restorePoint = false;
  let editVersion = 0;
  const reviewKey = () => `${host.page()} page ${builderTools.review_key()}`;
  const requireReview = (key: string) => { for (const device of ['desktop', 'phone']) state.needsReview.add(`${key} (${device})`); };
  // Pages built, added or restyled in this task. Later edits on them need a fresh look;
  // a small edit on any other page only needs its saved result checked.
  const built = new Set<string>();
  const markEdit = (name: string) => {
    const key = reviewKey();
    if (PAGE_WORK.has(name)) built.add(key);
    if (built.has(key)) requireReview(key);
  };
  const open = () => {
    const page = host.page();
    if (!websiteEditorPage(page)) throw new Error('Open the website in the visual builder first (/website-builder/{id}/stage).');
    return page;
  };
  /** A wrong ID or link is something the agent can correct, so report it instead of ending the task.
   *  Stopping, or leaving the page, still ends it: host.page() throws. */
  const attempt = async (work: () => Promise<string>) => {
    try { return await work(); }
    catch (error) { host.page(); return 'Action failed: ' + (error instanceof Error ? error.message : 'unknown error'); }
  };
  const read = <S extends z.ZodType>(description: string, inputSchema: S, run: (input: z.infer<S>) => unknown) =>
    tool({ description, inputSchema, execute: async (input: any) => { open(); return attempt(async () => { const out = await run(input); return typeof out === 'string' ? out : JSON.stringify(out); }); } } as any);
  const edit = <S extends z.ZodType>(name: string, label: string, description: string, inputSchema: S, run: (input: z.infer<S>) => Promise<unknown>) =>
    tool({ description, inputSchema, execute: async (input: any) => {
      const page = open();
      if (hasSensitiveRequest(JSON.stringify(input), page)) return 'Action failed: private patient or credential information cannot be put on a website.';
      if (!(await host.before(name, label))) return `The member skipped this change (${label}). Do not retry it.`;
      return attempt(async () => {
        if (!restorePoint) { await builderTools.save_restore_point(); restorePoint = true; }
        open();
        // Invalidate before mutation: even a failed save may leave changes on screen.
        editVersion++;
        markEdit(name);
        const out = await run(input);
        markEdit(name);
        // A new page is empty. It needs a look once something is put on it.
        if (name === 'add_page') built.add(reviewKey());
        await host.saved(name);
        return 'Saved. ' + JSON.stringify(out);
      });
    } } as any);

  const reading = {
    read_builder: read('Read the open website page as a list of items: [ID] kind "words" -> link or photo. Always call this before editing. Pass section_id to read one section only.', z.object({ section_id: id.optional() }), (i) => builderTools.read_builder(i.section_id)),
    list_photos: read('List photos in the website media library with the addresses set_photo needs.', z.object({}), () => builderTools.list_photos()),
    check_site: read('Check the open page for leftover template text, missing photos or descriptions, dead links and SEO problems.', z.object({}), () => builderTools.check_site()),
    open_page: read('Open another page of this website in the builder, by page ID or address.', z.object({ page: id }), (i) => builderTools.open_page(i.page)),
    list_designs: read('List the styles, finishes and designed sections, with what each one needs. Call before building or restyling.', z.object({}), () => builderTools.list_designs()),
    design_guide: read('Read one short design guide, for example first screen, color, gradients, finishes, photos, words, score.', z.object({ topic: z.string().min(1).max(60) }), (i) => builderTools.design_guide(i.topic)),
    review_page: read('Look at the open page as a visitor would, on a computer (desktop) or a phone. Measures problems and scores the look. Use after building, and again after fixing.', z.object({ device: z.enum(['desktop', 'phone']) }), async (i) => {
      const key = reviewKey(), version = editVersion;
      const review = await builderTools.review_page(i.device);
      let seen: Look | null = null, note = review.pictureNote;
      if (review.image) try { seen = await host.look(review); } catch (error) { host.page(); note = error instanceof Error ? error.message : 'not available'; }
      // Failed captures/providers, stale pages and unresolved measured defects are not review evidence.
      const reviewed = seen;
      if (reviewed && version === editVersion && key === reviewKey() && !review.problems.length && SCORES.every(key => Number.isFinite(reviewed.scores[key]) && reviewed.scores[key] >= 4 && reviewed.scores[key] <= 5)) state.needsReview.delete(`${key} (${i.device})`);
      return reviewText(review, seen, note);
    }),
  };
  if (host.readOnly) return reading;
  return {
    ...reading,
    set_text: edit('set_text', 'Changing text', 'Replace the words of one heading, text or button. If the item has several text parts, pass part (1, 2, …).', z.object({ id, text, part: z.number().int().min(1).optional() }), (i) => builderTools.set_text(i.id, i.text, i.part)),
    set_link: edit('set_link', 'Changing a link', 'Change where a button or link goes: https://, /page, #section, tel: or mailto:.', z.object({ id, href: z.string().min(1).max(500) }), (i) => builderTools.set_link(i.id, i.href)),
    set_photo: edit('set_photo', 'Changing a photo', 'Swap a photo for one from list_photos, with a short description for screen readers.', z.object({ id, url: z.string().max(500), alt: text }), (i) => builderTools.set_photo(i.id, i.url, i.alt)),
    set_style: edit('set_style', 'Changing a style', 'Change one CSS property of one item, for example background, color, font-size, padding or text-align. device Tablet or Mobile changes smaller screens only.', z.object({ id, property: z.string().max(40), value: z.string().max(300), device: z.enum(['Desktop', 'Tablet', 'Mobile']).optional() }), (i) => builderTools.set_style(i.id, i.property, i.value, i.device)),
    set_style_direction: edit('set_style_direction', 'Changing the style of the website', 'Change the look of the whole website: style, finish (card and button look), brand color, button color, gradient. What you leave out stays the same. Words stay readable.', z.object(look), (i) => builderTools.set_style_direction(i)),
    set_design: edit('set_design', 'Changing the global design', 'Change one global color, font or size directly. Prefer set_style_direction. Keys are listed by read_builder.', z.object({ tokens: z.record(z.string(), z.string().max(200)) }), (i) => builderTools.set_design(i.tokens as Record<string, string>)),
    set_page_seo: edit('set_page_seo', 'Changing the SEO title and description', 'Set the SEO title (60 characters or fewer) and description (155 or fewer) of the open page.', z.object({ title: z.string().min(1).max(200), description: z.string().min(1).max(400) }), (i) => builderTools.set_page_seo(i.title, i.description)),
    move_section: edit('move_section', 'Moving a section', 'Move a section before or after another section.', z.object({ id, where: z.enum(['before', 'after']), other_id: id }), (i) => builderTools.move_section(i.id, i.where, i.other_id)),
    remove_item: edit('remove_item', 'Removing an item', 'Remove one section or item from the draft. Only when the member asked for it.', z.object({ id }), (i) => builderTools.remove_item(i.id)),
    insert_section: edit('insert_section', 'Adding a section', 'Add one designed section with its words. Colors, menu links and booking button match the page by themselves.', plan.extend({ after_id: id.optional() }), ({ after_id, ...p }) => builderTools.insert_section(p, after_id)),
    build_page: edit('build_page', 'Building the page', 'Build a whole page in one call: the look, the practice details and all sections with their words, in order. Menu, footer, backgrounds and booking buttons are added for you. replace true clears the open page first; use it only when the member asked for a new page or a rebuild.', z.object({
      sections: z.array(plan).min(1).max(20), replace: z.boolean().default(false), look: z.object(look).optional(),
      practice: z.object({ name: z.string().max(120).optional(), provider: z.string().max(160).optional().describe('Name and letters'), book: z.object({ label: z.string().max(40).optional(), href }).optional(), phone: z.string().max(30).optional(), portal: href.optional() }).optional(),
    }), async (i) => {
      const { name, ...rest } = i.practice || {};
      const out = await builderTools.build_page(i.sections, i.replace, i.look, { ...rest, practice: name });
      return out;
    }),
    add_page: edit('add_page', 'Adding a page', 'Add a new empty page and open it.', z.object({ name: z.string().min(1).max(100) }), (i) => builderTools.add_page(i.name)),
    undo_last: edit('undo_last', 'Undoing the last change', 'Undo the last draft change.', z.object({}), () => builderTools.undo_last()),
  };
}
