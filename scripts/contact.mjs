// Run real pointer and touch input against the live renderer. Optional second argument saves frames.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const origin = process.argv[2] || 'http://127.0.0.1:8000/';
const folder = process.argv[3];
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
async function test(width, height) {
  const phone = width < 500;
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
    deviceScaleFactor: phone ? 2 : 1,
  });
  p.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
  });
  p.on('requestfailed', (r) => errors.push(r.url() + ' ' + r.failure()?.errorText));
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.addInitScript(() => {
    const diag = (window.diag = { audio: 0, pans: 0, peak: 0, calls: 0, logs: [] });
    const gl = WebGL2RenderingContext.prototype;
    const write = gl.uniform4fv,
      draw = gl.drawArraysInstanced,
      compile = gl.compileShader;
    gl.uniform4fv = function (loc, buffer) {
      if (buffer.length === 20) diag.pose = Array.from(buffer);
      return write.apply(this, arguments);
    };
    gl.drawArraysInstanced = function () {
      diag.calls++;
      return draw.apply(this, arguments);
    };
    gl.compileShader = function (s) {
      compile.apply(this, arguments);
      const log = this.getShaderInfoLog(s);
      if (log) diag.logs.push(log);
    };
    const AC = window.AudioContext;
    window.AudioContext = class extends AC {
      constructor(...args) {
        super(...args);
        diag.audio++;
        window.ctx = this;
      }
      createStereoPanner() {
        diag.pans++;
        return super.createStereoPanner();
      }
      createDynamicsCompressor() {
        const c = super.createDynamicsCompressor();
        const monitor = this.createAnalyser();
        c.connect(monitor);
        const readings = new Float32Array(monitor.fftSize);
        setInterval(() => {
          monitor.getFloatTimeDomainData(readings);
          let peak = 0;
          for (const v of readings) peak = Math.max(peak, Math.abs(v));
          diag.peak = Math.max(peak, diag.peak);
        }, 26);
        return c;
      }
    };
  });
  p.setDefaultTimeout(6500);
  const sleep = (ms) => p.waitForTimeout(ms);
  const snap = async (name, ms = 0) => {
    if (ms) await sleep(ms);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    if (folder)
      await p.screenshot({ path: folder + '/' + width + '-' + name + '.jpg', quality: 91, scale: 'css' });
  };
  const tap = (x, y) => (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const target = async (sel) => {
    const r = await p.locator(sel).boundingBox();
    await tap(r.x + r.width / 2, r.y + r.height / 2);
  };
  const go = async (id) => {
    await p.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: 'instant' }), id);
    await sleep(380);
  };
  const state = () =>
    p.evaluate(() => (diag.pose[10] > diag.pose[18] ? diag.pose.slice(8, 12) : diag.pose.slice(-4)));
  const status = () => p.locator('#status').textContent();
  await p.goto(origin);
  await p.waitForFunction(() => window.__alive && diag.pose);
  await snap('00-hero', 240);
  const [x, y, r] = await state();
  await target('.star');
  await snap('01-star', 220);
  assert.equal(await p.evaluate(() => diag.audio), 0);
  await target('.sound');
  await p.waitForFunction(() => ctx.state === 'running');
  await target('.heart');
  await snap('02-heart', 130);
  await p.mouse.move(x + 1.28 * r, y + 0.19 * r, { steps: 9 });
  await snap('03-orbit', 220);
  await sleep(640);
  const touch = await p.context().newCDPSession(p);
  const pointer = phone
    ? {
        touchStart: (x, y) =>
          touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
        touchEnd: () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
      }
    : p.mouse;
  if (phone) await pointer.touchStart(x, y);
  else {
    await pointer.move(x, y);
    await pointer.down();
  }
  await snap('04-hold', 740);
  const held = await state();
  assert(held[2] > r * 1.1 && held[3] < r * 0.86, JSON.stringify({ held, r }));
  if (phone) await pointer.touchEnd();
  else await pointer.up();
  assert.equal(await status(), 'Squish!');
  await snap('05-pop', 84);
  await sleep(670);
  await tap(x, y);
  await sleep(117);
  await tap(x, y);
  await snap('06-hop', 172);
  await snap('07-turn', 96);
  await sleep(970);
  await tap(x + 0.68 * r, y);
  await snap('08-bat', 183);
  await sleep(570);
  await tap(x, y);
  assert.match(await status(), /ACHOO/);
  await p.mouse.move(x + 1.24 * r, y + 0.43 * r);
  await snap('09-gust', 1160);
  await sleep(920);
  await p.mouse.move(x + 0.17 * r, y + 0.38 * r);
  await snap('10-nibble', 2760);
  assert.equal(await status(), 'Nom!');
  await sleep(660);
  const brush = async (steps, dist, stepMs, at, speed) => {
    for (let i = 0; i < steps; i++) {
      await p.mouse.move(x + Math.sin(i * speed) * dist, at);
      await sleep(stepMs);
    }
  };
  await brush(14, r * 0.54, 19, y + 0.28 * r, 0.94);
  await snap('11-tickle', 76);
  assert.equal(await status(), 'That tickles!');
  await sleep(900);
  await p.mouse.move(x - 0.76 * r, y - 0.1 * r);
  await sleep(27);
  await p.mouse.move(x + 0.69 * r, y - 0.1 * r);
  await snap('12-flinch', 76);
  await sleep(475);
  await brush(49, r * 0.57, 32, y + 0.15 * r, 0.169);
  await snap('13-purr');
  assert.equal(await status(), 'Happy purrs!');
  await p.mouse.move(x + 1.5 * r, y + 0.46 * r);
  await snap('14-wool', 262);
  await target('.sound');
  await sleep(220);
  assert.equal(await p.evaluate(() => ctx.state), 'suspended');
  const count = await p.evaluate(() => diag.pans);
  await target('.heart');
  assert.equal(await p.evaluate(() => diag.pans), count);
  await target('.sound');
  await p.waitForFunction(() => ctx.state === 'running');
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 1.16 * r, y - 0.23 * r, { steps: 11 });
  await sleep(155);
  await snap('15-pull');
  await p.mouse.up();
  await snap('16-fling', 170);
  await go('feel');
  await tap(width * 0.38, height * 0.87);
  await snap('17-eyes', 224);
  await brush(39, width * 0.31, 31, height * 0.59, 0.118);
  await snap('18-macro');
  await go('maker');
  await p.hover('[title="Lagoon"]');
  await snap('19-studio', 306);
  await target('[title="Lagoon"]');
  await p.mouse.move(x + 0.11 * r, 0.76 * height, { steps: 6 });
  await snap('20-dye', 145);
  for (const hat of ['Bow', 'Crown', 'Sprout', 'Shades']) {
    await target('[title="' + hat + '"]');
    await snap('21-' + hat, 561);
  }
  await target('[title="None"]');
  await go('crew');
  await p.hover('#flock button:nth-child(2)');
  await snap('22-focus', 246);
  await tap(width / 2, height * 0.57);
  await snap('23-echo', 364);
  await target('#flock button:nth-child(1)');
  await snap('24-five', 323);
  await p.locator('#toast button').click();
  await go('home');
  const [px, py] = await p.evaluate(() => diag.pose.slice(16, 18));
  await p.mouse.move(px - 12, py - 11, { steps: 8 });
  await snap('25-mist', 88);
  await p.hover('#save');
  await snap('26-save', 325);
  await target('#save');
  await snap('27-dialog', 135);
  await p.keyboard.press('Escape');
  await target('.sound');
  await sleep(250);
  const result = await p.evaluate(() => {
    const gl = document.querySelector('#field').getContext('webgl2');
    return {
      audio: diag.audio,
      peak: diag.peak,
      panners: diag.pans,
      muted: ctx.state,
      logs: diag.logs,
      gl: gl.getError(),
    };
  });
  console.log(width, result, errors);
  assert.equal(result.audio, 1);
  assert(result.peak > 0.01 && result.peak < 1);
  assert.equal(result.muted, 'suspended');
  assert.deepEqual(result.logs, []);
  assert.equal(result.gl, 0);
  await p.close();
}
try {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ])
    await test(w, h);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
