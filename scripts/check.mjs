#!/usr/bin/env node
/* check.mjs: films a page built on the starter and tests it. Needs Node 22+ and Chrome, Edge or Chromium. No npm install.
   node check.mjs <site-folder> [out-folder] [--page index.html] [--shots 24] [--only desk,phone] [--size 844x390] [--at gather:.4,sort:.8]
   node check.mjs <site-folder> --serve     just serve the page, to try it by hand (modules do not load from file://)
   Runs every version of the page side by side in one headless browser:
     desk, phone  scroll-stepped frame by frame through window.__film, so shots are repeatable
     still        prefers-reduced-motion        nojs  scripts off        flat  no WebGL
     live         the real loop: does it draw, and does it go to sleep when left alone?
   Writes <out>/<version>.jpg contact sheets and prints PASS or FAIL lines. Exit code 1 on any FAIL. */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import os from 'node:os'; import { spawn, spawnSync } from 'node:child_process';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const page = opt('page', 'index.html'), wantShots = +opt('shots', 0), size = opt('size', '').split('x').map(Number), at = opt('at', '').split(',').filter(Boolean).map((v) => v.split(':')), serve = args.includes('--serve') && args.splice(args.indexOf('--serve'), 1), only = opt('only', '').split(',').filter(Boolean);
const site = path.resolve(args[0] || '.'), out = path.resolve(args[1] || path.join(os.tmpdir(), 'film-' + Date.now()));
if (!fs.existsSync(path.join(site, page))) { console.error('No ' + page + ' in ' + site); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const guesses = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', ...['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map((n) => process.platform === 'win32' ? '' : spawnSync('which', [n]).stdout?.toString().trim())];
const chrome = guesses.find((p) => p && fs.existsSync(p)); if (!chrome) { console.error('No Chrome found. Set CHROME_PATH.'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const missing = new Set(), server = http.createServer((q, r) => {
  const p = path.normalize(path.join(site, decodeURIComponent(new URL(q.url, 'http://x').pathname))), f = p.endsWith(path.sep) ? p + 'index.html' : p;
  if ((f !== site && !f.startsWith(site + path.sep)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (!/favicon/.test(q.url)) missing.add(q.url); r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}/${page}`;
if (serve) { console.log('Open ' + base + '   (Ctrl+C to stop)'); await new Promise(() => {}); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'film-profile-')), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
let failed = 0; const say = (ok, who, text) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${who.padEnd(6)} ${text}`); };
async function finish(code) { proc.kill(); server.close(); await wait(400); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); process.exit(code); }
setTimeout(() => { console.error('FAIL  timed out after 60 s'); finish(1); }, 60000).unref();
let port; for (let i = 0; i < 80 && !port; i++) { await wait(100); try { port = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
if (!port) { console.error('The browser did not start.'); await finish(2); }

async function tab() {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
  let id = 0; const calls = new Map(), errors = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { calls.get(d.id)(d.result ?? d); calls.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && /error|warning/.test(d.params.type)) errors.push(d.params.args.map((a) => a.value ?? a.description).join(' ')); };
  const send = (method, params = {}) => new Promise((r, no) => { const n = ++id, clock = setTimeout(() => no(Error(`${method} got no answer in 15 s: ${(params.expression || '').slice(0, 80)}`)), 15000); calls.set(n, (v) => { clearTimeout(clock); r(v); }); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || 'evaluate failed'); return r.result?.value; };
  await send('Runtime.enable'); await send('Page.enable'); return { send, run, errors, close: () => ws.close() };
}
async function sheet(name, frames, w, h) {
  const t = await tab(), cols = w < h ? 8 : 4, cw = w < h ? 220 : 470, ch = Math.round(cw * h / w), rows = Math.ceil(frames.length / cols), W = cols * (cw + 6), H = rows * (ch + 24);
  await t.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const html = `<body style="margin:0;background:#777;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:0 6px;font:12px/20px monospace;color:#fff">` + frames.map((f) => `<div style="height:${ch + 24}px"><img width=${cw} height=${ch} style="display:block" src="data:image/jpeg;base64,${f.data}">${f.label}</div>`).join('');
  const { frameTree } = await t.send('Page.getFrameTree'); await t.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html }); for (let i = 0; i < 50 && !(await t.run('[...document.images].every(i=>i.complete&&i.naturalWidth)')); i++) await wait(100); // not decode(): background tabs may never answer it
  let jpg; for (let i = 0; i < 8; i++) { await wait(200); jpg = Buffer.from((await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64'); if (jpg.length > W * H * .012) break; } // a big sheet can take a moment to paint
  if (jpg.length <= W * H * .012) console.log(`LOOK  ${name.padEnd(6)} the contact sheet may be blank`); fs.writeFileSync(path.join(out, name + '.jpg'), jpg); t.close();
}
const STATE = `JSON.stringify({ov:document.documentElement.scrollWidth-document.documentElement.clientWidth,H:document.documentElement.scrollHeight-innerHeight,cls:document.documentElement.className,s:window.__state&&__state()})`;

/* Text under the actor's core at a stop. Sometimes meant (a face peeking over a card), so it is a LOOK line and not a FAIL. */
const COVER = `(()=>{const s=__state(),out=[];for(const e of document.querySelectorAll('h1,h2,h3,p,li,button,a')){const o=getComputedStyle(e);if(o.visibility==='hidden'||!e.checkVisibility({opacityProperty:true}))continue;let z=0;for(let q=e;q;q=q.parentElement){const k=getComputedStyle(q);if(k.position!=='static'&&k.zIndex!=='auto')z=+k.zIndex}if(z>5)continue;const g=document.createRange();g.selectNodeContents(e);for(const r of g.getClientRects()){const dx=s.x-Math.max(r.left,Math.min(s.x,r.right)),dy=s.y-Math.max(r.top,Math.min(s.y,r.bottom));if(r.width&&Math.hypot(dx,dy)<s.size*.8){out.push(s.beat+': '+e.textContent.trim().replace(/\\s+/g,' ').slice(0,28));break}}}return out})()`;
async function version(name, { w = 1280, h = 800, phone, film, still, nojs, flat }) {
  const t = await tab(); try {
    await t.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 2 : 1, mobile: !!phone });
    if (still) await t.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    if (nojs) await t.send('Emulation.setScriptExecutionDisabled', { value: true });
    if (flat) await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/.test(k)?null:g.call(this,k,...a)}` });
    else await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){if(/webgl/.test(k))window.__askedGL=true;return g.call(this,k,...a)}` });
    await t.send('Page.navigate', { url: base + (film ? '#film' : '') });
    if (film) { let ok; for (let i = 0; i < 60 && !(ok = await t.run('!!window.__film')); i++) await wait(100); if (!ok) { say(false, name, 'window.__film never appeared: ' + (t.errors.join(' | ') || 'no error logged')); return; } } else await wait(1600);
    const first = JSON.parse(await t.run(STATE)), shots = Math.max(2, wantShots || Math.min(28, Math.max(12, Math.ceil(first.H / h * 1.8) + 1))), frames = [], unseen = new Set(), covered = new Map(), down = [], settled = (y) => t.run(`(()=>{for(let k=0;k<110;k++)__film(${y});const s=__state();return [s.x,s.y,s.size,...(s.now||[]).map(v=>v*100)]})()`); let blobs = 0, dropped = 0, y0 = 0, cost = 0;
    const stops = Array.from({ length: shots }, (_, i) => Math.round(first.H * i / (shots - 1)));
    if (film && at.length) { stops.length = 0; for (const [id, p] of at) { const b = await t.run(`__beats.find(b=>b.id===${JSON.stringify(id)})`); if (b) stops.push(Math.round(Math.min(first.H, b.top + Math.max(0, b.height - h) * +p))); else say(false, name, 'no beat called ' + id); } stops.push(first.H); }
    for (let i = 0; i < stops.length; i++) {
      const y = stops[i];
      if (film) {
        cost = Math.max(cost, await t.run(`(()=>{const c=[];for(let k=1;k<=60;k++){const a=performance.now();__film(${y0}+${y - y0}*Math.min(1,k/36));if(k<12)c.push(performance.now()-a)}return c.sort((a,b)=>a-b)[5]})()`));
        down.push([y, await settled(y)]);
      } else { await t.run(`scrollTo({top:${y},behavior:'instant'})`); await wait(60); }
      y0 = y; const s = JSON.parse(await t.run(STATE)); if (s.s) { blobs = Math.max(blobs, s.s.blobs); dropped += s.s.dropped; }
      if (!nojs) await t.run('document.getAnimations().forEach(a=>{try{a.finish()}catch{}})'); // CSS fades run on the real clock, the film does not
      if (film) for (const c of await t.run(COVER)) covered.set(c, [...(covered.get(c) || []), i]);
      frames.push({ data: (await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, label: `${i} y=${y}${s.s ? ` ${s.s.beat} ${s.s.mood} ${s.s.blobs}` : ''}` });
    }
    await sheet(name, frames, w, h);
    say(!t.errors.length, name, t.errors.length ? 'errors: ' + [...new Set(t.errors)].join(' | ').slice(0, 900) : 'no console errors');
    say(first.ov <= 0, name, `sideways overflow ${first.ov}px`);
    if (film) {
      if (covered.size) console.log(`LOOK  ${name.padEnd(6)} the actor sits on: ${[...covered].slice(0, 8).map(([c, f]) => `${c} (frame ${f.join(',')})`).join(' | ')}${covered.size > 8 ? ` and ${covered.size - 8} more` : ''}`);
      say(blobs > 0, name, `actor drawn, up to ${blobs} blobs, ${cost.toFixed(2)} ms of script in a typical frame (GPU time not measured)`); say(!dropped, name, `${dropped} blobs over the limit`);
      const wants = !flat && await t.run('!!window.__askedGL') ? 'gl' : 'flat'; say(first.s.kind === wants, name, `renderer is ${first.s.kind}${first.s.kind === wants ? '' : `, expected ${wants}: see the console for a shader error`}`);
      /* The first visit to a place and the way back up must agree, or something remembers what it should compute. */
      const bad = []; let from = first.H;
      for (const [y, a] of down.slice(0, -1).reverse()) { await t.run(`(()=>{for(let k=1;k<=30;k++)__film(${from}+(${y}-${from})*k/30)})()`); from = y; const b = await settled(y); if (a.some((v, i) => Math.abs(v - b[i]) > 8)) bad.push(`y=${y} down ${a} up ${b}`); }
      await t.run(`(()=>{__film(${first.H});for(let k=0;k<20;k++)__film(${first.H})})()`); const top = await settled(down[0][0]); if (down[0][1].some((v, i) => Math.abs(v - top[i]) > 8)) bad.push(`jump from end to top: first ${down[0][1]} after ${top}`);
      say(!bad.length, name, bad.length ? 'scrolling back gives a different pose: ' + bad.slice(0, 4).join('; ') : 'actor takes the same poses scrolling back and after a jump (your own props are not compared)');
      const up = await t.run(`(()=>{const o=[];for(const b of __beats){for(const q of [.05,.5,.95]){const y=b.top+Math.max(0,b.height-innerHeight)*q;for(let k=0;k<120;k++)__film(y);if(__state().awake){o.push(b.id);break}}}return o})()`);
      say(!up.length, name, up.length ? 'never sleeps, something keeps it awake in: ' + up.join(', ') : 'every scene lets the page go to sleep');
    }
    if (still) { say(/still/.test(first.cls), name, `html classes "${first.cls}"`); say(await t.run(`document.querySelectorAll('canvas.pose').length`) > 0, name, 'finished pictures placed in the page'); }
    if (nojs || still) { const hidden = await t.run(`[...document.querySelectorAll('h1,h2,h3,p,li,a,button')].filter(e=>e.textContent.trim()&&!e.closest('[hidden]')&&(!e.getClientRects().length||(!e.closest('.skip')&&(e.getBoundingClientRect().right<8||e.getBoundingClientRect().left>innerWidth-8))||getComputedStyle(e).visibility==='hidden'||+getComputedStyle(e).opacity===0)).map(e=>e.textContent.trim().slice(0,30)).slice(0,6).join(', ')`); say(!hidden, name, hidden ? 'text nobody can see: ' + hidden : 'all text visible'); }
  } catch (e) { say(false, name, 'check crashed: ' + e.message); } finally { t.close(); }
}
async function live() {
  const t = await tab(); try {
    await t.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__n=0;const r=requestAnimationFrame;window.requestAnimationFrame=(f)=>{window.__n++;return r(f)}` });
    await t.send('Page.navigate', { url: base }); await wait(1500); const a = await t.run('({n:__n,alive:!!window.__alive,cls:document.documentElement.className})');
    say(a.alive && /live/.test(a.cls) && a.n > 5, 'live', `loop runs, html classes "${a.cls}"`);
    await t.run(`scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*.45,behavior:'instant'})`); await wait(6500); const b = await t.run('__n'); await wait(1000); const c = await t.run('__n');
    const d = await t.run(`(async()=>{const n=__n;scrollBy(0,40);await new Promise(r=>setTimeout(r,400));return __n-n})()`); say(d > 3, 'live', 'wakes on scroll');
    say(d > 3 && c - b < 30, 'live', d > 3 ? `left alone for 6 s it drew ${c - b} frames in a second (0, or a few for a blink; 60 means it never sleeps)` : 'cannot tell if it sleeps, because it never woke');
    say(!t.errors.length, 'live', t.errors.length ? 'errors: ' + t.errors.join(' | ').slice(0, 600) : 'no console errors');
  } catch (e) { say(false, 'live', 'check crashed: ' + e.message); } finally { t.close(); }
}
const jobs = { desk: () => version('desk', { film: 1 }), phone: () => version('phone', { w: 390, h: 844, phone: 1, film: 1 }), still: () => version('still', { still: 1 }), ...(size[1] ? { size: () => version('size', { w: size[0], h: size[1], phone: Math.min(...size) < 600, film: 1 }) } : {}), nojs: () => version('nojs', { nojs: 1 }), flat: () => version('flat', { film: 1, flat: 1 }), live };
/* The live loop needs a browser of its own: a tab behind other tabs gets no frames, which looks exactly like a page asleep. */
const wanted = (k) => !only.length || only.includes(k);
const unknown = only.filter((k) => !jobs[k]); if (unknown.length) { console.error('Nothing called ' + unknown.join(', ') + ' to check. --only takes: ' + Object.keys(jobs).join(', ')); await finish(2); }
if (wanted('live') && only.length !== 1) jobs.live = () => new Promise((done) => {
  const c = spawn(process.execPath, [process.argv[1], site, out, '--page', page, '--only', 'live']); let text = ''; c.stdout.on('data', (d) => text += d); c.stderr.on('data', (d) => text += d);
  c.on('close', (code) => { const lines = text.split('\n').filter((l) => /^(PASS|FAIL) +live/.test(l)); lines.forEach((l) => { if (l.startsWith('FAIL')) failed++; console.log(l); }); if (lines.length < 4) say(false, 'live', 'the live test did not finish: ' + text.slice(-300)); done(); });
});
await Promise.all(Object.entries(jobs).filter(([k]) => wanted(k)).map(([, f]) => f()));
say(!missing.size, 'files', missing.size ? 'missing: ' + [...missing].join(', ') : 'every file found');
console.log(`\nContact sheets in ${out}\n${failed ? failed + ' failed.' : 'All checks passed.'} Now look at the sheets: these checks cannot see ugliness.`);
await finish(failed ? 1 : 0);
