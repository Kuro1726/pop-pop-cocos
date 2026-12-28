// Checks the score, the record and the end of a round on the 8x8 board, and photographs them.
// Usage: node tools/score.mjs <width> <height> <out folder> [port] [vi|en]
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './game-page.mjs';

const [w = 360, h = 640, out = 'temp/score', port = 9430, lang = 'vi'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const results = [], check = (name, ok, more = '') => { results.push(ok); console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(more)); };
// Row 5 misses one cell, and the record is 60 points away
const board = Array.from({ length: 64 }, (_, k) => (Math.floor(k / 8) === 5 && k % 8 !== 3 ? 1 + k % 6 : k > 55 && k % 3 ? 1 + k % 6 : 0));
const save = { size: 8, stars: 0, friends: 5, sound: 2, music: 1, vibrate: 1, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board, tray: [{ shape: 0, color: 5 }, { shape: 5, color: 1 }, { shape: 3, color: 2 }], score: 12400, best: 12450, target: 12450, continued: 0 };
const g = await openGame(+port, { width: +w, height: +h, scale: +w > 1000 ? 1 : 2, mobile: +w < 900, save, query: `?lang=${lang}` });
const shot = async name => fs.writeFileSync(path.join(out, `${w}x${h}-${name}.png`), await g.shot());
const wait = async (test, ms = 7000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await g.run(`return ${test}`)) return true; await g.sleep(60); } return false; };
await g.sleep(1200);
await g.run('M.title.close()'); await g.sleep(600); await shot('1-play');

let r = await g.run('return route(0,{x:3,y:5})');
await g.drag(...r, { ms: 80 });
check('a line gives 5 for the cell and 100 for the line', await g.run('return Sv.data.score===12505&&Sv.data.best===12505'), await g.run('return Sv.data.score'));
await wait('M.effects.numbers.children.length>0'); await g.sleep(330); await shot('2-gain');
check('beating the record is announced', await wait('!!M.effects.shoutNode.getComponentInChildren(cc.Label)', 3000));
await g.sleep(420); await shot('3-record');
check('the number on screen catches up', await wait('M.hud.counted===12505', 3000));

// Nothing fits: the round ends
const jam = 'Sv.data.board=Array.from({length:64},(_,k)=>(k%8+Math.floor(k/8))%2?1+k%6:0);Sv.data.tray=[{shape:22,color:1},{shape:5,color:2},null];M.play.checkPlayable();M.play.stuck(100)';
await g.sleep(1500); await g.run(jam);
check('the round ends instead of clearing', await wait('M.round.isOpen') && await g.run('return Sv.data.board.some(v=>v)'));
const center = name => g.run(`return at(M.round.node.getChildByName("panel").getChildByName("${name}"))`);
await g.tap(...await center('newGame')); await g.sleep(100);
check('a hasty tap does nothing', await g.run('return M.round.isOpen&&Sv.data.score===12505'));
await g.sleep(2100); await shot('4-round');
check('the whole score is counted up', await g.run('return M.round.counted===1&&M.round.record'));
await g.tap(...await center('continue')); await g.sleep(300);
check('continue closes the card', await g.run('return !M.round.isOpen'));
check('continue clears the board and keeps the score', await wait('!M.play.clearing') && await g.run('return Sv.data.board.every(v=>!v)&&Sv.data.tray.every(p=>p)&&Sv.data.score===12505&&save().continued===1'),
  JSON.stringify(g.errors) + await g.run('const frames=await new Promise(r=>{let n=0;const f=()=>{n++;requestAnimationFrame(f)};requestAnimationFrame(f);setTimeout(()=>r(n),500)});return JSON.stringify({framesInHalfASecond:frames,clearing:M.play.clearing,active:M.play.active,filled:Sv.data.board.filter(v=>v).length,tray:Sv.data.tray.map(p=>!!p),score:Sv.data.score,continued:Sv.data.continued,saved:save().continued})'));

await g.sleep(500); await g.run('Sv.data.target=99000;Sv.data.best=99000;' + jam); await wait('M.round.isOpen'); await g.sleep(2300); await shot('5-round-again');
check('only one continue per round', await g.run('return !M.round.node.getChildByName("panel").getChildByName("continue")&&!M.round.record'));
await g.tap(...await center('newGame')); await g.sleep(700);
check('a new game starts at zero and keeps the best', await g.run('return !M.round.isOpen&&!M.play.clearing&&Sv.data.score===0&&Sv.data.best===99000&&Sv.data.continued===0&&!R.fullLines(Sv.data.board,8).length&&Sv.data.board.filter(v=>v).length<=18&&M.play.active'));
const worth = await g.run('const p=Sv.data.tray[0],s=R.SHAPES[p.shape],b=R.bestSpot(Sv.data.board,8,s),m=R.play(Sv.data.board,8,s,b.x,b.y,1);return R.points(m.placed.length,m.lines.length,0,m.board.every(v=>!v))');
r = await g.run('const p=Sv.data.tray[0],b=R.bestSpot(Sv.data.board,8,R.SHAPES[p.shape]);return route(0,b)');
await g.drag(...r, { ms: 80 });
check('and it can be played', await g.run('return Sv.data.score') === worth, await g.run('return Sv.data.score'));

// Closing the app on a full board brings the card back
await g.run(jam.replace(/M\.play\.checkPlayable.*/, '') + 'M.play.resume()');
check('coming back to a full board ends the round too', await wait('M.round.isOpen'));
if (+w < 900) { await g.size(+h, +w, 2, true); await g.sleep(700); await shot('6-turned'); check('turning the phone keeps the card', await g.run('const p=M.round.node.getChildByName("panel").getChildByName("newGame"),[a,b]=at(p);return M.round.isOpen&&b<innerHeight-10')); }
check('no errors', !g.errors.length, g.errors.slice(0, 3));
g.close();
process.exit(results.every(Boolean) ? 0 : 1);
