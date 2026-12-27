import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
try {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [390, 844],
    [320, 640],
  ]) {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1 });
    await p.goto(process.argv[2] || 'http://127.0.0.1:8000/');
    await p.waitForFunction(() => window.__alive);
    await p.waitForTimeout(400);
    console.log(
      width,
      await p.evaluate(async () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        const stamps = [];
        for (let i = 0; i <= 180; i++) {
          stamps.push(await new Promise(requestAnimationFrame));
          scrollTo({ top: max * (1 - Math.cos((i * Math.PI) / 90)) * 0.5, behavior: 'instant' });
        }
        const gaps = stamps
          .slice(1)
          .map((t, i) => t - stamps[i])
          .sort((a, b) => a - b);
        return {
          fps: 180000 / (stamps.at(-1) - stamps[0]),
          median: gaps[90],
          p95: gaps[171],
          over25: gaps.filter((t) => t > 25).length,
        };
      }),
    );
    await p.close();
  }
} finally {
  await b.close();
}
