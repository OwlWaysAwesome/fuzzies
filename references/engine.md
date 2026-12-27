# The engine

Read when changing how the actor looks or is built, when a page is slow, or when replacing the renderer.

| File | Job |
|---|---|
| `engine/field.js` | Draws soft bodies. WebGL2, with a flat 2D fallback |
| `engine/actor.js` | Moods, springs, face, body shape |
| `engine/stage.js` | Reads scroll, runs the beats, steps physics, sleeps, handles reduced motion |
| `scenes.js` | Your story |

## How soft bodies are drawn

Every blob adds a small hill to a half-resolution height map. Where the map rises above a threshold there is body. Two hills close together add up above the threshold between them, which is why things merge and pinch without any extra code. The slope of the map gives the lighting direction.

- `field.blob(x, y, rx, ry, rotation, weight, heat)`: at weight 1 it shows at exactly its own radius when alone. Weight under .5 only bulges what is already there. `heat` (0 to 1) shifts towards the accent colour. It is the only number carried per blob, so it is also how parts of one body get different colours. The flat fallback ignores it.
- `field.strand(path, heat)`: `path(t)` returns `[x, y, radius]`.
- Limit of 2400 blobs a frame. The checker reports any that were dropped.

## Materials

Set with `createField(canvas, { material })`, or pass your own GLSL string.

| Lit | Reads as |
|---|---|
| `liquid` | wet and glossy: ink, syrup, lacquer, oil |
| `clay` | matte and thumbed: dough, wax, plasticine |
| `jelly` | light travels through it: glass, soap, fruit |
| `fuzz` | short fur: moss, felt, peach, a small animal |

Graphic: `halftone`, `contour`, `ember`.

Most of the look is in the theme, so spend time there:

```js
base: { body: [1, .30, .17], rim: [1, .90, .80], accent: [1, .74, .20],   // the thing itself, its highlights, and what heat turns it into
        ground: [.30, .14, .46],            // the page colour, reflected in its lower edge. Without it the actor looks pasted on
        shadow: [.05, 0, .12, .50],         // tinted like the page, never plain black. Last number: strength
        glow: [.62, .26, .72, .55] },       // the pool of light behind it. A pose can dim it with `glow: 0`
```

Your own, starting from the same light:

```js
const felt = `vec4 shade(float f, vec2 g, float heat, vec2 px) {
  float a = edge(f);                              // 0 outside, 1 inside, smooth border
  vec3 n = dome(f, g);                            // which way the surface faces, rounded at the edge and flat deep inside
  float tone = dot(n, normalize(vec3(uLight - px, 420.))) * .5 + .5;
  vec3 c = mix(uBody, uRim, tone);
  return vec4(c, 1.) * a;                         // must be multiplied by alpha
}`;
```

What makes a surface look expensive, in order: a dark side that keeps its colour, one sharp highlight and one broad one, the page reflected near the edge, and unevenness small enough to miss. When a body fills the screen, fade noise and reflections by `inside(f)`, or it turns blotchy.

Available: `dome(f, g)` (surface direction), `inside(f)` (0 at the edge, 1 deep in), `vn(p)` (smooth noise, 0 to 1), `band(v, width, soft)` (a soft-edged window, for reflections), `grain(px)` (add it to stop banding), `uGround`, `T` (threshold), `height(f)` (0 to 1, how deep inside), `uBody uRim uAccent` (colours from `themes`, 0 to 1 each), `uLight` (follows the pointer), `uT` (time), `uK` (device pixels per CSS pixel), `px` (CSS pixels). `g` is steeper on small blobs, so use it for direction and not distance. For an outline of even width: `float d = (f - T) / max(fwidth(f), 1e-4) / uK;` is the distance inside the edge in CSS pixels, so `d < 3.` is a 3px line. A compile error appears in the console and drops to the flat renderer, so the checker fails on `renderer is flat`.

Ideas: hatching whose direction follows `g`, stitched outlines from `abs(f - T)`, risograph misregistration, brushed metal, frosted glass, woodcut lines, thermal bands.

`heat` moves `halftone` and `contour` too; `ember` ignores it. `ember` glows outside its edge and needs a dark page.

## Another body

`createActor({ body(field, actor, { x, y, rx, ry, lean, phase }) { ... } })` replaces the default round shape. Build it from blobs and strands: a loaf, a fish, a hand, a cloud, a row of peas. Pass `face: false` if it should have none, `face: (ctx, actor) => {...}` to draw your own, or an object to restyle the bundled one: `{ eyes: 'solid' | 'pupil', gap, size, mouth, tongue }` (`tongue` is a colour).

`wear(ctx, actor, { rx, ry, lean })` draws something it wears, with the origin at its centre. Lag it with `-actor.vx`, droop it with `actor.heat`, and minis wear it too. Anything drawn there shows over the close-up, so fade it out at large sizes. Leaves, ears, hats, price tags and handles all work this way.

## Another renderer

If the actor is not soft (paper, wire, cloth, a flock, a type specimen), write your own field. `stage.js` needs only this:

```js
// paper.js: a complete field for flat shapes. `kind: 'flat'` tells the checker WebGL was never wanted.
export function createPaper(canvas) {
  const c = canvas.getContext('2d'); let k = 1, w = 0, h = 0;
  const f = { canvas, kind: 'flat', count: 0, dropped: 0, look: { light: [0, 0] },   // look also receives the current theme's colours
    resize(W, H, dpr) { w = W; h = H; k = dpr; canvas.width = W * k; canvas.height = H * k; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; },
    begin() { f.count = 0; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); },
    shape(points, fill) { f.count++; c.fillStyle = fill; c.beginPath(); points.forEach((p) => c.lineTo(...p)); c.closePath(); c.fill(); },
    end() {}, fail() {}, onRestore() {} };
  return f;
}
// scenes.js: the default body draws blobs, so a new field always needs its own body
const actor = createActor({ face: false, channels: { fold: 0 }, body(field, a, { x, y, rx, ry }) {
  const f = a.get('fold') * rx; field.shape([[x - rx, y - ry], [x + rx - f, y - ry], [x + rx, y - ry + f], [x + rx, y + ry], [x - rx, y + ry]], '#e8c33c');
} });
```

Keep `count` above 0 while something is drawn, and keep `canvas` pointing at the live element, because the checker and the reduced-motion pictures read them. If you write a WebGL field, report `kind: 'gl'`, and `'flat'` when it falls back. `field.js` can then be deleted. For lines and flat shapes 2D is quick to write and looks sharp. Reach for Three.js only when you need real 3D models, and budget for its size.

## What the stage already does

- **Follows, then springs.** Scroll-driven travel is passed straight to the actor (94%), and springs add only the character. Driving everything through springs feels late and seasick.
- **Arrives on jumps.** A jump of more than about a screen (End key, deep link) settles in place with no wild flight.
- **Sleeps.** After about 3 seconds of no input, idle motion eases out and the loop stops. It wakes for a blink every few seconds and stops again. Any input wakes it.
- **Lowers resolution** when the median frame over a window is slow, only while the page is still. One slow frame never triggers it.
- **Recovers.** A lost GPU context rebuilds or goes flat; two failed frames go flat; five give the plain page.
- **Reduced motion.** No loop and no pinning: one finished picture per beat behind its text.
- **Ignores address-bar resizes** on phones.

## Speed

Cost follows the area the actor covers, not the number of blobs. A screen-filling actor is the expensive moment, so keep it short and its material simple. Avoid `backdrop-filter`, large CSS blurs and `mix-blend-mode` over the canvas: they force the browser to redraw everything beneath.

## Filming

Opening the page with `#film` stops the loop and exposes `__film(scrollTop, ms)`, `__state()` and `__beats`, so any moment can be reproduced exactly. That is how the checker works, and it is the quickest way to debug one frame.
