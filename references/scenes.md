# Directing scenes

Read before writing `scenes.js`.

## A beat

```js
{
  id: 'gather', el: '#gather',   // the section it belongs to
  theme: 'night',                // optional: key into themes, also set as <html data-theme>. Or (s) => s.p > .6 ? 'day' : 'base'
  lead: .9,                      // optional: how many screens early the actor starts travelling here
  still: .5,                     // the progress used for the reduced-motion picture; false for no picture
  pose(s) { return { x, y, size, mood, heat, look: [x, y], set: { grip: .8 }, hang: { x, r }, glow: 1 } },   // where the actor should be
  paint(s) {},                   // limbs, props, moving DOM elements
  under(ctx, s) {},              // 2D drawing behind the actor. Needs <canvas id="under" class="layer" aria-hidden="true">
                                 // in the page and createStage({ under: $('#under') })
  ink(ctx, s) {},                // crisp 2D drawing above the actor, drawn on the face canvas
}
```

Only `pose` is required. If a section contains `.pin`, it stays on screen while its tall parent scrolls past: `.live .long { height: 300vh }` gives two screens' worth of progress. Give more height to a beat that matters more.

Leaving `size` out of a pose keeps the previous size, which makes it depend on where the visitor came from. Always return it.

## What `s` holds

| | |
|---|---|
| `s.p` | progress through the beat, 0 to 1 |
| `s.enter`, `s.leave` | 0 to 1 while the section arrives and departs |
| `s.shift` | how far the section is from its resting place, in px. Add it to `y` to make something ride with the page |
| `s.W`, `s.H`, `s.phone` | the stage |
| `s.t` | seconds of ambient time. It slows to a stop when the page is idle |
| `s.rect(q)` | an element's place on screen now: `x y w h cx cy`. It ignores your own transforms, so you can move the element freely |
| `s.all(q)` | elements inside this section |
| `s.css(el, prop, value)` | sets a style only if it changed |
| `s.actor`, `s.field` | the actor and the renderer |
| `s.reach(id, x, y, o)` | stretch a springy limb to a point. Options `k` (0 to 1, how far out), `root thin grip` (radii), `sag`, `heat` |
| `s.mini(id, o)` | a small copy with its own face and springs: `{ x, y, size, mood, look, heat }`. Joined by a thread while near |
| `s.flood(k, x, y)` | swell over the screen; at 1 every corner is covered |
| `s.pointer` | `x y at`, with `at` in `s.t` seconds |
| `s.el`, `s.raw` | the section; progress before clamping, so below 0 or above 1 off stage |
| `s.kept` | whatever the beat's optional `rest(s)` returned. It runs after each layout, for expensive measuring |
| `s.still` | true while drawing the reduced-motion picture: leave the DOM untouched |
| `s.keep()` | keep the loop awake this frame, for a move on the clock |

Your handlers can read `stage.t` for the same clock, `stage.pointer`, and call `stage.wake()`.

`pose`, `paint`, `under` and `ink` also run for neighbouring sections, with `p` held at 0 or 1. Make both ends look right. Sections further away do not run at all, so a prop shared by several scenes must be set in *every* one of them, or a jump from the last scene to the first brings the wrong prop along.

## Timing helpers

`ramp(v, a, b)` is the workhorse: 0 before `a`, 1 after `b`, eased between. `span` is the same without easing, `bump(t)` goes 0, 1, 0, `lerp(a, b, t)` mixes, `hash(i)` gives a fixed random number for item `i`.

`keys(s.p, [[0, 10], [.4, 10], [.5, 80], [1, 80]])` is a keyframe table: flat stretches are rests, steep ones are bursts. `const turn = turns(5, .05, .95)` gives five things overlapping turns that get quicker, and `turn(s.p, i)` is 0 to 1 for each.

Build a scene by giving each action a window of `s.p`:

```js
const reach = ramp(s.p, .10, .25), hold = ramp(s.p, .25, .35), pull = ramp(s.p, .35, .60);
```

- **Overlap** the windows. When one item lands the next is already leaving.
- **Leave rest.** Keep the first and last tenth of a pinned beat free, so it can be read.
- **Anticipate**: a small move the wrong way first. `x - 30 * bump(ramp(s.p, .05, .12))`.
- **Accelerate things being pulled** (`t ** 2`), and slow things being placed.
- **Shorten the windows** as a repeated action goes on.

## Recipes

**Sit on a word.** `const r = s.rect('h2'); return { x: r.x + r.w, y: r.y, size: 40 }`. To find one word, wrap it in a `<span>`.

**Reach, stick, wrench, swallow.** One mouthful has five parts, and skipping any of them makes it a slide transition:
```js
const reach = ramp(k, .08, .34), tug = bump(ramp(k, .36, .54)), pull = clamp((k - .52) / .36) ** 2.1;
for (const n of [-1, 1]) s.reach(`w${i}${n}`, edge, r.cy + n * r.h * .2, { k: reach });   // two limbs, never one
```
While `tug` runs, lean the actor back, stretch the word a little and use the mood `strain`. While `pull` runs, move, turn and shrink the word with `s.css`. On the swallow call `actor.poke(3.4)` and `actor.blink()`. The starter's `gather` beat is this in full. Limbs keep their id from frame to frame, carry weight, and draw themselves back in when a scene stops asking.

**Hang.** Return `hang: { x, r }` in the pose. The rope swings, and joins or leaves smoothly between beats.

**Split.** `s.mini(i, { x: lerp(s.actor.x, X, k), y: lerp(s.actor.y, Y, k) - bump(k) * 80, size, mood })`. They pinch off and flow home when no longer asked for. Four is plenty.

**Swallow the screen.** `s.flood(k)` with `k` from `s.p`, text lifted to z-index 6, and `theme` as a function so the page changes colour while it is hidden. Do not flood by raising `size`: the face grows with it.

**Close-up.** Raise `size` *and* flood behind it, so only the face is left. Zoom by multiplying, `size = small * (big / small) ** k`, or the last tenth does all the growing. Keep the headline off the eyes.

**Get fuller.** `size: base * (1 + .06 * eaten)`, with `eaten` counted from `s.p`.

**Go behind the text.** The canvases sit at 5. In an ordinary section give the text `position: relative; z-index: 6`. A `.pin` is its own stacking context, so there the 6 goes on the `.pin` itself and lifts everything in it.

**Hold something.** Draw the handle in `under` and the fingers will cover it. Anything carried from the page must hide the original in `paint` while it is carried.

**Answer a click with a move.** `picked = { i, at: stage.t }; stage.wake()`, then in `pose` use `const k = ramp(s.t - picked.at, 0, .6); if (k < 1) s.keep();`.

**React to a threshold.** Compare with what is on the page, not with a stored flag: `if (el.textContent !== next) { actor.poke(2); el.textContent = next; }`.

**Remember the visitor.** Things a person did (clicks, a chosen option) may be stored. Call `stage.wake()` after changing them.

**Startle, tickle, please.** `actor.flash('whoa', .5)` is a feeling that passes. `actor.splash(6)` throws droplets. `actor.poke(3)` squashes, `actor.poke(-5)` stretches. Use them on clicks and swallows, never every frame.

## Moods

A mood is one row of numbers: `w h sag wob speed shake eye lid tilt cheek mouth mw gape`. `lid` closes the eyes from above, `cheek` pushes them up into a smile, `gape` opens the mouth, `mw` is its width. `tilt` above 0 is cross, below 0 is sad.

Bundled: `calm curious glad thrilled hungry proud whoa strain heavy sleepy asleep grumpy shy sad`. Add your own through `createActor({ moods: { livid: { tilt: .5, gape: .8, shake: .7 } } })`; numbers you leave out come from `calm`. If the body needs other controls (fingers, folds, petals), add them with `channels: { grip: 0 }`, read them with `actor.get('grip')`, and set them per mood or per pose (`set: { grip: 1 }`). Springs blend between any two, so change mood as often as the story wants. Pose first, face second: `w`, `h` and `sag` say more than the mouth.

The stage adds blinking, a startle on a hard flick of the wheel, and touch: a mouse can grab the actor and stretch it, a tap pokes it and sends `actor:poke` to `window`. Give those pokes an answer in words.

## Phone

Decide it per beat: `s.phone ? {...} : {...}`. `s.phone` means a narrow screen held upright; the stylesheet's media query says the same, so change both together. A phone on its side gets the wide layout, so cap headline sizes in `vh` as well as `vw`. Usually text goes on top and the actor below or to one side, limbs reach vertically, and there are fewer props at once. Keep the actor clear of the bottom 90px, where browser bars live.

## Traps

- Two shots at the same size in a row look like one parked actor. Compare `size` between neighbouring beats.
- Minis and `wear` have height. Leave room above the actor for them, and keep them off headlines.
- A CSS `transition` on something moved by scroll makes it lag and jitter. Use one or the other.
- `overflow: hidden` on a parent of `.pin` kills the pinning. Use `overflow: clip`.
- `s.reach` and `s.mini` retract by themselves, but plain `field.strand` limbs stay until you retract them: multiply by `1 - ramp(s.leave, 0, .4)`.
- Elements hidden by the animation must be hidden from `paint`, not from the stylesheet, or they stay hidden when scripts are off.
- `.beat` carries the padding in the plain page and `.pin` in the live one. Padding both pushes text off the edge with reduced motion.
- The reduced-motion picture cannot move page elements. Choose a `still` moment where nothing is being carried, or the prop appears twice. Actors that run off-screen are cut at the section edge there.
- Between scenes the actor crosses the incoming headline. Give it a path round the text, or a smaller `lead`, and check the phone first.
- `body` runs before `paint` within a frame, so what `paint` changes on the actor shows one frame late. Prefer `set`.
- Give a fixed header a z-index above 6 and leave room for it at the top of each `.pin`.
- A toy that needs scripts gets the `hidden` attribute in the HTML, and `scenes.js` removes it. Then nobody meets a dead control.
- Forms: use real labels and a real `<form>`. If there is no address to send to, say so on submit and tell the user. Never fake a success message. Keep the actor off the fields.
- Focusable things must be visible when focused. Do not fade out a button people can tab to.
