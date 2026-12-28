// Run the real renderer with a repeatable input clock. The second argument saves the visual checkpoints.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
const base = process.argv[2] || 'http://127.0.0.1:8000/';
const output = process.argv[3];
if (output) await mkdir(output, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const errors = [];
async function run(w, h) {
  const p = await b.newPage({
    viewport: { width: w, height: h },
    isMobile: w < 500,
    hasTouch: w < 500,
    deviceScaleFactor: w < 500 ? 2 : 1,
  });
  p.setDefaultTimeout(5500);
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text());
  });
  p.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url());
  });
  p.on('pageerror', (err) => errors.push(err.message));
  p.on('requestfailed', (r) => errors.push(r.url()));
  await p.goto(base + '#film');
  await p.waitForFunction(() => window.__film);
  await p.evaluate(() => {
    let now = 200,
      act = 0;
    window.go = (ms, beat = act) => {
      act = beat;
      const a = Math.min(3, Math.floor(beat));
      const y = __beats[a].top + (beat - a) * (__beats[a + 1].top - __beats[a].top);
      for (let k = 0; k < ms; k += 33) {
        const dt = Math.min(ms - k, 33);
        now += dt;
        __film(y, dt);
      }
      return __state().feel;
    };
    window.eventAt = (kind, x, y) => {
      const event = new PointerEvent('pointer' + kind, {
        bubbles: true,
        pointerType: 'mouse',
        isPrimary: true,
        clientX: x,
        clientY: y,
        button: 0,
      });
      Object.defineProperty(event, 'timeStamp', { value: now });
      document.body.dispatchEvent(event);
    };
    window.point = (u, v, kind = 'move') => {
      const { x, y, size } = __state();
      eventAt(kind, x + size * u, y + size * v);
    };
    window.stroke = (ms) => {
      for (let i = 0; i < ms / 25; i++) {
        point(0.54 * Math.sin(i * 0.11), 0.32);
        go(25);
      }
      return __state().feel;
    };
  });
  const go = (ms, beat) => p.evaluate(([ms, beat]) => go(ms, beat), [ms, beat]);
  const shot = async (name) => {
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    if (output)
      await p.screenshot({ path: output + '/' + w + '-' + name + '.jpg', quality: 92, scale: 'css' });
  };
  const select = (sel) => p.evaluate((sel) => document.querySelector(sel).click(), sel);
  const poke = () => select('.poke');
  const state = () => p.evaluate(() => __state().feel);
  await go(280);
  assert.equal(await p.evaluate(() => __state().kind), 'gl');
  await shot('00-start');
  await p.evaluate(() => {
    for (let i = 0; i < 100; i++) {
      let a = (i * 2 * Math.PI) / 42;
      point(0.86 * Math.cos(a), 0.86 * Math.sin(a));
      go(20);
    }
  });
  const circling = await go(233);
  assert(circling.spin > 0, 'two circles should trigger wobble');
  await shot('01-spin');
  await go(1910);
  assert.equal((await state()).spin, 0);
  await p.evaluate(() => {
    for (let i = 0; i < 33; i++) {
      point(0.56 - i * 0.0175, -0.12);
      go(31);
    }
  });
  assert((await state()).eyes > 0.81, 'bridge approach');
  await shot('02-eyes');
  await p.evaluate(() => eventAt('move', 4, innerHeight * 0.58));
  const edge = await go(1090);
  const radius = await p.evaluate(() => __state().size);
  assert(edge.reach < -0.023 * radius && edge.reach >= -radius * 0.10001);
  await shot('03-peek');
  await p.evaluate(() => {
    point(0.58, 0.17);
    go(25);
    point(1.29, 0.21);
  });
  const bat = await go(182);
  assert(bat.bat > 0.8, 'paw pass');
  await shot('04-bat');
  await p.evaluate(() => point(-0.62, 0.43));
  const nudge = await go(2680);
  assert(nudge.nudge > 0.1, 'pause reaction');
  await shot('05-nudge');
  await go(750);
  for (let i = 0; i < 5; i++) {
    await poke();
    await go(365);
  }
  const test = await go(755);
  assert(test.wary > 0.95);
  await shot('06-wary');
  const comfort = await p.evaluate(() => stroke(1280));
  assert(comfort.wary < 0.14 && comfort.affection > 0.24, 'gentle strokes');
  await shot('07-warm');
  await go(1050);
  assert((await state()).trail > 0, 'fur persistence');
  await go(700);
  assert.equal((await state()).trail, 0);
  for (let i = 0; i < 5; i++) {
    await poke();
    await go(257);
  }
  assert((await state()).wary > 0.74);
  assert((await go(6300)).wary < 0.03);
  await p.evaluate(() => point(0.48, 0.37, 'down'));
  assert((await go(780)).press > 0.77);
  await shot('08-press');
  await p.evaluate(() => point(0.48, 0.37, 'up'));
  assert((await go(2670)).nudge > 0.1, 'a still pointer after release also invites a nudge');
  await go(740);
  await go(500, 2);
  for (let i = 0; i < 5; i++) {
    const selector = '#emotions button:nth-child(' + (i + 1) + ')';
    await p.evaluate(
      (sel) =>
        document.querySelector(sel).dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' })),
      selector,
    );
    assert((await go(225)).interest > 0.87);
    await select(selector);
    const pose = await go(422);
    assert.equal(pose.mood, i);
    assert.equal(pose.gaze, [10.4, 11.5, 14.1, 4.1, 3.6][i]);
    await shot('1' + i + '-mood');
    await p.evaluate(
      (sel) => document.querySelector(sel).dispatchEvent(new PointerEvent('pointerleave')),
      selector,
    );
  }
  assert((await go(2850)).yawn > 0.1);
  await shot('15-yawn');
  await select('#emotions button');
  await go(500, 3);
  const beats = new Set();
  for (let i = 0; i < 135 && beats.size < 3; i++) {
    const { group } = await go(196);
    const beat = group[0][0];
    if (beat < 0 || beats.has(beat)) continue;
    const atPeak = await go(550);
    assert(atPeak.group.every((row) => row[0] === beat));
    await shot('2' + beat + '-crew');
    beats.add(beat);
  }
  assert.equal(beats.size, 3);
  await p.evaluate(() => {
    point(0, 0, 'down');
    point(0, 0, 'up');
  });
  const first = await go(210);
  assert(first.group[1][6] > 0.1 && first.group[3][6] === 0);
  const second = await go(186);
  assert(second.group[3][5]);
  await shot('23-peek');
  await select('#flock button:nth-child(3)');
  await go(347);
  await shot('24-leap');
  const proud = await go(760);
  assert(proud.group[2][1] > 0.9);
  await shot('25-proud');
  await select('#toast button');
  const farewell = await go(86, 3.185);
  assert(farewell.group.every((row) => row[3] > 0 || row[4] > 0));
  await shot('26-wave');
  await go(600, 2);
  await select('#extras [title=Crown]');
  const reach = (await go(300, 3.82)).paws;
  assert(reach[1].front > reach[0].front, 'one paw arrives first');
  await go(1220, 4);
  const planted = (await state()).paws;
  assert(planted[0].y > planted[1].y && planted.every((paw) => paw.front === 1));
  assert.deepEqual((await go(435)).paws, planted, 'breathing should not move the prints');
  for (const i of [0, 1]) {
    const paw = planted[i];
    await p.evaluate(({ x, y }) => eventAt('move', x, y), paw);
    const tapped = (await go(121)).paws;
    assert(tapped[i].w > paw.w * 1.07 && tapped[i].pressure > 0.25);
    assert.deepEqual(tapped[1 - i], planted[1 - i]);
    await go(761);
  }
  await shot('27-glass');
  await select('#save');
  await select('[data-format="sticker"]');
  const still = () => p.evaluate(() => document.querySelector('#preview canvas').toDataURL());
  const before = await still();
  const snap = p.waitForEvent('download');
  const immediate = await p.evaluate(() => {
    const el = document.getElementById('png');
    let instant = false;
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      instant = this.href.startsWith('data:image/png');
      return orig.call(this);
    };
    const then = performance.now();
    el.click();
    HTMLAnchorElement.prototype.click = orig;
    return [instant, performance.now() - then];
  });
  assert(immediate[0]);
  const file = await snap;
  const data = await readFile(await file.path());
  assert.equal(data.readUInt32BE(16), 1024);
  assert.equal(data.readUInt32BE(20), 1024);
  await go(251);
  await shot('30-flash');
  assert.notEqual(await still(), before);
  await go(143);
  await shot('31-blink');
  await go(190);
  await shot('32-wave');
  await go(385);
  assert.equal(await still(), before);
  await shot('33-done');
  const status = await p.evaluate(() => document.getElementById('field').getContext('webgl2').getError());
  assert.equal(status, 0);
  console.log(
    w,
    'motion, forgiveness, five moods, three crew beats, download passed. Click handler ms',
    immediate[1],
    errors,
  );
  await p.close();
}
try {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ])
    await run(w, h);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
