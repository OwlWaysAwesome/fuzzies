// Optional single-file offline edition. The website itself needs no build step.
import { build } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
const read = (path) => readFileSync(path, 'utf8');
const types = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const uri = (file) => 'data:' + types[extname(file)] + ';base64,' + readFileSync(file).toString('base64');
const embed = (text) => text.replace(/media\/[\w./-]+\.(webp|woff2|svg|png)/g, uri);
const { outputFiles } = await build({
  entryPoints: ['scenes.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
});
const colors = Array.from({ length: 6 }, (_, i) => uri('media/color' + i + '.webp'));
const js = 'globalThis.embeddedCoats=' + JSON.stringify(colors) + ';\n' + outputFiles[0].text;
const licenses = ['DM-Sans', 'Fredoka']
  .map((name) => read('media/fonts/' + name + '-LICENSE.txt'))
  .join('\n');
const html = embed(read('index.html'))
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () => '<style>' + embed(read('style.css')) + '</style>',
  )
  .replace(
    /<script type="module" src="scenes.js"><\/script>/,
    () => '<script type="module">' + js + '</script>',
  )
  .replace(
    '</head>',
    () =>
      '<!-- Adapted from the provided Living Website engine under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n' +
      licenses +
      ' -->\n</head>',
  );
mkdirSync('dist', { recursive: true });
writeFileSync('dist/Fuzzies.html', html);
