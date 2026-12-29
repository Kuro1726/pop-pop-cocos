// Plays the adventure with real touches: gems, winning, the list of levels, and photographs every step.
// Usage: node tools/adventure.mjs <width> <height> <out folder> [port] [vi|en]
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './game-page.mjs';

const [w = 360, h = 640, out = 'temp/adventure', port = 9470, lang = 'vi'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const results = [], check = (name, ok, more = '') => { results.push(ok); console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(more)); };
// A save from version 1.2, with a game on each board
const tray = [{ shape: 0, color: 5 }, { shape: 5, color: 1 }, { shape: 3, color: 2 }];
const save = { size: 8, stars: 0, friends: 2, sound: 2, music: 1, vibrate: 1, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board: Array.from({ length: 64 }, (_, k) => (k < 5 ? 2 : 0)), tray, score: 300, best: 12450, target: 12450, continued: 0,
  parked: { board: Array.from({ length: 36 }, (_, k) => (k < 3 ? 3 : 0)), tray, score: 0, target: 0, continued: 0 } };
const g = await openGame(+port, { width: +w, height: +h, scale: +w > 1000 ? 1 : 2, mobile: +w < 900, save, query: `?lang=${lang}` });
const shot = async name => fs.writeFileSync(path.join(out, `${w}x${h}-${name}.png`), await g.shot());
const wait = async (test, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await g.run(`return ${test}`)) return true; await g.sleep(60); } return false; };
await g.sleep(1700); await shot('1-title');
check('the game from version 1.2 is still there', await g.run('return Sv.data.mode===8&&Sv.data.score===300&&!!Sv.data.waiting[6]'));
await g.tapNode('M.title.node.getChildByName("mode1")'); await g.sleep(250);
check('the title screen opens the adventure', await g.run('return Sv.data.mode===1&&L.n===6&&save().mode===1&&!!Sv.data.waiting[8]&&!!Sv.data.waiting[6]'));
await g.tapNode('M.title.node.getChildByName("play")'); await g.sleep(900); await shot('2-level1');

/** One good move, played by touch. */
const move = async () => {
  const r = await g.run(`const d=Sv.data,o=[];d.tray.forEach((p,slot)=>{const b=p&&R.bestSpot(d.board,d.size,R.SHAPES[p.shape]);if(b)o.push({slot,x:b.x,y:b.y,s:b.score})});o.sort((a,b)=>b.s-a.s);return o.length?route(o[0].slot,o[0]):null`);
  if (r) await g.drag(...r, { ms: 80 }); else await g.sleep(300);
};
const playLevel = async (most = 70) => { for (let i = 0; i < most && !(await g.run('return M.win.isOpen||M.play.winning')); i++) { if (await g.run('return M.play.clearing')) { await g.sleep(300); continue; } await move(); } return wait('M.win.isOpen'); };
await move();
await g.run('Sv.addPoints(Math.round(Sv.pointsGoal*0.6));M.hud.pulseScore()'); await g.sleep(900); await shot('2b-points');
check('level 1 can be won', await playLevel());
check('level 1 asks for points and got them', await g.run('return Sv.levelWon&&Sv.pointsGoal>0&&Sv.data.score>=Sv.pointsGoal&&Sv.data.best===12450'), await g.run('return[Sv.data.score,Sv.data.best]'));
await g.sleep(2300); await shot('3-win');
check('the camera is back in place', await g.run('return M.world.scale.x===1&&M.world.position.x===0'), await g.run('return[M.world.scale.x,M.world.position.x]'));
const tidied = await g.run('return Sv.data.tidied');
await g.tapNode('M.win.node.getChildByName("panel").getChildByName("next")'); await g.sleep(700);
check('the next level opens and the stars are kept', await g.run(`return Sv.data.level===1&&save().levelStars[0]===${Math.max(1, 3 - tidied)}`), await g.run('return[Sv.data.level,Sv.data.levelStars]'));
if (await g.run('return M.hatch.isOpen')) { for (let i = 0; i < 12 && await g.run('return M.hatch.isOpen'); i++) { await g.tap(+w / 2, +h / 2); await g.sleep(500); } }
check('stars from levels hatch an egg', await wait('Sv.data.friends===3||Sv.data.stars>0'));
await wait('M.play.active');

// A bigger level with three kinds of gems, and a stuck board
await g.run('Sv.data.levelStars=[3,2,3,1,3,3,2,3,3,1,3,2,3];Sv.openLevel(13);M.play.showBoard()'); await g.sleep(700); await shot('4-level14');
const bar = `Sv.data.board=Array.from({length:64},(_,k)=>(Math.floor(k/8)===3&&k%8!==4?(k%8===1?12:k%8===2?23:k%8===6?34:1+k%6):0));Sv.data.tray=[{shape:0,color:5,gem:2,at:0},{shape:5,color:1,gem:1,at:2},{shape:3,color:2}];M.play.checkPlayable();`;
await g.run(bar); await g.sleep(200); await shot('5-gems');
await g.drag(...(await g.run('return route(0,{x:4,y:3})')), { ms: 80 });
check('four gems in one line are counted by kind', await g.run('return Sv.data.got.join()==="1,2,1"'), await g.run('return Sv.data.got'));
await g.sleep(420); await shot('6-flying');
check('and arrive at their counters', await wait('M.play.flying.length===0&&M.hud.goals.shown.join()==="1,2,1"'), await g.run('return M.hud.goals.shown'));
await g.run('Sv.data.board=Array.from({length:64},(_,k)=>(k%8+Math.floor(k/8))%2?1+k%6:0);Sv.data.tray=[{shape:22,color:1},{shape:5,color:2},null];M.play.checkPlayable();M.play.stuck(100)');
const button = name => `M.round.node.getChildByName("panel").getChildByName("${name}")`;
const jam = 'Sv.data.board=Array.from({length:64},(_,k)=>(k%8+Math.floor(k/8))%2?1+k%6:0);Sv.data.tray=[{shape:22,color:1},{shape:5,color:2},null];M.play.checkPlayable();M.play.stuck(100)';
check('a stuck level is lost', await wait('M.round.isOpen') && await g.run('return Sv.data.tidied===0&&!M.round.record'));
await g.sleep(1500); await shot('6b-lost');
await g.tapNode(button('continue'));
check('one continue clears the board and keeps the gems', await wait('!M.play.clearing&&Sv.data.board.every(v=>!v)') && await g.run('return Sv.data.tidied===1&&Sv.data.continued===1&&Sv.data.got.join()==="1,2,1"'));
await wait('M.play.active&&!M.play.busy'); await g.run(jam); await wait('M.round.isOpen'); await g.sleep(1500);
check('only once', await g.run(`return !${button('continue')}`));
await g.tapNode(button('newGame')); await g.sleep(900);
check('then the level starts again from its picture', await g.run('return !M.round.isOpen&&Sv.data.level===13&&Sv.data.got.join()==="0,0,0"&&Sv.data.tidied===0&&Sv.data.continued===0&&Sv.data.board.filter(v=>v).length===18'), await g.run('return[Sv.data.level,Sv.data.got,Sv.data.board.filter(v=>v).length]'));
await g.run('Sv.data.got=[1,2,1];Sv.write();M.hud.refresh()');

// The list of levels
await wait('M.play.active&&!M.play.busy');
await g.tapNode('M.hud.goals.node'); await g.sleep(700); await shot('7-levels');
check('the goals open the list of levels', await g.run('return M.levels.isOpen'));
await g.tapNode('M.levels.node.getChildByName("level20")'); await g.sleep(150);
check('a locked level stays shut', await g.run('return M.levels.isOpen&&Sv.data.level===13'));
await g.tapNode('M.levels.node.getChildByName("level13")'); await g.sleep(300);
check('the level in play goes on where it was', await g.run('return !M.levels.isOpen&&Sv.data.got.join()==="1,2,1"'));
await g.tapNode('M.hud.goals.node'); await g.sleep(300);
await g.tapNode('M.levels.node.getChildByName("level4")'); await g.sleep(500); await shot('8-level5');
check('an earlier level can be played again', await g.run('return Sv.data.level===4&&Sv.data.score===0&&M.hud.goals.bar.active'));

// The last level leads to the list, and closing the app on a won level is safe
await g.run('Sv.openLevel(23);M.play.showBoard();Sv.data.got=Sv.level.goal.slice();Sv.write();M.play.resume()');
check('coming back to a won level shows the win', await wait('M.win.isOpen'));
await g.sleep(1500);
await g.tapNode('M.win.node.getChildByName("panel").getChildByName("next")'); await g.sleep(400);
check('after the last level the list opens', await g.run('return M.levels.isOpen&&Sv.data.levelStars[23]===3'));
await g.run('M.levels.leave();Sv.switchTo(8);M.play.showBoard()'); await g.sleep(200);
check('the scored game is untouched', await g.run('return Sv.data.score===300&&Sv.data.board.filter(v=>v).length===5'));
if (+w < 900) { await g.run('Sv.switchTo(1);M.play.showBoard()'); await wait('M.hatch.isOpen||M.play.active'); await g.size(+h, +w, 2, true); await g.sleep(700); await shot('9-turned'); }
check('no errors', !g.errors.length, g.errors.slice(0, 3));
g.close();
process.exit(results.every(Boolean) ? 0 : 1);
