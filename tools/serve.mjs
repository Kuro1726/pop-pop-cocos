// Serves the web build at http://localhost:5198.  Usage: node tools/serve.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '../build/web-mobile');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ttf': 'font/ttf', '.wasm': 'application/wasm' };
http.createServer((req, res) => {
  const file = path.join(root, path.normalize('/' + (decodeURIComponent(req.url.split('?')[0]).slice(1) || 'index.html')));
  fs.readFile(file, (e, data) => { res.writeHead(e ? 404 : 200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(data || ''); });
}).listen(5198, '127.0.0.1', () => console.log('http://localhost:5198'));
