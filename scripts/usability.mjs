// Chrome interactions, live and OS-reduced. Run with the site on 127.0.0.1:8000.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const b = await chromium.launch({ channel: 'chrome' });
const base = process.argv[2] || 'http://127.0.0.1:8000/';
const errors = [];
async function scan(p, context) {
  if (!(await p.evaluate(() => !!window.axe)))
    await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  const issues = await p.evaluate(async () =>
    (
      await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  );
  console.log(context, 'axe', JSON.stringify(issues));
  if (issues.length) errors.push(issues);
}
async function session(width, height, reduce) {
  const phone = width < 500;
  const p = await b.newPage({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
    deviceScaleFactor: phone ? 2 : 1,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  });
  p.setDefaultTimeout(5000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text) => (window.copied = text) },
    }),
  );
  await p.goto(base);
  await p.waitForFunction(() => window.__alive);
  const click = async (s) => (phone ? p.locator(s).tap() : p.locator(s).click());
  const at = async (id) => {
    await p.waitForFunction(
      (id) =>
        document.body.dataset.act === id &&
        document.querySelector('#' + id + ' .frame').style.opacity === '1',
      id,
    );
    await p.waitForTimeout(90);
    const issues = await p.evaluate(() => {
      const issues = [];
      if (document.documentElement.scrollWidth !== innerWidth) issues.push('overflow');
      const act = document.getElementById(document.body.dataset.act);
      const head = act.querySelector('h1,h2').getBoundingClientRect();
      if (
        head.y < document.querySelector('.top').getBoundingClientRect().bottom - 0.5 ||
        head.x < -0.5 ||
        head.right > innerWidth + 0.5
      )
        issues.push(['heading', head.toJSON()]);
      for (const e of document.querySelectorAll('button,a,input')) {
        if (e.closest('[inert],[hidden]') || e.matches('.skip:not(:focus)')) continue;
        const r = e.getBoundingClientRect();
        if (
          r.width &&
          (r.width < 43.99 ||
            r.height < 43.99 ||
            r.x < -0.5 ||
            r.right > innerWidth + 0.5 ||
            r.y < -0.5 ||
            r.bottom > innerHeight + 0.5)
        )
          issues.push([e.id || e.className || e.title, r.toJSON()]);
      }
      return issues;
    });
    if (issues.length) errors.push([width, id, issues]);
  };
  const nextZone = async (id) => {
    // Use the same stopping zones as a visitor, including the final part of each glide.
    await p.keyboard.press('PageDown');
    await at(id);
    await p.waitForFunction(() => !document.documentElement.classList.contains('lenis-scrolling'));
  };
  try {
    await at('playground');
    assert.equal(await p.locator('.sound').getAttribute('aria-pressed'), 'false');
    assert.equal(await p.locator('.motion').count(), 0);
    await click('.menu');
    await at('playground');
    assert(await p.locator('.menu svg').isVisible());
    await p.keyboard.press('Escape');
    assert(!(await p.locator('#jump').isVisible()));
    await click('.menu');
    await p.mouse.click(10, 20);
    assert(!(await p.locator('#jump').isVisible()));
    await click('.main-action');
    await at('maker');
    if ((width === 1440 && !reduce) || (width === 390 && reduce)) await scan(p, width);
    for (const title of ['Lime', 'Shaggy', 'Wink', 'Crown', 'Wow', 'Shades', 'Spiky', 'Lagoon'])
      await click('[title="' + title + '"]');
    await at('maker');
    await nextZone('crew');
    if (!reduce) await click('#flock button:nth-child(1)');
    await click('#flock button:nth-child(3)');
    await p.waitForFunction(() => document.querySelector('#toast span').textContent.includes('Disco'));
    assert.equal(await p.locator('#colors [aria-pressed=true]').getAttribute('title'), 'Grape');
    await at('crew');
    await click('#toast button');
    assert.equal(await p.locator('#colors [aria-pressed=true]').getAttribute('title'), 'Lagoon');
    await nextZone('home');
    await click('#save');
    if (width === 1440 && !reduce) await scan(p, 'Download');
    await click('[data-format=avatar]');
    await click('#backgrounds [title=Sky]');
    await at('home');
    for (const style of ['avatar', 'cutout', 'sticker']) {
      await click('[data-format=' + style + ']');
      if (!reduce && [1440, 320].includes(width)) {
        const event = p.waitForEvent('download');
        await click('#png');
        const result = await event;
        const image = await readFile(await result.path());
        assert.equal(image.readUInt32BE(16), 1024);
        assert.equal(image.readUInt32BE(20), 1024);
        assert.equal(result.suggestedFilename(), 'fuzzy-' + style + '.png');
      }
    }
    assert.equal(
      await p.locator('#preview').evaluate((e) => getComputedStyle(e).backgroundColor),
      'rgb(57, 36, 72)',
    );
    await click('#share');
    assert.match(await p.locator('#notice').textContent(), /copied/);
    const link = await p.evaluate(() => window.copied);
    assert(link.endsWith('fuzzy=32432#maker'));
    await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }));
    await click('#share');
    assert.equal(await p.locator('dialog input').inputValue(), link);
    await p.keyboard.press('Escape');
    assert(!(await p.locator('dialog').isVisible()));
    await click('.back');
    await p.waitForFunction(() => scrollY === 0);
    await at('playground');
    await nextZone('feel');
    await p.goto(link);
    await p.waitForFunction(() => window.__alive);
    await at('maker');
    assert.equal(await p.locator('#extras [aria-pressed=true]').getAttribute('title'), 'Shades');
    await click('.brand');
    await p.waitForFunction(() => scrollY === 0);
    console.log(width, height, reduce ? 'reduced' : 'live', errors.length, 'issues');
  } finally {
    await p.close();
  }
}
try {
  for (const [w, h] of [
    [1440, 900],
    [320, 640],
    [390, 844],
    [1280, 800],
  ])
    for (const reduce of [false, true]) await session(w, h, reduce);
  assert.deepEqual(errors, []);
} finally {
  console.log(JSON.stringify(errors));
  await b.close();
}
