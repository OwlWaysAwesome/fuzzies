// Bake downloadable copies for visitors without scripts, using the same character renderer.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage();
  await p.goto(process.argv[2] || 'http://127.0.0.1:8000/');
  await p.waitForFunction(() => window.__alive);
  const files = await p.evaluate(async () => {
    const { artwork } = await import('./character.js'),
      { squad } = await import('./world.js');
    return squad.map(({ name, color, mood, extra, bg, cut }) => [
      name.toLowerCase(),
      artwork({ color, mood, extra, bg, cut }, 'avatar', 768).toDataURL('image/webp', 0.92).split(',')[1],
    ]);
  });
  for (const [file, bytes] of files) await writeFile('media/' + file + '.webp', Buffer.from(bytes, 'base64'));
} finally {
  await browser.close();
}
