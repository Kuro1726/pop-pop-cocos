// Makes docs/screens.png: title, two moments of a combo blast, and a new friend.  Usage: node tools/readme-picture.mjs (needs Python with Pillow)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openGame } from './game-page.mjs';

const docs = path.join(import.meta.dirname, '../docs'), temp = path.join(import.meta.dirname, '../temp');
fs.mkdirSync(docs, { recursive: true });
const board = Array.from({ length: 36 }, (_, k) => (k > 11 && k < 30 && k % 6 !== 2 ? 1 + (k * 5 + Math.floor(k / 6)) % 6 : 0));
const save = { size: 6, stars: 1, friends: 5, sound: 2, music: 1, vibrate: 1, gentle: 0, restMinutes: 0, playedMs: 0, sleepUntil: 0, board, tray: [{ shape: 2, color: 5 }, { shape: 5, color: 2 }, { shape: 12, color: 3 }] };
const g = await openGame(9405, { width: 360, height: 700, save, query: '?lang=en' });
let n = 0;
const shot = async () => fs.writeFileSync(path.join(temp, `readme${n++}.png`), await g.shot());
await g.sleep(2300); await shot();
await g.run('M.title.close()'); await g.sleep(700);
await g.run('M.play.combo=2;M.play.sinceClear=0;Math.random=(()=>{let s=11;return()=>(s=s*16807%2147483647)/2147483647})()');
const [a, b] = await g.run('return route(0,{x:2,y:2})');
await g.drag(a, b, { release: false }); await shot();
await g.touch('up', ...b);
await g.run('await freezeAfter(760)'); await shot();
await g.run('M.enabled=true'); await g.sleep(3800);
await g.run('if(!M.hatch.isOpen){M.play.hatching=true;M.hatch.open()}'); await g.sleep(900);
for (let i = 0; i < 4; i++) { await g.tap(180, 300); await g.sleep(250); }
await g.sleep(1100); await shot();
g.close();
execFileSync('python', ['-c', `
import sys
from PIL import Image
ims=[Image.open(sys.argv[1]+'/readme%d.png'%i).convert('RGB').resize((432,840)) for i in range(4)]
o=Image.new('RGB',(4*432+3*16,840),'white')
for i,m in enumerate(ims): o.paste(m,(i*448,0))
o.save(sys.argv[2]+'/screens.png',optimize=True)`, temp, docs]);
console.log(g.errors.length ? g.errors : 'docs/screens.png');
process.exit(0);
