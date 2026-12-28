import {
  clamp,
  lerp,
  measure,
  progress,
  shot,
  compose,
  typeMotion,
  atmosphere,
  ramp,
  pulse,
} from './engine/stage.js';
import { createActor } from './engine/actor.js';
import { createScroll } from './engine/scroll.js';
import { prepare, createFur, coats, cuts } from './engine/fur.js';
import { moods, extras, face, photoSession, sample, backdrops } from './character.js';
import { personalities } from './engine/temper.js';
import { play, soundSwitch, setVoice } from './foley.js';
import { createLife } from './life.js';
import { createCrew } from './world.js';
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const test = location.hash === '#film';
const pref = matchMedia('(prefers-reduced-motion: reduce)');
const choices = { color: 0, mood: 0, extra: 0, bg: 0, cut: 0 };
const groups = {
  color: coats.map((x) => x[0]),
  mood: moods,
  extra: extras,
  bg: ['Lilac', 'Butter', 'Rose', 'Sky', 'Mint', 'Cream'],
  cut: cuts,
};
const url = new URL(location.href),
  seed = url.searchParams.get('fuzzy') || '';
const keys = Object.keys(choices);
if (/^\d{4,5}$/.test(seed) && keys.every((k, i) => Number(seed[i] || 0) < groups[k].length)) {
  keys.forEach((k, i) => (choices[k] = Number(seed[i] || 0)));
}
const announce = (str) => ($('#status').textContent = str);
const describe = () =>
  keys
    .filter((k) => k !== 'bg')
    .map((k) => groups[k][choices[k]])
    .join(', ');
let photo = null;
let time = 0,
  frame = 0,
  rendering = false,
  last = 0,
  space,
  current,
  still = pref.matches;
let drag = null,
  hover = -1,
  redo = null,
  isEnding = false,
  isGrab = false;
const hand = { x: 0, y: 0, seen: -50 },
  actor = createActor();
const clock = () => time;
const ink = $('#face').getContext('2d'),
  background = atmosphere($('#sky'));
await Promise.all([prepare(), document.fonts.ready]);
function synchronize() {
  setVoice(choices.mood);
  actor.gazeRate = personalities[choices.mood].gaze;
  for (const b of all('[data-key]')) {
    const { key, value } = b.dataset;
    b.setAttribute('aria-pressed', String(choices[key] === +value));
    if (key === 'cut' && b.dataset.tint !== String(choices.color)) {
      b.querySelector('.sample').replaceChildren(sample('cut', +value, choices.color));
      b.dataset.tint = choices.color;
    }
  }
  $('#maker').setAttribute('aria-description', describe());
}
function change(next, origin) {
  const before = { ...choices };
  if (origin) $('#toast').hidden = true;
  Object.assign(choices, next);
  synchronize();
  life.dress(before, choices, origin);
  announce(describe());
  wake();
}
for (const [key, selector] of Object.entries({
  color: '#colors',
  cut: '#cuts',
  mood: '#emotions',
  extra: '#extras',
  bg: '#backgrounds',
})) {
  groups[key].forEach((label, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = label;
    b.dataset.key = key;
    b.dataset.value = i;
    b.setAttribute('aria-label', label);
    if (key === 'bg') b.style.setProperty('--chip', backdrops[i]);
    else {
      const icon = document.createElement('span');
      icon.className = 'sample';
      icon.setAttribute('aria-hidden', 'true');
      if (key === 'color') {
        const image = new Image(72, 72);
        image.alt = '';
        image.src = globalThis.embeddedCoats?.[i] ?? 'media/color' + i + '.webp';
        icon.append(image);
      } else if (key !== 'cut') icon.append(sample(key, i, choices.color));
      b.append(icon);
      if (key !== 'color') b.append(label);
    }
    b.onclick = () => {
      const r = b.getBoundingClientRect();
      change({ [key]: i }, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      if (key === 'bg') showFormat('avatar');
    };
    $(selector).append(b);
  });
}
synchronize();
const field = createFur($('#field'));
const life = createLife(actor, clock, announce, hand);
const action = life.action;
const flock = createCrew(clock, wake, remix, (i) => {
  hover = i;
  wake();
});
const smoothScroll = createScroll({
  getSpace: () => space,
  isStill: () => still,
  isTest: () => test,
  isDragging: () => !!drag,
  onScroll: () => {
    if (!test) action.clear();
  },
  onWake: wake,
});
for (const el of all('.controls,.poke,.sound,#save,#index,.fallback'))
  el.hidden = el.classList.contains('fallback');
soundSwitch($('.sound'));
root.classList.add('ready');
const history = [];
function resize() {
  root.classList.toggle('still', still);
  root.classList.toggle('live', !still);
  field.canvas.classList.toggle('pose', still);
  space = measure();
  action.layout(space);
  smoothScroll.resize();
  history.length = 0;
  const { w, h, phone } = space;
  const d = Math.min(devicePixelRatio, phone ? 1.5 : w * h > 1600000 ? 1.5 : 2);
  field.resize(w, h, d);
  for (const [sel, scale] of [
    ['#face', d],
    ['#sky', Math.min(1, d)],
  ]) {
    const canvas = $(sel);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext('2d').setTransform(scale, 0, 0, scale, 0, 0);
  }
  if (test) window.__beats = space.marks;
  wake();
}
function wake() {
  // A crew handoff can call wake during render. Only the outer pass schedules a frame.
  if (test || rendering) return;
  if (still) {
    render(performance.now());
    return;
  }
  if (document.hidden) return;
  if (!frame) frame = requestAnimationFrame(render);
}
function render(now) {
  rendering = true;
  frame = 0;
  const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 1 / 60;
  last = now;
  if (!still) time += dt;
  const currentY = smoothScroll.tick(now);
  const target = progress(currentY, space);
  let q = target;
  if (!test && !still) {
    // The eyes get the new trajectory first. Keep a monotonic 60 ms delay window
    // for the head and body with zero forward/backward snapping on idle gaps.
    const prevSample = history.length ? history[history.length - 1] : null;
    if (prevSample && Math.abs(target - prevSample[1]) > 0.85) history.length = 0;
    history.push([now, target]);
    const sampleAt = now - 60;
    while (history.length > 2 && history[1][0] <= sampleAt) history.shift();
    if (history.length > 1) {
      const [[t0, q0], [t1, q1]] = history;
      if (sampleAt <= t0) q = q0;
      else if (sampleAt >= t1) q = q1;
      else q = lerp(q0, q1, (sampleAt - t0) / Math.max(0.001, t1 - t0));
    }
  }
  if (still) q = Math.round(q);
  const outfit = choices.extra > 0 && choices.extra < 4;
  const p = shot(space, q, outfit, still);
  const act = compose(p, time, still, action.props, space.obstacles);
  const ending = p.q > 3.9;
  if (ending !== isEnding) {
    isEnding = ending;
    root.classList.toggle('ending-act', ending);
  }
  const lead = shot(space, still ? q : target, outfit, still);
  const moving = Math.abs(q - target) > 0.001;
  actor.tx = actor.x = p.x;
  actor.ty = actor.y = p.y;
  actor.want = actor.size = p.size;
  if (!actor.placed || still) actor.settle();
  const targetFriend = space.companions[hover];
  if (still) actor.look = [0, 0];
  else if (hover >= 0 && p.crew > 0.9 && targetFriend) actor.watch(targetFriend[0], targetFriend[1], 1);
  else if (action.focus && Math.abs(q - 2) < 0.2) actor.watch(action.focus.x, action.focus.y, 1);
  else if (choices.mood === 2 && action.contact.tuft && !actor.held && !p.glass) {
    const tuft = action.contact.tuft;
    actor.watch(tuft.x, tuft.y, 1);
  } else if (time - hand.seen < 3.5) actor.watch(hand.x, hand.y, p.glass ? 0.38 : 0.93);
  else actor.look = [0.15 * Math.sin(time * 1.13), -0.07 - 0.9 * pulse(time % 8, 3.59, 4.69)];
  if (moving || p.look) {
    const x = lead.x - p.x,
      y = lead.y - p.y;
    const dist = Math.max(1, Math.hypot(x, y)),
      intent = lead.look;
    actor.look = [lerp(x / dist, lead.lx, intent), lerp(y / dist, lead.ly, intent)];
  }
  const n = Math.max(1, Math.min(4, Math.ceil(dt / 0.018)));
  for (let i = 0; i < n && !still; i++) actor.step(dt / n);
  const hero = {
    ...choices,
    personality: choices.mood,
    ...p,
    rx: p.size * (1 + p.squash * 0.7 + (space.phone ? 0.105 : 0.214) * p.glass),
    ry: p.size * (1 - p.squash + 0.075 * p.glass) * p.stretch,
    dx: 0,
    dy: 0,
    lx: actor.lx,
    ly: actor.ly,
    blink: !still && actor.wink > 0,
    surprise: 0,
    radius: p.size,
    floorX: p.x,
    floor: p.y + p.size * (1 - 0.86 * p.squash) * 1.01,
    head: 0,
    whistle: p.wave > 0.48 && !still,
  };
  life.animate(hero, time, actor);
  // Maintain letter and control clearance when several motions coincide.
  if (choices.cut === 2) {
    hero.rx *= 1 - 0.055 * (1 - p.macro);
    hero.ry *= 1 - 0.049 * (1 - p.macro);
  }
  if (outfit && p.macro) hero.rx *= 1 + p.macro * 0.24;
  if (p.macro > 0.4) {
    // Keep the moving brow below the passage, including the upward look on a fast brush.
    const scale = space.phone ? (hero.ry / p.stretch) * (outfit ? 1 + 0.24 * p.macro : 1) : hero.ry;
    const bottom = space.feelBottom + Math.min(22, p.h * 0.024);
    const eyeY = space.phone ? p.h * 0.89 : bottom + scale * 0.335;
    const rest = hero.y - 0.12 * scale;
    hero.faceY = (100 * ramp(p.macro, 0.4, 0.99) * (Math.max(eyeY, bottom + 0.333 * scale) - rest)) / scale;
    hero.ly *= 1 - p.macro * 0.68;
    hero.head += p.macro * 0.088;
  }
  if (hero.glass) {
    hero.floor -= hero.radius * 0.207 * hero.glass;
    // Leave space for the arms at the widest point of the landing.
    if (p.phone) {
      const edge = Math.min(hero.x, space.w - hero.x);
      const limit = (edge - 7) / 1.18;
      hero.rx = lerp(hero.rx, Math.min(hero.rx, limit), ramp(hero.glass, 0.02, 0.38));
    }
  }
  if (p.q < 0.275 || (space.phone && p.q > 1.73 && p.q < 2.3) || p.q > 3.72) {
    const open = p.q < 0.275;
    const studio = p.q > 1 && p.q < 3;
    const cap = open ? space.crown + 4 : studio ? space.top + 3 : space.lastTop + 4;
    const floor = open
      ? Math.min(space.h * 0.957, space.heroBottom - 7)
      : studio
        ? space.bottom - 5
        : space.lastBottom - 6;
    const tall = outfit ? 1.623 : 1.055;
    if (open) {
      const safe = 1 - ramp(q, 0.176, 0.267);
      // Keep a cushion under the lower foot on tilted landings. Lifting the
      // feet keeps the toes attached without changing the camera trajectory.
      const lean = Math.min(0.48, Math.abs(hero.angle));
      const clearance = 1.146 + lean * 0.34 + 0.046 * Math.min(1, Math.abs(hero.hop));
      const maxHeight = (floor - cap) / (tall + clearance);
      if (hero.ry > maxHeight) {
        const fit = lerp(1, maxHeight / hero.ry, safe);
        hero.ry *= fit;
        hero.rx *= fit;
      }
      hero.y = lerp(hero.y, Math.min(hero.y, floor - clearance * hero.ry), safe);
      const maxShift = hero.radius * (space.phone ? 0.1 : 0.181);
      hero.x = lerp(hero.x, clamp(hero.x, p.x - maxShift, p.x + maxShift), safe);
      let left = 6,
        right = space.w - 6;
      const mid = space.w / 2;
      // A held Fuzzy folds its paws in, leaving more room for its coat to spread.
      const fold = hero.squeeze || 0;
      const breathingRoom = hero.radius * (0.079 - 0.066 * fold);
      hero.obstacles = space.obstacles;
      hero.clearance = safe;
      let allowed = (mid - 6 - breathingRoom) / (1.215 - 0.175 * fold);
      for (const shape of space.obstacles) {
        const rise = (shape.y - hero.y) / (hero.ry + shape.r);
        if (Math.abs(rise) >= 1) continue;
        const section = Math.sqrt(1 - rise * rise);
        const shoulder = 1.014 + 0.179 * (1 - fold) * ramp(rise, -0.28, 0.09);
        // Reserve room for the displacement the vertex shader adds during a pull.
        const pull = Math.max(0, Math.sign(shape.x - mid) * hero.dx) * 0.49 + Math.abs(hero.dy) * 0.16;
        const clearance = Math.abs(mid - shape.x) - breathingRoom - pull;
        allowed = Math.min(allowed, (clearance / section - shape.r) / shoulder);
        const extent = shape.r * section;
        if (shape.x < mid) left = Math.max(left, shape.x + extent);
        else right = Math.min(right, shape.x - extent);
      }
      hero.rx = lerp(hero.rx, Math.min(hero.rx, Math.max(hero.radius * 0.78, allowed)), safe);
      const span = space.phone
        ? breathingRoom
        : Math.min(hero.radius * 0.129, Math.max(breathingRoom, allowed - hero.rx));
      hero.x = lerp(hero.x, clamp(hero.x, mid - span, mid + span), safe);
      if (hero.bat) {
        hero.targetX = clamp(hero.targetX, left + 12, right - 12);
        hero.targetY = clamp(hero.targetY, cap + hero.ry * 0.18, floor - hero.ry * 0.19);
      }
    }
    const room = (floor - cap) / (tall + 1.135);
    if (hero.ry > room) {
      hero.rx *= room / hero.ry;
      hero.ry = room;
    }
    const limited = clamp(hero.y, cap + tall * hero.ry, floor - hero.ry * 1.135);
    hero.y = lerp(
      hero.y,
      limited,
      open
        ? 1 - ramp(q, 0.217, 0.275)
        : studio
          ? ramp(q, 1.685, 1.735) * (1 - ramp(q, 2.24, 2.3))
          : ramp(q, 3.72, 3.88),
    );
  }
  if (p.q > 1.6 && p.q < 2.29 && !space.phone) {
    const right = space.w * (space.h <= 600 ? 0.427 : 0.527);
    const minRadius = space.w * 0.065;
    const xLimit = right - 1.235 * minRadius;
    hero.x = Math.min(hero.x, xLimit);
    hero.rx = Math.min(hero.rx, (right - hero.x) / 1.235);
  }
  if (p.q > 1.7 && p.q < 2.3 && hero.drop < 0) {
    const topMargin = space.phone ? space.top + 5 : 14;
    hero.drop = Math.max(
      hero.drop,
      (100 * (topMargin - hero.y)) / hero.ry +
        (hero.extra === 4 ? 46 : hero.extra === 1 ? 116 : hero.extra === 2 ? 154 : 176),
    );
    hero.drop = Math.min(0, hero.drop);
  }
  life.contactSpot(hero);
  action.placePaws(hero, p);
  const friends = flock.animate(space, hero, hover);
  const actors = [...friends, hero];
  typeMotion(hero);
  background(p, actors, time);
  field.begin();
  for (const a of actors) field.body(a);
  field.end(time);
  ink.clearRect(0, 0, space.w, space.h);
  for (const a of actors) face(ink, a);
  flock.ink(ink, friends);
  life.ink(ink, hero);
  if (photo && !still) photo.pose(time);
  current = hero;
  rendering = false;
  if (!window.__alive) window.__alive = true;
  if (test) {
    window.__state = () => ({
      beat: space.marks[act].id,
      kind: field.kind,
      blobs: field.count,
      dropped: 0,
      mood: moods[hero.mood],
      x: p.x,
      y: p.y,
      size: p.size,
      W: p.w,
      H: p.h,
      awake: false,
      feel: {
        game: action.inspect(),
        cover: hero.cover || 0,
        shy: hero.peek || 0,
        cozy: hero.cozy || 0,
        affection: action.memory.affection,
        play: action.memory.playful,
        wary: action.memory.wary,
        gaze: actor.gazeRate,
        press: hero.pressSpot?.[2] ?? 0,
        pet: hero.blush ?? 0,
        trail: hero.trailCount ?? 0,
        bat: hero.bat ?? 0,
        eyes: hero.cross ?? 0,
        spin: hero.dizzy ?? 0,
        nudge: hero.nudge ?? 0,
        hello: hero.recognition,
        face: hero.lids ?? 0,
        tilt: hero.head,
        lag: hero.lag,
        reach: hero.x - p.x,
        glance: hero.lx,
        interest: hero.eager ?? 0,
        mood: hero.personality,
        yawn: hero.yawn ?? 0,
        perk: hero.perk ?? 0,
        paws: hero.paws,
        group: friends.map((a) => [
          a.ambient,
          a.proud,
          a.napZ,
          a.wave,
          a.otherWave,
          a.peek,
          a.surprise,
          a.glint,
        ]),
      },
      now: [p.angle, p.squash, p.glass],
      q,
      bodies: actors.map(({ x, y, rx, ry, angle, extra }) => ({ x, y, rx, ry, angle, extra })),
    });
  } else if (!still && !document.hidden) {
    frame = requestAnimationFrame(render);
  }
}

pref.onchange = () => {
  cancelAnimationFrame(frame);
  frame = 0;
  still = pref.matches;
  photo?.steady();
  if (drag) release({ type: 'blur' });
  life.reset();
  resize();
};
field.onRestore = wake;
addEventListener('resize', resize);
addEventListener(
  'scroll',
  () => {
    if (!test) action.clear();
    if (!frame) wake();
  },
  { passive: true },
);

let departed = document.hidden ? Date.now() : 0;
if (!test) action.memory.visit(true, 0, still || document.hidden);
function comeBack() {
  if (!departed || document.hidden) return;
  const away = Date.now() - departed;
  if (away > 15000) action.clear();
  if (!test) action.memory.visit(false, away, still);
  departed = 0;
  wake();
}
addEventListener('pageshow', comeBack);
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame);
  frame = 0;
  last = 0;
  history.length = 0;
  if (document.hidden) {
    departed = Date.now();
    if (drag) release({ type: 'blur' });
    action.leave();
  } else comeBack();
});
resize();
const entry = space.marks.find((m) => '#' + m.id === location.hash);
if (entry && !test && performance.getEntriesByType('navigation')[0]?.type === 'navigate')
  smoothScroll.jumpTo(entry.top, { immediate: true });
if (!test) {
  cancelAnimationFrame(frame);
  render(performance.now());
}
if (test) {
  let clock = performance.now();
  window.__film = (y, ms = 16.7) => {
    scrollTo({ top: y, behavior: 'instant' });
    render((clock += ms));
  };
  window.__film(scrollY);
}

// Tactile input stays off links and controls. Touch keeps vertical page scrolling.
const modal = $('dialog'),
  jump = $('#jump');
const blocked = (e) => e.target.closest('button,a,dialog,nav,input') || modal.open || !jump.hidden;
function hit(e, isBlocked = blocked(e)) {
  return (
    current &&
    !isBlocked &&
    Math.hypot((e.clientX - current.x) / current.rx, (e.clientY - current.y) / current.ry) < 1.14
  );
}
function track(e) {
  hand.x = e.clientX;
  hand.y = e.clientY;
  hand.seen = time;
}
function poke(e) {
  life.poke(current, false, test ? undefined : e.timeStamp);
  wake();
}
$('.poke').onclick = (e) => {
  if (e.detail) track(e);
  poke(e);
};
for (const name of ['star', 'heart']) {
  const el = $('.' + name);
  el.disabled = false;
  el.onclick = (e) => {
    if (current.q > 0.23) return;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width * 0.5,
      y = r.top + r.height * 0.5;
    if (e.detail) track(e);
    else {
      hand.x = x;
      hand.y = y;
    }
    if (!still) action.prop(name, current, x, y);
    else play(name, (x * 2) / innerWidth - 1);
    wake();
  };
}
for (const el of all('.controls button,#save')) {
  const enter = () => {
    if (still || modal.open) return;
    const r = el.getBoundingClientRect();
    const save = el.id === 'save';
    action.aim(save ? null : { x: r.left + r.width / 2, y: r.top + r.height / 2 }, save);
  };
  const leave = () => action.aim(null, false);
  el.onpointerenter = (e) => {
    if (e.pointerType !== 'touch') enter();
  };
  el.onpointerleave = () => {
    if (!el.matches(':focus-visible')) leave();
  };
  el.onfocus = () => {
    if (el.matches(':focus-visible')) enter();
  };
  el.onblur = () => {
    if (!el.matches(':hover')) leave();
  };
}
// Native links and controls always win, including keyboard activation.
// The poke prompt is itself a tap, so let it complete a pending rhythm.
function yieldToControl(e) {
  const button = e.target.closest?.('button,a,dialog,nav,input');
  if (button) action.control(button.matches('.poke'));
}
document.addEventListener('pointerdown', yieldToControl, true);
document.addEventListener('click', yieldToControl, true);
document.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'touch') return;
  if (still || document.hidden || modal.open || !jump.hidden) return action.leave();
  action.outside(current);
});
document.addEventListener('pointerenter', (e) => {
  if (e.pointerType !== 'touch') action.inside();
});
addEventListener('blur', () => action.leave());
addEventListener(
  'wheel',
  (e) => {
    if (!still && !modal.open && e.deltaY) action.clear();
  },
  { passive: true },
);

addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button) return;
  track(e);
  if (!still && current.glass > 0.94 && !blocked(e)) action.move(current, e, true);
  if (!still && !blocked(e) && action.down(current, e)) return;
  if (!hit(e)) return;
  if (!still) action.press(current);
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  if (!still && current.macro < 0.5 && current.crew < 0.65 && current.glass < 0.5) {
    actor.held = [actor.x, actor.y];
    document.body.classList.add('held');
    if (e.isTrusted) e.target.setPointerCapture(e.pointerId);
  }
  if (!frame) wake();
});
addEventListener(
  'pointermove',
  (e) => {
    if (!e.isPrimary) return;
    track(e);
    const allowed = !blocked(e);
    if (!still && current) action.move(current, e, allowed && (!drag || e.pointerType === 'touch'));
    if (drag && actor.held) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) >= 9) {
        action.cancelHold();
        drag.moved = true;
      }
      const scale = current.q < 0.28 || Math.abs(current.q - 2) < 0.27;
      const xLimit = actor.size * (current.phone ? 0.32 : 0.59);
      const yLimit = actor.size * 0.42;
      actor.held[0] = actor.x + (scale ? xLimit * Math.tanh(dx / xLimit) : dx);
      actor.held[1] = actor.y + (scale ? yLimit * Math.tanh(dy / yLimit) : dy);
      if (e.pointerType === 'touch') {
        if (action.tickled) actor.held = null;
        life.brush(e, current);
      }
    } else if (allowed) {
      life.brush(e, current);
      const grab = !!hit(e, false) && current.macro < 0.5 && current.glass < 0.5 && current.crew < 0.5;
      if (grab !== isGrab) {
        isGrab = grab;
        document.body.classList.toggle('grab', grab);
      }
    }
    if (!still && !frame) wake();
  },
  { passive: true },
);
function release(e) {
  action.lift(e.pointerId, e.type !== 'pointerup');
  if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
  const held = !!actor.held;
  actor.held = null;
  document.body.classList.remove('held');
  const distance = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
  if (e.type === 'pointerup') track(e);
  const consumed = !still && action.release(current, distance, e.type !== 'pointerup');
  if (!still && e.type === 'pointerup' && e.pointerType === 'mouse' && distance < 9 && current.q < 0.19) {
    action.memory.pauseHere();
  }
  if (!consumed && e.type === 'pointerup') {
    if (
      !drag.moved &&
      distance < 9 &&
      Math.abs(current.q - Math.round(current.q)) < 0.22 &&
      (current.q < 0.5 || Math.round(current.q) === 2 || current.crew > 0.9)
    )
      life.poke(current, true, e.timeStamp);
    else if (held && distance > actor.size * 0.17) {
      const force = Math.min(2.5, distance / Math.max(1, actor.size));
      actor.vpullx -= actor.pullx * (2 + force);
      actor.vpully -= actor.pully * (2 + force);
      life.fling();
    }
  }
  drag = null;
  wake();
}
for (const event of ['pointerup', 'pointercancel', 'blur']) addEventListener(event, release);
let timer;
function remix(friend) {
  const { name, ...look } = friend;
  redo = { ...choices };
  Object.assign(choices, look);
  synchronize();
  life.reset();
  life.emit('dust', 32);
  play('sparkle', clamp((actor.x * 2) / innerWidth - 1, -1, 1));
  const toast = $('#toast');
  toast.querySelector('span').textContent = name + '’s look';
  toast.classList.remove('gone');
  toast.hidden = false;
  announce('Borrowed ' + name + '’s look. Undo available.');
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (toast.matches(':focus-within')) return;
    toast.classList.add('gone');
    timer = setTimeout(() => (toast.hidden = true), 250);
  }, 4800);
  wake();
}
$('#toast button').onclick = () => {
  if (!redo) return;
  Object.assign(choices, redo);
  redo = null;
  life.reset();
  synchronize();
  life.emit('spark', 10);
  wake();
  $('#toast').hidden = true;
  announce('Undone. ' + describe());
};
const menu = $('.menu');
function toggle(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close about Fuzzies' : 'About Fuzzies');
  jump.hidden = $('#scrim').hidden = !open;
  if (open) jump.focus({ preventScroll: true });
}
menu.onclick = () => toggle(jump.hidden);
$('#scrim').onclick = () => toggle(false);
addEventListener('focusin', (e) => {
  if (!e.target.closest('#index')) toggle(false);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !jump.hidden) {
    toggle(false);
    menu.focus({ preventScroll: true });
  }
});
const note = $('#notice'),
  linkInput = $('dialog input');
let format = 'cutout';
function showFormat(key) {
  format = key;
  modal.dataset.style = key;
  for (const b of all('[data-format]')) b.setAttribute('aria-pressed', String(b.dataset.format === key));
  photo = photoSession(choices, key);
  const pic = photo.preview;
  pic.setAttribute('role', 'img');
  pic.setAttribute('aria-label', describe() + ', ' + key);
  $('#preview').replaceChildren(pic);
  $('#backgrounds').hidden = key !== 'avatar';
  linkInput.hidden = true;
  note.classList.remove('success');
  note.textContent = '1024 × 1024 PNG';
}
for (const b of all('[data-format]')) b.onclick = () => showFormat(b.dataset.format);
$('#save').onclick = () => {
  action.aim(null, false);
  smoothScroll.lock(true);
  modal.hidden = false;
  showFormat('cutout');
  modal.showModal();
};
$('.close').onclick = () => modal.close();
modal.onclose = () => {
  photo = null;
  modal.hidden = true;
  smoothScroll.lock(false);
};
modal.onclick = (e) => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
};
$('#png').onclick = () => {
  const a = document.createElement('a');
  a.download = 'fuzzy-' + format + '.png';
  a.href = photo.file;
  a.click();
  if (!still) photo.capture(time);
  play('saved', 0);
  note.classList.remove('success');
  note.textContent = 'PNG ready!';
};
$('#share').hidden = location.protocol === 'file:';
$('#share').onclick = async () => {
  const u = new URL(location.href);
  u.search = '';
  u.hash = 'maker';
  u.searchParams.set('fuzzy', keys.map((k) => choices[k]).join(''));
  linkInput.hidden = true;
  try {
    await navigator.clipboard.writeText(u.href);
    note.classList.add('success');
    note.textContent = '✓ Link copied!';
  } catch {
    linkInput.value = u.href;
    linkInput.hidden = false;
    linkInput.select();
    note.classList.remove('success');
    note.textContent = 'Copy this link';
  }
};
