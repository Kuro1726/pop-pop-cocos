// Photographs every screen at one window size.  Usage: node tools/screens.mjs <width> <height> <out folder> [port]
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './game-page.mjs';

const [w, h, out, port = 9380] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const n = 6, board = Array(36).fill(0).map((_, k) => ([2, 3, 4, 5].includes(Math.floor(k / 6)) && k % 6 !== (k * 7) % 5 ? 1 + (k * 5) % 6 : 0));
const save = { size: n, stars: 2, friends: 14, sound: 2, music: 1, vibrate: 1, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board, tray: [{ shape: 13, color: 5 }, { shape: 10, color: 2 }, { shape: 21, color: 1 }] };
const g = await openGame(+port, { width: +w, height: +h, scale: +w > 1000 ? 1 : 2, mobile: +w < 900, save });
const shot = async name => fs.writeFileSync(path.join(out, `${w}x${h}-${name}.png`), await g.shot());
await g.sleep(1700); await shot('1-title');
await g.run('M.title.close()'); await g.sleep(700); await shot('2-play');
await g.tapNode('M.hud.garden'); await g.sleep(500); await shot('3-garden');
await g.run('M.garden.leave();M.parents.open()'); await g.sleep(500); await shot('4-parents');
await g.run('M.parents.expanded={how:true,privacy:true,feedback:true};M.parents.refill();M.parents.scroll.scrollToBottom(0)'); await g.sleep(300); await shot('5-parents-bottom');
await g.run('M.parents.leave();M.play.hatching=true;M.hatch.open()'); await g.sleep(1000); await shot('6-egg');
for (let i = 0; i < 4; i++) { await g.tap(+w / 2, +h / 2); await g.sleep(350); }
await g.sleep(1300); await shot('7-friend');
await g.sleep(700); await g.tap(+w / 2, +h / 2); await g.sleep(1300); await shot('8-after');
await g.run('M.fallAsleep()'); await g.sleep(1500); await shot('9-sleep');
console.log(`${w}x${h}`, g.errors.length ? g.errors : 'no errors', 'friends', await g.run('return Sv.data.friends'));
g.close();
process.exit(0);
