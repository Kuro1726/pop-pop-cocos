// Plays the web build with real touches and checks the board after every move.
// Usage: node tools/autoplay.mjs [mode 6|8|1 (adventure)] [seconds] [port] [cpu slowdown] [gentle]
import { openGame } from './game-page.mjs';

const [mode = 6, seconds = 40, port = 9390, slow = 1, gentle = 0] = process.argv.slice(2).map(Number);
const save = { mode, size: mode === 8 ? 8 : 6, stars: 0, friends: 0, sound: 2, music: 1, vibrate: 1, gentle, restMinutes: 0, playedMs: 0, sleepUntil: 0, board: [], tray: [] };
const g = await openGame(port, { save });
await g.sleep(1200);
await g.tapNode('M.title.node.getChildByName("play")');
await g.sleep(700);
if (slow > 1) await g.send('Emulation.setCPUThrottlingRate', { rate: slow });
await g.run(`window.frames=[];let last=performance.now();const f=t=>{frames.push(t-last);last=t;requestAnimationFrame(f)};requestAnimationFrame(f);
  window.stats={blasts:0,combo:0,clears:0};const e=M.play.explode.bind(M.play);M.play.explode=m=>{stats.blasts++;e(m);stats.combo=Math.max(stats.combo,M.play.combo+1)};
  const c=M.play.clearBoard.bind(M.play);M.play.clearBoard=()=>{stats.clears++;c()}`);

const problems = [], end = Date.now() + seconds * 1000;
let rounds = 0, moves = 0, missed = 0, hatched = 0, wasHatching = false;
while (Date.now() < end) {
  const s = await g.run(`
    if(M.hatch.isOpen)return{hatch:true};
    if(M.win.isOpen)return{over:at(M.win.node.getChildByName('panel').getChildByName('next'))};
    if(M.round.isOpen)return{over:at(M.round.node.getChildByName('panel').getChildByName(Sv.data.continued?'newGame':'continue'))};
    if(M.play.hatching||M.play.clearing||M.play.winning)return{wait:true};
    const d=Sv.data,n=d.size,options=[];
    d.tray.forEach((p,slot)=>{if(!p)return;const s=R.SHAPES[p.shape],b=R.bestSpot(d.board,n,s);if(b)options.push({slot,x:b.x,y:b.y,score:b.score+Math.random()*30})});
    if(!options.length)return{stuck:true};
    options.sort((a,b)=>b.score-a.score);const o=options[0],p=d.tray[o.slot];
    return{route:route(o.slot,o),expect:R.play(d.board,n,R.SHAPES[p.shape],o.x,o.y,p.color,p.gem,p.at).board.join(''),board:d.board.join('')}`);
  if (s.hatch) { if (!wasHatching) hatched++; wasHatching = true; await g.tap(180, 400); await g.sleep(300); continue; }
  wasHatching = false;
  if (s.over) { await g.sleep(900); await g.tap(...s.over); await g.sleep(300); if (!(await g.run('return M.round.isOpen'))) rounds++; continue; }
  if (s.wait) { await g.sleep(150); continue; }
  if (s.stuck) { problems.push('no legal move, and the board is not clearing itself'); break; }
  await g.drag(...s.route, { ms: 90 });
  await g.sleep(30);
  const now = await g.run('return Sv.data.board.join("")');
  if (now === s.expect) moves++;
  else if (now === s.board || await g.run('return M.play.hatching||M.play.clearing')) missed++; // the hatch took over mid-drag
  else problems.push(`board mismatch\n want ${s.expect}\n  got ${now}`);
}
const r = await g.run(`const f=frames.slice(5).sort((a,b)=>a-b),at=q=>+f[Math.floor(f.length*q)].toFixed(1);const saved=save();
  return{...stats,friends:Sv.data.friends,score:Sv.data.score,best:Sv.data.best,median:at(.5),p95:at(.95),p99:at(.99),saved:saved.board.join('')===Sv.data.board.join('')&&saved.friends===Sv.data.friends,quality:+M.effects.quality.toFixed(2)}`);
if (!r.saved) problems.push('the save does not match the board');
if (missed > moves * 0.1) problems.push(`${missed} drags did not land`);
console.log(`mode ${mode}${gentle ? ' gentle' : ''} cpu/${slow}: ${moves} moves, ${missed} missed, ${rounds} round ends`, JSON.stringify(r));
console.log(problems.length || g.errors.length ? ['FAIL', ...problems.slice(0, 3), ...g.errors.slice(0, 3)].join('\n') : 'ok');
g.close();
process.exit(problems.length || g.errors.length ? 1 : 0);
