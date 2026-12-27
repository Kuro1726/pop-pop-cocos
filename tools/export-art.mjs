// Renders the art of the web version (../pop-pop) into sprite atlases for Cocos.
// Usage: start ../pop-pop/chay.mjs, then: node tools/export-art.mjs
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser, sleep } from './browser.mjs';

const root = path.join(import.meta.dirname, '..');
const out = path.join(root, 'assets/resources/art');
fs.mkdirSync(path.join(out, 'scenes'), { recursive: true });

const b = await openBrowser(9361);
await b.size(1600, 1000);
await b.go('http://localhost:5197/#thu', 1500);

// ---------- Background scenes ----------
for (let i = 0; i < 4; i++) {
  await b.run(`document.body.dataset.the=${i};for(const e of document.body.children)if(!['canh','dem'].includes(e.id))e.style.display='none';`);
  // The night sky gets scattered stars instead of the CSS dot grid
  if (i === 2) await b.run(`const d=document.querySelector('#dem');let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;d.style.cssText='background:none;opacity:1;inset:0';d.innerHTML='<svg width="1600" height="1000">'+Array.from({length:150},()=>{const y=r()**1.5*330,k=r();return '<circle cx="'+r()*1600+'" cy="'+y+'" r="'+(k>.93?3.4:1+k*1.3)+'" fill="'+(r()<.3?'#ffeeb0':'#fff')+'" opacity="'+(.45+r()*.55)+'"/>'}).join('')+'</svg>'`);
  else await b.run(`document.querySelector('#dem').innerHTML='';document.querySelector('#dem').style.cssText='opacity:0'`);
  await sleep(250);
  fs.writeFileSync(path.join(out, `scenes/scene${i}.jpg`), await b.shot({ format: 'jpeg', quality: 86 }));
}

// ---------- Sprites ----------
const page = String.raw`
await document.fonts.load('900 40px Nunito');
const frames = {}, make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')]; };
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
const COLORS = [null, ['#ff9a86','#ff5a45','#cf3327'], ['#7fd8ff','#2ea8f7','#1a78c9'], ['#ffe873','#ffc020','#dd8a10'], ['#9bee95','#46c65c','#25954a'], ['#cfa9ff','#9b63f5','#6d3cc7'], ['#ffb5de','#ff72bb','#d5458f']];
const add = (name, w, h, draw) => { const [c, x] = make(w, h); draw(x, w, h); frames[name] = c; };
const svg = async (name, code, w, h, change) => {
  code = code.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"').replaceAll('currentColor', '#a0672f');
  const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(change ? change(code) : code); await im.decode();
  add(name, w, h, x => x.drawImage(im, 0, 0, w, h));
};

// Jelly tiles: asleep (a) and awake (b)
const O = 160;
for (let m = 1; m <= 6; m++) for (const awake of [0, 1]) add('tile' + m + (awake ? 'b' : 'a'), O, O, x => {
  const o = O, [a, bb, d] = COLORS[m], k = o * .03, s = o - 2 * k, r = o * .26;
  x.fillStyle = d; rr(x, k, k, s, s, r); x.fill();
  const g = x.createLinearGradient(0, k, 0, s); g.addColorStop(0, a); g.addColorStop(.75, bb); g.addColorStop(1, bb);
  x.fillStyle = g; rr(x, k, k, s, s * .91, r); x.fill();
  x.fillStyle = '#ffffff55'; rr(x, o * .17, o * .085, o * .66, o * .09, o * .05); x.fill();
  x.fillStyle = '#ffffffb0'; x.beginPath(); x.ellipse(o * .2, o * .2, o * .07, o * .045, -.7, 0, 7); x.fill();
  x.lineCap = 'round';
  if (awake) {
    for (const e of [.33, .67]) {
      x.fillStyle = '#38222f'; x.beginPath(); x.ellipse(o * e, o * .44, o * .082, o * .105, 0, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(o * e + o * .025, o * .4, o * .036, 0, 7); x.fill();
    }
    x.fillStyle = '#7a1f38'; x.beginPath(); x.arc(o * .5, o * .57, o * .12, 0, Math.PI); x.closePath(); x.fill();
    x.fillStyle = '#ff8fa3'; x.beginPath(); x.arc(o * .5, o * .655, o * .055, Math.PI, 0); x.fill();
    x.fillStyle = '#ff5f8866'; for (const e of [.18, .82]) { x.beginPath(); x.ellipse(o * e, o * .57, o * .07, o * .045, 0, 0, 7); x.fill(); }
  } else {
    x.strokeStyle = d; x.lineWidth = o * .042;
    for (const e of [.33, .67]) { x.beginPath(); x.arc(o * e, o * .42, o * .075, .25, Math.PI - .25); x.stroke(); }
    x.beginPath(); x.arc(o * .5, o * .56, o * .05, .3, Math.PI - .3); x.stroke();
  }
});
add('tileWhite', O, O, x => { x.fillStyle = '#fff'; rr(x, O * .03, O * .03, O * .94, O * .94, O * .26); x.fill(); });

// Effect shapes, all white where they get tinted in game
add('glow', 256, 256, x => { const q = x.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#fff'); q.addColorStop(.22, '#fffbd0'); q.addColorStop(.45, '#ffc93acc'); q.addColorStop(.7, '#ff7a1f55'); q.addColorStop(1, '#ff5a1f00'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); });
add('smoke', 128, 128, x => { const q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff6df'); q.addColorStop(.4, '#fff6dfaa'); q.addColorStop(1, '#fff6df00'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); });
add('dot', 64, 64, x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill(); });
add('px', 16, 16, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 16, 16); });
add('round', 64, 64, x => { x.fillStyle = '#fff'; rr(x, 0, 0, 64, 64, 28); x.fill(); });
add('frame', 64, 64, x => { x.strokeStyle = '#fff'; x.lineWidth = 6; rr(x, 3, 3, 58, 58, 25); x.stroke(); });
add('ring', 512, 512, x => { x.strokeStyle = '#fff'; x.lineWidth = 30; x.beginPath(); x.arc(256, 256, 238, 0, 7); x.stroke(); });
add('streak', 96, 16, x => { x.fillStyle = '#fff'; rr(x, 0, 0, 96, 16, 8); x.fill(); });
add('beam', 256, 96, x => { for (const [c, w] of [['#ff9a1f66', 1], ['#ffd43acc', .59], ['#ffffff', .3]]) { x.fillStyle = c; rr(x, 0, 48 - 48 * w, 256, 96 * w, 48 * w); x.fill(); } });
add('rays', 512, 512, x => { x.translate(256, 256); x.fillStyle = '#fff2a8'; x.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, w = i % 2 ? .06 : .11; x.moveTo(0, 0); x.lineTo(Math.cos(a - w) * 254, Math.sin(a - w) * 254); x.lineTo(Math.cos(a + w) * 254, Math.sin(a + w) * 254); } x.fill(); });
const starPath = (x, cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = i % 2 ? r * .52 : r; x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } x.closePath(); };
add('star', 96, 96, x => { x.fillStyle = '#fff'; starPath(x, 48, 50, 46); x.fill(); });
const bigStar = full => x => { const r = 58, c = 80; x.lineJoin = 'round'; starPath(x, c, c, r); if (!full) { x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = r * .35; x.stroke(); x.fill(); return; } x.strokeStyle = '#e88b12'; x.lineWidth = r * .5; x.stroke(); x.strokeStyle = '#ffd43a'; x.lineWidth = r * .26; x.stroke(); x.fillStyle = '#ffd43a'; x.fill(); x.fillStyle = '#fff6c0'; starPath(x, c - r * .06, c - r * .1, r * .5); x.fill(); };
add('starFull', 160, 160, bigStar(true)); add('starEmpty', 160, 160, bigStar(false));
add('cloud', 300, 170, x => { x.fillStyle = '#fff'; rr(x, 50, 90, 200, 55, 28); x.fill(); x.beginPath(); x.arc(126, 88, 44, 0, 7); x.fill(); x.beginPath(); x.arc(184, 98, 33, 0, 7); x.fill(); });

// HUD
await svg('hand', document.querySelector('#tay').outerHTML, 180, 210);
await svg('nest', document.querySelector('#to svg').outerHTML, 480, 200);
await svg('iconGear', document.querySelector('#nutCai svg').outerHTML, 96, 96);
add('iconBack', 96, 96, x => { x.strokeStyle = '#a0672f'; x.lineWidth = 15; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(58, 22); x.lineTo(32, 48); x.lineTo(58, 74); x.stroke(); });
await svg('iconLock', document.querySelector('#nutDay svg').outerHTML, 96, 96, s => s.replaceAll('#a0672f', '#ffffff'));
add('button', 170, 184, x => { x.fillStyle = '#1b4a3a2e'; x.beginPath(); x.arc(85, 97, 82, 0, 7); x.fill(); x.fillStyle = '#d79a55'; x.beginPath(); x.arc(85, 91, 80, 0, 7); x.fill(); const g = x.createLinearGradient(0, 2, 0, 162); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0d4'); x.fillStyle = g; x.beginPath(); x.arc(85, 82, 80, 0, 7); x.fill(); });
add('play', 280, 300, x => { x.fillStyle = '#0b2a3c33'; x.beginPath(); x.arc(140, 162, 134, 0, 7); x.fill(); x.fillStyle = '#b9361a'; x.beginPath(); x.arc(140, 152, 134, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(140, 138, 134, 0, 7); x.fill(); const g = x.createLinearGradient(0, 16, 0, 260); g.addColorStop(0, '#ffb12e'); g.addColorStop(1, '#ff5a2e'); x.fillStyle = g; x.beginPath(); x.arc(140, 138, 121, 0, 7); x.fill(); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 20; x.lineJoin = 'round'; x.beginPath(); x.moveTo(110, 92); x.lineTo(110, 184); x.lineTo(188, 138); x.closePath(); x.stroke(); x.fill(); });

// Title letters
const TL = [['P', 1], ['O', 3], ['P', 2], ['P', 4], ['O', 6], ['P', 5], ['!', 1]];
TL.forEach(([ch, m], i) => add('letter' + i, 200, 230, x => {
  const [a, bb, d] = COLORS[m], s = 184;
  x.fillStyle = '#1b4a3a2e'; rr(x, 8, 38, s, s, 50); x.fill(); x.fillStyle = d; rr(x, 8, 20, s, s, 50); x.fill();
  const g = x.createLinearGradient(0, 6, 0, 6 + s * .75); g.addColorStop(0, a); g.addColorStop(1, bb); x.fillStyle = g; rr(x, 8, 6, s, s, 50); x.fill();
  x.save(); rr(x, 8, 6, s, s, 50); x.clip(); x.fillStyle = '#ffffff66'; x.fillRect(8, 6, s, 9); x.restore();
  if (ch === 'O') { const k = 1.55, cx = 100, cy = 98; x.lineWidth = 17 * k; for (const [c, dy] of [[d, 7], ['#fff', 0]]) { x.strokeStyle = c; x.beginPath(); x.arc(cx, cy + dy, 36 * k, 0, 7); x.stroke(); } x.fillStyle = '#38222f'; for (const e of [-11, 11]) { x.beginPath(); x.arc(cx + e * k, cy - 5 * k, 6.5 * k, 0, 7); x.fill(); } x.fillStyle = '#7a1f38'; x.beginPath(); x.moveTo(cx - 11 * k, cy + 7 * k); x.quadraticCurveTo(cx, cy + 20 * k, cx + 11 * k, cy + 7 * k); x.fill(); }
  else { x.font = '900 146px Nunito'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = d; x.fillText(ch, 100, 157); x.fillStyle = '#fff'; x.fillText(ch, 100, 150); }
}));

// Shouts: gradient fill, white rim, dark outer rim
const shout = (name, lines, size, stops) => {
  const [, mx] = make(1, 1); mx.font = '900 ' + size + 'px Nunito';
  const w = Math.max(...lines.map(l => mx.measureText(l).width)) + size * .5, h = size * (.98 * lines.length + .42);
  add(name, w, h, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.font = '900 ' + size + 'px Nunito';
    lines.forEach((l, i) => { const y = size * (.68 + i * .95), g = x.createLinearGradient(0, y - size * .4, 0, y + size * .4); stops.forEach((c, j) => g.addColorStop(j / (stops.length - 1), c));
      x.strokeStyle = '#5a0f3c'; x.lineWidth = size * .34; x.strokeText(l, w / 2, y + size * .07); x.strokeStyle = '#fff'; x.lineWidth = size * .17; x.strokeText(l, w / 2, y); x.fillStyle = g; x.fillText(l, w / 2, y); }); });
};
const HOT = ['#ffe52e', '#ff8a1a', '#ff2247'], COOL = ['#ffffff', '#7fe9ff', '#2ea8f7'];
shout('shoutBoom', ['BOOM!'], 170, HOT); shout('shoutKaboom', ['KABOOM!'], 145, HOT); shout('shoutFire', ['ON FIRE!'], 138, HOT);
shout('shoutMega', ['MEGA', 'BLAST!'], 150, HOT); shout('shoutUnstoppable', ['UNSTOPPABLE!'], 104, HOT);
shout('combo', ['COMBO x'], 72, COOL); for (let i = 0; i < 10; i++) shout('digit' + i, [String(i)], 72, COOL);

// Egg in layers, so that any shell and spot colour can be combined
const EGG = 'M50 6C74 6 90 46 90 72C90 98 73 114 50 114S10 98 10 72C10 46 26 6 50 6z', E = s => '<svg viewBox="0 0 100 120">' + s + '</svg>';
const SH = [['#fffdf4','#fff0cf','#e9bf86'],['#fffbe0','#ffdf70','#e59a1c'],['#ffffff','#d5eaff','#86aede'],['#ffffff','#ffd9ee','#e08ab8'],['#ffffff','#d3f7e4','#74c3a0']];
for (let i = 0; i < 5; i++) await svg('egg' + i, E('<defs><radialGradient id="q" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="' + SH[i][0] + '"/><stop offset=".6" stop-color="' + SH[i][1] + '"/><stop offset="1" stop-color="' + SH[i][2] + '"/></radialGradient></defs><path d="' + EGG + '" fill="url(#q)"/>'), 250, 300);
await svg('eggSpots', E('<defs><clipPath id="c"><path d="' + EGG + '"/></clipPath></defs><g clip-path="url(#c)" fill="#fff"><circle cx="24" cy="50" r="9"/><circle cx="67" cy="32" r="8"/><circle cx="49" cy="66" r="7"/><circle cx="80" cy="76" r="11"/><circle cx="29" cy="92" r="10"/><circle cx="58" cy="103" r="7"/><circle cx="43" cy="17" r="5"/></g>'), 250, 300);
await svg('eggGloss', E('<ellipse cx="34" cy="34" rx="6" ry="13" transform="rotate(24 34 34)" fill="#fff" opacity=".7"/>'), 250, 300);
for (const [i, d] of ['M50 22l5 9l-7 6l8 8', 'M20 62l9-5l5 8l9-6l6 7', 'M80 55l-8 5l-3-7l-9 8l-6-5'].entries()) await svg('crack' + (i + 1), E('<path d="' + d + '" fill="none" stroke="#6b4a2f" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'), 250, 300);
const main = { ...frames }; for (const k in frames) delete frames[k];

// Animals: 12 friends x (plain + 4 outfits), plus a sleeping face each
for (const t of Thu.THU) {
  for (let v = 0; v < 5; v++) await svg(t.ma + v, Thu.ve(t.ma, v), 220, 245);
  await svg(t.ma + 'Sleep', Thu.ve(t.ma, 0).replace(/<g class="mat">.*?<\/g>/g, m => { const [, x, y] = /cx="([\d.]+)" cy="([\d.]+)"/.exec(m); return '<path d="M' + (x - 6) + ' ' + y + 'q6 6 12 0" fill="none" stroke="#3a2a38" stroke-width="3" stroke-linecap="round"/>'; }), 220, 245);
}
const animals = { ...frames };

// Shelf packing, tallest first
const pack = (set, W) => { const names = Object.keys(set).sort((a, c) => set[c].height - set[a].height || set[c].width - set[a].width), rects = {}; let x = 2, y = 2, row = 0;
  for (const n of names) { const c = set[n]; if (x + c.width + 2 > W) { x = 2; y += row + 4; row = 0; } rects[n] = [x, y, c.width, c.height]; x += c.width + 4; row = Math.max(row, c.height); }
  const H = Math.ceil((y + row + 2) / 4) * 4, [c, g] = make(W, H); for (const n of names) g.drawImage(set[n], rects[n][0], rects[n][1]); return { W, H, rects, png: c.toDataURL('image/png').slice(22) }; };

// Boards are big and drawn once, so they stay on their own
const board = n => { const u = 8, w = 96 * u, [c, x] = make(100 * u, 102 * u), v = 4 * u, m = 2 * u, o = 88 * u / n;
  x.fillStyle = '#1b4a3a33'; rr(x, m, m + 2.6 * u, w, w, 8 * u); x.fill(); x.fillStyle = '#b5712f'; rr(x, m, m + 1.2 * u, w, w, 8 * u); x.fill();
  const g = x.createLinearGradient(0, 0, 0, w); g.addColorStop(0, '#ffdca0'); g.addColorStop(1, '#eeb065'); x.fillStyle = g; rr(x, m, m, w, w, 8 * u); x.fill();
  x.fillStyle = '#fff6'; rr(x, m + 8 * u, m + .8 * u, w - 16 * u, 1.1 * u, u); x.fill(); x.fillStyle = '#143a56'; rr(x, m + v - 1.3 * u, m + v - 1.3 * u, 90.6 * u, 90.6 * u, 5 * u); x.fill();
  for (let i = 0; i < n * n; i++) { const X = m + v + (i % n) * o, Y = m + v + Math.floor(i / n) * o, k = o * .045; x.fillStyle = (i + Math.floor(i / n)) % 2 ? '#1f5276' : '#235b82'; rr(x, X + k, Y + k, o - 2 * k, o - 2 * k, o * .22); x.fill(); }
  return c.toDataURL('image/png').slice(22); };
const sun = (() => { const [c, x] = make(1024, 1024); x.translate(512, 512); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 15; i++) { const a = i * 24 * Math.PI / 180, e = a + 12 * Math.PI / 180; x.moveTo(0, 0); x.lineTo(Math.cos(a) * 800, Math.sin(a) * 800); x.lineTo(Math.cos(e) * 800, Math.sin(e) * 800); } x.fill(); x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(0, 0, 0, 0, 0, 512); g.addColorStop(0, '#000f'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(-512, -512, 1024, 1024); return c.toDataURL('image/png').slice(22); })();
const back = draw => { const [c, x] = make(256, 256); draw(x); x.fillRect(0, 0, 256, 256); return c.toDataURL('image/png').slice(22); };
const hatchBg = back(x => { const g = x.createRadialGradient(128, 118, 0, 128, 118, 185); g.addColorStop(0, '#4b6fd6'); g.addColorStop(.45, '#2c3c9a'); g.addColorStop(1, '#1a2263'); x.fillStyle = g; });
const sleepBg = back(x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#141c52'); g.addColorStop(.6, '#2f4a96'); g.addColorStop(1, '#33767c'); x.fillStyle = g; });
return JSON.stringify({ hatchBg, sleepBg, main: pack(main, 2048), animals: pack(animals, 2048), board6: board(6), board8: board(8), sunburst: sun });
`;
const r = JSON.parse(await b.run(page));

// TexturePacker format, which Cocos imports as a SpriteAtlas
const plist = (name, a) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple Computer//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>frames</key><dict>
${Object.entries(a.rects).map(([n, [x, y, w, h]]) => `<key>${n}.png</key><dict><key>frame</key><string>{{${x},${y}},{${w},${h}}}</string><key>offset</key><string>{0,0}</string><key>rotated</key><false/><key>sourceColorRect</key><string>{{0,0},{${w},${h}}}</string><key>sourceSize</key><string>{${w},${h}}</string></dict>`).join('\n')}
</dict><key>metadata</key><dict><key>format</key><integer>2</integer><key>realTextureFileName</key><string>${name}.png</string><key>size</key><string>{${a.W},${a.H}}</string><key>textureFileName</key><string>${name}.png</string></dict></dict></plist>
`;
for (const n of ['main', 'animals']) {
  fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(r[n].png, 'base64'));
  fs.writeFileSync(path.join(out, n + '.plist'), plist(n, r[n]));
  console.log(n, r[n].W + 'x' + r[n].H, Object.keys(r[n].rects).length, 'frames');
}
for (const n of ['board6', 'board8', 'sunburst', 'hatchBg', 'sleepBg']) fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(r[n], 'base64'));
fs.copyFileSync(path.join(root, '../pop-pop/phong/Nunito.ttf'), path.join(out, 'Nunito.ttf'));
fs.copyFileSync(path.join(root, '../pop-pop/phong/Nunito-OFL.txt'), path.join(root, 'NUNITO-OFL.txt'));
if (b.errors.length) console.log(b.errors);
b.close();
process.exit(0);
