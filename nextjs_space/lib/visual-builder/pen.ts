/**
 * Turns a circle drawn on the preview into the part it means. No page, no browser: points and boxes in,
 * one ref out, so the choice can be tested. All measures share one space (the preview's own pixels).
 */
export type Point = { x: number; y: number };
export type Box = { ref: string; parent: string | null; section: boolean; leaf: boolean; x: number; y: number; width: number; height: number };
export type Pick = { ref: string; others: string[] };

/** How much of a line of words or a picture has to be inside the circle before it counts as circled. */
const COVERED = 0.6, ACROSS = 8, DOWN = 4;

/** Counts turns around the point, so a circle that crosses its own start is still filled in. */
function inside({ x, y }: Point, shape: Point[]): boolean {
  let turns = 0;
  shape.forEach((a, index) => {
    const b = shape[(index + 1) % shape.length], side = (b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y);
    if (a.y <= y && b.y > y && side > 0) turns += 1;
    else if (a.y > y && b.y <= y && side < 0) turns -= 1;
  });
  return turns !== 0;
}
function covered(box: Box, shape: Point[]): number {
  let hits = 0;
  for (let i = 0; i < ACROSS; i += 1) for (let j = 0; j < DOWN; j += 1) if (inside({ x: box.x + (box.width * (i + 0.5)) / ACROSS, y: box.y + (box.height * (j + 0.5)) / DOWN }, shape)) hits += 1;
  return hits / (ACROSS * DOWN);
}

export function pickPart(stroke: Point[], boxes: Box[]): Pick | null {
  const shown = boxes.filter(box => box.width > 0 && box.height > 0);
  if (!stroke.length || !shown.length) return null;
  const at = new Map(shown.map(box => [box.ref, box]));
  const up = (ref: string) => { const chain: string[] = []; for (let box = at.get(ref); box; box = box.parent === null ? undefined : at.get(box.parent)) chain.push(box.ref); return chain; };
  const sectionOf = (ref: string) => { const chain = up(ref); return chain.find(item => at.get(item)!.section) ?? chain[chain.length - 1]; };
  const leaves = shown.filter(box => box.leaf), under = (ref: string) => leaves.filter(leaf => up(leaf.ref).includes(ref)).length;
  const hit = leaves.filter(box => covered(box, stroke) >= COVERED);

  let ref: string | undefined;
  if (hit.length === 1) ref = hit[0].ref;
  else if (hit.length) {
    const chains = hit.map(box => up(box.ref));
    ref = chains[0].find(item => chains.every(chain => chain.includes(item)));
    if (!ref) {
      // The circle runs across sections: take the one it covers most of.
      const count = new Map<string, number>();
      for (const box of hit) count.set(sectionOf(box.ref), (count.get(sectionOf(box.ref)) || 0) + 1);
      ref = [...count].sort((a, b) => b[1] - a[1])[0][0];
    }
    // A wrapper around exactly the same words is the same thing to a person; the outer one has the name.
    let name: string = ref;
    while (!at.get(name)!.section) { const parent: string | null = at.get(name)!.parent; if (parent === null || !at.has(parent) || under(parent) !== under(name)) break; name = parent; }
    ref = name;
  } else {
    const xs = stroke.map(point => point.x), ys = stroke.map(point => point.y);
    const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    ref = shown.filter(box => middle.x >= box.x && middle.x <= box.x + box.width && middle.y >= box.y && middle.y <= box.y + box.height).sort((a, b) => a.width * a.height - b.width * b.height)[0]?.ref;
  }
  if (!ref) return null;

  // What else it could have been: the whole section, a single line in the circle, then the neighbours.
  const section = sectionOf(ref), tops = [...new Set(shown.map(box => sectionOf(box.ref)))].sort((a, b) => at.get(a)!.y - at.get(b)!.y), place = tops.indexOf(section);
  const others = [section, ...hit.map(box => box.ref).slice(0, 1), tops[place - 1], tops[place + 1], ...leaves.filter(box => sectionOf(box.ref) === section).map(box => box.ref)];
  return { ref, others: [...new Set(others)].filter(item => !!item && item !== ref).slice(0, 3) };
}
