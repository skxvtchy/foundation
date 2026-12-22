// Photo shapes, cycled, so tiles have different heights (width / height).
const ASPECTS = [4 / 5, 1, 3 / 4, 5 / 6, 2 / 3];

/** Splits items into two columns, adding each to whichever is shorter so far. */
export function masonry<T>(items: T[]) {
  const cols: { item: T; aspect: number; i: number }[][] = [[], []];
  const used = [0, 0];
  items.forEach((item, i) => {
    const aspect = ASPECTS[i % ASPECTS.length];
    const c = used[0] <= used[1] ? 0 : 1;
    cols[c].push({ item, aspect, i });
    used[c] += 1 / aspect + 0.45; // photo height (per unit width) plus the text below it
  });
  return cols;
}
