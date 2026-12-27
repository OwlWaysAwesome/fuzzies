/* stage.js: the director. Reads scroll, asks each beat where the actor belongs, steps physics, paints, and sleeps.
   Rule that keeps it honest: pose(s) is a pure function of scroll, so the story scrubs backwards for free.
   Only the actor's springs and the clock carry state. */
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (v, a, b) => clamp((v - a) / (b - a));                 // where v sits inside [a, b], 0..1
export const ease = (t) => t * t * (3 - 2 * t);
export const ramp = (v, a, b) => ease(span(v, a, b));                      // the workhorse: an eased window of progress
export const bump = (t) => Math.sin(clamp(t) * Math.PI);                   // 0 -> 1 -> 0
export const hash = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
/* A keyframe table over progress: keys(s.p, [[0, 10], [.4, 80], [1, 20]]). Flat stretches are rests; steep ones are bursts. */
export const keys = (p, table) => { let i = 0; while (i < table.length - 2 && p > table[i + 1][0]) i++; const [a, x] = table[i], [b, y] = table[i + 1]; return lerp(x, y, ramp(p, a, b)); };
/* Turns for n things, each a little quicker than the last, overlapping: const turn = turns(6, .1, .9); turn(s.p, i) is 0..1 */
export const turns = (n, from = 0, to = 1, { overlap = .35, quicken = .88 } = {}) => { const w = Array.from({ length: n }, (_, i) => quicken ** i), at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + w[i - 1] * (1 - overlap)); const end = at[n - 1] + w[n - 1], k = (to - from) / end; return (p, i) => span(p, from + at[i] * k, from + (at[i] + w[i]) * k); };

export function createStage({ field, actor, beats, themes = {}, face, under, phone = '(max-width: 860px) and (max-aspect-ratio: 1/1)' }) {
  const root = document.documentElement, $ = (q, e = document) => e.querySelector(q), film = location.hash === '#film';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia(phone), ink = face && face.getContext('2d'), low = under && under.getContext('2d');
  const list = beats.map((b) => ({ ...b, el: $(b.el) })), styles = new WeakMap(), pointer = { x: 0, y: 0, at: -99 };
  let W = 0, H = 0, raf = 0, last = 0, stirred = 0, t = 0, live = 1, busy = false, scroll = 0, owner = -1, from = null, started = false, dead = false, strikes = 0, flown = 0, nap = 0;
  let quality = 1, gaps = [], theme = null, mix = null;

  /* Write a style only when it changed: scroll handlers that rewrite equal values still cost style work. */
  function css(el, prop, value) { let s = styles.get(el); if (!s) styles.set(el, s = {}); if (s[prop] !== value) { s[prop] = value; el.style.setProperty(prop, value); } }
  const dpr = () => Math.max(.75, Math.min(devicePixelRatio || 1, small.matches ? 2.5 : 2) * quality);

  /* The only place that reads layout. Everything per-frame works from these numbers. */
  function measure() {
    W = root.clientWidth; H = small.matches && live ? Math.max(innerHeight, probe.offsetHeight) : innerHeight; if (W < 40 || H < 40) return false;
    for (const b of list) {
      const r = b.el.getBoundingClientRect(); b.top = r.top + scrollY; b.height = r.height; b.rects = new Map();
      b.origin = $('.pin', b.el) || b.el; const o = b.origin.getBoundingClientRect(); b.ox = o.left; b.oy = o.top;
      if (b.rest) b.kept = b.rest(sceneFor(b, 0));
    }
    field.resize(W, H, dpr()); for (const [c, g] of [[face, ink], [under, low]]) if (c) { const d = dpr(); c.width = W * d; c.height = H * d; c.style.width = W + 'px'; c.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0); }
    return true;
  }
  const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;top:0;left:0;height:100lvh;visibility:hidden;pointer-events:none'; document.body.append(probe);

  function sceneFor(b, y) {
    const pinned = b.origin !== b.el, travel = Math.max(1, b.height - H), raw = (y - b.top) / (pinned ? travel : Math.max(H, b.height));
    const shift = pinned ? (raw < 0 ? b.top - y : raw > 1 ? b.top + travel - y : 0) : b.top - y;
    return {
      p: clamp(raw), raw, W, H, t, phone: small.matches, actor, field, pointer, kept: b.kept, css, el: b.el, shift,
      /* 0 before the section arrives, 1 once it fills the screen; and the same for leaving */
      enter: span(y, b.top - H, b.top), leave: span(y, b.top + b.height - H, b.top + b.height),
      /* Where an element is on screen now. Measured once, then moved by arithmetic: never forces layout. */
      rect(q) {
        const e = typeof q === 'string' ? $(q, b.el) : q; let r = b.rects.get(e);
        if (!r) { const was = e.style.transform, tr = e.style.transition; e.style.transition = 'none'; e.style.transform = 'none'; const g = e.getBoundingClientRect(), o = b.origin.getBoundingClientRect(); e.style.transform = was; void e.offsetWidth; e.style.transition = tr; b.rects.set(e, r = { x: g.left - o.left, y: g.top - o.top, w: g.width, h: g.height }); }
        const x = r.x + b.ox, top = r.y + shift; return { x, y: top, w: r.w, h: r.h, cx: x + r.w / 2, cy: top + r.h / 2 };
      },
      all: (q) => [...b.el.querySelectorAll(q)], keep() { busy = true; },   // call while a clock-driven move is unfinished
      reach: (id, x, y, o) => actor.reach(field, b.id + id, x, y, o), mini: (id, o) => actor.mini(field, b.id + id, o), flood: (k, x, y) => actor.flood(field, k, W, H, x, y),
    };
  }
  const near = (b, y) => y > b.top - H * 1.15 && y < b.top + b.height + H * .15;

  /* Blend the outgoing beat's pose into the incoming one while the new section slides up the screen. */
  function direct(y) {
    let i = 0; while (i < list.length - 1 && y >= list[i + 1].top - H * .5) i++;
    const full = (k) => ({ x: W / 2, y: H / 2, size: actor.want, mood: 'calm', heat: 0, look: null, ...list[k].pose(sceneFor(list[k], y)) });
    let j = 0; while (j < list.length - 1 && y >= list[j + 1].top - H) j++;
    const B = full(j), k = j ? ramp(y, list[j].top - H * (list[j].lead ?? .9), list[j].top - H * .08) : 1, A = k < 1 ? full(j - 1) : B;
    actor.tx = lerp(A.x, B.x, k); actor.ty = lerp(A.y, B.y, k); actor.want = lerp(A.size, B.size, k); actor.wantHeat = lerp(A.heat, B.heat, k);
    actor.set = {}; for (const c of new Set([...Object.keys(A.set || {}), ...Object.keys(B.set || {})])) actor.set[c] = lerp(A.set?.[c] ?? actor.value(A.mood, c), B.set?.[c] ?? actor.value(B.mood, c), k);
    const hk = lerp(A.hang ? 1 : 0, B.hang ? 1 : 0, k), ha = A.hang || B.hang, hb = B.hang || A.hang; actor.hang = hk > .02 ? { x: lerp(ha.x, hb.x, k), y: lerp(ha.y ?? -40, hb.y ?? -40, k), r: ha.r && hb.r ? lerp(ha.r, hb.r, k) : undefined, k: hk } : null;
    shine = lerp(A.glow ?? 1, B.glow ?? 1, k);
    const lead = k > .5 ? B : A; actor.mood = lead.mood;
    if (lead.look) actor.watch(...lead.look); else if (t - pointer.at < 4) actor.watch(pointer.x, pointer.y); else actor.look = [0, 0];
    return i;
  }
  /* theme: 'night', or a function of s to turn the page while something hides it: (s) => s.p > .6 ? 'day' : 'base' */
  const themeOf = (b, s) => (typeof b.theme === 'function' ? b.theme(s) : b.theme) || 'base';
  /* A pool of light behind the actor. Drawn once with fine noise, then only moved, so it never bands and costs nothing. */
  const glow = document.createElement('canvas'); let shine = 1, tint = ''; glow.width = glow.height = 480; glow.className = 'glow'; glow.setAttribute('aria-hidden', 'true'); document.body.prepend(glow);
  function light(k = 1) {
    const c = mix && [...theme.glow.slice(0, 3), mix.glow[3]]; if (!c || !(c[3] * k > .004)) return css(glow, 'opacity', '0'); const name = c.slice(0, 3).map((v) => Math.round(v * 255)).join();
    if (name !== tint) { tint = name; const g = glow.getContext('2d'), im = g.createImageData(480, 480), [R, G, B] = name.split(','); for (let i = 0, n = 0; i < 230400; i++, n += 4) { const u = ((i % 480) - 240) / 240, v = (Math.floor(i / 480) - 240) / 240, f = Math.max(0, 1 - Math.hypot(u, v)); im.data[n] = R; im.data[n + 1] = G; im.data[n + 2] = B; im.data[n + 3] = 255 * f * f * (3 - 2 * f) + (hash(i) - .5) * 3 * (f > 0); } g.putImageData(im, 0, 0); }
    const w = Math.max(W, H) * .62 + actor.size * 3; css(glow, 'opacity', (c[3] * k).toFixed(3)); css(glow, 'transform', `translate(${(actor.x - 240).toFixed(1)}px,${(actor.y - 240).toFixed(1)}px) scale(${(w / 480).toFixed(3)})`);
  }
  for (const k in themes) themes[k] = { ground: [.5, .5, .5], shadow: [0, 0, 0, .28], glow: [1, 1, 1, 0], ...themes[k] };
  function paint(dt, y, snap) {
    const key = themeOf(list[owner], sceneFor(list[owner], y)), want = themes[key];
    if (want) { theme = want; if (root.dataset.theme !== key) root.dataset.theme = key; }
    if (theme) { mix ||= structuredClone(theme); const k = snap ? 1 : Math.min(1, dt * 7); for (const c in theme) theme[c].forEach((v, n) => { mix[c][n] += (v - mix[c][n]) * k; if (Math.abs(v - mix[c][n]) > .004) busy = true; }); Object.assign(field.look, mix); }
    const seen = t - pointer.at < 6, lx = seen ? pointer.x : W * .28, ly = Math.min(seen ? pointer.y : 0, H * .5) - 240, L = field.look.light, k = snap ? 1 : Math.min(1, dt * 5);
    L[0] += (lx - L[0]) * k; L[1] += (ly - L[1]) * k;
    light(shine); field.begin(); actor.open(dt); actor.draw(field);
    for (const b of list) if (near(b, y)) { const s = sceneFor(b, y); b.paint && b.paint(s); }
    actor.close(field);
    if (low) { low.clearRect(0, 0, W, H); for (const b of list) if (b.under && near(b, y)) b.under(low, sceneFor(b, y)); }
    field.end(t); if (ink) { ink.clearRect(0, 0, W, H); actor.drawFace(ink); for (const b of list) if (b.ink && near(b, y)) b.ink(ink, sceneFor(b, y)); }
  }

  function frame(now) {
    raf = 0; if (dead) return;
    try {
      if (actor.heal()) from = null;
      const y = scrollY, idle = (now - stirred) / 1000, gap = now - last, dt = clamp(gap / 1000, .001, .045); last = now;
      if (y !== scroll) stirred = now; const jump = Math.abs(y - scroll) > H * 1.1 || !actor.placed;
      live = film || idle < 2.2 || busy ? 1 : clamp(1 - (idle - 2.2) / 1.1); t += dt * live; busy = false; // idle life fades out, it never freezes mid-breath
      if (!film) tune(gap, y !== scroll);
      const px = actor.tx, py = actor.ty; owner = direct(y);
      if (jump) { actor.settle(); direct(y); actor.settle(); }                     // End key, deep link, restore: arrive, do not fly
      else if (from !== null) {                                                    // follow scroll-driven targets directly; springs only add character
        const cap = Math.max(Math.abs(y - scroll) * 1.7, H * dt * 1.4); actor.x += clamp((actor.tx - px) * .94, -cap, cap); actor.y += clamp((actor.ty - py) * .94, -cap, cap);
      }
      const pace = Math.abs(y - scroll) / dt; if (!jump && pace > H * 7 && (flown += dt) > .12 && actor.flashFor <= 0) actor.flash('whoa', .45); else if (pace < H * 3) flown = 0; // startled by a hard flick
      scroll = y; from = y; const n = dt > .012 ? 2 : 1; for (let k = 0; k < n; k++) actor.step(dt / n, live);
      paint(dt, y, jump); window.__alive = true; strikes = 0;
      if (!film && (live > 0 || busy || !actor.calm())) raf = requestAnimationFrame(frame); else if (!film) { clearTimeout(nap); nap = setTimeout(() => { if (!raf && !dead && !document.hidden) { actor.blink(); last = performance.now() - 16; raf = requestAnimationFrame(frame); } }, 3500 + 4500 * hash(t + now)); } // asleep, but it still blinks now and then
    } catch (e) { console.error(e); actor.placed = false; if (++strikes === 2) field.fail(); if (strikes < 5) raf = requestAnimationFrame(frame); else { dead = true; root.classList.remove('live'); root.classList.add('bare'); } }
  }
  /* Judge by the median gap over a window, so one slow frame never lowers the resolution. */
  function tune(gap, moving) {
    if (gap > 120 || t < 2) { gaps.length = 0; return; } gaps.push(gap); if (gaps.length < 90) return;
    const m = gaps.sort((a, b) => a - b)[45]; gaps = []; if (m > 21 && quality > .5 && !moving) { quality *= .8; field.resize(W, H, dpr()); }
  }
  function wake() { if (!started || dead || film) return; stirred = performance.now(); if (!raf) { last = stirred - 16; raf = requestAnimationFrame(frame); } }

  /* Reduced motion: no loop and no pinning. One finished picture per beat, laid behind its section. */
  function still() {
    root.classList.add('still'); root.classList.remove('live'); document.querySelectorAll('canvas.pose').forEach((c) => c.remove()); live = 0; if (!measure()) return;
    for (const b of list) {
      if (b.still === false) continue; const h = Math.min(H, b.height), d = dpr(), c = document.createElement('canvas'), at = b.still ?? .5; c.className = 'pose'; c.setAttribute('aria-hidden', 'true'); c.width = W * d; c.height = h * d;
      const keepOrigin = b.origin; b.origin = b.el; b.rects = new Map(); { const o = b.el.getBoundingClientRect(); b.ox = o.left; b.oy = o.top; } if (b.rest) b.kept = b.rest(sceneFor(b, b.top));
      const s = { ...sceneFor(b, b.top), p: at, raw: at, enter: 1, leave: 0, still: true }, P = { x: W / 2, y: h / 2, size: actor.want, mood: 'calm', heat: 0, look: null, ...b.pose(s) };
      actor.tx = P.x; actor.ty = P.y; actor.want = P.size; actor.mood = P.mood; actor.set = P.set || {}; actor.wantHeat = P.heat; actor.settle(); P.look ? actor.watch(...P.look) : (actor.look = [0, 0]); actor.settle();
      if (themes[themeOf(b, s)]) Object.assign(field.look, structuredClone(themes[themeOf(b, s)])); field.look.light = [W * .28, -240];
      actor.hang = P.hang ? { y: -40, ...P.hang, k: 1 } : null; field.begin(); actor.open(.016); actor.draw(field); b.paint && b.paint(s); field.end(1); const g = c.getContext('2d'), G = themes[themeOf(b, s)]?.glow;
      if (G && G[3] * (P.glow ?? 1) > .004) { const rad = (Math.max(W, H) * .31 + P.size * 1.5) * d, q = g.createRadialGradient(P.x * d, P.y * d, 0, P.x * d, P.y * d, rad), col = G.slice(0, 3).map((v) => Math.round(v * 255)).join(); for (let n = 0; n <= 8; n++) { const f = 1 - n / 8; q.addColorStop(n / 8, `rgba(${col},${(f * f * (3 - 2 * f) * G[3] * (P.glow ?? 1)).toFixed(3)})`); } g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); } if (b.under) { g.setTransform(d, 0, 0, d, 0, 0); b.under(g, s); g.setTransform(1, 0, 0, 1, 0, 0); } g.drawImage(field.canvas, 0, 0); g.setTransform(d, 0, 0, d, 0, 0); actor.drawFace(g); b.ink && b.ink(g, s); actor.settle();
      b.el.prepend(c); b.origin = keepOrigin; if (b.theme) b.el.dataset.theme = themeOf(b, s);
    }
    field.begin(); field.end(0); window.__alive = true;
  }
  function start() {
    if (reduced.matches) { started = false; cancelAnimationFrame(raf); raf = 0; return still(); }
    root.classList.remove('still', 'bare'); root.classList.add('live'); document.querySelectorAll('canvas.pose').forEach((c) => c.remove()); list.forEach((b) => b.theme && delete b.el.dataset.theme);
    if (!measure()) return void setTimeout(start, 250); started = true; scroll = scrollY; root.classList.add('ready');
    if (film) { let clock = performance.now(); last = clock; window.__film = (top, ms = 16.7) => { scrollTo({ top, behavior: 'instant' }); frame(clock += ms); }; window.__state = () => ({ beat: list[owner]?.id, blobs: field.count, dropped: field.dropped, kind: field.kind, mood: actor.mood, awake: busy, x: Math.round(actor.x), y: Math.round(actor.y), size: Math.round(actor.size), now: actor.now.map((v) => +v.toFixed(2)), W, H }); window.__beats = list.map((b) => ({ id: b.id, top: b.top, height: b.height })); window.__film(scrollY); }
    else wake();
  }
  for (const e of ['scroll', 'pointerdown', 'keydown', 'focusin', 'click']) addEventListener(e, wake, { passive: true });
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = t; wake(); }, { passive: true });
  /* Touch. A mouse can grab the actor and stretch it; a tap pokes it. Real controls always win. Listen for 'actor:poke' on window. */
  const over = (e) => started && !dead && Math.hypot(e.clientX - actor.x, e.clientY - actor.y) < actor.size * 1.12 && !e.target.closest?.('a,button,input,textarea,select,label,summary');
  let down = null; const release = () => { if (actor.held) { actor.held = null; const far = Math.hypot(actor.pullx, actor.pully); if (far > actor.size * .6) { actor.splash(Math.min(9, Math.round(far / 26)), 380, actor.x + actor.pullx, actor.y + actor.pully); actor.flash('thrilled', .9); } } down = null; root.classList.remove('holding'); wake(); };
  addEventListener('pointerdown', (e) => { if (!over(e) || e.button) return; down = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') { actor.held = down; root.classList.add('holding'); } });
  addEventListener('mousedown', (e) => { if (down) e.preventDefault(); });  // no text selection while holding it
  addEventListener('pointermove', (e) => { if (actor.held) actor.held = [e.clientX, e.clientY]; else if (e.pointerType === 'mouse') root.classList.toggle('grabbable', !!over(e)); }, { passive: true });
  addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) { actor.poke(5); actor.blink(.18); actor.splash(3, 300); dispatchEvent(new CustomEvent('actor:poke')); } release(); }); for (const e of ['pointercancel', 'blur']) addEventListener(e, release);
  let size = ''; addEventListener('resize', () => { const k = root.clientWidth + 'x' + (small.matches ? probe.offsetHeight : innerHeight); if (k === size) return; size = k; if (reduced.matches) still(); else if (measure()) wake(); }); // a phone's address bar must not re-lay the page
  addEventListener('pageshow', (e) => { if (e.persisted) { actor.placed = false; start(); } });
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden) wake(); });
  reduced.addEventListener('change', start); field.onRestore = wake;
  (document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]) : Promise.resolve()).then(start);
  document.fonts?.ready.then(() => started && measure() && wake());
  return { wake, measure, css, pointer, get t() { return t; } };
}
