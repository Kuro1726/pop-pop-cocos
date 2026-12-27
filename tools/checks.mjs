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
await g.tapNode('M.title.node.getChildByName("size8")'); await g.sleep(200);
check('the title screen switches to 8x8', await g.run('return Sv.data.size===8&&L.n===8&&Sv.data.board.length===64&&M.title.isOpen&&save().size===8'));
await g.tapNode('M.title.node.getChildByName("size6")'); await g.sleep(200);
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

// Board size, stuck board, break time, starting over
await g.run('Sv.data.board=Array.from({length:36},(_,k)=>(k%6+Math.floor(k/6))%2);Sv.data.tray=[{shape:22,color:1},{shape:5,color:2},null];M.play.resume()'); await g.sleep(3600);
check('a stuck 6x6 board clears itself, nobody loses', await g.run('return Sv.data.board.every(v=>!v)&&Sv.data.tray.every(p=>p)&&!M.play.clearing&&!M.round.isOpen&&Sv.data.score===0'));
await g.run('Sv.switchTo(8);M.parents.actions.changed("size")'); await g.sleep(200);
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
