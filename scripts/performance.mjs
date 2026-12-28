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
    await p.locator('.sound').click();
    for (const mode of ['brush', 'scroll']) {
      console.log(
        width,
        mode,
        await p.evaluate(async (mode) => {
          const max = document.documentElement.scrollHeight - innerHeight;
          const stamps = [];
          let draws = 0;
          const proto = WebGL2RenderingContext.prototype;
          const draw = proto.drawArraysInstanced;
          proto.drawArraysInstanced = function (...args) {
            draws++;
            return draw.apply(this, args);
          };
          for (let i = 0; i <= 180; i++) {
            stamps.push(await new Promise(requestAnimationFrame));
            if (mode === 'brush') {
              const clientX = innerWidth * (0.5 + (innerWidth < 500 ? 0.19 : 0.095) * Math.sin(i * 0.106));
              const clientY = innerHeight * (innerWidth < 500 ? 0.57 : 0.662) + 21 * Math.sin(i * 0.145);
              document.body.dispatchEvent(
                new PointerEvent('pointermove', {
                  isPrimary: true,
                  clientX,
                  clientY,
                  pointerType: 'mouse',
                  bubbles: true,
                }),
              );
            } else scrollTo({ top: max * (1 - Math.cos((i * Math.PI) / 90)) * 0.5, behavior: 'instant' });
          }
          proto.drawArraysInstanced = draw;
          const gaps = stamps
            .slice(1)
            .map((t, i) => t - stamps[i])
            .sort((a, b) => a - b);
          return {
            fps: +(180000 / (stamps.at(-1) - stamps[0])).toFixed(2),
            median: +gaps[90].toFixed(1),
            p95: +gaps[171].toFixed(1),
            over25: gaps.filter((t) => t > 25).length,
            draws,
          };
        }, mode),
      );
    }
    await p.close();
  }
} finally {
  await b.close();
}
