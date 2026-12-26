import type { Game } from '../src/solo/run.ts';

/** As the game of 26 December 2026 kept it on a device: One hand with special cards, before a run had marks of its own. Its second hand was given 24 points. */
export const LIVE_RUN = '{"version":1,"id":"114d78038f53","mode":"sleeve","cards":15,"done":[{"id":"114d78038f53-1-7sTs8h5c","dealt":["7s","Ts","8h","5c","Ks","Ac","6h","3h","Tc","Js","6c","As","4d","6d","5s"],"boards":[{"spots":["7s","Ts","8h","5c","Ks","Ac","6h","3h","Tc","Js","6c","As","4d"],"status":"foul","bonuses":[0,0,0],"points":0}],"points":0,"bestBefore":null},{"id":"114d78038f53-2-Qh4cQs2d","dealt":["Qh","4c","Qs","2d","5c","6c","Kc","8c","5h","Ks","Tc","Jh","8d","9c","Jd"],"boards":[{"spots":["Qh","4c","Qs","2d","5c","6c","Kc","8c","5h","Ks","Tc","Jh","8d"],"status":"played","bonuses":[0,12,12],"points":24}],"points":24,"bestBefore":0}],"deal":{"id":"114d78038f53-3-9s6d7c2h","dealt":["9s","6d","7c","2h","8c","Ah","Qd","9c","Ad","Jc","7s","Ts","Qh","Jd","3d"],"boards":[[null,null,null,null,null,null,null,null,null,null,null,null,null]]},"bestRunBefore":null,"over":false,"sleeve":{"step":5,"held":[],"passed":0,"more":false,"win":null}}';

type App = Pick<typeof import('../src/solo/records.ts'), 'readRun' | 'nextHand' | 'setHand' | 'pickSpecial' | 'keepSpecial' | 'endRun' | 'clearRun'>;
/** Plays a run with special cards to its end, any way it comes, and puts it away. */
export function playOut(app: App, game: Game): void {
  for (let run = app.readRun(game)!; run.done.length < 10; run = app.readRun(game)!) {
    if (run.sleeve!.win) { app.pickSpecial(game, 0); app.keepSpecial(game, 0); } else if (!run.deal) app.nextHand(game);
    else app.setHand(game, run.deal.id, [run.deal.dealt.slice(0, 13)]);
  }
  app.endRun(game);
  app.clearRun(game);
}
