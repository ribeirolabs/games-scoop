/** The game's own table, with a name for each row. Cards, springs, buttons and panels are the game's. */
import { TableScene as Game } from '../../../apps/web/src/table/TableScene.ts';
import { spotXY } from '../../../apps/web/src/table/layout.ts';
import { COL } from '../../../apps/web/src/kit/feel.ts';
import { room } from '../../../apps/web/src/rooms/rooms.ts';
import { rowLabel } from './names.js';
import { letters, LONGEST, now, sideOf, SMALLEST, under } from './options.js';
export * from '../../../apps/web/src/table/TableScene.ts';

const ROWS = [[0, 3], [3, 8], [8, 13]], clamp = (v, low, high) => Math.max(low, Math.min(high, v));

export class TableScene extends Game {
  // The page may show the table scaled down, so sizes come from the page's own layout, not from what the eye sees.
  pixels() { return this.stage.canvas.offsetWidth / this.stage.W; }
  size(want) { return letters(want, this.pixels()); }
  side(board = 0) { return now.option === 'side' || (now.option === 'a' && this.at.kind === 'tall') ? sideOf(this.at, board, this.stage.W, this.pixels()) : null; }
  /** Small screens still say Top, Middle and Bottom beside the rows. Where a hand's name takes that place, they go. */
  drawSpots() {
    const { at } = this, { labels } = at;
    if (now.option === 'b' || this.side() === 'left') at.labels = null;
    super.drawSpots();
    at.labels = labels;
  }
  names(board) {
    const { late, cards } = this;
    return ROWS.map(([a, b]) => rowLabel(cards.boards[board].slice(a, b).map((c) => (c && !late?.has(c) ? c : null))));
  }
  /** How much wider a place's table must be, to have the words on it, and where the small thing on it goes. */
  reach() { return this.side() === 'right' ? Math.max(0, LONGEST * this.size(18) - 50) : 0; }
  thingSide() { return this.side() === 'right' ? -1 : 1; }

  drawHints() {
    const { at } = this;
    if (now.option !== 'none') at.boardX.forEach((x, board) => { if (!at.tabs || board === this.board) this.drawNames(x, board, this.names(board)); });
    super.drawHints();
  }
  drawNames(x, board, names) {
    const { stage, at } = this, { tone } = room(), k = at.boardScale, shift = at.kind === 'tall' ? this.table.y - at.tables[0].y : 0;
    const rowY = (row) => spotXY(at, board, ROWS[row][0])[1] + shift, say = (t, x, y, size, align) => stage.text(t, x, y, size, tone.label, { align });
    const side = this.side(board), t = at.tables[board] ?? at.tables[0], twins = at.kind === 'wide' && at.boardX.length > 1;
    if (side) {
      const d = side === 'right' ? 1 : -1;
      const size = this.size(at.kind === 'tall' ? 17 : 18), from = x + d * (157 * k + 12);
      names.forEach((name, row) => {
        if (!name) return;
        // The back room's table has a stitched line near its edge. No line runs through a word.
        stage.g.font = `${size}px 'Jersey 10', monospace`;
        const w = stage.g.measureText(name).width + 8;
        if (this.oval && !room().scenery) stage.box(d > 0 ? from - 4 : from - w + 4, rowY(row) - size * 0.55, w, size * 1.1, COL.felt);
        say(name, from, rowY(row), size, d > 0 ? 'left' : 'right');
      });
    } else if (now.option === 'a' || now.option === 'side') {
      // A tab hanging from the row it names, so it cannot be read as the title of the next one.
      const size = under(stage.W, this.pixels()), high = size * 0.95;
      names.forEach((name, row) => {
        if (!name) return;
        stage.g.font = `${size}px 'Jersey 10', monospace`;
        const w = Math.round(stage.g.measureText(name).width / 2) * 2 + 16, y = rowY(row) + 43 * k;
        stage.box(x - w / 2, y, w, high - 3, tone.spot);
        stage.box(x - w / 2 + 3, y + high - 3, w - 6, 3, tone.spot);
        say(name, x, y + high / 2 + 1, size, 'center');
      });
    } else if (now.option === 'b') {
      // Three lines in the order of the rows, ending where the top row begins.
      const edge = x - 93 * k - 8, left = at.kind === 'tall' ? 6 : twins ? t.x + 14 : 0;
      const size = clamp((edge - left) / LONGEST, SMALLEST / this.pixels(), this.size(18)), line = Math.max(size * 1.12, 21 * k);
      const titled = twins && edge - LONGEST * size < t.x + 80; // "Hand 1" has the top of this corner
      const middle = titled ? Math.max(rowY(0) + 43 * k - line * 1.5, t.y + 40 + line * 1.5) : rowY(0);
      names.forEach((name, row) => name && say(name, edge, middle + (row - 1) * line, size, 'right'));
    } else if (now.option === 'c') {
      const size = this.size(17), w = at.kind === 'tall' ? Math.min(stage.W - 16, 400) : Math.max(314 * k, 3 * (LONGEST * size + 12)), high = size + 4, y = rowY(2) + 43 * k + 4;
      x = twins ? clamp(x, t.x + 12 + w / 2, t.x + t.w - 12 - w / 2) : x;
      stage.box(x - w / 2, y, w, high, tone.spot);
      for (const i of [1, 2]) stage.box(x - w / 2 + (w / 3) * i - 1, y + 4, 2, high - 8, tone.spotEdge);
      names.forEach((name, i) => name && say(name, x - w / 2 + (w / 3) * (i + 0.5), y + high / 2, size, 'center'));
    }
  }
}
