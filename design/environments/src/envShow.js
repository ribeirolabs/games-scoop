/** The game's own showdown, standing somewhere else. */
import { ShowdownScene as Game } from '../../../apps/web/src/show/showdown/ShowdownScene.ts';
import { COL } from '../../../apps/web/src/kit/feel.ts';
import { halfTable } from './envTable.js';
import { cost, drawRoom, drawSlab, drawTable, now } from './room.js';

export class ShowdownScene extends Game {
  draw() {
    const a = performance.now();
    super.draw();
    cost.whole += performance.now() - a; cost.frames++;
  }
  drawTable() {
    if (now.env.id === 'back-room') return super.drawTable();
    const a = performance.now(), { stage, duel } = this, { W, H, ox } = stage, y = duel ? 88 : 80;
    if (W > 700) {
      const half = halfTable(W), r = { x: ox - half, y, w: half * 2, h: H - y + 8, open: true };
      drawRoom(stage, { kind: 'wide', tl: r.x, tr: r.x + r.w, tt: y, tb: H, bar: H, show: true });
      drawTable(stage, r, 0, false);
    } else {
      drawRoom(stage, { kind: 'tall', hx: ox + 66, show: true }, y);
      drawSlab(stage, y, H - y + 8, 0, false, false);
    }
    cost.ms += performance.now() - a; cost.n++;
  }
  drawHead() {
    if (now.env.id !== 'back-room') this.stage.box(this.stage.ox - 188, 6, 150, 72, COL.night);
    super.drawHead();
  }
  drawHint() {
    const { stage } = this;
    // On a computer the hint would sit on the room. It goes on the table instead.
    if (now.env.id === 'back-room' || stage.W <= 700) return super.drawHint();
    const { W } = stage, text = stage.text;
    stage.text = (t, x, y, s, c) => text.call(stage, t, W / 2 + halfTable(W) - 40, y, s, c, { align: 'right' });
    super.drawHint();
    delete stage.text;
  }
}
