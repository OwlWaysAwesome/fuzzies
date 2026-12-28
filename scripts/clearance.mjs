// Sample the actual fur, including the shader pull and paws, while props are moving.
// Pixel reads belong to this check alone. The live site never reads the GPU back.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const url = process.argv[2] || 'http://127.0.0.1:8000/';
const browser = await chromium.launch({ channel: 'chrome' });
async function check(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: width < 600,
    deviceScaleFactor: 1,
  });
  await page.goto(url + '#film');
  await page.waitForFunction(() => window.__film);
  const result = await page.evaluate(() => {
    const { x, y, size, kind } = __state();
    const canvas = document.createElement('canvas');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const fur = document.getElementById('field');
    const props = ['.star', '.heart', '.poke'].map((s) => document.querySelector(s));
    const overlaps = {};
    let now = 200,
      samples = 0;
    function pointer(type, u, v) {
      const event = new PointerEvent('pointer' + type, {
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        bubbles: true,
        clientX: x + size * u,
        clientY: y + size * v,
      });
      Object.defineProperty(event, 'timeStamp', { value: now });
      document.body.dispatchEvent(event);
    }
    function tap() {
      pointer('down', 0, 0);
      pointer('up', 0, 0);
    }
    function checkFrame(action) {
      samples++;
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.drawImage(fur, 0, 0, canvas.width, canvas.height);
      for (const prop of props) {
        // Check an inner circle in each prop to skip transparent corners and feathered edges.
        const box = prop.getBoundingClientRect();
        const cx = Math.round(box.left + box.width / 2),
          cy = Math.round(box.top + box.height / 2);
        const r = Math.round(prop.matches('.poke') ? box.height * 0.42 : box.width * 0.37);
        const data = c.getImageData(cx - r, cy - r, r * 2, r * 2).data;
        let pixels = 0;
        for (let i = 0; i < data.length / 4; i++) {
          if (data[4 * i + 3] < 164) continue;
          if (Math.hypot((i % (r * 2)) - r, Math.floor(i / (r * 2)) - r) < r) pixels++;
        }
        if (pixels) {
          const key = action + ' ' + prop.className;
          overlaps[key] = Math.max(overlaps[key] || 0, pixels);
        }
      }
    }
    function advance(count, name) {
      for (let j = 0; j < count; j++) {
        now += 33.33;
        __film(0, 33.33);
        if (name) checkFrame(name);
      }
    }
    advance(5);
    tap();
    advance(4, 'tap');
    tap();
    advance(35, 'spin');
    advance(7);
    tap();
    advance(65, 'dizzy');
    tap();
    advance(57, 'sneeze');
    pointer('move', (-x + 4) / size, 0);
    advance(38, 'peek');
    pointer('down', 0, 0);
    advance(26, 'hold');
    pointer('up', 0, 0);
    advance(26, 'pop');
    pointer('down', 0, 0);
    pointer('move', -2, -1.4);
    advance(17, 'grab');
    pointer('up', -2, -1.4);
    advance(32, 'fling');
    return { overlaps, samples, kind };
  });
  console.log(width, result);
  assert.equal(result.kind, 'gl');
  assert.deepEqual(result.overlaps, {});
  await page.close();
}
try {
  for (const [w, h] of [
    [390, 844],
    [1440, 900],
    [320, 640],
  ])
    await check(w, h);
} finally {
  await browser.close();
}
