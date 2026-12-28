// Simulate a visit using only the keyboard, then exercise the gesture, sound and print paths.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome' });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.sounds = [];
    window.maxTrail = 0;
    window.dyeSamples = 0;
    const gl = WebGL2RenderingContext.prototype;
    const four = gl.uniform4f,
      buffer = gl.uniform4fv;
    gl.uniform4f = function (loc, x, y, r, c) {
      if (x > 100 && r > 1 && c > 0) window.dyeSamples++;
      return four.call(this, loc, x, y, r, c);
    };
    gl.uniform4fv = function (loc, v) {
      if (v.length === 56)
        window.maxTrail = Math.max(
          window.maxTrail,
          v.filter((n, i) => i % 4 === 2 && Math.abs(n) > 0.03).length,
        );
      return buffer.call(this, loc, v);
    };
    for (const [method, proto] of [
      ['Tone', OscillatorNode.prototype],
      ['Puff', AudioBufferSourceNode.prototype],
    ]) {
      const start = proto.start;
      proto.start = function (...args) {
        window.sounds.push(method);
        return start.apply(this, args);
      };
    }
  });
  await p.goto(process.argv[2] || 'http://127.0.0.1:8000/');
  await p.waitForFunction(() => window.__alive);
  const key = (k) => p.keyboard.press(k);
  const click = (s) => p.locator(s).click();
  const active = (s) => p.evaluate((s) => document.activeElement.matches(s), s);
  const to = async (s) => {
    for (let i = 0; i < 60; i++) {
      if (await active(s)) return;
      await key('Tab');
    }
    throw Error('Keyboard could not reach ' + s);
  };
  await key('Tab');
  assert(await active('.skip'));
  await key('Enter');
  await p.waitForFunction(
    () =>
      document.body.dataset.act === 'maker' && document.querySelector('#maker .frame').style.opacity === '1',
  );
  await to('#colors [title=Grape]');
  await key('Enter');
  await to('#cuts [title=Shaggy]');
  await key('Enter');
  await to('#emotions [title=Wow]');
  await key('Enter');
  await to('#extras [title=Shades]');
  await key('Enter');
  await p.waitForTimeout(1320);
  assert(await p.evaluate(() => window.dyeSamples > 1));
  const exposed = await p.evaluate(() => {
    const c = document.getElementById('face').getContext('2d');
    const px = c.getImageData(211, 315, 342, 220).data;
    let whites = 0;
    for (let i = 0; i < px.length; i += 4)
      if (px[i] > 225 && px[i + 1] > 225 && px[i + 2] > 225 && px[i + 3] > 240) whites++;
    return whites;
  });
  assert.equal(exposed, 0);
  await key('PageDown');
  await p.waitForTimeout(620);
  for (let i = 0; i < 25; i++) {
    if (
      await p.evaluate(
        () => document.body.dataset.act === 'crew' && !document.querySelector('#flock button').inert,
      )
    )
      break;
    await key('ArrowDown');
    await p.waitForTimeout(165);
  }
  await p.waitForFunction(
    () =>
      document.body.dataset.act === 'crew' &&
      !document.getElementById('flock').hidden &&
      !document.querySelector('#flock button').inert,
  );
  await to('#flock button');
  await key('Enter');
  await p.waitForFunction(() => !document.getElementById('toast').hidden);
  await to('#toast button');
  await key('Enter');
  await key('End');
  await p.waitForFunction(
    () => document.body.dataset.act === 'home' && !document.querySelector('#home .frame').inert,
  );
  await to('#save');
  await key('Enter');
  await to('[data-format=sticker]');
  await key('Enter');
  await to('#png');
  const file = p.waitForEvent('download');
  await key('Enter');
  assert.equal((await file).suggestedFilename(), 'fuzzy-sticker.png');
  await key('Escape');
  assert(await active('#save'));
  assert.deepEqual(await p.evaluate(() => window.sounds), []);
  console.log('Keyboard edit, dye wave, shades, remix, undo, download and focus return passed.');
  await click('.back');
  await p.waitForFunction(() => scrollY === 0);
  await p.waitForTimeout(200);
  await click('.sound');
  await p.mouse.move(710, 575);
  await p.mouse.down();
  await p.mouse.move(936, 490, { steps: 10 });
  assert(await p.locator('body.held').count());
  await p.mouse.up();
  await p.waitForTimeout(500);
  for (const phrase of ['High five', 'tickles', 'stars', 'ACHOO']) {
    await p.mouse.click(710, 590);
    await p.waitForFunction(
      (phrase) => document.getElementById('status').textContent.includes(phrase),
      phrase,
    );
  }
  await p.waitForFunction(() => window.sounds.includes('Puff'));
  for (let i = 0; i < 32; i++) {
    await p.mouse.move(720 + Math.sin(i * 0.72) * 118, 590 + Math.cos(i * 0.65) * 36);
    await p.waitForTimeout(50);
  }
  assert.equal(await p.locator('#status').innerText(), 'Happy purrs!');
  await click('.sound');
  const count = await p.evaluate(() => window.sounds.length);
  await click('.poke');
  assert.equal(await p.evaluate(() => window.sounds.length), count);
  assert(await p.evaluate(() => window.maxTrail >= 4));
  console.log('Four reactions, sneeze, drag, petting trail, timed hearts and mute passed.');
  const result = await p.evaluate(async () => {
    const { artwork } = await import('./character.js');
    let count = 0,
      worst = 1024;
    for (let cut = 0; cut < 3; cut++)
      for (let extra = 0; extra < 5; extra++)
        for (const format of ['cutout', 'sticker', 'avatar']) {
          const pic = artwork({ color: 2, mood: 2, extra, bg: 0, cut }, format);
          const data = pic.getContext('2d').getImageData(0, 0, 1024, 1024).data;
          let x1 = 1024,
            x2 = 0,
            y1 = 1024,
            y2 = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            const x = (i / 4) % 1024,
              y = i >> 12;
            if (
              extra === 4 &&
              x > 300 &&
              x < 720 &&
              y > 300 &&
              y < 522 &&
              data[i] > 228 &&
              data[i + 1] > 228 &&
              data[i + 2] > 228
            )
              throw Error('Shades eye white');
            if (format === 'avatar') {
              if (data[i + 3] !== 255) throw Error('Avatar alpha');
              if (data[i] === 227 && data[i + 1] === 218 && data[i + 2] === 254) continue;
            }
            x1 = Math.min(x1, x);
            x2 = Math.max(x2, x);
            y1 = Math.min(y1, y);
            y2 = Math.max(y2, y);
          }
          const margin = Math.min(x1, 1023 - x2, y1, 1023 - y2);
          if (margin < 1 || Math.abs(x1 + x2 - 1024) > 70 || Math.abs(y1 + y2 - 1024) > 130)
            throw Error('Framing ' + JSON.stringify({ cut, extra, format, x1, x2, y1, y2 }));
          count++;
          worst = Math.min(worst, margin);
        }
    return { count, minMargin: worst };
  });
  console.log('PNG framing checks', result);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
