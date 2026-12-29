// Film strips of the moments that carry the game feel, one picture each.  Usage: node tools/moments.mjs <out folder> [port]
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './game-page.mjs';

const [out = 'temp/moments', port = 9480] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const save = { mode: 1, size: 6, level: 0, stars: 0, friends: 2, sound: 2, music: 1, vibrate: 1, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board: [], tray: [] };
const g = await openGame(+port, { width: 360, height: 640, scale: 1, save });
await g.sleep(1000); await g.run('M.title.close()'); await g.sleep(1500);
const board = (size, make) => `Sv.data.board=Array.from({length:${size * size}},(_,k)=>{const x=k%${size},y=Math.floor(k/${size});return ${make}});Sv.data.tray=[{shape:0,color:5},{shape:5,color:1},{shape:3,color:2}];M.play.checkPlayable();`;
/** Photographs the running game at these times, in milliseconds after `start`. */
const strip = async (name, start, times) => {
  await g.run(`M.enabled=true;${start};window.t0=TL.now`);
  for (const [i, t] of times.entries()) { await g.run(`return freezeAfter(${t}-(TL.now-t0))`); fs.writeFileSync(path.join(out, `${name}-${i}.png`), await g.shot()); }
  await g.run('M.enabled=true');
};
await strip('enter', 'Sv.openLevel(4);M.play.showBoard()', [120, 260, 380, 520, 700, 1000]);
await g.sleep(600);
await g.run('Sv.openLevel(0);M.play.showBoard();' + board(6, '(y===3&&x!==2)||y===5&&x<4||(y===1&&x===5)?1+(x+y)%6:0')); await g.sleep(900);
await g.run('Sv.data.score=Sv.pointsGoal-60;M.hud.counted=Sv.data.score;M.hud.refresh()');
await strip('win', 'M.play.place(0,2,3,0,-200)', [90, 500, 740, 830, 1000, 1250, 1500, 1750, 2000, 2300]);
await g.sleep(4500); await g.run('M.win.close();Sv.openLevel(0);M.play.showBoard()'); await g.sleep(900);
await g.run(board(6, '(y===3&&x!==2)||y===5&&x<4?1+(x+y)%6:0'));
await strip('points', 'M.play.place(0,2,3,0,-200)', [60, 200, 330, 480, 700, 900, 1150]);
await g.sleep(1500);
await g.run(board(6, '(x+y)%2?1+(x*y)%6:0') + 'Sv.data.tray=[{shape:22,color:1},{shape:5,color:2},null];M.play.checkPlayable()');
await strip('lose', 'M.play.stuck(50)', [300, 600, 800, 1000, 1250]);
g.close();
console.log(g.errors.length ? g.errors.slice(0, 3) : 'ok');
process.exit(0);
