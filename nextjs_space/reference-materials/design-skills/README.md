# Design skills

`webster-skill/` is the only part Webster learns. It is one short skill with one voice.
The other four folders are for people. They show where the ideas came from. Nothing in the app loads them.

## Four sources, one job each

| Folder | Its only job | Source | License |
|---|---|---|---|
| `1-look-taste-skill/` | The look: the idea, the layouts, the words. Makes pages that are not boring. | [taste-skill](https://github.com/Leonxlnx/taste-skill) (bada7b7, 2026-12-17) | MIT |
| `2-practice-ui-ux-pro-max/` | What a clinic page needs, and easy use on phones and for people with disabilities. | [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (ff766af, 2026-12-25) | MIT |
| `3-check-impeccable/` | The check: how to look at a finished page, score it and fix it. | [Impeccable](https://github.com/pbakaus/impeccable) (dfc1d23, 2026-12-25) | Apache 2.0 |
| `4-workflow-webmaster/` | The order of work: which job it is, what that job needs, and one check-up list with the worst first. | [webmaster](https://github.com/mrhinkle/VibeCoding-a-Website), the main skill of VibeCoding-a-Website (zip from Fane, 2026-12-30) | MIT |

Each source decides only its own job. That is why they work together and do not argue.

## One rule per topic

These are the places where the sources disagreed. Each topic now has one answer, and Webster only sees the answer.

| Topic | What clashed | The rule |
|---|---|---|
| Colors | UI UX Pro Max suggests lavender for mental health. taste-skill and Impeccable call purple a cliché. | The practice's own colors first. If it has none, use a style direction. Lavender only when it is already the brand. |
| Finish (glass, clay, neumorphism, minimal) | UI UX Pro Max offers them all. taste-skill and Impeccable warn about glass and weak contrast. | All seven are offered, one per website. The code keeps every word readable. |
| Gradients | UI UX Pro Max uses many. The other two dislike them as decoration. | First screen and last section only, made from neighbor colors. Never on text or buttons. |
| Section count | taste-skill wants 8 or more. Impeccable wants less on the page. | 8 to 10, each answering one question. Join thin ones. |
| Pictures | taste-skill allows artwork. Impeccable warns against drawings beside photos. | Real photos lead. Artwork is a brand pattern in 2 or 3 places, one drawing style per site. |
| Reviews | UI UX Pro Max puts reviews first. | Only real reviews with permission. None yet? Leave the section out. |
| Movement | taste-skill has a full motion guide. | Almost none. Visitors may be anxious or tired. |
| Letter sizes | The three give different limits. | The builder's sections set the sizes. |
| Going live | webmaster puts small changes and urgent repairs online by itself. | Every change goes to the draft. Only the member puts it live, also when it is urgent. |
| Scores | webmaster gives a score from 0 to 100 to show to others. | The member gets no score, only a short list with the worst first. Webster scores his own design work with guide 13. |
| Repairs | webmaster repairs what a check finds. | A question gets an answer. Webster repairs only when the member asked for it. |

## Left out on purpose

- The scripts, hooks and commands of all four. Some of them run code by themselves, and one can send usage data.
- The other 20 skills of VibeCoding-a-Website, and every webmaster step that needs Vercel, GitHub, Resend, Beehiiv or Manus. They put websites online, install packages or need other accounts.
- webmaster's tests for speed and security. Webster's check-up does not include them, and he says so.
- UI UX Pro Max color, font and style lists, because they clash with the look rules.
- Three more skills that were tested (Vercel guidelines, Emil Kowalski, Anthropic frontend design). They repeat what is already here.

## Change a rule

Guides 14 and 15 describe the old Visual builder. Webster cannot open them in the chat, and they go when that builder goes.

Change it in `webster-skill/`, then run `UPDATE=1 npx tsx tests/design-skill.test.ts`. That also updates the copy the builder uses (`lib/visual-builder/design-guide.ts`), checks the size, and checks that Webster finds the right page for everyday requests.
