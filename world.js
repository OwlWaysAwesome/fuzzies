import { clamp, ease, ramp, lerp, pulse, span, windowed } from './engine/stage.js';
import { play } from './foley.js';
export const squad = [
  { name: 'Pip', color: 1, mood: 1, extra: 2, cut: 0, bg: 2 },
  { name: 'Sprig', color: 4, mood: 2, extra: 3, cut: 1, bg: 4 },
  { name: 'Disco', color: 2, mood: 0, extra: 4, cut: 2, bg: 0 },
  { name: 'Pebble', color: 5, mood: 4, extra: 3, cut: 0, bg: 1 },
];

export function createCrew(clock, wake, transfer, look) {
  const holder = document.querySelector('#flock');
  let meeting = null;
  const cast = squad.map((friend, i) => {
    const button = document.createElement('button');
    const label = document.createElement('span');
    button.type = 'button';
    label.textContent = friend.name;
    button.append(label);
    button.setAttribute('aria-label', 'Borrow ' + friend.name + '’s look');
    holder.append(button);
    button.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') look(i);
    };
    button.onfocus = () => look(i);
    button.onblur = button.onpointerleave = () => look(-1);
    button.onclick = () => {
      if (document.documentElement.classList.contains('still')) {
        transfer(friend);
        return;
      }
      // A new invitation cancels an unfinished transfer. The old jumper
      // still lands, but only the latest paw contact can change the look.
      meeting = { i, at: clock(), done: false };
      cast[i].at = clock();
      play('boop');
      wake();
    };
    return { friend, button, at: -10, attention: 0, hit: '', tx: '', op: '', off: null };
  });
  let last = 0;
  function animate(s, hero, hover) {
    const t = clock(),
      q = hero.q,
      dt = clamp(t - last, 0, 0.08);
    last = t;
    if (q < 2.65 || q > 3.42 || hero.quiet) {
      if (meeting && !meeting.done) {
        meeting.done = true;
        transfer(squad[meeting.i]);
      }
      meeting = null;
      for (const member of cast) {
        member.at = -10;
        member.attention = 0;
      }
    }
    if (q < 2.65 || q > 3.42) {
      if (!holder.hidden) {
        holder.hidden = true;
        look(-1);
      }
      return [];
    }
    holder.hidden = false;
    const attention = meeting && !meeting.done ? meeting.i : hover;
    const asked = attention >= 0;
    const waiting = meeting ? t - meeting.at : 2;
    if (meeting && !meeting.done && waiting >= 0.392) {
      meeting.done = true;
      transfer(squad[meeting.i]);
    }
    // The leader meets the incoming paw a little way off its own mark.
    const jump = pulse(waiting, 0.106, 0.731);
    const side = meeting && s.companions[meeting.i][0] < hero.x ? -1 : 1;
    hero.x += side * jump * hero.rx * 0.33;
    hero.y -= jump * hero.ry * 0.39;
    hero.angle -= side * jump * 0.19;
    hero.wave = side < 0 ? hero.wave * (1 - jump) : Math.max(hero.wave, jump);
    hero.otherWave = side < 0 ? jump : 0;
    hero.tap = pulse(waiting, 0.265, 0.59);
    const landing = pulse(waiting, 0.703, 0.87);
    hero.ry *= 1 - 0.14 * landing;
    hero.rx *= 1 + 0.09 * landing;
    return cast.map((entry, i) => {
      const { button, friend } = entry;
      const [cx, cy, r] = s.companions[i];
      const direct = cx < s.w / 2 ? -1 : 1;
      const delay = [0.056, 0.004, 0.024, 0.07][i];
      const on = span(q, 2.675 + delay, 2.919 + delay);
      const off = span(q, 3.15 - delay, 3.385 - delay);
      const inAir = 4 * on * (1 - on),
        out = 4 * off * (1 - off);
      const run = 1 - ease(on) + ease(off);
      // Outside friends spring up from below while the inner pair roll
      // through from the sides. Their arcs stay in separate vertical lanes.
      const outer = !s.phone && (i === 0 || i === 3);
      const wing = outer ? cx + direct * r * 0.65 : direct < 0 ? -r * 1.85 : s.w + r * 1.85;
      let x = lerp(cx, wing, run);
      let y = outer
        ? lerp(cy, s.h + 2.4 * r, run) - r * (inAir + out) * 0.19
        : cy + r * (0.36 * run - (s.phone ? 0.43 : 0.72) * (inAir + out));
      const elapsed = t - entry.at;
      const into = ramp(elapsed, 0.077, 0.397),
        home = ramp(elapsed, 0.397, 0.795);
      const touch = into - home,
        load = pulse(elapsed, 0, 0.125),
        land = pulse(elapsed, 0.735, 0.921);
      const targetX = hero.x + direct * (hero.rx + r) * 1.065;
      const takeoff = (s.phone ? 0.6 : 0.395) * pulse(elapsed, 0.075, 0.795);
      const targetY = hero.y - hero.ry * 0.16;
      if (!hero.quiet) {
        entry.attention += ((hover === i ? 1 : 0) - entry.attention) * (1 - Math.exp(-18 * dt));
      }
      const focus = entry.attention;
      const rhythm = hero.quiet ? 0 : Math.sin(t * (2.1 + i * 0.27) + i * 1.45);
      const eager = focus * (0.85 + 0.15 * Math.cos(t * 11));
      x = lerp(x, targetX, touch);
      y =
        lerp(y, targetY, touch) + r * (load * 0.112 + land * 0.1 - takeoff - 0.127 * eager + rhythm * 0.018);
      const [tx, ty] = asked && i !== attention ? s.companions[attention] : [hero.x, hero.y];
      const dist = Math.max(1, Math.hypot(tx - cx, ty - cy));
      const lx = (tx - cx) / dist,
        ly = (ty - cy) / dist;
      // An inner neighbor ducks when a friend from the far side sails overhead.
      const duck = !s.phone && ((meeting?.i === 0 && i === 1) || (meeting?.i === 3 && i === 2)) ? jump : 0;
      y += duck * r * 1.12;
      const radius = r * (1 + 0.085 * eager - 0.34 * run - 0.18 * duck);
      const impact = 0.19 * load + 0.227 * land + 0.208 * pulse(on, 0.84, 1);
      const angle = -direct * (run * 3.93 + touch * 0.26 + eager * 0.126) + rhythm * 0.044;
      const hit = Math.max(44, r * 2.22);
      const hitPx = hit.toFixed(1) + 'px';
      if (entry.hit !== hitPx) {
        button.style.width = button.style.height = hitPx;
        entry.hit = hitPx;
      }
      const transform = 'translate3d(' + (cx - hit / 2).toFixed(1) + 'px,' + (cy - hit / 2).toFixed(1) + 'px,0)';
      if (entry.tx !== transform) {
        button.style.transform = transform;
        entry.tx = transform;
      }
      const op = (windowed(q, 2.946, 2.993, 3.038, 3.084) * (1 - 0.95 * jump)).toFixed(3);
      if (entry.op !== op) {
        button.style.opacity = op;
        entry.op = op;
      }
      const btnInert = q < 2.94 || q > 3.105;
      if (entry.off !== btnInert) {
        button.inert = btnInert;
        entry.off = btnInert;
      }
      return {
        ...friend,
        x,
        y,
        angle,
        radius,
        rx: radius * (1 + impact * 0.68),
        ry: radius * (1 - impact),
        floor: cy + r * 1.01,
        floorX: cx,
        shadow: (1 - run) * (1 - takeoff),
        dx: 0,
        dy: 0,
        lx,
        ly,
        blink: !hero.quiet && (t + 1.2 * i) % 4.55 < 0.123,
        mood: asked && friend.mood === 4 ? 3 : friend.mood,
        glint: asked ? 0.54 + 0.28 * lx : 0,
        head: lx * 0.05,
        wave: direct === -1 ? touch : 0,
        otherWave: direct === 1 ? touch : 0,
        hop: takeoff + inAir,
        surprise: 0,
        propAngle: -rhythm * 0.028,
      };
    });
  }
  return { animate };
}
