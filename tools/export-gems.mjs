// Draws the adventure's gems and the "done" mark into assets/resources/art.  Usage: node tools/export-gems.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser } from './browser.mjs';

const art = path.join(import.meta.dirname, '../assets/resources/art');
const b = await openBrowser(9363);
const pictures = await b.run(String.raw`
const S = 200, out = {}, draw = (name, f) => { const c = document.createElement('canvas'); c.width = c.height = S; f(c.getContext('2d')); out[name] = c.toDataURL().split(',')[1]; };
// Each gem has its own outline, so colour is never the only difference
const gem = (points, inner, [light, main, dark, deep]) => x => {
  const at = ([a, b]) => [100 + a * 84, 100 + b * 84], path = list => { x.beginPath(); list.map(at).forEach(p => x.lineTo(...p)); x.closePath(); };
  x.lineJoin = 'round';
  x.shadowColor = '#00000055'; x.shadowBlur = 7; x.shadowOffsetY = 5;
  path(points); x.lineWidth = 24; x.strokeStyle = '#ffffff'; x.stroke(); x.shadowColor = 'transparent';
  x.fillStyle = main; x.fill();
  points.forEach((p, i) => {
    const j = (i + 1) % points.length, q = points[j], my = (p[1] + q[1]) / 2, mx = (p[0] + q[0]) / 2, lit = -my * 0.8 - mx * 0.45;
    path([p, q, inner[j], inner[i]]); x.fillStyle = lit > 0.35 ? light : lit > -0.15 ? main : lit > -0.6 ? dark : deep; x.fill();
  });
  const g = x.createLinearGradient(50, 40, 150, 160); g.addColorStop(0, light); g.addColorStop(0.55, main); g.addColorStop(1, dark);
  path(inner); x.fillStyle = g; x.fill();
  x.lineWidth = 3; x.strokeStyle = '#ffffff66'; x.stroke();
  path(points); x.lineWidth = 6; x.strokeStyle = deep; x.stroke();
  x.fillStyle = '#ffffffdd'; x.beginPath(); x.ellipse(74, 70, 17, 9, -0.7, 0, 7); x.fill(); x.beginPath(); x.arc(98, 56, 5, 0, 7); x.fill();
};
const shrink = (list, k) => list.map(([a, b]) => [a * k, b * k]), ring = (n, turn, r = 0.92) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * Math.PI * 2; return [Math.sin(a) * r, -Math.cos(a) * r]; });
const cut = [[-0.52, -0.74], [0.52, -0.74], [0.95, -0.2], [0, 0.88], [-0.95, -0.2]];
draw('gem1', gem(cut, [[-0.3, -0.36], [0.3, -0.36], [0.46, -0.12], [0, 0.42], [-0.46, -0.12]], ['#ffb3c4', '#ff3d6e', '#d81b50', '#94113a']));
draw('gem2', gem(ring(6, 0), shrink(ring(6, 0), 0.55), ['#c8fbff', '#25c4ee', '#0f8fc4', '#0b5f8f']));
const square = [[-0.5, -0.82], [0.5, -0.82], [0.82, -0.5], [0.82, 0.5], [0.5, 0.82], [-0.5, 0.82], [-0.82, 0.5], [-0.82, -0.5]];
draw('gem3', gem(square, shrink(square, 0.58), ['#d6ff9e', '#57cf3a', '#2f9c2b', '#1b661f']));
draw('done', x => {
  x.shadowColor = '#00000044'; x.shadowBlur = 6; x.shadowOffsetY = 4;
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(100, 100, 90, 0, 7); x.fill(); x.shadowColor = 'transparent';
  x.fillStyle = '#2fae57'; x.beginPath(); x.arc(100, 100, 76, 0, 7); x.fill();
  x.strokeStyle = '#ffffff'; x.lineWidth = 24; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(64, 104); x.lineTo(90, 130); x.lineTo(138, 74); x.stroke();
});
return out;`);
const model = fs.readFileSync(path.join(art, 'board6.png.meta'), 'utf8'), oldId = JSON.parse(model).uuid;
for (const [name, data] of Object.entries(pictures)) {
  fs.writeFileSync(path.join(art, `${name}.png`), Buffer.from(data, 'base64'));
  // Cocos needs to be told that the picture is a sprite
  const meta = path.join(art, `${name}.png.meta`);
  if (!fs.existsSync(meta)) fs.writeFileSync(meta, model.replaceAll(oldId, crypto.randomUUID()).replaceAll('board6', name).replaceAll('"imported": true', '"imported": false'));
}
console.log(Object.keys(pictures).join(' '));
b.close();
process.exit(0);
