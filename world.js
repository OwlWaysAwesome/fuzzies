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
  // Exactly one invitation can own the stage. A visit cycles through all three.
  let next = 0,
    index = Math.floor(Math.random() * 3),
    start = -10;
  const gap = () => 4 + Math.random() * 3;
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
      start = -10;
      next = 0;
      meeting = { i, at: clock(), done: false };
      cast[i].at = clock();
      play('boop', Math.max(-1, Math.min(1, cast[i].pan || 0)));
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
      start = -10;
      next = 0;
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
    if (holder.hidden) holder.hidden = false;
    const attention = meeting && !meeting.done ? meeting.i : hover;
    const asked = attention >= 0;
    const waiting = meeting ? t - meeting.at : 2;
    if (meeting && !meeting.done && waiting >= 0.392) {
      meeting.done = true;
      transfer(squad[meeting.i]);
    }
    const settled =
      !hero.quiet &&
      q > 2.967 &&
      q < 3.064 &&
      waiting >= 1.53 &&
      !asked &&
      !(hero.sympathy < 0.95) &&
      !hero.sneeze &&
      !hero.recognition;
    if (!settled) {
      next = 0;
      if (!asked || waiting < 1.53 || q < 2.967 || q > 3.064) start = -10;
    } else if (!next) next = t + gap();
    else if (t >= next) {
      index = (index + 1) % 3;
      start = t;
      next = t + gap();
    }
    const moment = t - start;
    const boop = index === 0 ? windowed(moment, 0.08, 0.67, 0.754, 1.39) : 0;
    const surpriseHop = index === 0 ? pulse(moment, 0.655, 1.13) : 0;
    const groove = index === 1 ? pulse(moment, 0, 1.31) : 0;
    const snooze = index === 2 ? windowed(moment, 0, 0.28, 1.44, 1.83) : 0;
    const farewell = hero.quiet ? 0 : windowed(q, 3.12, 3.154, 3.245, 3.337);
    // The leader meets the incoming paw a little way off its own mark.
    const dip = pulse(waiting, 0, 0.097);
    const jump = pulse(waiting, 0.083, 0.731);
    hero.ry *= 1 - 0.126 * dip;
    hero.rx *= 1 + 0.08 * dip;
    hero.y += 0.11 * dip * hero.ry;
    const side = meeting && s.companions[meeting.i][0] < hero.x ? -1 : 1;
    hero.x += side * jump * hero.rx * 0.33;
    hero.y -= jump * hero.ry * 0.39;
    hero.angle -= side * jump * 0.19;
    hero.wave = side < 0 ? hero.wave * (1 - jump) : Math.max(hero.wave, jump);
    hero.otherWave = side < 0 ? jump : 0;
    hero.tap = pulse(waiting, 0.265, 0.59);
    const landing = pulse(waiting, 0.703, 0.87);
    hero.ry *= 1 - 0.14 * landing;
    const overshoot = pulse(waiting, 0.862, 1.025);
    hero.rx *= 1 + 0.09 * landing - 0.032 * overshoot;
    hero.ry *= 1 + 0.044 * overshoot;
    hero.ripple += 1.13 * pulse(waiting, 0.746, 1.18);
    if (waiting > 0.746 && waiting < 1.18) hero.wake = 3 * waiting;
    hero.lag = (hero.lag || 0) - side * 0.078 * landing;
    return cast.map((entry, i) => {
      const { button, friend } = entry;
      const [cx, cy, r] = s.companions[i];
      entry.pan = (cx * 2) / s.w - 1;
      const echo = hero.sympathy - (i === 1 || i === 2 ? 0.12 : 0.24);
      const surprise = hero.quiet || waiting < 1.48 || !Number.isFinite(echo) ? 0 : pulse(echo, 0, 0.53);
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
        load = pulse(elapsed, 0, 0.091),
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
      y -= surprise * r * (i === 3 ? 0.11 : 0.229);
      const proud = meeting?.i === i && meeting.done ? pulse(waiting, 0.875, 1.404) : 0;
      y -= r * (proud * 0.214 + (i === 1 ? surpriseHop * 0.193 : 0));
      if (i === 0 && boop > 0) {
        const [sx, sy, sr] = s.companions[1];
        x = lerp(x, sx - sr * 0.91 - r * 1.18, boop);
        y = lerp(y, sy - r * 0.22, boop) - 0.08 * r * pulse(moment, 0.15, 0.648);
      }
      const [tx, ty] =
        asked && i !== attention
          ? s.companions[attention]
          : boop > 0.02 && i < 2
            ? s.companions[1 - i]
            : [hero.x, hero.y];
      const dist = Math.max(1, Math.hypot(tx - cx, ty - cy));
      const lx = (tx - cx) / dist,
        ly = (ty - cy) / dist;
      // An inner neighbor ducks when a friend from the far side sails overhead.
      const duck = !s.phone && ((meeting?.i === 0 && i === 1) || (meeting?.i === 3 && i === 2)) ? jump : 0;
      y += duck * r * 1.12;
      const radius = r * (1 + 0.085 * eager - 0.34 * run - 0.18 * duck);
      const impact = 0.19 * load + 0.227 * land + 0.208 * pulse(on, 0.84, 1);
      let angle = -direct * (run * 3.93 + touch * 0.26 + eager * 0.126) + rhythm * 0.044;
      if (i === 0) angle += 0.09 * boop;
      if (i === 1) angle += 0.15 * surpriseHop;
      if (i === 2) angle -= 0.178 * groove;
      if (i === 3) angle += 0.116 * snooze;
      const wave = farewell * (0.63 + 0.42 * Math.sin((q - 3.12) * 95 + i * 1.32));
      const hit = Math.max(44, r * 2.22);
      const hitPx = hit.toFixed(1) + 'px';
      if (entry.hit !== hitPx) {
        button.style.width = button.style.height = hitPx;
        entry.hit = hitPx;
      }
      const follow = i === 0 && boop > 0.001;
      const hitX = follow ? x : cx,
        hitY = follow ? y : cy;
      const transform =
        'translate3d(' + (hitX - hit / 2).toFixed(1) + 'px,' + (hitY - hit / 2).toFixed(1) + 'px,0)';
      if (entry.tx !== transform) {
        button.style.transform = transform;
        entry.tx = transform;
      }
      const op = (
        windowed(q, 2.946, 2.993, 3.038, 3.084) *
        (1 - 0.95 * jump) *
        (i === 0 ? 1 - boop : 1)
      ).toFixed(3);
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
        floor: (follow ? lerp(cy, s.companions[1][1], boop) : cy) + r * 1.01,
        floorX: hitX,
        shadow: (1 - run) * (1 - takeoff),
        dx: 0,
        dy: 0,
        lx,
        ly,
        blink: !hero.quiet && (proud > 0.17 || (t + 1.2 * i) % 4.55 < 0.123 || (i === 2 && surprise > 0.82)),
        mood: proud > 0.15 ? 0 : asked && friend.mood === 4 ? 3 : friend.mood,
        blush: proud * 0.84,
        proud,
        napZ: i === 3 ? snooze : 0,
        napAge: moment,
        ambient: moment < 1.85 ? index : -1,
        glint: i === 2 && groove > 0.001 ? span(moment, 0.25, 1.06) : asked ? 0.54 + 0.28 * lx : 0,
        head: lx * 0.05,
        wave: Math.max(direct === -1 ? touch : 0, i === 0 ? 0.64 * boop : 0, direct < 0 ? wave : 0),
        otherWave: Math.max(direct === 1 ? touch : 0, direct > 0 ? wave : 0),
        hop: takeoff + inAir,
        surprise: surprise * 0.45,
        peek: i === 3 && surprise > 0.25,
        ripple: pulse(elapsed, 0.774, 1.21),
        wake: elapsed * 2.8,
        lag: -direct * 0.071 * land,
        dilation: surprise * 0.79,
        propAngle: -rhythm * 0.028,
      };
    });
  }
  function ink(c, cast) {
    const pebble = cast[3];
    if (!pebble || pebble.napZ < 0.002) return;
    const r = pebble.radius;
    c.save();
    c.textAlign = 'center';
    c.fillStyle = '#532e87';
    c.font = '600 ' + Math.max(12, r * 0.254) + 'px Fredoka';
    for (let i = 0; i < 3; i++) {
      const u = clamp((pebble.napAge - 0.211 * i) / 1.28);
      c.globalAlpha = 0.78 * Math.sin(Math.PI * u) * pebble.napZ;
      c.save();
      c.translate(pebble.x - r * (0.81 + 0.3 * u + 0.09 * Math.sin(u * 6)), pebble.y - r * (0.45 + 0.86 * u));
      c.rotate(-0.21 + u * 0.37);
      c.fillText('z', 0, 0);
      c.restore();
    }
    c.restore();
  }
  return { animate, ink };
}
