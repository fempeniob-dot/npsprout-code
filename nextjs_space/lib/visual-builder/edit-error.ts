/** A change that can't be made, in words the member can read. */
export class WebsiteEditError extends Error {}
/** The one kind of refusal that means "the page did not pass its check": unsafe code, promises, unreadable colours, a page that won't build. */
export class WebsiteCheckError extends WebsiteEditError {}
