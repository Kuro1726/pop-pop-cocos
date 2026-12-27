// Renders the synthesised sounds of the web version (../pop-pop) into audio files.
// Usage: start ../pop-pop/chay.mjs, then: node tools/export-audio.mjs   (needs ffmpeg)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { openBrowser } from './browser.mjs';

const root = path.join(import.meta.dirname, '..');
const out = path.join(root, 'assets/resources/audio');
fs.mkdirSync(out, { recursive: true });
const source = fs.readFileSync(path.join(root, '../pop-pop/am-thanh.js'), 'utf8');
const voices = fs.readFileSync(path.join(root, '../pop-pop/giong.js'), 'utf8');

// name: [seconds, call]
const clips = {
  pick: [0.2, 'A.nhac()'], tick: [0.05, 'A.tich()'], back: [0.2, 'A.troVe()'], ready: [0.55, 'A.thuc()'], tap: [0.5, 'A.bam()'],
  charge: [0.4, 'A.nap(0.38)'], firework: [0.6, 'A.phaoHoa()'], hatch: [1.4, 'A.no()'],
  music: [52, 'A.nen(true)'],
};
for (let i = 0; i < 3; i++) clips['deal' + i] = [0.1, `A.phat(${i})`];
for (let i = 0; i < 7; i++) clips['place' + i] = [0.5, `A.dat(${i})`];
for (let i = 0; i < 16; i++) clips['pop' + i] = [0.46, `A.bup(${i}, 0)`];
for (let i = 1; i < 4; i++) for (const k of [0, 2, 4]) clips[`line${i}_${k}`] = [i > 1 ? 1.0 : 0.65, `A.ket(${i}, ${k}, 0)`];
for (let i = 1; i < 6; i++) clips['blast' + i] = [1.6 + i * 0.12, `A.vuNo(${i}, 0)`];
for (let i = 0; i < 6; i++) clips['star' + i] = [0.55, `A.sao(${i})`];
for (let i = 1; i < 4; i++) clips['crack' + i] = [0.15, `A.nut(${i})`];
for (let i = 0; i < 12; i++) clips['animal' + i] = [0.3, `A.keu(${i})`];

const b = await openBrowser(9362);
await b.go('http://localhost:5197/phong/Nunito-OFL.txt', 300);
const render = (seconds, call) => b.run(`
  const code = ${JSON.stringify(source.replace('while (gioKe < ac.currentTime + 0.45)', 'while (buoc < 192)'))};
  const Real = OfflineAudioContext, ctx = new Real(1, Math.ceil(44100 * ${seconds}), 44100);
  Object.defineProperty(ctx, 'state', { get: () => 'running' });
  const win = { AudioContext: function () { return ctx; }, GIONG: {} };
  new Function('window', 'setInterval', 'clearInterval', code)(win, () => 1, () => {});
  const A = win.Am; A.mo(); ${call};
  const d = (await ctx.startRendering()).getChannelData(0), n = new Int16Array(d.length);
  for (let i = 0; i < d.length; i++) n[i] = Math.max(-1, Math.min(1, d[i])) * 32767;
  const u = new Uint8Array(n.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);`);
const ffmpeg = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); return r.stdout; };
const raw = ['-f', 's16le', '-ar', '44100', '-ac', '1', '-i', 'pipe:0'];

const peaks = [];
for (const [name, [seconds, call]] of Object.entries(clips)) {
  let pcm = Buffer.from(await render(seconds, call), 'base64');
  if (name === 'music') {
    // Fold the tail back onto the start so that the loop has no seam
    const len = Math.round(192 * (60 / 116 / 2) * 44100), from = Math.round(0.05 * 44100), a = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2), o = new Int16Array(len);
    for (let i = 0; i < len; i++) o[i] = Math.max(-32768, Math.min(32767, a[from + i] + (a[from + len + i] || 0)));
    pcm = Buffer.from(o.buffer);
  }
  const v = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
  peaks.push(`${name} ${(v.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 32767).toFixed(2)}`);
  // Very short clicks stay WAV: MP3 smears their attack
  if (seconds < 0.21) ffmpeg([...raw, path.join(out, name + '.wav')], pcm);
  else ffmpeg([...raw, '-b:a', name === 'music' ? '80k' : '96k', path.join(out, name + '.mp3')], pcm);
}
console.log(peaks.join(', '));

const names = { gioi: 'boom', hay: 'kaboom', chay: 'onfire', tuyet: 'mega', sieu: 'unstoppable', don: 'cleanup', cham: 'tapegg' };
const said = JSON.parse(voices.slice(voices.indexOf('{'), voices.lastIndexOf('}') + 1));
for (const [k, data] of Object.entries(said)) ffmpeg(['-i', 'pipe:0', '-af', 'volume=1.4,alimiter=limit=0.95', '-ar', '44100', '-ac', '1', '-b:a', '64k', path.join(out, `voice_${names[k] || k}.mp3`)], Buffer.from(data, 'base64'));
console.log(fs.readdirSync(out).length, 'files', Math.round(fs.readdirSync(out).reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1024), 'KB');
b.close();
process.exit(0);
