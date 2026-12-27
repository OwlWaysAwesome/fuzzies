/* scenes.js: the only file that knows the story. Replace all of it. */
import { createField } from './engine/field.js';
import { createActor } from './engine/actor.js';
import { createStage, clamp, lerp, ramp, bump, keys, turns } from './engine/stage.js';

const $ = (q) => document.querySelector(q);
const field = createField($('#field'), { material: 'liquid' });
const actor = createActor({ size: 100, ink: '#fff1e4', pupil: '#25123a', face: { eyes: 'pupil', gap: .36, size: .185, tongue: '#ff9d7a' } });
const themes = { // body, rim and accent paint the actor; ground is the page colour it reflects; glow is light behind it (last number: strength)
  base: { body: [1, .30, .17], rim: [1, .90, .80], accent: [1, .74, .20], ground: [.30, .14, .46], shadow: [.05, 0, .12, .50], glow: [.62, .26, .72, .55] },
  day:  { body: [1, .33, .19], rim: [1, .95, .88], accent: [1, .78, .25], ground: [.55, .85, .84], shadow: [.10, .22, .32, .30], glow: [1, 1, 1, .55] },
};
const unit = (s) => s.phone ? Math.min(s.W * .19, s.H * .11) : Math.min(s.W * .078, s.H * .135);   // one actor-size, whatever the screen

const bite = turns(5, .03, .98, { overlap: .22, quicken: .86 });
/* One mouthful: aim, stretch, stick, wrench it loose, gulp. */
const mouthful = (k) => ({ reach: ramp(k, .08, .34), tug: bump(ramp(k, .36, .54)), pull: clamp((k - .52) / .36) ** 2.1 });
const sayings = (s) => s.all('.said li').map((el, i) => ({ el, r: s.rect(el), left: i % 2 === 0, k: bite(s.p, i), ...mouthful(bite(s.p, i)) }));

const beats = [
  { id: 'hero', el: '#hero', still: 0,
    pose(s) { // dangling into the page, looking about
      const u = unit(s), x = s.W * (s.phone ? .68 : .79), y = s.H * (s.phone ? .30 : .34) + s.shift * .35;
      return { x: x + Math.sin(s.t * .8) * 7, y, size: u * 1.25, mood: s.leave > .1 ? 'hungry' : 'curious', hang: { x: x + 30, r: u * .2 } };
    } },
  { id: 'gather', el: '#gather', still: .02,
    pose(s) { // swings from side to side, opposite whatever it eats next
      const u = unit(s), list = sayings(s); let i = list.findIndex((w) => w.k < .9); const done = i < 0; if (done) i = 4;
      const w = list[i], near = ramp(w.k, 0, .16), was = list[Math.max(0, i - 1)], side = (q) => s.W * (q.left ? .82 : .18);
      const lift = u * (s.phone ? .35 : .2), x = i ? lerp(side(was), side(w), near) : side(w), y = i ? lerp(was.r.cy, w.r.cy, near) - bump(near) * u * .9 : w.r.cy;
      const lean = (w.left ? 1 : -1) * w.tug * u * .55, eaten = list.filter((q) => q.k >= .9).length;
      return { x: x + lean, y: y - lift, size: u * (s.phone ? .74 : 1) * (1 + .085 * eaten), mood: done ? 'heavy' : w.pull > .25 ? 'thrilled' : w.tug > .2 ? 'strain' : w.reach > .3 ? 'hungry' : 'glad', look: [w.r.cx, w.r.cy], hang: s.p < .02 ? { x: s.W * .8, r: u * .16 * (1 - s.p / .02) } : null };
    },
    paint(s) {
      sayings(s).forEach(({ el, r, left, reach, tug, pull }, i) => {
        if (s.still) return; const A = s.actor, edge = left ? r.x + r.w : r.x, dir = left ? 1 : -1;
        const x = lerp(r.cx + dir * tug * 26, A.x, pull), y = lerp(r.cy, A.y + A.size * .25, pull) - bump(pull) * 46, z = lerp(1, .06, pull ** .8);
        s.css(el, 'transform', `translate(${(x - r.cx).toFixed(1)}px,${(y - r.cy).toFixed(1)}px) rotate(${(dir * (tug * .035 + bump(pull) * .22)).toFixed(4)}rad) scale(${(z * (1 + tug * .05)).toFixed(3)},${(z * (1 - tug * .07)).toFixed(3)})`);
        s.css(el, 'visibility', pull > .97 ? 'hidden' : 'visible');
        if (reach > 0 && pull < .97) for (const n of [-1, 1]) s.reach(`w${i}${n}`, x + dir * r.w * .46 * z, y + n * r.h * .2 * z, { k: reach, sag: 34 + n * 30, thin: 6, grip: 13 * (1 - pull * .5) });
        if (el.dataset.in !== String(pull > .97)) { if (pull > .97 && el.dataset.in === 'false') { A.poke(3.4); A.blink(.16); } el.dataset.in = pull > .97; }
      });
    } },
  { id: 'full', el: '#full', still: .5,
    pose(s) { // the full stop at the end of the biggest word on the page
      const r = s.rect('h2 span'), u = unit(s), size = u * (s.phone ? 1.15 : 1.5), burp = bump(ramp(s.p, .42, .56));
      const l = s.rect('.lead');
      return { x: s.phone ? s.W * .62 : r.x + r.w + size * 1.4, y: s.phone ? l.y + l.h + size * 1.15 : r.y + r.h * .80 - size * .55, size: size * (1 + burp * .12), mood: burp > .3 ? 'whoa' : 'heavy', look: s.t - s.pointer.at < 4 ? null : [r.x, r.y] };
    } },
  { id: 'sort', el: '#sort', still: .62,
    pose(s) { // hangs in the middle and comes apart
      const u = unit(s), x = s.W * (s.phone ? .88 : .80), y = s.H * (s.phone ? .33 : .30), k = ramp(s.p, .10, .5);
      return { x, y, size: u * lerp(1.45, .95, k) * (s.phone ? .72 : 1), mood: s.p > .10 && s.p < .5 ? 'strain' : 'proud', hang: { x: x - 20, r: u * .22 }, look: s.p < .55 ? [s.W * .4, s.H] : null };
    },
    paint(s) {
      const u = unit(s), moods = ['proud', 'glad', 'sleepy'], home = s.leave < .25;
      s.all('.piles li').forEach((el, i) => {
        const r = s.rect(el), go = ramp(s.p, .12 + i * .10, .40 + i * .10), size = u * (s.phone ? .30 : .46), drop = i === 2 ? ramp(s.p, .74, .92) : 0; // the last one lets go
        const X = s.phone ? r.x + r.w - size * 1.6 : r.x + size * 1.15, Y = r.y - size * .72;
        if (!s.still) { s.css(el, 'opacity', ramp(s.p, .30 + i * .10, .42 + i * .10).toFixed(3)); s.css(el, 'transform', `translateY(${(26 * (1 - ramp(s.p, .30 + i * .10, .44 + i * .10))).toFixed(1)}px)`); }
        if (go > 0 && home && drop < .98) s.mini(i, { x: lerp(s.actor.x, X, go), y: lerp(s.actor.y, Y, go) - bump(go) * u * .9 + drop ** 2 * s.H * .9, size, mood: go < .9 ? 'whoa' : drop > .02 ? 'whoa' : moods[i], look: go < .9 ? [X, Y] : null });
      });
    } },
  { id: 'ask', el: '#ask', still: .5,
    pose(s) { const u = unit(s); return { x: s.W * (s.phone ? .74 : .76), y: s.H * (s.phone ? .66 : .34) + s.shift, size: u * (s.phone ? 1.15 : 1.7), mood: asked.mood, look: s.t - s.pointer.at < 4 ? null : [s.W * .2, s.H * .5] }; } },
  { id: 'quiet', el: '#quiet', still: .6, theme: (s) => s.p > .6 ? 'day' : 'base',
    pose(s) { // swells until it is the page, dozes off, then drains into the corner. By then the page has turned to day
      const u = unit(s), k = swell(s), x = s.W * (s.phone ? .62 : .74), y = s.H * (s.phone ? .72 : .66);
      return { x, y, size: lerp(u * 1.5, s.phone ? s.W * .27 : s.H * .27, k), mood: s.p < .02 ? 'proud' : k < .9 && s.p < .5 ? 'whoa' : s.p < .5 ? 'sleepy' : s.p < .84 ? 'asleep' : 'curious', glow: 1 - k, look: s.p > .3 && s.p < .8 ? [x - 60, y + 200] : null };
    },
    paint(s) {
      const k = swell(s); s.flood(k); if (s.still) return;
      const a = ramp(s.p, .34, .44) * (1 - ramp(s.p, .76, .81)); for (const [i, el] of s.all('h2,.lead').entries()) { s.css(el, 'opacity', a.toFixed(3)); s.css(el, 'transform', `translateY(${((1 - ramp(s.p, .32 + i * .04, .46 + i * .04)) * 60).toFixed(1)}px)`); }
    } },
  { id: 'close', el: '#close', theme: 'day', still: .5,
    pose(s) { // lands on the button
      const b = s.rect('.button'), u = unit(s), size = u * (s.phone ? .95 : 1.35);
      return { x: s.phone ? b.x + b.w * .62 : s.W * .82, y: s.phone ? b.y - size * .72 : s.H * .74 + s.shift, size, mood: 'glad', look: s.t - s.pointer.at < 4 ? null : [b.cx, b.cy] };
    } },
];
const swell = (s) => ramp(s.p, 0, .28) * (1 - ramp(s.p, .82, .99));
const asked = { mood: 'curious' };                                  // something the visitor did, so it may be remembered

{ const h = $('#full h2'); h.innerHTML = `<span>${h.textContent}</span>`; }
const stage = createStage({ field, actor, beats, themes, face: $('#face') });

document.querySelectorAll('.asks button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.asks button').forEach((o) => o.setAttribute('aria-pressed', o === b)); asked.mood = 'glad';
  const word = document.createElement('span'); word.textContent = b.dataset.say; $('.answer').replaceChildren(word); actor.flash('thrilled', .8); actor.poke(-5); actor.splash(7, 460); stage.wake();
}));
const ouch = ['Ow. Noted.', 'Twice. Also noted.', 'It has filed that under “Let go”.', 'It’s starting to like this.', 'Fine. You’re friends now.']; let pokes = 0;
addEventListener('actor:poke', () => { $('#ouch').textContent = ouch[Math.min(pokes++, ouch.length - 1)]; actor.flash(pokes > 3 ? 'thrilled' : 'whoa', .5); });
