/* actor.js: the protagonist. Scenes say where it wants to be and how it feels; springs decide how it gets there.
   A mood is only a row of numbers, so every mood can blend into every other one and there are no clips to cut between. */
const CHANNELS = ['w', 'h', 'sag', 'wob', 'speed', 'shake', 'eye', 'lid', 'tilt', 'cheek', 'mouth', 'mw', 'gape'];
export const MOODS = {
  // tilt: above 0 the brows come down in the middle (cross, determined); below 0 they lift (sad, shy)
  //          w    h    sag  wob   spd  shk  eye  lid  tilt cheek mouth mw   gape
  calm:     [1.00, 1.00, .10, .030, 1.0, 0,  1.00, .10, 0,    .06, .35, .8,  0],
  curious:  [ .93, 1.08, .06, .040, 1.4, 0,  1.14, 0,   -.10, 0,   .10, .45, .10],
  glad:     [1.07,  .97, .08, .045, 1.8, 0,  1.05, 0,   -.06, .62, .95, 1.1, 0],
  thrilled: [1.02, 1.05, .04, .060, 2.6, .2, 1.18, 0,   -.08, .40, .90, 1.2, .75],
  hungry:   [1.00, 1.06, .06, .050, 2.0, 0,  1.20, 0,   0,    0,   .30, 1.0, .85],
  proud:    [ .97, 1.12, .02, .025, .9,  0,  1.00, .20, .06,  .30, .70, .9,  0],
  whoa:     [ .88, 1.18, 0,   .070, 3.0, .5, 1.36, 0,   -.14, 0,   -.10, .4, .55],
  strain:   [ .90, 1.12, .02, .060, 2.8, .6, .92,  .30, .34,  .30, -.35, .9, 0],
  heavy:    [1.30,  .83, .30, .020, .6,  0,  1.00, .34, 0,    .20, .55, .9,  0],
  sleepy:   [1.16,  .88, .24, .016, .5,  0,  .95,  .62, -.05, .08, .15, .6,  0],
  asleep:   [1.34,  .72, .34, .012, .4,  0,  .90,  1.0, 0,    0,   .25, .5,  .12],
  grumpy:   [1.10,  .92, .16, .020, .8,  0,  .95,  .40, .40,  .10, -.60, .8, 0],
  shy:      [ .92,  .94, .14, .025, .9,  0,  .92,  .22, -.24, .22, .25, .4,  0],
  sad:      [1.06,  .92, .28, .016, .5,  0,  1.05, .26, -.34, .05, -.55, .6, 0],
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
/* One damped spring step on o[p] with speed o['v'+p]. */
const pull = (o, p, to, k, c, dt) => { const v = 'v' + p; o[v] += ((to - o[p]) * k - o[v] * c) * dt; o[p] += o[v] * dt; };

/* face: true, false, a function (ctx, actor), or { eyes: 'solid' | 'pupil', gap, size, mouth, tongue } */
export function createActor({ size = 90, moods = {}, face = true, ink = '#f4f1ea', line = ink, pupil = '#14101a', seed = 1, body = null, wear = null, channels = {} } = {}) {
  const opts = { size, moods, face, ink, line, pupil, body, wear, channels }, style = { eyes: 'solid', gap: .34, size: .17, mouth: true, tongue: null, ...(typeof face === 'object' ? face : {}) };
  /* channels: { grip: 0 } adds your own springy numbers, with their resting values. Moods may be full rows or { grip: 1 }. */
  const names = [...CHANNELS, ...Object.keys(channels)], table = { ...MOODS, ...moods };
  const pick = (m, k, i) => { const r = table[m]; return r && (Array.isArray(r) ? r[i] : r[k]); };
  const value = (m, k) => { const i = names.indexOf(k); return pick(m, k, i) ?? pick('calm', k, i) ?? MOODS.calm[i] ?? channels[k]; };
  const limbs = new Map(), minis = new Map(); let phase = seed * 1.7, tick = 0, step = 1 / 60, snap = false, rnd = seed * 7919;
  const random = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  let a = null; const row = (m) => names.map((k) => a?.set[k] ?? value(m, k));
  a = {
    names, value, set: {}, mood: 'calm', x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, size, vs: 0, want: size, heat: 0, wantHeat: 0,
    look: [0, 0], lx: 0, ly: 0, now: [...row('calm')], vel: names.map(() => 0), press: 0, vp: 0, wink: 0, placed: false,
    pullx: 0, vpullx: 0, pully: 0, vpully: 0, held: null, hang: null, rope: { x: 0, y: 0, vx: 0, vy: 0, on: false }, drops: [], flashed: null, flashFor: 0, blinkIn: 3.6, limbs, minis,
    get(k) { return a.now[names.indexOf(k)]; },
    /* aim at a point in viewport pixels */
    watch(x, y, k = 1) { const dx = x - a.x, dy = y - a.y, d = Math.max(1, Math.hypot(dx, dy)), m = Math.min(1, d / 160) * clamp(k, 0, 1.5); a.look = [dx / d * m, dy / d * m]; },
    poke(f = 3) { a.vp += f; },
    blink(t = .13) { a.wink = Math.max(a.wink, t); },
    /* a feeling that passes: startled, tickled, pleased */
    flash(mood, seconds = .7) { a.flashed = mood; a.flashFor = seconds; },
    /* throw off droplets that fall and are gone */
    splash(n = 6, power = 420, x = a.x, y = a.y) { for (let i = 0; i < n; i++) { const t = -Math.PI * (.12 + .76 * random()), v = power * (.5 + .8 * random()); a.drops.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, r: a.size * (.05 + .08 * random()) }); } },
    step(dt, live = 1) {
      a.flashFor = Math.max(0, a.flashFor - dt); const m = a.flashFor > 0 ? a.flashed : a.mood; phase += dt * live * a.get('speed'); a.wink = Math.max(0, a.wink - dt);
      a.blinkIn -= dt * live; if (a.blinkIn < 0) { a.blink(); a.blinkIn = random() < .18 ? .22 : 2 + random() * 3.5; }
      for (let i = 0; i < names.length; i++) { const target = a.set[names[i]] ?? pick(m, names[i], i) ?? pick('calm', names[i], i) ?? MOODS.calm[i] ?? channels[names[i]]; a.vel[i] += ((target - a.now[i]) * 190 - a.vel[i] * 17) * dt; a.now[i] += a.vel[i] * dt; }
      if (!a.placed) { a.x = a.tx; a.y = a.ty; a.size = a.want; a.placed = true; }
      pull(a, 'x', a.tx, 190, 18, dt); pull(a, 'y', a.ty, 190, 18, dt);
      a.vs += ((a.want - a.size) * 180 - a.vs * 15) * dt; a.size = Math.max(0, a.size + a.vs * dt);
      a.vp += (-260 * a.press - 9 * a.vp) * dt; a.press = clamp(a.press + a.vp * dt, -.5, .5);
      let gx = 0, gy = 0; if (a.held) { const dx = a.held[0] - a.x, dy = a.held[1] - a.y, d = Math.hypot(dx, dy) || 1, m = a.size * 2.6 * (1 - Math.exp(-d / (a.size * 2.6))); gx = dx / d * m; gy = dy / d * m; }
      pull(a, 'pullx', gx, a.held ? 420 : 260, a.held ? 34 : 11, dt); pull(a, 'pully', gy, a.held ? 420 : 260, a.held ? 34 : 11, dt);
      const k = 1 - Math.exp(-(a.gazeRate || 8.5) * dt); a.lx += (a.look[0] - a.lx) * k; a.ly += (a.look[1] - a.ly) * k; a.heat += (a.wantHeat - a.heat) * (1 - Math.exp(-4 * dt));
      for (const d of a.drops) { d.vy += 1700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } if (a.drops.length) a.drops = a.drops.filter((d) => d.y < a.y + 1400);
    },
    /* no motion left: the loop may stop */
    calm() {
      return a.wink <= 0 && a.flashFor <= 0 && !a.held && !a.drops.length && Math.abs(a.vx) + Math.abs(a.vy) + Math.abs(a.vs) < 1.5 && Math.abs(a.vp) + 9 * Math.abs(a.press) < .06
        && Math.abs(a.vpullx) + Math.abs(a.vpully) + Math.abs(a.pullx) + Math.abs(a.pully) < 1.5 && a.vel.every((v) => Math.abs(v) < .03) && Math.abs(a.look[0] - a.lx) + Math.abs(a.look[1] - a.ly) < .02
        && [...limbs.values()].every((l) => !l.going && Math.abs(l.vmx) + Math.abs(l.vmy) + Math.abs(l.vx) + Math.abs(l.vy) < 3) && [...minis.values()].every((m) => !m.going && m.who.calm()) && Math.abs(a.rope.vx) + Math.abs(a.rope.vy) < 3;
    },
    /* jump to the target pose with no travel (deep links, End key, reduced motion) */
    settle() {
      a.flashFor = 0; a.now = [...row(a.mood)]; a.vel = names.map(() => 0); a.x = a.tx; a.y = a.ty; a.size = a.want; a.heat = a.wantHeat; a.held = null; a.drops = [];
      [a.lx, a.ly] = a.look; a.vx = a.vy = a.vs = a.vp = a.press = a.wink = a.pullx = a.pully = a.vpullx = a.vpully = 0; a.rope.on = false; a.placed = true; limbs.clear(); minis.clear(); snap = true;
    },
    sound: () => [a.x, a.y, a.size, a.vx, a.vy, a.vs, a.press, a.lx, a.ly, a.heat, a.pullx, a.pully, a.rope.x, a.rope.y, phase, ...a.now, ...a.vel].every(Number.isFinite),
    heal() { if (a.sound()) return false; phase = seed; a.tx = a.ty = 0; a.want = size; a.look = [0, 0]; a.wantHeat = 0; a.settle(); a.placed = false; return true; },
    shape() { // half extents after squash, stretch and breathing
      const s = clamp(a.vy / 4200, -.2, .2), breathe = Math.sin(phase * 2) * .016;
      return { rx: a.size * a.get('w') * (1 + .45 * a.press - .5 * Math.abs(s) - breathe), ry: a.size * a.get('h') * (1 - .5 * a.press + .8 * Math.abs(s) + breathe), lean: clamp(a.vx / 2600, -.28, .28) };
    },
    /* Called by the stage around each frame's drawing. Limbs and minis a scene stops asking for flow home by themselves. */
    open(dt) { tick++; step = Math.min(.045, dt); },
    close(field) {
      for (const [id, l] of limbs) if (l.tick !== tick) { l.going = true; l.k -= step * 4.5; if (l.k <= 0) limbs.delete(id); else limb(field, l, a.x, a.y); }
      for (const [id, m] of minis) if (m.tick !== tick) { m.going = (m.going || 0) + step; m.who.tx = a.x; m.who.ty = a.y; m.who.want = m.size * .5; if (m.going > .55 || Math.hypot(m.who.x - a.x, m.who.y - a.y) < a.size * .5) { minis.delete(id); a.poke(1.6); } else mini(field, m); }
      snap = false;
    },
    /* Stretch a limb to a point. Same id, same limb: it carries its own weight and lag from frame to frame.
       k 0..1 how far out; root, thin, grip are radii; sag is slack in px */
    reach(field, id, x, y, { k = 1, root = a.size * .22, thin = 4, grip = 9, sag = 26, heat = a.heat } = {}) {
      if (k <= .001) return; let l = limbs.get(id); if (!l) { l = { x: a.x, y: a.y, vx: 0, vy: 0, mx: a.x, my: a.y, vmx: 0, vmy: 0, px: a.x, py: a.y, fresh: true }; limbs.set(id, l); }
      Object.assign(l, { k, root, thin, grip, sag, heat, tick, going: false }); limb(field, l, lerp(a.x, x, k), lerp(a.y, y, k)); return [l.x, l.y];
    },
    /* A small one of the same kind, pinched off from the body and joined by a thread while it is near. */
    mini(field, id, { x, y, size: s = a.size * .4, mood = 'calm', look = null, heat = 0 }) {
      let m = minis.get(id); if (!m) { m = { who: createActor({ ...opts, size: s, seed: seed + 3 + minis.size * 2 }) }; Object.assign(m.who, { x: a.x, y: a.y, size: s * .6, placed: true }); m.px = x; m.py = y; minis.set(id, m); a.poke(-1.4); }
      const w = m.who; w.tx = x; w.ty = y; w.want = s; w.mood = mood; w.wantHeat = heat; if (look) w.watch(...look); else w.look = a.look; m.size = s; m.tick = tick; m.going = 0;
      if (snap) w.settle(); else { w.x += (x - m.px) * .9; w.y += (y - m.py) * .9; } m.px = x; m.py = y; mini(field, m); return w;
    },
    /* Swell to cover the screen. k 0..1; at 1 every corner is under. */
    flood(field, k, W, H, x = a.x, y = a.y) {
      if (k <= 0) return; const R = k * Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.22; field.blob(x, y, R, R, 0, 1.4, a.heat);
      for (let i = 0; i < 13; i++) { const t = i / 13 * 6.2832 + .3 * Math.sin(i * 7.1), q = 1 + .10 * Math.sin(i * 2.7 + phase * 1.3) + .06 * Math.sin(i * 5.3 - phase); field.blob(x + Math.cos(t) * R * .74, y + Math.sin(t) * R * .74, R * .34 * q, R * .34 * q, 0, .42, a.heat); }
    },
    draw(field) {
      if (a.size < 2) return; const { rx, ry, lean } = a.shape(), x = a.x + Math.sin(phase * 14) * a.get('shake') * a.size / 40, y = a.y;
      if (a.hang && a.hang.k > .02 && field.strand) { // a rope of itself, up and out of the page, with its own swing
        const h = a.hang, r = a.rope, mx = (h.x + a.x) / 2, my = (h.y + y) / 2; if (!r.on || snap) Object.assign(r, { x: mx, y: my, vx: 0, vy: 0, on: true }); pull(r, 'x', mx, 60, 6, step); pull(r, 'y', my, 60, 6, step);
        const cx = 2 * r.x - mx, cy = 2 * r.y - my, R = (h.r ?? a.size * .16) * h.k;
        field.strand((t) => { const u = 1 - t; return [u * u * h.x + 2 * u * t * cx + t * t * x, u * u * h.y + 2 * u * t * cy + t * t * (y - ry * .4), R * (1 + 1.6 * u ** 8 + 1.9 * t ** 7)]; }, a.heat);
      } else a.rope.on = false;
      if (field.blob) for (const d of a.drops) field.blob(d.x, d.y, d.r, d.r * (1 + Math.min(.8, Math.abs(d.vy) / 1600)), 0, 1, a.heat);
      if (body) return body(field, a, { x, y, rx, ry, lean, phase });
      const sag = a.get('sag'), wob = a.get('wob'), N = a.size > 40 ? 14 : 7, px = a.pullx, py = a.pully, far = Math.hypot(px, py);
      field.blob(x, y, rx * .9, ry * .9, lean, 1, a.heat); field.blob(x, y + ry * .32, rx * (.8 + sag * .6), ry * .55, 0, .6, a.heat);
      if (far > 3) field.strand((t) => [x + px * t, y + py * t, a.size * lerp(.62, .44, t) * (1 - .45 * Math.sin(t * Math.PI) * Math.min(1, far / (a.size * 2)))], a.heat); // being pulled about
      for (let i = 0; i < N; i++) {
        const t = i / N * 6.2832, j = 1 + Math.sin(3 * t + phase * 1.6) * wob * 1.6 + Math.sin(5 * t - phase * 2.1) * wob * .8;
        field.blob(x + Math.cos(t) * rx * .62 * j * (1 + sag * Math.sin(t) * .6), y + Math.sin(t) * ry * .62 * j, rx * .36 * j, ry * .36 * j, t, .3, a.heat);
      }
    },
    /* c is a plain 2D context above the field, so features stay crisp and work in the flat fallback */
    drawFace(c) {
      for (const m of minis.values()) m.who.drawFace(c);
      if (wear && a.size > 4) { const q = a.shape(); c.save(); c.translate(a.x + a.pullx * .1, a.y + a.pully * .1); c.rotate(q.lean * .7); wear(c, a, q); c.restore(); } // leaves, ears, a hat: drawn round the actor's centre
      if (typeof face === 'function') return face(c, a);
      if (!face || a.size < 9) return;
      const { rx, ry, lean } = a.shape(), s = a.size, X = a.x + a.lx * rx * .27 + a.pullx * .16, Y = a.y - ry * .10 + a.ly * ry * .24 + a.pully * .16, shut = a.wink > 0 ? 1 : 0;
      const lid = clamp(Math.max(a.get('lid'), shut), 0, 1), cheek = clamp(a.get('cheek'), 0, .9), tilt = a.get('tilt'), wide = clamp(a.get('eye'), .3, 1.6), r = s * style.size;
      c.save(); c.translate(X, Y); c.rotate(lean * .7); c.lineCap = 'round'; c.fillStyle = ink; c.strokeStyle = line;
      for (const side of [-1, 1]) {
        const turn = 1 - .20 * side * a.lx, w = r * (.86 + .14 * wide) * turn, h = r * 1.34 * wide; // the far eye narrows as the head turns
        c.save(); c.translate(side * style.gap * rx * (1 - .10 * side * a.lx), 0);
        if (lid + cheek > .93) { c.lineWidth = Math.max(1.5, r * .30); c.beginPath(); const u = cheek > .3 ? -1 : 1; c.moveTo(-w, h * .1); c.quadraticCurveTo(0, h * (.1 + .55 * u), w, h * .1); c.stroke(); }
        else {
          c.beginPath(); c.save(); c.translate(0, -h + 2 * h * lid); c.rotate(-side * tilt); c.rect(-4 * r, 0, 8 * r, 9 * r); c.restore(); c.clip();
          if (cheek > .02) { c.beginPath(); c.rect(-4 * r, -9 * r, 8 * r, 18 * r); c.ellipse(0, h * 2.25 - cheek * 1.9 * h, w * 1.75, h * 1.25, 0, 0, 7); c.clip('evenodd'); }
          c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fill();
          if (style.eyes === 'pupil') { const q = r * .56; c.fillStyle = pupil; c.beginPath(); c.ellipse(a.lx * w * .46, a.ly * h * .42, q * turn, q * 1.1, 0, 0, 7); c.fill(); c.fillStyle = ink; c.beginPath(); c.arc(a.lx * w * .46 - q * .32, a.ly * h * .42 - q * .4, q * .28, 0, 7); c.fill(); c.fillStyle = ink; }
        }
        c.restore();
      }
      if (style.mouth) {
        const curve = a.get('mouth'), gape = clamp(a.get('gape'), 0, 1.2), mw = s * .24 * a.get('mw'), my = r * 1.34 + s * .13, up = curve * s * .15;
        c.fillStyle = line; c.translate(a.lx * rx * .05, my - Math.max(0, up) * .5); c.lineWidth = Math.max(1.4, s * .046); c.beginPath(); c.moveTo(-mw, 0); c.quadraticCurveTo(0, up * (gape > .06 ? .35 : 2), mw, 0);
        if (gape > .06) { c.bezierCurveTo(mw * .9, s * .42 * gape + up, -mw * .9, s * .42 * gape + up, -mw, 0); c.closePath(); c.fill(); c.lineJoin = 'round'; c.stroke(); if (style.tongue) { c.clip(); c.fillStyle = style.tongue; c.beginPath(); c.ellipse(0, s * .34 * gape + up * .6, mw * .62, s * .13, 0, 0, 7); c.fill(); } } else c.stroke();
      }
      c.restore();
    },
  };
  function limb(field, l, tx, ty) {
    const sx = a.x, sy = a.y, mx = (sx + tx) / 2, my = (sy + ty) / 2 + l.sag;
    if (snap) { Object.assign(l, { x: tx, y: ty, mx, my, vx: 0, vy: 0, vmx: 0, vmy: 0 }); } else {
      if (!l.fresh) { l.x += (tx - l.px) * .92; l.y += (ty - l.py) * .92; } // carried by the scroll; springs only add the lag
      for (let i = 0; i < 2; i++) { pull(l, 'x', tx, 260, 22, step / 2); pull(l, 'y', ty, 260, 22, step / 2); pull(l, 'mx', mx, 130, 9, step / 2); pull(l, 'my', my, 130, 9, step / 2); }
    }
    l.px = tx; l.py = ty; l.fresh = false; const cx = 2 * l.mx - (sx + l.x) / 2, cy = 2 * l.my - (sy + l.y) / 2, len = Math.hypot(l.x - sx, l.y - sy), thin = l.thin * clamp(1.5 - len / 900, .55, 1.4), f = Math.min(1, l.k * 3);
    field.strand((t) => { const u = 1 - t; return [u * u * sx + 2 * u * t * cx + t * t * l.x, u * u * sy + 2 * u * t * cy + t * t * l.y, (thin + (l.root - thin) * u ** 5 + (l.grip - thin) * t ** 9) * f]; }, l.heat);
  }
  function mini(field, m) {
    const w = m.who, d = Math.hypot(w.x - a.x, w.y - a.y), full = (a.size + m.size) * 2.6, r = m.size * .34 * (1 - d / full); if (!snap) { w.step(step / 2); w.step(step / 2); }
    if (r > 1) field.strand((t) => [lerp(a.x, w.x, t), lerp(a.y, w.y, t), r * (1 + 2.2 * Math.abs(t - .5) ** 1.5 * 2)], a.heat); w.draw(field);
  }
  return a;
}
