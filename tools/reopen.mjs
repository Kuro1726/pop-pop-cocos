// Leaving to the title screen and starting the game again must lose nothing.  Usage: node tools/reopen.mjs [port]
import { openGame } from './game-page.mjs';

const results = [], check = (name, ok, more = '') => { results.push(ok); console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : more); };
const g = await openGame(+(process.argv[2] || 9460), { save: { size: 6, stars: 1, friends: 0, sound: 0, music: 0, vibrate: 0, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board: Array.from({ length: 36 }, (_, k) => (k > 23 && k < 29 ? 1 : 0)), tray: [{ shape: 0, color: 5 }, { shape: 5, color: 1 }, null] } });
const key = () => g.run(`document.getElementById('GameCanvas').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true}))`);
const play = async () => { await g.tapNode('M.title.node.getChildByName("play")'); await g.sleep(900); };
await g.sleep(1300);
await play();
check('stars from the last visit are shown', await g.run('return M.hud.starsShown===1'), JSON.stringify(await g.run('return [M.hud.starsShown,Sv.data.stars,save().stars]')));
for (const turn of [1, 2]) {
  await key(); await g.sleep(700);
  check(`Back returns to a title screen of normal size (${turn})`, await g.run('return M.title.isOpen&&M.title.node.scale.x===1'), String(await g.run('return M.title.node.scale.x')));
  await play();
  check(`and play continues (${turn})`, await g.run('return M.play.active&&!M.title.isOpen'));
}
await g.close();
process.exit(results.every(Boolean) ? 0 : 1);
