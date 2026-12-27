// Drives a headless Edge/Chrome over the DevTools protocol. No packages needed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function openBrowser(port) {
  const exe = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].find(f => fs.existsSync(f));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'poppop-'));
  const child = spawn(exe, [
    '--headless=new', '--disable-extensions', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--enable-unsafe-swiftshader', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });

  let pages;
  for (let i = 0; i < 60 && !pages; i++) {
    await sleep(200);
    pages = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).catch(() => null);
  }
  const ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));

  let id = 0;
  const waiting = {}, errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (waiting[m.id]) { waiting[m.id](m.result || {}); delete waiting[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise(r => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const run = async code => {
    const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  const shot = async (params = {}) => Buffer.from((await send('Page.captureScreenshot', params)).data, 'base64');
  const size = (width, height, scale = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  const go = async (url, wait = 800) => { await send('Page.navigate', { url }); await sleep(wait); };
  await send('Runtime.enable');
  await send('Page.enable');
  return { send, run, shot, size, go, errors, close: () => { ws.close(); child.kill(); } };
}
