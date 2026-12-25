/** What is being tried, and how much room each option asks the layout for. */
export const now = { option: 'a', when: 'made', high: true, words: 'short' };

/** The longest word, "Three of a kind", in Jersey 10: this many times the letter size. */
export const LONGEST = 5.25;
/** Never smaller than this on the glass, in screen pixels. */
export const SMALLEST = 16;
/** Letter size in stage units: `want`, or more when that would be too small on the glass. */
export const letters = (want, scale) => Math.max(want, SMALLEST / scale);
/** Half a row of five, and a gap. */
const HALF = 157, GAP = 12;

/** Letter size of the names under the rows. A computer shows a unit bigger, so there it can be a smaller number. */
export const under = (W, scale) => letters(W >= 730 ? 13 : 17, scale);

/** The first try of A in landscape, now option `side`: on which side of the rows there is room for the longest word. null: neither, so the names go under the rows. */
export function sideOf(l, board, W, scale) {
  if (l.kind === 'tall') return l.side ?? null;
  const x = l.boardX[board], reach = HALF * l.boardScale + GAP, need = LONGEST * letters(18, scale) + 6, t = l.tables[board], beside = l.panels.filter((p) => p.y + p.h > l.boardY);
  if (Math.min(W, t.x + t.w - 14, ...beside.map((p) => p.x).filter((p) => p > x)) - x - reach >= need) return 'right';
  return x - reach - Math.max(0, t.x + 14, ...beside.map((p) => p.x + p.w).filter((p) => p < x)) >= need ? 'left' : null;
}

/** `make({ pitch, foot, widest })` is the game's own layout. `pitch`: from row to row. `foot`: under the bottom row. Both on a full-size card. */
export function layOut(make, { W, scale }) {
  const plain = { pitch: 93, foot: 0, widest: Infinity }, high = letters(17, scale);
  if (now.option === 'none') return make(plain);
  // The corner beside the top row has to fit the longest word.
  if (now.option === 'b') return make({ ...plain, widest: (W / 2 - 14 - LONGEST * letters(16, scale)) / 93 });
  const at = now.option === 'a' || now.option === 'side';
  let l = make(plain), last = plain;
  if (now.option === 'side' && sideOf(l, 0, W, scale)) return l;
  // The words keep their size while the cards shrink, so the room for them is found in a few rounds.
  for (let i = 0; i < 6; i++) {
    const room = (at ? under(W, scale) * 0.95 + 1 : high + 9) / l.boardScale;
    last = at ? { ...plain, pitch: 87 + room, foot: room } : { ...plain, foot: room };
    l = make(last);
  }
  if (now.option === 'c' || l.kind !== 'tall') return l;
  // On short phones and on tablets the rows leave room at the sides. All of it together, on the right, may cost less than the gaps.
  const most = (W - 8 - GAP - 6 - LONGEST * letters(17, scale)) / (HALF * 2), beside = make({ ...plain, widest: most });
  if (beside.boardScale > most || beside.boardScale < l.boardScale) return make(last);
  return { ...beside, side: 'right', labels: null, boardX: beside.boardX.map(() => 8 + HALF * beside.boardScale) };
}
