// Behaviour checks on the web build that random play does not reach.  Usage: node tools/checks.mjs [port]
import { openGame } from './game-page.mjs';

const port = +(process.argv[2] || 9400), row = (y, skip) => Array.from({ length: 36 }, (_, k) => (Math.floor(k / 6) === y && k % 6 !== skip ? 1 + k % 6 : 0));
const base = { size: 6, stars: 0, friends: 2, sound: 2, music: 1, vibrate: 1, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board: row(3, 2), tray: [{ shape: 0, color: 5 }, { shape: 5, color: 1 }, { shape: 3, color: 2 }] };
const results = [], check = (name, ok, more = '') => { results.push(ok); console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : more); };
const g = await openGame(port, { save: base });
await g.sleep(1300);
const start = async () => { await g.tapNode('M.title.node.getChildByName("play")'); await g.sleep(600); };

// Parents' gate
let [x, y] = await g.run('return at(M.hud.gear)');
await g.tap(x, y, 60); await g.sleep(250);
check('a short tap on the gear does not open the settings', !(await g.run('return M.parents.isOpen')));
await g.tap(x, y, 1100); await g.sleep(150);
check('a long press does', await g.run('return M.parents.isOpen'));
await g.run('M.parents.leave()');
// The board choice on the title screen
const before = await g.run('return Sv.data.board.join("")');
await g.tapNode('M.title.node.getChildByName("mode8")'); await g.sleep(200);
check('the title screen switches to 8x8', await g.run('return Sv.data.size===8&&L.n===8&&Sv.data.board.length===64&&M.title.isOpen&&save().size===8'));
await g.tapNode('M.title.node.getChildByName("mode6")'); await g.sleep(200);
check('and back to the same 6x6 game', await g.run('return Sv.data.size===6&&L.n===6&&Sv.data.board.join("")') === before);
await start();
check('play starts', await g.run('return M.play.active'));

// Letting go outside the board
let r = await g.run('return route(0,{x:2,y:3})');
await g.drag(r[0], [r[0][0], r[0][1] - 20], { ms: 60 }); await g.sleep(400);
check('a piece dropped nowhere goes home', await g.run('return !!Sv.data.tray[0]&&!M.play.drag&&M.play.returning.length===0'));

// Two fingers
await g.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r[0][0], y: r[0][1], id: 1 }] });
const other = await g.run('return route(2,{x:0,y:0})[0]');
await g.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r[0][0], y: r[0][1], id: 1 }, { x: other[0], y: other[1], id: 2 }] });
check('a second finger does not steal the drag', await g.run('return M.play.drag?.slot===0'));
await g.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await g.sleep(400);
check('both fingers up, nothing stuck', await g.run('return !M.play.drag'));

// A line, then the next piece while the first blast is still playing
await g.drag(...r, { ms: 80 });
check('the line clears', await g.run('return Sv.data.board.every(v=>!v)&&Sv.data.stars===1'));
r = await g.run('return route(1,{x:0,y:0})');
await g.drag(...r, { ms: 60 });
check('the next piece can be placed during the blast', await g.run('return Sv.data.board.filter(v=>v).length===4'));
await g.sleep(2600);
check('the star reaches the egg', await g.run('return M.hud.starsShown===1'));

// Sound settings
const heard = () => g.run(`window.heard=0;const e=M.node.getComponents(cc.AudioSource)[0],o=e.playOneShot;e.playOneShot=function(...a){heard++;return o.apply(this,a)};M.play.board.wave(0,0,1);`);
await heard();
await g.run('Sv.data.sound=0;M.parents.actions.changed("sound")');
await g.tap(...(await g.run('return px(L.slotX(2),L.slotY)'))); await g.sleep(200);
check('sound off means silence, music included', await g.run('return heard===0&&!M.node.getComponents(cc.AudioSource)[2].playing'));
await g.run('Sv.data.sound=2;M.parents.actions.changed("sound")'); await g.sleep(100);
await g.tap(...(await g.run('return px(L.slotX(2),L.slotY)'))); await g.sleep(200);
check('sound on again', await g.run('return heard>0&&M.node.getComponents(cc.AudioSource)[2].playing'));
check('the music loop is seamless', Math.abs(await g.run('return M.node.getComponents(cc.AudioSource)[2].duration') - 49.655) < 0.06, await g.run('return M.node.getComponents(cc.AudioSource)[2].duration'));

// The music climbs with the combo and comes home when it breaks
const music = () => g.run('const m=M.node.getComponents(cc.AudioSource)[2];return[m.clip.name,m.playing]');
const loaded = await g.run(`const t=Date.now(),S=(await System.import('chunks:///_virtual/Sound.ts')).Sound;window.Snd=S;while(!S.clips.heat8&&Date.now()-t<15000)await new Promise(r=>setTimeout(r,100));return !!S.clips.heat8`);
check('all versions of the music arrive', loaded);
const line = `Sv.data.board=Array.from({length:36},(_,k)=>k%6===5&&k>5?2:Math.floor(k/6)===0&&k<5?1:0);Sv.data.tray=[{shape:0,color:5},{shape:0,color:1},{shape:0,color:2}];`;
const keys = [], wanted = ['music', 'heat1', 'heat2', 'heat3', 'heat4', 'heat5', 'heat6', 'heat7', 'heat8', 'heat8', 'heat8'];
await g.run('M.play.combo=0;M.play.sinceClear=9');
for (let i = 0; i < wanted.length; i++) {
  await g.run(line + 'Sv.data.stars=0;M.play.checkPlayable();M.play.place(0,5,0,0,0)'); await g.sleep(780);
  keys.push((await music())[0]);
}
check('combo 1 to 9 lift the music one step each, and 10 and 11 stay there', keys.join() === wanted.join(), keys.join());
await g.run('Sv.data.board=Sv.data.board.map(()=>0);Sv.data.tray=[{shape:0,color:5},{shape:0,color:1},{shape:0,color:2}];M.play.place(0,0,0,0,0);M.play.place(1,2,2,0,0);M.play.place(2,4,4,0,0)'); await g.sleep(500);
check('a lost combo brings the music home', (await music()).join() === 'music,true', (await music()).join());
await g.sleep(1500);

// A piece let go on top of other tiles: they shake their heads, and it goes home
await g.run('window.buzz=[];window.Haptic={play:(t,s)=>buzz.push([t,s])};Sv.data.board=Array.from({length:36},(_,k)=>(k%6+Math.floor(k/6))%2?1:0);Sv.data.tray=[{shape:5,color:1},{shape:0,color:5},null];M.play.checkPlayable();Sv.data.board=Sv.data.board.slice()'); await g.sleep(100);
await g.drag(...(await g.run('return route(0,{x:2,y:2})')), { ms: 80 }); await g.sleep(60);
check('tiles in the way are pointed out', await g.run('return Object.keys(M.play.board.refused).length===2&&!!Sv.data.tray[0]'), await g.run('return Object.keys(M.play.board.refused)'));
check('the Android app gets vibration with a strength', await g.run('return buzz.length>1&&buzz.every(([t,s])=>t.split(",").length===s.split(",").length&&s.split(",").every(v=>+v>=0&&+v<=255))'), await g.run('return buzz'));
await g.run('delete window.Haptic'); await g.sleep(500);

// The baby only laughs at the rare big moments, not at clears
const laugh = () => g.run("Snd.lastLaugh='';Snd.laugh();return Snd.lastLaugh");
await g.run('Sv.data.stars=0;M.hud.starsShown=0;Snd.lastLaugh=""');
check('both laughs are there', await g.run('return ["joy0","joy1"].every(n=>Snd.clips[n])'));
await g.run('Sv.data.board=Array.from({length:36},(_,k)=>(k%6===5&&k>5)||k<5?1:k===20||k===26?3:0);Sv.data.tray=[{shape:0,color:5},{shape:5,color:1},{shape:3,color:2}];M.play.combo=0;M.play.sinceClear=9;M.play.checkPlayable();M.play.place(0,5,0,0,0)'); await g.sleep(2200);
check('clearing two lines does not bring a laugh', await g.run('return Snd.lastLaugh===""'), await g.run('return Snd.lastLaugh'));
check('a big moment does', /^joy/.test(await laugh()) && await g.run('return Snd.laughter.playing'));
await g.run('Sv.data.sound=1');
check('no voice means no laughing either', await laugh() === '');
await g.run('Sv.data.sound=2;Sv.data.stars=0;M.hud.starsShown=0'); await g.sleep(1200);

// Board size, stuck board, break time, starting over
await g.run('Sv.data.board=Array.from({length:36},(_,k)=>(k%6+Math.floor(k/6))%2);Sv.data.tray=[{shape:22,color:1},{shape:5,color:2},null];M.play.resume()'); await g.sleep(3600);
check('a stuck 6x6 board clears itself, nobody loses', await g.run('return Sv.data.board.every(v=>!v)&&Sv.data.tray.every(p=>p)&&!M.play.clearing&&!M.round.isOpen&&Sv.data.score===0'));
await g.run('Sv.switchTo(8);M.parents.actions.changed("mode")'); await g.sleep(200);
check('8x8 board keeps the friends', await g.run('return Sv.data.board.length===64&&Sv.data.friends===2&&L.n===8'));
await g.run('Sv.data.restMinutes=15;Sv.data.playedMs=15*60000'); await g.sleep(1500);
check('time is up: the friends fall asleep', await g.run('return M.sleep.isOpen&&Sv.data.sleepUntil>Date.now()'));
[x, y] = await g.run('return at(M.sleep.node.getChildByName("lock"))');
await g.tap(x, y, 700); await g.sleep(100);
check('a short hold does not wake them', await g.run('return M.sleep.isOpen'));
await g.tap(x, y, 2300); await g.sleep(200);
check('two seconds do', await g.run('return !M.sleep.isOpen&&Sv.data.sleepUntil===0'));
await g.size(780, 360, 2, true); await g.sleep(500);
check('turning the phone keeps everything on screen', await g.run('return M.play.slots.every(s=>{const[a,b]=at(s.node);return a>0&&a<innerWidth&&b>0&&b<innerHeight-10})'));
await g.run('M.parents.actions.reset()');
check('starting over', await g.run('return Sv.data.friends===0&&Sv.data.size===8&&save().friends===0'));

const blocked = await g.run('return blocked');
check('the security policy blocks nothing the game needs', !blocked.length, blocked.join('\n'));
check('no errors', !g.errors.length, g.errors.slice(0, 3).join('\n'));
g.close();
process.exit(results.every(Boolean) ? 0 : 1);
