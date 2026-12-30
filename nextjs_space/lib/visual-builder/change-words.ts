import type { DraftChange } from './draft-changes';

// Kept apart from the comparison itself, so the browser can say a change without loading the edit engine.
/** "Adds: Saturday" when words were only added, otherwise both sides. */
export function changeWords(change: Pick<DraftChange, 'kind' | 'before' | 'after' | 'notes'>): string[] {
  const { before = '', after = '' } = change, end = (value: string) => value.replace(/[.\s]+$/, '');
  const words = change.kind === 'hidden' ? ['Hidden from visitors.']
    : change.kind === 'shown' ? [`Shown again: ${after}`]
    : change.kind === 'added' ? (after ? [`Adds: ${after}`] : ['Added.'])
    : change.kind === 'removed' ? (before ? [`Removes: ${before}`] : ['Removed.'])
    : change.kind === 'moved' ? [`New order: ${after}`]
    : before && after && after.startsWith(end(before)) ? [`Adds: ${after.slice(end(before).length).replace(/^[.,;·\s]+/, '')}`]
    : !before && after ? [`Adds: ${after}`] : before && !after ? [`Removes: ${before}`]
    : before || after ? [`Before: ${before}`, `After: ${after}`] : [];
  return [...words, ...change.notes.map(note => `${end(note)}.`)];
}
export const changeName = (change: Pick<DraftChange, 'pages' | 'part'>) => `${change.pages.join(', ')}, ${change.part}`;
