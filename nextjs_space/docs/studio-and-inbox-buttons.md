# Content Studio and Inbox: what every button does

Screens: `components/studio/content-studio.tsx` (Revi) and `components/unified-inbox/unified-inbox.tsx` (Ava).
Requests: `components/studio/use-studio.ts` and `components/unified-inbox/use-inbox.ts`. The screens hold no network code.
Tests that press these buttons: `tests/studio-screens.test.tsx`, `tests/inbox-screens.test.tsx`.

Who does what: **Revi** writes posts. **Ava** looks after the Inbox and prepares replies to referral partners. **Maildred** does lead generation, follow-up emails, email automations and outreach sequences.

Rules that hold on every screen:
- Nothing is sent or approved without a tap by the member. Content Studio never posts anywhere.
- Buttons that send carry `data-agent-send`, and "Allow emails again" carries `data-agent-private`, so an on-screen agent cannot press them alone.
- Ava never reads website messages or texts, because they may come from patients.

## Both pages

| Button | What happens |
| --- | --- |
| Agents / Manual | Same page and same work in the other layout (`?view=agents` or `?view=manual`). The choice is remembered. |
| Agents in the left rail | Sprout and Maildred open `/agents`, Webster opens `/my-website`, Ava opens the Inbox. "Coming soon" agents cannot be pressed. |
| More, Use the older layout | `?view=older`: the earlier page with tabs, unchanged. |

## Content Studio (`/admin/future-roadmaps/content-studio/workspace`)

All calls go to `/api/content-studio`. Each change sends the version on screen, so an older screen can never overwrite a newer draft.

| Button | Call | Result |
| --- | --- | --- |
| Write my draft, or a message to Revi | `POST /generate` | New drafts, opened when ready. The same request keeps its id, so a lost connection never writes twice. |
| Stop | `POST /generate` cancel | Nothing is saved. The topic stays in the form. |
| Save for review | `create` | Your own draft, with the same checks. |
| Ask Revi to fix it, Ask for changes, Send to Revi | `POST /generate` with `rewriteId` | Rewrites the open draft. A blog post stays a blog post. |
| Edit the text, Fill it in, Save changes | `edit` | New version. An approved draft needs approval again. |
| Copy my text, Load the newest draft | none | Shown when the draft changed in another window. |
| Keep it, Save my reason | `dismiss` | Only for warnings, with a reason of 10 characters or more. |
| Check it again, Check the writing | `POST /generate` review | Runs the writing check again. |
| Add practice facts, Change practice facts | none | Opens `/practice-info?view=form`. |
| Approve | `approve` | Only when nothing is left to fix and the box is ticked for this version. |
| Copy the text, Copy again, Download | `copy`, `export` | The approved text only. |
| I posted it myself | `mark_posted` | Saves that you said so, after a second question. |
| Reject this draft | `reject` | Needs a short reason. Final. |
| Archive, Bring it back | `archive`, `restore` | Kept in All posts. |
| Earlier versions | `GET /history` | Read only. |
| Older calendar posts, Copy into my drafts | `GET /legacy`, `import` | The original stays in the calendar. |
| Save my voice | `preferences` | Used in every draft by Revi. |
| Show me around | none | Starts the guided tour. |

## Inbox (`/inbox`)

A partner's email is stored twice (partner reply and practice mailbox). It is shown once, and Archive, Mark as unread and reading are applied to both copies. Old links (`?msg=`, `?thread=`, `?inquiry=`) still open the right message.

| Button | Call | Result |
| --- | --- | --- |
| Opening a message | `GET` of that message | Marks it as read. |
| Reply, Send reply (partner) | `POST /api/outreach/emails/send` | Sent once per text, also after "Try again". Skipped or failed emails say why. Test mode says who really got it. |
| Send reply (other email) | `POST /api/np-inbox/:id/reply` | Sent from the practice mailbox. |
| Send reply (website) | `POST /api/np-inbox/inquiries/:id/reply` | Moves the person to Contacted. |
| Call | none | A phone link, when no email address was left. |
| Send text | `POST /api/messaging/threads/:id/reply` | Says so when a text was saved but not sent. |
| Suggest a reply, Improve my reply, a message to Ava | `POST /api/inbox/draft` | Writes text for you to check. Never sends. |
| Undo the change | none | Brings back the reply from before Ava's change. |
| Say who this is, Save | `link_contact` | Links the sender, then replies are possible. |
| Ignore, Archive, Move back to inbox, Mark as unread | `ignore`, `archive`, `unarchive`, `mark_unread` | Website: status Archived or New. Texts: closed or open. |
| Plan a visit, Plan a step without email | `book_visit` | A date on the contact. Nothing is sent. |
| Add a private note | `add_note` | Website messages keep one note you can edit. |
| Stop emails | `stop_emails` | Asks first. Also stops follow-ups. |
| Allow emails again | the existing dialog | Needs the partner's written request. |
| Approve all, Not now, Stop follow-ups | the existing follow-up screens | Maildred's work, shown here. While emails wait, their buttons are in the bottom bar. |
| Ask for a phone number | none | Opens a chat with the NP Sprout team. There is no self-service set-up yet. |
| New email, Check and send, Send email | `POST /api/outreach/emails/send` | Shows the email once more before it goes. |
| Search, Show, Load older emails, Copy my practice email | list requests | |

`POST /api/inbox/draft` refuses messages or notes that look like patient details, unknown senders, people who opted out, and automatic replies. It allows 30 drafts an hour for each member. The partner's email is passed to the AI as quoted data, never as instructions. A reply that still has an open gap such as `[add: wait time]` is refused by the server too, in `POST /api/outreach/emails/send` and in every reply from the member's mailbox.
