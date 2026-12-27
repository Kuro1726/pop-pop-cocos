// Opens the web build in a headless browser and lets a test touch it the way a finger would.
import { openBrowser, sleep } from './browser.mjs';

/** Set GAME_URL to test a published copy instead of the local one. */
export async function openGame(port, { width = 360, height = 780, scale = 2, mobile = true, save = null, query = '?lang=vi' } = {}) {
  const b = await openBrowser(port);
  await b.size(width, height, scale, mobile);
  if (mobile) {
    await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await b.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
  }
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.blocked=[];addEventListener('securitypolicyviolation',e=>blocked.push(e.violatedDirective+' '+e.blockedURI));` + (save ? `if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('poppop-cocos1',${JSON.stringify(JSON.stringify(save))})}` : '') });
  await b.go((process.env.GAME_URL || 'http://localhost:5198/') + query, 300);
  await b.run(`const t=Date.now();while(Date.now()-t<30000){try{const cc=await System.import('cc');const m=cc.find('Canvas')?.getComponent('Main');if(m&&m.ready){window.M=m;window.cc=cc;return}}catch(e){}await new Promise(r=>setTimeout(r,100))}throw new Error('the game did not start')`);
  const helpers = `
    window.at=(n)=>{const v=cc.view.getVisibleSize(),p=n.worldPosition;return[p.x/v.width*innerWidth,(1-p.y/v.height)*innerHeight]};
    window.save=()=>JSON.parse(localStorage.getItem('poppop-cocos1')||'null');
    const load=async f=>(await System.import('chunks:///_virtual/'+f+'.ts'));
    window.L=(await load('Layout')).Layout; window.TL=(await load('Timeline')).Timeline; window.R=await load('Rules'); window.Sv=(await load('Save')).Save;
    window.px=(x,y)=>[(x/L.width+.5)*innerWidth,(.5-y/L.height)*innerHeight];
    // Where to press and where to let go for a legal move: [from, to]
    window.route=(slot,spot)=>{const p=Sv.data.tray[slot],s=R.SHAPES[p.shape],o=L.cell;const lift=cc.sys.isMobile?o*.9+s.h*o/2:o*.2;return[px(L.slotX(slot),L.slotY),px(L.boardX+(spot.x+s.w/2)*o,L.boardY-(spot.y+s.h/2)*o-lift)]};
    // Stops the game once it has run ms more, so a screenshot shows exactly that moment
    window.freezeAfter=ms=>new Promise(r=>{const t=TL.now+ms,f=()=>{if(TL.now>=t){M.enabled=false;setTimeout(r,40)}else setTimeout(f,4)};M.enabled=true;f()});`;
  await b.run(helpers);
  const touch = (type, x, y) => mobile
    ? b.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : b.send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[type], x, y, button: 'left', buttons: type === 'up' ? 0 : 1, clickCount: 1 });
  const tap = async (x, y, hold = 40) => { await touch('down', x, y); await sleep(hold); await touch('up', x, y); };
  const tapNode = async (path, hold) => { const [x, y] = await b.run(`return at(${path})`); await tap(x, y, hold); };
  const drag = async (from, to, { ms = 200, release = true } = {}) => {
    await touch('down', ...from);
    const steps = Math.max(2, Math.round(ms / 16));
    for (let i = 1; i <= steps; i++) { await touch('move', from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await sleep(12); }
    await sleep(150);
    if (release) await touch('up', ...to);
  };
  return { ...b, touch, tap, tapNode, drag, sleep };
}
