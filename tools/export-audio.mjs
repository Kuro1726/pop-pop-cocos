// Records the sounds of tools/synth.js into assets/resources/audio. Needs ffmpeg.
// Usage: node tools/export-audio.mjs            every sound
//        node tools/export-audio.mjs blast heat only names that start like this
// The spoken words (voice_*) are recordings and are not touched.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { openBrowser } from './browser.mjs';

const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'assets/resources/audio'), only = process.argv.slice(2);
const synth = fs.readFileSync(path.join(import.meta.dirname, 'synth.js'), 'utf8');
const STEP = 60 / 116 / 2;

// name: [seconds, call, gain]
const clips = {
  pick: [0.2, 'pick()'], tick: [0.05, 'tick()'], back: [0.2, 'back()'], nope: [0.28, 'nope()'], tap: [0.5, 'tap()'], lost: [0.45, 'lost()'],
  charge: [0.4, 'charge(0.38)'], chargeShort: [0.21, 'charge(0.14)'], firework: [0.6, 'firework()'], hatch: [1.4, 'hatch()'], win: [1.8, 'win()'],
  music: [52, 'music(192)'],
};
const each = (count, make) => { for (let i = 0; i < count; i++) Object.assign(clips, make(i)); };
each(3, i => ({ ['deal' + i]: [0.1, `deal(${i})`], ['crack' + (i + 1)]: [0.15, `crack(${i + 1})`] }));
each(12, i => ({ ['animal' + i]: [0.3, `animal(${i})`] }));
each(6, i => ({ ['blast' + (i + 1)]: [[0.3, 0.7, 1.2, 1.5, 1.8, 2.2][i], `blast(${i + 1})`, i ? 1 : 2] }));
each(33, i => ({ ['pop' + i]: [0.46, `pop(${i})`] }));
each(37, i => ({ ['bell' + i]: [0.44, `bell(${i})`] }));
// One version for every step of a combo
each(9, key => ({ ['place' + key]: [0.5, `place(${key})`], [`line1_${key}`]: [0.6, `line(1,${key})`], [`line2_${key}`]: [0.95, `line(2,${key})`], [`line3_${key}`]: [1, `line(3,${key})`] }));
each(8, i => ({ ['heat' + (i + 1)]: [19, `music(64,${i + 1})`] }));

const b = await openBrowser(9362);
const render = (seconds, call) => b.run(`${synth}
  const ctx = new OfflineAudioContext(1, Math.ceil(44100 * ${seconds}), 44100);
  makeSynth(ctx).${call};
  const d = (await ctx.startRendering()).getChannelData(0), n = new Int16Array(d.length);
  for (let i = 0; i < d.length; i++) n[i] = Math.max(-1, Math.min(1, d[i])) * 32767;
  const u = new Uint8Array(n.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);`);
const ffmpeg = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); };
const raw = ['-f', 's16le', '-ar', '44100', '-ac', '1', '-i', 'pipe:0'];

for (const [name, [seconds, call, gain = 1]] of Object.entries(clips)) {
  if (only.length && !only.some(o => name.startsWith(o))) continue;
  let pcm = Buffer.from(await render(seconds, call), 'base64');
  const song = /^music|^heat/.test(name);
  if (song) {
    // Fold the tail back onto the start so that the loop has no seam
    const len = Math.round((name === 'music' ? 192 : 64) * STEP * 44100), from = Math.round(0.05 * 44100), a = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2), o = new Int16Array(len);
    for (let i = 0; i < len; i++) o[i] = Math.max(-32768, Math.min(32767, a[from + i] + (a[from + len + i] || 0)));
    pcm = Buffer.from(o.buffer);
  }
  if (gain !== 1) { const a = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2); a.forEach((x, i) => { a[i] = Math.max(-32767, Math.min(32767, x * gain)); }); }
  const v = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
  let peak = 0, sum = 0;
  for (const x of v) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
  if (!/^(pop|bell)\d*[1-9]$/.test(name)) console.log(name.padEnd(12), `${(v.length / 44100).toFixed(2)}s`, 'peak', (peak / 32767).toFixed(2), 'energy', (Math.sqrt(sum / 44100) / 32767).toFixed(3));
  // Very short clicks stay WAV: MP3 smears their attack
  if (seconds < 0.21) ffmpeg([...raw, path.join(out, name + '.wav')], pcm);
  else ffmpeg([...raw, '-b:a', song ? '80k' : '96k', path.join(out, name + '.mp3')], pcm);
}
const files = fs.readdirSync(out).filter(f => !f.endsWith('.meta'));
console.log(files.length, 'files', Math.round(files.reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1024), 'KB');
b.close();
process.exit(0);
