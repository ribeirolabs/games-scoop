/** The game's own table scene, standing somewhere else. Only the surroundings are ours: cards, panels, springs and clock are the game's. */
import { rowOfSpot, SPOT_COUNT } from '@scoop/rules';
import { TableScene as Game } from '../../../apps/web/src/table/TableScene.ts';
import { spotXY } from '../../../apps/web/src/table/layout.ts';
import { frame } from '../../../apps/web/src/table/panel.ts';
import { COL } from '../../../apps/web/src/kit/feel.ts';
import { text } from '../../../apps/web/src/text/index.ts';
import { cost, drawRoom, drawSlab, drawTable, drawThing, now } from './room.js';

/** Half the width of a free-standing table, in stage units. */
export const halfTable = (W) => Math.max(292, Math.min(400, W * 0.335));

export class TableScene extends Game {
  // The prototype shows the table scaled down, so sizes come from the page's own layout, not from what the eye sees.
  pixels() { return this.stage.canvas.offsetWidth / this.stage.W; }
  layout() {
    super.layout();
    this.kept = this.oval;
  }
  draw() {
    const a = performance.now();
    this.oval = now.env.id === 'back-room' ? this.kept : null;
    super.draw();
    cost.whole += performance.now() - a; cost.frames++;
  }
  drawFlat(part, hot) {
    if (now.env.id === 'back-room') return super.drawFlat(part, hot);
    const a = performance.now(), { stage, at } = this, { W } = stage;
    if (at.kind === 'tall') {
      const clock = at.clock.x + 44;
      drawRoom(stage, { kind: 'tall', hx: (clock + at.guide.x) / 2 }, this.table.y);
      const { y, h } = this.table;
      drawSlab(stage, y, h, part, hot);
      if (!this.isSet) drawThing(stage, W - Math.max(48, (W / 2 - 96 * at.boardScale) / 2), spotXY(at, 0, 0)[1]);
      this.flame(W * part, y + 4, hot, part);
    } else {
      const half = halfTable(W), t = at.tables[0], top = 58, r = { x: at.boardX[0] - half, y: top, w: half * 2, h: t.y + t.h - top - 4 };
      drawRoom(stage, { kind: 'wide', tl: r.x, tr: r.x + r.w, tt: r.y, tb: r.y + r.h, bar: at.bar.y - 10 });
      const at2 = drawTable(stage, r, part, hot);
      stage.box(-40, at.bar.y - 10, W + 80, stage.H, now.env.front);
      stage.box(-40, at.bar.y - 10, W + 80, 3, now.env.rail[now.env.railDark ?? 2]);
      drawThing(stage, at.boardX[0] + 205, spotXY(at, 0, 0)[1] + 4);
      if (part < 1 && part > 0) stage.box(at2[0] - 6, at2[1] - 6, 12, 12, COL.cream);
      // The words are HTML and never get smaller than 18 pixels, so on a sideways phone they are wide for the table.
      const u = this.pixels();
      stage.g.font = `${Math.max(18, Math.min(26, u * 18)) / u}px 'Jersey 10'`;
      stage.box(at.you.x - 6, at.you.y - 6, 80 + stage.g.measureText('Round 4 of 10').width, 74, COL.night);
    }
    cost.ms += performance.now() - a; cost.n++;
  }
  drawSpots() {
    if (now.env.id === 'back-room') return super.drawSpots();
    const { stage, at } = this, g = stage.g, k = at.boardScale, T = now.env.tone, shift = at.kind === 'tall' ? this.table.y - at.tables[0].y : 0, x0 = at.boardX[0];
    if (at.labels) for (const row of [0, 1, 2]) stage.text(text.cards.rows[row], x0 + at.labels.x, spotXY(at, 0, [0, 3, 8][row])[1] + shift, at.labels.size, T.label, { align: 'right' });
    for (let spot = 0; spot < SPOT_COUNT; spot++) {
      const [x, y0] = spotXY(at, 0, spot), y = y0 + shift, on = this.hover?.spot === spot;
      stage.box(x - 29 * k, y - 43 * k, 58 * k, 86 * k, on ? T.spotOn : T.spot);
      now.env.spot?.(stage, x, y, k, T, rowOfSpot(spot));
      g.strokeStyle = on ? COL.lit : T.spotEdge;
      g.lineWidth = on ? 4 : 2;
      g.strokeRect(x - 28 * k, y - 42 * k, 56 * k, 84 * k);
    }
  }
  drawHints() {
    const { at, stage } = this, env = now.env;
    if (at.tray && env.id !== 'back-room') frame(stage, at.tray, env.tray, env.rail[env.railDark ?? 2]);
    super.drawHints();
  }
  drawClock(hot) {
    const { at, stage } = this;
    if (at.clock && !at.clock.box && now.env.id !== 'back-room') stage.box(at.clock.x - 42, at.clock.y - 20, 84, 38, COL.night);
    super.drawClock(hot);
  }
}
