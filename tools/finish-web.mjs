// Runs after the Cocos build: page title, link preview, icon, content security policy and a 404 page.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'build/web-mobile');
const url = 'https://kuro1726.github.io/pop-pop-cocos/', about = 'A happy block puzzle for little kids: big blasts, 12 animals to hatch, no ads.';
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
if (html.includes('Content-Security-Policy')) html = html.replace(/<title>[\s\S]*?<link rel="icon"[^>]*>/, '<title></title>');

// The engine builds functions from text while it starts, so it needs 'unsafe-eval'. Scripts and requests to other sites stay blocked.
const hash = code => `'sha256-${crypto.createHash('sha256').update(code.replace(/\r\n/g, '\n')).digest('base64')}'`;
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => hash(m[1]));
const handlers = [...html.matchAll(/\son\w+="([^"]*)"/g)].map(m => hash(m[1]));
const policy = [
  "default-src 'none'", `script-src 'self' 'unsafe-eval' 'unsafe-hashes' ${[...inline, ...handlers].join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "media-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self'", "base-uri 'none'", "form-action 'none'",
].join('; ');
const head = `<title>Pop Pop!</title>
  <meta http-equiv="Content-Security-Policy" content="${policy}">
  <meta name="description" content="${about}">
  <meta name="theme-color" content="#7fd3f7">
  <meta property="og:title" content="Pop Pop!">
  <meta property="og:description" content="${about}">
  <meta property="og:image" content="${url}cover.png">
  <meta property="og:url" content="${url}">
  <link rel="icon" href="icon.png">`;
html = html.replace(/<title>[\s\S]*?<\/title>/, head).replace(/\r\n/g, '\n');
fs.writeFileSync(path.join(out, 'index.html'), html);

for (const f of ['icon.png', 'cover.png']) fs.copyFileSync(path.join(root, 'web', f), path.join(out, f));
fs.writeFileSync(path.join(out, '404.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pop Pop!</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;background:#7fd3f7;font:700 20px sans-serif;color:#4a3524}a{margin-top:20px;padding:16px 30px;border-radius:30px;background:#ff5a2e;color:#fff;text-decoration:none}</style>
<img src="${url}icon.png" width="140" height="140" alt=""><p>This page does not exist.</p><a href="${url}">Play Pop Pop!</a></html>\n`);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('web page finished');
