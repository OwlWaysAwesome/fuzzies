// Exercise exact input intervals against the live renderer with its controlled clock.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const url = process.argv[2] || 'http://127.0.0.1:8000/';
const folder = process.argv[3];
if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
async function run(width, height) {
  const phone = width < 500;
  const p = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: phone ? 2 : 1,
    hasTouch: phone,
    isMobile: phone,
  });
  p.setDefaultTimeout(6200);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
  });
  p.on('requestfailed', (r) => errors.push(r.url()));
  p.on('response', (r) => {
    if (r.status() >= 399) errors.push(r.url());
  });
  await p.goto(url + '#film');
  await p.waitForFunction(() => window.__film);
  await p.evaluate(() => {
    let ms = 400,
      zone = 0;
    window.go = (dt, q = zone) => {
      zone = q;
      const n = Math.min(Math.floor(q), 3);
      const y = __beats[n].top + (q - n) * (__beats[n + 1].top - __beats[n].top);
      for (let j = 0; j < dt; j += 25) {
        const t = Math.min(25, dt - j);
        ms += t;
        __film(y, t);
        const { ball, top, floor } = __state().feel.game;
        if (
          ball &&
          (ball.x < ball.r ||
            ball.x > innerWidth - ball.r ||
            ball.y - ball.r < top ||
            ball.y + ball.r > floor)
        )
          throw new Error('Star outside play space');
      }
      if (document.documentElement.scrollWidth > innerWidth) throw new Error('Overflow');
      return __state().feel;
    };
    window.input = (kind, x, y, pointerType = 'mouse') => {
      const ev = new PointerEvent('pointer' + kind, {
        bubbles: true,
        clientX: x,
        clientY: y,
        isPrimary: true,
        pointerId: 1,
        button: 0,
        pointerType,
      });
      Object.defineProperty(ev, 'timeStamp', { value: ms });
      document.body.dispatchEvent(ev);
    };
    window.at = (u, v, kind = 'move') => {
      const { x, y, size } = __state();
      input(kind, x + size * u, y + size * v);
    };
    window.pokeHere = () => {
      at(0, 0, 'down');
      at(0, 0, 'up');
    };
  });
  const go = (t, q) => p.evaluate(([t, q]) => go(t, q), [t, q]);
  const shot = async (name) => {
    if (folder)
      await p.screenshot({ path: folder + '/' + width + '-' + name + '.jpg', scale: 'css', quality: 95 });
  };
  const press = (selector) => p.evaluate((sel) => document.querySelector(sel).click(), selector);
  await go(470);
  await press('.star');
  const first = await go(295);
  assert.equal(first.game.beat, 'star');
  await shot('01-flight');
  await go(465);
  assert((await go(42)).bat > 0.65);
  await shot('02-bat');
  for (let i = 0; i < 3; i++) {
    const next = await go(428);
    const b = next.game.ball;
    assert(b.out && b.step === Math.min(5, 1 + i * 2));
    await shot('03-return');
    await p.evaluate(
      ([x, y, touch]) => {
        if (touch) {
          input('down', x, y, 'touch');
          input('up', x, y, 'touch');
        } else input('move', x, y);
      },
      [b.x, b.y, phone],
    );
    const caught = await go(80);
    assert.equal(caught.game.ball.out, false);
    await shot('04-catch');
    await go(722);
  }
  await go(1310);
  await shot('05-miss');
  assert.equal((await go(340)).game.beat, '');
  assert(!(await p.locator('.star').evaluate((el) => el.classList.contains('in-play'))));
  await press('.star');
  await go(205);
  await press('.heart');
  assert.equal((await go(32)).game.beat, '');
  await go(2950);
  await p.evaluate(() => at(-0.24, -0.13));
  assert.equal((await go(395)).game.beat, '');
  const covered = await go(377);
  assert(covered.cover > 0.96);
  await shot('11-cover');
  const shy = await go(455);
  assert(shy.shy > 0.85);
  await shot('12-shy');
  await p.evaluate(() => at(0.55, 0.45));
  assert((await go(278)).cover < 0.015);
  await shot('13-reveal');
  await go(915);
  await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })));
  assert.equal((await go(824)).game.source, 'edge');
  await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' })));
  assert.equal((await go(1020)).game.beat, '');
  const playRhythm = async (gaps) => {
    await p.evaluate((gaps) => {
      pokeHere();
      for (const t of gaps) {
        go(t);
        pokeHere();
      }
    }, gaps);
    const tilt = await go(668);
    assert.equal(tilt.game.beat, 'copy');
    assert.equal(tilt.game.echo, 0);
    await shot('21-listen');
    for (let j = 0; j <= gaps.length; j++) {
      const before = await go(j === 0 ? 57 : gaps[j - 1] - 10);
      assert.equal(before.game.echo, j);
      assert.equal((await go(10)).game.echo, j + 1);
    }
    await go(79);
    await shot('22-tap');
    await go(376);
    await shot('23-hop');
    assert.equal((await go(941)).game.beat, '');
  };
  await playRhythm([240, 435, 182]);
  await go(2000);
  await p.evaluate(() => {
    for (let j = 0; j < 11; j++) {
      const r = __state().size;
      input('move', innerWidth * 0.055, innerHeight * 0.12 + r * 0.012 * j + __state().y - r + j * 13);
      go(12);
    }
  });
  const ribbon = await go(20);
  assert(ribbon.game.dust > 0 && ribbon.game.dust <= 16);
  await shot('31-ribbon');
  assert.equal((await go(390)).game.dust, 0);
  await go(485, 2);
  await playRhythm([180, 600]);
  // Sample the actual scroll coordinates to allow for fractional pixel rounding.
  const runway = await p.locator('#crew').evaluate((el) => el.getBoundingClientRect().height);
  assert(Math.abs(runway - 2.25 * height) < 0.02);
  const smooth = (q, start, end) => {
    const t = Math.min(1, Math.max(0, (q - start) / (end - start)));
    return t * t * (3 - 2 * t);
  };
  for (const q of [3.71, 3.72, 3.75, 3.8, 3.88, 3.9, 3.92, 3.95, 3.98, 3.995, 4]) {
    await go(32, q);
    const s = await p.evaluate(() => ({
      q: __state().q,
      glass: __state().now[2],
      opacity: +document.querySelector('#home .frame').style.opacity,
    }));
    assert(Math.abs(s.q - q) < 0.001);
    assert(Math.abs(s.glass - smooth(s.q, 3.72, 3.88)) < 0.0001);
    assert(Math.abs(s.opacity - smooth(s.q, 3.9, 3.995)) < 0.0001);
  }
  const pose = await go(625, 4);
  for (let i = 0; i < 2; i++) {
    const pt = pose.paws[i];
    await p.evaluate(([x, y, kind]) => input('down', x, y, kind), [pt.x, pt.y, phone ? 'touch' : 'mouse']);
    assert.equal((await go(325)).cozy, 0);
    const hug = await go(337);
    assert(hug.cozy > 0.96 && hug.paws[i].halo > 0.96 && hug.paws[1 - i].halo === 0);
    assert(hug.paws.every((paw, j) => paw.w > pose.paws[j].w));
    await shot('4' + i + '-cozy');
    await p.evaluate(([x, y]) => input('up', x, y), [pt.x, pt.y]);
    assert.equal((await go(559)).cozy, 0);
  }
  await go(600, 0);
  const invited = await p.evaluate(() => {
    for (let i = 0; i < 93; i++) {
      const pose = go(195);
      if (pose.game.beat === 'peek') return pose.game.source;
    }
  });
  assert.equal(invited, 'invite');
  await go(675);
  await shot('14-invite');
  await p.evaluate(() => at(0.18, 0.16));
  assert.equal((await go(1100)).game.beat, '');
  assert.equal(await p.evaluate(() => document.querySelector('#field').getContext('webgl2').getError()), 0);
  console.log(width, 'rally, peek, invitation, echo timing, trail, glass, WebGL and overflow passed', errors);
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
  await browser.close();
}
