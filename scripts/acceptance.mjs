// Deterministic scroll checkpoints. The test hook runs the shipping renderer with a supplied film clock.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://127.0.0.1:8000/';
const b = await chromium.launch({ channel: 'chrome' });
const errors = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [390, 844],
    [320, 640],
  ]) {
    const p = await b.newPage({ viewport: { width, height } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await p.goto(base + '?fuzzy=32302#film');
    await p.waitForFunction(() => window.__film);
    const report = await p.evaluate(() => {
      const problems = new Set(),
        states = new Map();
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const bar = rect('.top');
      const check = (q, reverse) => {
        const i = Math.min(3, Math.floor(q));
        const y = __beats[i].top + (q - i) * (__beats[i + 1].top - __beats[i].top);
        __film(y, 16.67);
        const s = __state();
        const issue = (msg) => problems.add(q.toFixed(3) + ' ' + msg);
        if (
          !s.bodies.every(
            (a) => [a.x, a.y, a.rx, a.ry, a.angle].every(Number.isFinite) && a.rx > 0 && a.ry > 0,
          )
        )
          issue('invalid anatomy');
        if (reverse) {
          const ref = states.get(q);
          if (ref.x !== s.x || ref.y !== s.y || ref.size !== s.size || ref.now.some((v, i) => v !== s.now[i]))
            issue('pose differs');
        } else states.set(q, s);
        if (document.documentElement.scrollWidth > innerWidth) issue('overflow');
        const hero = s.bodies.at(-1);
        for (const f of document.querySelectorAll('.frame')) {
          if (+f.style.opacity < 0.01) continue;
          const h = f.querySelector('h1,h2').getBoundingClientRect();
          const id = f.parentElement.id;
          if (h.top < bar.bottom - 0.5 || h.left < -0.5 || h.right > innerWidth + 0.5) issue(id + ' title');
          if (id === 'maker') {
            const controls = rect('.controls');
            if (innerWidth < 760) {
              if (hero.y - hero.ry * 1.46 < h.bottom - 1 || hero.y + hero.ry * 1.055 > controls.y + 1)
                issue('studio vertical');
            } else if (hero.x + hero.rx * 1.14 > controls.left) issue('studio horizontal');
          }
          if (id === 'crew') {
            for (const a of s.bodies)
              if (a.x >= 0 && a.x <= innerWidth && a.y - a.ry * 1.24 < h.bottom) issue('crew heading');
          }
          if (
            id === 'home' &&
            (hero.y - hero.ry * 1.47 < h.bottom || hero.y + hero.ry * 1.05 > rect('#save').top)
          )
            issue('close-up');
          if (id === 'feel' && hero.y - hero.ry * 0.383 < h.bottom - 10) issue('macro gaze');
        }
        if (q === 3) {
          if (s.bodies.length !== 5) issue('crew count');
          s.bodies.forEach((a, i) => {
            for (const other of s.bodies.slice(i + 1)) {
              if (Math.hypot(a.x - other.x, a.y - other.y) < (a.rx + other.rx) * 1.1) issue('crew spacing');
            }
          });
        }
      };
      for (let j = 0; j <= 160; j++) check(j / 40, false);
      for (let j = 160; j >= 0; j--) check(j / 40, true);
      return {
        issues: [...problems],
        samples: states.size * 2,
        scale: states.get(1).size / states.get(0).size,
      };
    });
    console.log(width, height, JSON.stringify(report));
    assert(report.scale >= 3.5 && report.scale <= 4);
    if (report.issues.length) errors.push([width, report.issues]);
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
