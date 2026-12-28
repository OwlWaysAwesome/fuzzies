// Reactions live on the same clock as grooming, independent of scroll distance.
import { clamp, ramp, lerp, pulse, windowed } from './stage.js';
import { temperament, personalities } from './temper.js';
import { play, idleSound, silencePlay } from '../foley.js';
import { createContact, playMarks } from './contact.js';

const pan = (x) => clamp((x * 2) / innerWidth - 1, -1, 1);
const since = -40;
const amount = (v, range) => clamp(v, -range, range);

function compress(p, k) {
  p.y += p.ry * k * 0.79;
  p.rx *= 1 + k * 0.72;
  p.ry *= 1 - k;
}
function ripple(p, age, strength = 1) {
  if (age < 0 || age > 0.64) return;
  p.ripple += strength * Math.exp(-4.1 * age) * ramp(age, 0, 0.045);
  p.wake = 2.9 * age;
}
function hop(p, age, amplitude, spin) {
  if (age < 0 || age > 1.19) return;
  const flight = pulse(age, 0.085, 0.56);
  const tuck = pulse(age, 0, 0.113);
  const land = pulse(age, 0.517, 0.67);
  const spring = pulse(age, 0.65, 0.84);
  compress(p, 0.146 * tuck - 0.09 * flight + 0.173 * land - 0.042 * spring);
  p.y -= p.ry * amplitude * flight;
  p.hop += flight * Math.sin(age * 16) * 1.5;
  p.angle += (spin ? 0.52 : 0.13) * (Math.sin(12.4 * age - 0.13) * flight - 0.34 * tuck + 0.21 * land);
  if (spin) {
    // A twist around the vertical axis keeps the crest clear of the title.
    const turn = 2 * Math.PI * ramp(age, 0.1, 0.525);
    p.rx *= 1 - 0.12 * Math.sin(turn) ** 2;
    p.twist = Math.sin(turn);
    p.turnAway = Math.cos(turn);
    p.flap = flight;
  }
  p.shadow *= 1 - 0.46 * flight;
  ripple(p, age - 0.55, 1.22);
}

export function createPlay(actor, clock, hand, sprites, emit, announce) {
  const contact = createContact(clock, hand, sprites);
  const memory = temperament(clock, hand, contact);
  const paws = [{ side: -1 }, { side: 1 }];
  let pinnedBat = false;
  const props = { star: since, heart: since };
  let lastInput, atRest, idleStart, awake, nextGlance, glance, lookX, lookY, glanceNo;
  let drowsy, nextFidget, shiver, yawn, sequence, sleeping, point, interest, excited, excitement;
  let hold, grip, letGo, tension, fling, flingSide, spin, giggle, flinch, glanceAtLens, cross, hug, tickled;
  let swat, swatX, swatY, struck, nibble, biteX, biteY, bit, stillX, stillY, linger;
  let drift, side, tap, pawX, pawY, targetPawX, targetPawY, tapSide, pawWeight, lastTease, heroPet;
  let turnX, lastX, lastY, lastTime, direction, moved, lastTap, tapX, tapY;
  const turns = [];
  // One owner for the eyes, arms and play marks. Passive observation (waiting
  // for a second tap or a stationary pointer) never holds the user's input.
  const marks = playMarks(clock);
  const starButton = document.querySelector('.star');
  const about = document.querySelector('#jump');
  const ball = { x: 0, y: 0, step: 0, out: false };
  const beats = new Float64Array(4);
  let beat = '',
    sinceBeat = since,
    layout,
    lastMove = since,
    pointerX = 0,
    pointerY = 0;
  let tapCount = 0,
    tapAt = since,
    tapClock = since,
    echo = 0,
    echoAt = since,
    tapZone = -1;
  let holdEye = Infinity,
    eyeX = 0,
    eyeY = 0,
    peekFrom = '',
    revealAt = Infinity,
    peekSide = 1;
  let nextPeek = 12 + Math.random() * 3.4,
    peekCooldown = since,
    gone = false;
  let holdFinger = -1,
    pressedAt = since,
    releaseAt = Infinity,
    pressX,
    pressY,
    pressSide;
  let strokeAt = since,
    trailX = 0,
    trailY = 0,
    chaseAt = since,
    chaseSide = 0;
  let scrollAt = since,
    moveStamp = since,
    poked = since,
    greeted = false;
  function stopBeat(scroll = false) {
    silencePlay();
    const falling = beat === 'star';
    if (falling) starButton.classList.remove('in-play');
    if (beat || !scroll) marks.clear();
    if (falling && scroll) marks.burst(ball.x, ball.y, ball.r * 0.72, 0.17);
    beat = '';
    holdEye = revealAt = releaseAt = Infinity;
    holdFinger = -1;
    tapCount = echo = 0;
    lastMove = strokeAt = chaseAt = since;
    gone = false;
    if (scroll) scrollAt = clock();
  }
  function begin(kind) {
    marks.clear();
    beat = kind;
    sinceBeat = clock();
    if (kind !== 'peek') lastInput = sinceBeat;
    if (kind !== 'copy') tapCount = 0;
    holdEye = linger = Infinity;
    if (kind !== 'dust') {
      swat = nibble = spin = giggle = flinch = awake = shiver = yawn = glance = since;
      lastTap = since;
      sleeping = false;
      drowsy = 0;
      memory.stop();
      contact.reset();
    }
  }

  // A leg is a parabola with a bounded apex. The ball is sampled on the
  // animation clock, so a catch can reverse the current leg between frames.
  function arc(p, out) {
    const b = ball;
    b.out = out;
    b.at = clock();
    b.fromX = b.x;
    b.fromY = b.y;
    b.dir = (out ? hand.x : b.x) < p.floorX ? -1 : 1;
    b.toX = out ? (b.dir < 0 ? b.margin : p.w - b.margin) : p.floorX + b.dir * p.rx * 0.855;
    b.toX = clamp(b.toX, b.r + 4, p.w - b.r - 4);
    b.toY = out ? b.floor : clamp(p.y - p.ry * 0.13, b.top + 4, b.floor);
    const room = Math.sqrt(Math.max(0, b.fromY - b.top)) + Math.sqrt(Math.max(0, b.toY - b.top));
    b.lift = Math.min(room * room * 0.233, p.radius * (out ? 1.22 : 0.61));
    b.duration = out ? 1.32 : 0.75;
  }
  function launch(p, x, y) {
    begin('star');
    starButton.classList.add('in-play');
    const b = ball;
    b.step = 0;
    b.r = clamp(p.radius * 0.177, 16, 41);
    b.top = layout.ceiling + b.r + 6;
    b.floor = Math.max(b.top, layout.heroBottom - b.r - 11);
    b.margin = Math.max(b.r + 7, p.w * (p.phone ? 0.096 : 0.119));
    b.x = clamp(x, b.r + 4, p.w - b.r - 4);
    b.y = clamp(y, b.top, b.floor);
    b.turn = -0.3;
    b.hit = since;
    arc(p, false);
    play('chime', pan(b.x), 0);
  }
  function bounce(p) {
    const b = ball;
    b.step = Math.min(5, b.step + 1);
    marks.burst(b.x, b.y, b.r * 0.92);
    play('chime', pan(b.x), b.step);
    if (!b.out) {
      b.hit = clock();
      b.swipe = b.dir;
      b.hitX = b.x;
      b.hitY = b.y;
    }
    arc(p, !b.out);
  }
  function catchBall(p, x, y, oldX, oldY, touch) {
    if (beat !== 'star' || !ball.out || clock() - ball.at < 0.125) return false;
    const dx = x - oldX,
      dy = y - oldY;
    const t = clamp(((ball.x - oldX) * dx + (ball.y - oldY) * dy) / Math.max(1, dx * dx + dy * dy));
    if (Math.hypot(ball.x - oldX - t * dx, ball.y - oldY - t * dy) > ball.r + (touch ? 29 : 16)) return false;
    bounce(p);
    return true;
  }
  function watch(p, x, y, amount) {
    const dx = x - p.x,
      dy = y - p.y,
      d = Math.max(p.radius * 0.49, Math.hypot(dx, dy));
    p.lx = lerp(p.lx, dx / d, amount);
    p.ly = lerp(p.ly, dy / d, amount);
  }
  function starMotion(p, t) {
    const b = ball;
    const k = clamp((t - b.at) / b.duration);
    b.x = lerp(b.fromX, b.toX, k);
    b.y = lerp(b.fromY, b.toY, k) - 4 * b.lift * k * (1 - k);
    b.turn = (t - sinceBeat) * 3.66 - 0.3;
    if (b.out && t - lastMove < 0.16 && t - b.at > 0.13) catchBall(p, hand.x, hand.y, hand.x, hand.y, false);
    if (t - b.at >= b.duration) {
      if (b.out) {
        stopBeat();
        marks.burst(b.x, b.y, b.r);
        return;
      }
      bounce(p);
    }
    const age = t - b.hit;
    const tuck = b.out ? 0 : pulse(k, 0.53, 0.99);
    const joy = windowed(age, 0, 0.112, 0.31, 0.68);
    const swing = b.out ? 1 - ramp(age, 0.055, 0.33) : ramp(k, 0.76, 1);
    p.bat = swing;
    p.batSide = b.out ? b.swipe : b.dir;
    p.targetX = b.out ? b.hitX : b.toX;
    p.targetY = (b.out ? b.hitY : b.toY) - joy * p.radius * 0.22;
    compress(p, 0.096 * tuck - 0.047 * joy + 0.054 * pulse(age, 0.36, 0.54));
    p.y -= p.radius * (0.062 + 0.015 * b.step) * joy;
    p.hop += joy * 0.85;
    if (p.mood === 4) p.mood = 0;
    p.angle += p.batSide * swing * 0.103;
    p.dilation = 0.36 + 0.07 * b.step + 0.21 * joy;
    p.blush = 0.18 + 0.082 * b.step + 0.21 * joy;
    p.head += 0.055 * b.dir;
    watch(p, b.x, b.y, ramp(t - sinceBeat, 0, 0.13));
    ripple(p, age, 0.72);
  }

  function hide(source) {
    begin('peek');
    peekFrom = source;
    greeted = false;
    peekSide = hand.x < actor.x ? -1 : 1;
    eyeX = hand.x;
    eyeY = hand.y;
    revealAt = Infinity;
    peekCooldown = clock() + 31;
  }
  function reveal() {
    if (revealAt === Infinity) revealAt = Math.max(clock(), sinceBeat + 0.63);
  }
  function peekMotion(p, t) {
    const age = t - sinceBeat;
    const pop = t - revealAt;
    const waiting = revealAt === Infinity;
    const unroll = waiting ? ramp(age, 2.28, 2.82) : ramp(pop, 0, 0.21);
    if ((waiting && age >= 2.82) || pop > 0.95) {
      stopBeat();
      return;
    }
    const hide = ramp(age, 0, 0.285) * (1 - unroll);
    const shy = ramp(age, 0.366, 0.69) * (1 - unroll);
    p.cover = hide;
    p.peekSide = peekSide;
    p.peek = shy;
    p.dilation = shy * 0.93;
    p.blush = 0.67 * hide;
    p.head += peekSide * shy * 0.127;
    p.angle += peekSide * shy * 0.069;
    compress(p, 0.082 * hide);
    if (hide > 0.01) {
      p.mood = shy > 0.35 ? 2 : 3;
      p.blink = false;
      p.lids = 0;
      watch(p, hand.x, hand.y, shy);
    }
    if (pop >= 0) {
      if (!greeted) {
        greeted = true;
        play(peekFrom === 'invite' ? 'found' : 'boo', pan(p.x));
        marks.burst(p.x, p.y - p.ry * 0.72, p.radius * 0.195);
      }
      const open = pulse(pop, 0.085, 0.8);
      hop(p, pop, 0.134, false);
      p.mood = 0;
      p.blink = pop > 0.11 && pop < 0.33;
      p.wave = p.otherWave = open * 0.96;
      p.blush = open * 0.89;
      p.dilation = open;
    }
  }
  function record(p, at) {
    const zone = p.q < 0.2 ? 0 : Math.abs(p.q - 2) < 0.18 ? 2 : -1;
    if (zone < 0) return false;
    const gap = at - tapAt;
    if (tapZone !== zone || tapCount === 4 || gap < 0.18 - 0.0001 || gap > 0.6001 || echo > 0) {
      stopBeat();
    }
    tapAt = at;
    tapZone = zone;
    tapClock = clock();
    beats[tapCount] = tapCount ? beats[tapCount - 1] + gap : 0;
    tapCount++;
    if (tapCount < 2) return false;
    begin('copy');
    echo = 0;
    echoAt = since;
    return true;
  }
  function copyMotion(p, t) {
    const pause = t - tapClock;
    const elapsed = pause - 0.73;
    const finish = elapsed - beats[tapCount - 1] - 0.201;
    if (finish > 1.04) {
      stopBeat();
      return;
    }
    const tilt = windowed(pause, 0.55, 0.709, 0.73, 0.93);
    p.head += tilt * 0.19;
    p.angle += tilt * 0.087;
    p.dilation = 0.58 * tilt;
    const answer = pulse(pause, 0, 0.185);
    compress(p, 0.105 * answer);
    if (echo < tapCount && elapsed >= beats[echo]) {
      echoAt = tapClock + 0.73 + beats[echo];
      play('echo', pan(p.x), echo, t - echoAt);
      marks.burst(
        p.x + (echo % 2 ? 1 : -1) * p.rx * 0.48,
        p.y + p.ry * 0.87,
        clamp(p.radius * 0.128, 12, 25),
        0.209,
      );
      echo++;
    }
    const age = t - echoAt;
    const jump = pulse(age, 0, 0.176);
    const foot = echo % 2 ? -1 : 1;
    compress(p, 0.116 * pulse(age, 0, 0.069) - 0.054 * pulse(age, 0.059, 0.159));
    p.y -= p.radius * 0.083 * jump;
    p.hop += jump * foot * 1.55;
    p.angle += foot * 0.098 * jump;
    p.blush = 0.5 * jump;
    ripple(p, age, 0.52);
    if (finish >= 0) {
      hop(p, finish, 0.134, false);
      p.wave = pulse(finish, 0.04, 0.64);
      p.dilation = 0.64 * pulse(finish, 0.19, 1.04);
      watch(p, hand.x, hand.y, 0.88);
    }
  }
  function down(p, e) {
    if (catchBall(p, hand.x, hand.y, hand.x, hand.y, true)) return true;
    if (p.q <= 3.92 || !p.paws) return false;
    const paw = p.paws[hand.x < p.floorX ? 0 : 1];
    if (Math.hypot((hand.x - paw.x) / paw.w, (hand.y - paw.y) / paw.h) > 1.23) return false;
    stopBeat();
    holdFinger = e.pointerId;
    pressedAt = clock();
    pressX = hand.x;
    pressY = hand.y;
    pressSide = paw.side;
    return true;
  }
  function lift(id, cancel) {
    if (holdFinger < 0 || (id !== undefined && id !== holdFinger)) return;
    holdFinger = -1;
    if (cancel) stopBeat();
    else if (beat === 'bump') releaseAt = clock();
  }
  function bumpMotion(p, t) {
    if (t - releaseAt > 0.425) {
      stopBeat();
      return;
    }
    const k = ramp(t - sinceBeat, 0, 0.221) * (1 - ramp(t - releaseAt, 0, 0.408));
    p.cozy = k;
    p.x += p.rx * 0.042 * pressSide * k;
    p.angle += pressSide * 0.055 * k;
    p.blush = Math.max(p.blush, k);
    p.lids = Math.max(p.lids || 0, k);
    if (k > 0.51) {
      p.mood = 3;
      p.blink = true;
    }
    compress(p, k * 0.047);
  }

  function observe(p, e, hover, blocked) {
    const t = clock(),
      x = hand.x,
      y = hand.y;
    if (holdFinger >= 0 && (blocked || Math.hypot(pressX - x, pressY - y) > 14)) lift(holdFinger, true);
    if (!hover || p.q >= 0.2 || actor.held || t - scrollAt < 0.09) {
      holdEye = Infinity;
      lastMove = since;
      return;
    }
    const old = lastMove,
      ox = pointerX,
      oy = pointerY;
    const ms = e.timeStamp - moveStamp;
    if (old !== since && ms < 6) return;
    const recent = old !== since && ms < 170 && t - old < 0.2;
    const speed = recent ? Math.hypot(x - ox, y - oy) / ms : 0;
    lastMove = t;
    moveStamp = e.timeStamp;
    pointerX = x;
    pointerY = y;
    const u = (x - p.x) / p.rx,
      v = (y - p.y) / p.ry;
    const d = Math.hypot(u, v);
    if (beat === 'star') {
      catchBall(p, x, y, recent ? ox : x, recent ? oy : y, false);
      return;
    }
    if (beat === 'peek') {
      if (
        peekFrom === 'edge' ||
        (peekFrom === 'invite' ? d < 1.23 : Math.hypot(x - eyeX, y - eyeY) > Math.max(14, p.radius * 0.11))
      )
        reveal();
      return;
    }
    if (beat && beat !== 'dust') return;
    if (beat === 'dust' && d < 1.14) stopBeat();
    const eye = Math.hypot(Math.abs(u) - 0.256, v + 0.12) < 0.282;
    if (!eye) holdEye = Infinity;
    else if (holdEye === Infinity || speed > 0.84 || Math.hypot(x - eyeX, y - eyeY) > 7) {
      eyeX = x;
      eyeY = y;
      holdEye = t;
    }
    const open =
      d > 1.14 &&
      y > layout.crown &&
      y < layout.heroBottom &&
      Math.hypot((ox - p.x) / p.rx, (oy - p.y) / p.ry) > 1.14;
    if (
      !open ||
      memory.turning ||
      t - swat < 0.52 ||
      t - spin < 1 ||
      t - giggle < 1.1 ||
      t - fling < 1 ||
      t - poked < 1.93 ||
      t - props.heart < 0.86
    )
      return;
    if (speed > 0.81 || (beat === 'dust' && speed > 0.32)) {
      if (!beat) begin('dust');
      marks.add(x, y);
      strokeAt = t;
      trailX = x;
      trailY = y;
      if (d < 1.64 && Math.abs(u) > 0.85 && t - chaseAt > 0.78) {
        chaseAt = t;
        chaseSide = Math.sign(u);
      }
    }
  }
  function dustMotion(p, t) {
    const k = 1 - ramp(t - strokeAt, 0.08, 0.35);
    if (k === 0) {
      stopBeat();
      return;
    }
    watch(p, trailX, trailY, k * 0.92);
    const chase = pulse(t - chaseAt, 0, 0.31) * k;
    p.x += chaseSide * chase * p.radius * 0.061;
    p.head += chase * chaseSide * 0.12;
    if (chaseSide > 0) p.wave = 0.63 * chase;
    else p.otherWave = 0.63 * chase;
    p.dilation = 0.46 * k;
  }
  function turnsMotion(p, t, busy) {
    const hero = p.q < 0.2;
    if (beat && !(beat === 'bump' ? p.q > 3.92 : beat === 'copy' ? Math.abs(p.q - tapZone) < 0.2 : hero))
      stopBeat();
    if (holdFinger >= 0 && !beat && t - pressedAt >= 0.35 && p.q > 3.92) {
      begin('bump');
      play('snuggle', pressSide * 0.5);
    }
    if (
      !beat &&
      hero &&
      about.hidden &&
      !busy &&
      !actor.held &&
      !sleeping &&
      !gone &&
      !point &&
      !memory.turning &&
      !p.bat &&
      !p.squeeze &&
      !p.biting &&
      !p.dozing
    ) {
      if (t - holdEye >= 0.45) hide('eyes');
      else if (
        p.personality !== 4 &&
        t - lastInput > nextPeek &&
        t - idleStart > nextPeek &&
        t > peekCooldown
      )
        hide('invite');
    }
    if (beat === 'star') starMotion(p, t);
    else if (beat === 'peek') peekMotion(p, t);
    else if (beat === 'copy') copyMotion(p, t);
    else if (beat === 'bump') bumpMotion(p, t);
    else if (beat === 'dust') dustMotion(p, t);
    p.playing = beat;
  }
  function outside(p) {
    if (beat === 'peek') reveal();
    else if (
      !beat &&
      p?.q < 0.2 &&
      !actor.held &&
      !sleeping &&
      clock() - scrollAt > 0.25 &&
      clock() - poked > 1.9 &&
      !memory.turning
    )
      hide('edge');
    gone = true;
    holdEye = Infinity;
    lastMove = since;
  }
  function inside() {
    gone = false;
    if (beat === 'peek' && peekFrom === 'edge') reveal();
  }

  function reset() {
    stopBeat();
    lastInput = idleStart = clock();
    awake = shiver = yawn = glance = props.star = props.heart = since;
    hold = letGo = fling = spin = giggle = flinch = glanceAtLens = cross = hug = since;
    nibble = swat = tap = lastTease = heroPet = lastTap = lastTime = since;
    nextGlance = clock() + 3.1;
    nextFidget = clock() + 6.6;
    linger = Infinity;
    sleeping = atRest = excited = tickled = false;
    drift = pawX = pawY = targetPawX = targetPawY = side = tapSide = pawWeight = 0;
    sequence = interest = excitement = direction = moved = glanceNo = 0;
    grip = tension = drowsy = 0;
    point = null;
    turns.length = 0;
    contact.reset();
    memory.stop();
  }
  reset();

  function activity(p, near) {
    const t = clock();
    lastInput = t;
    if (sleeping && p?.q < 0.24 && !near) return;
    if (sleeping && near && p?.q < 0.24) {
      awake = t;
      play('chirp', pan(p.x));
      announce('Wide awake!');
    }
    sleeping = false;
  }
  function bat(p, x, y) {
    if (p.q > 0.18 || clock() - swat < (p.personality === 1 ? 0.49 : 0.69)) return;
    swat = clock();
    pinnedBat = x !== undefined;
    swatX = x ?? hand.x;
    swatY = y ?? hand.y;
    struck = false;
  }
  function tickle(p) {
    if (clock() - giggle < 1.24 || (p.q > 0.2 && Math.abs(p.q - 2) > 0.18)) return;
    giggle = clock();
    memory.game(0.23);
    tickled = true;
    play('laugh', pan(p.x));
    announce('That tickles!');
    emit('note', 6, 0.1);
    bat(p);
  }
  // Match the incoming arm, then plant it in glass coordinates. The body can
  // breathe and turn behind a planted palm. All layers use the same two poses.
  function placePaws(p, base) {
    // The same transforms drive fur and eye occlusion, even on a tilted head.
    if (p.cover > 0.001) {
      const c = Math.cos(p.angle),
        s = Math.sin(p.angle);
      p.hiding = paws;
      for (let i = 0; i < 2; i++) {
        const paw = paws[i],
          dir = paw.side;
        const shy = dir === p.peekSide ? p.peek : 0;
        const wave = i ? p.wave : p.otherWave || 0;
        const x =
          lerp((i ? 0.925 : -0.915) + dir * 0.12 * wave, dir * (0.274 + 0.215 * shy) + p.lx * 0.08, p.cover) *
          p.rx;
        const y =
          lerp(i ? 0.167 - 0.44 * wave : 0.246 - 0.48 * wave, -0.116 + 0.438 * shy + p.ly * 0.087, p.cover) *
          p.ry;
        paw.x = p.x + x * c - y * s;
        paw.y = p.y + x * s + y * c;
        paw.w = p.rx * lerp(0.205, 0.313, p.cover);
        paw.h = p.ry * lerp(0.348, 0.339, p.cover);
        paw.angle = p.angle + lerp(i ? -0.82 - 0.99 * wave : 0.67 + 1.2 * wave, -dir * 0.38, p.cover);
      }
    }
    if (p.glass <= 0.48) return;
    p.paws = paws;
    const r = base.size * (p.cut === 2 ? 0.945 : 1);
    const c = Math.cos(p.angle),
      s = Math.sin(p.angle);
    for (const paw of paws) {
      const dir = paw.side,
        left = dir < 0,
        tap = p.pawSide === dir;
      const u = dir * (left ? 0.915 - 0.075 * p.glass : 0.925 - 0.085 * p.glass) * p.rx;
      const v = (left ? 0.246 + 0.134 * p.glass : 0.167 + 0.213 * p.glass) * p.ry;
      const arrive = ramp(p.glass, left ? 0.534 : 0.48, left ? 0.94 : 0.847);
      const load = pulse(arrive, 0.48, 1);
      const beat = tap ? p.tapScale : 0;
      const anchorX = base.x + dir * r * ((p.phone ? 0.902 : 0.973) + (left ? 0.008 : 0) + 0.017 * load);
      const anchorY = base.y + r * ((left ? 0.45 : 0.36) + load * 0.04);
      const reach = tap ? clamp(p.pawX * dir, -0.023, 0.049) : 0;
      const radius = r * (p.phone ? 0.312 : 0.342) * (left ? 1 : 1.026);
      paw.x = lerp(p.x + c * u - s * v, anchorX + dir * reach * r, arrive);
      paw.y = lerp(p.y + s * u + c * v, anchorY + (tap ? p.pawY * r * 0.54 : 0), arrive);
      paw.w = lerp((0.205 + 0.052 * p.glass) * p.rx, radius * (1.035 + 0.086 * load + beat * 0.84), arrive);
      paw.h = lerp(
        (left ? 0.348 - 0.08 * p.glass : 0.35 - 0.082 * p.glass) * p.ry,
        radius * (1 - 0.044 * load + beat * 0.42),
        arrive,
      );
      paw.angle = lerp(
        p.angle + (left ? 0.67 : -0.82) * (1 - p.glass) + dir * 0.24 * p.glass,
        dir * ((left ? 0.248 : 0.156) + load * 0.125 + 0.38 * beat - 0.043 * (p.perk || 0)),
        arrive,
      );
      paw.front = arrive;
      const cozy = p.cozy || 0;
      paw.halo = dir === pressSide ? cozy : 0;
      paw.w *= 1 + 0.066 * cozy + 0.044 * paw.halo;
      paw.h *= 1 + 0.045 * cozy;
      paw.angle += dir * 0.069 * cozy;
      paw.y -= cozy * r * 0.018;
      paw.pressure = cozy * 0.66 + load * 0.56 + beat * 3.1 + (p.perk || 0) * 0.135;
    }
  }
  function move(p, e, allowed) {
    const t = clock(),
      x = hand.x,
      y = hand.y;
    const dx = x - p.x,
      dy = y - p.y;
    const u = dx / p.rx,
      v = dy / p.ry,
      distance = Math.hypot(u, v);
    const hover = e.pointerType !== 'touch' && !e.buttons;
    observe(p, e, allowed && hover, !allowed);
    if (beat && beat !== 'dust') {
      activity(p, false);
      return;
    }
    // Keep tracking circles across open space without queuing a second swipe.
    memory.move(p, e, allowed && hover, beat === 'dust' ? null : bat);
    activity(p, allowed && distance < 1.6);
    if (beat === 'dust') return;
    if (p.q < 0.18 && hover && allowed && Math.abs(u) < 0.55 && v > 0.024 && v < 0.57) {
      if (linger === Infinity || Math.hypot(stillX - x, stillY - y) > 6) {
        stillX = x;
        stillY = y;
        linger = t;
      }
    } else linger = Infinity;
    if (!allowed) {
      lastTime = since;
      return;
    }
    if (p.glass > 0.94 && p.paws) {
      const paw = p.paws[u < 0 ? 0 : 1],
        s = paw.side;
      const ax = (x - paw.x) / p.radius;
      const ay = (y - paw.y) / p.radius;
      if (Math.hypot((x - paw.x) / paw.w, (y - paw.y) / paw.h) < 1.28) {
        if (t - tap > 0.54 || s !== tapSide) {
          tap = t;
          tapSide = s;
          play('glass', pan(x));
        }
        drift = t + 0.18;
        side = s;
        targetPawX = amount(ax * 0.38, 0.068);
        targetPawY = amount(ay * 0.4, 0.078);
        contact.mist(x, y, s);
      }
      return;
    }
    const elapsed = e.timeStamp - lastTime;
    if (elapsed < 6) return;
    if (elapsed > 210 || distance > 1.44) {
      direction = moved = 0;
      turns.length = 0;
      turnX = x;
    } else {
      const vx = (x - lastX) / elapsed;
      const speed = Math.hypot(x - lastX, y - lastY) / elapsed;
      const eyeLine = Math.abs((y + lastY) * 0.5 - p.y + 0.12 * p.ry) < 0.24 * p.ry;
      if (
        eyeLine &&
        p.macro < 0.3 &&
        Math.min(x, lastX) < p.x + p.rx * 0.53 &&
        Math.max(x, lastX) > p.x - p.rx * 0.53 &&
        speed > personalities[p.personality].swipe &&
        !memory.turning &&
        t - flinch > 0.31
      ) {
        flinch = t;
        memory.tease(false);
        if (p.personality === 2) play('gasp', pan(p.x));
      }
      if (p.extra === 4 && distance < 0.95 && t - glanceAtLens > 0.82) glanceAtLens = t;
      if (
        hover &&
        !memory.turning &&
        distance >= 0.92 &&
        distance < 1.32 &&
        Math.abs(u) > 0.74 &&
        speed > 0.1
      ) {
        if (t - lastTease < 0.22) moved += Math.min(elapsed, 46);
        else moved = 0;
        lastTease = t;
        if (moved > (p.personality === 1 ? 93 : 154)) {
          bat(p);
          moved = 0;
        }
      }
      if (!memory.turning && Math.abs(vx) > 0.17 && distance < 1.12 && v > -0.34 && v < 0.94) {
        const sign = Math.sign(vx);
        if (direction && sign !== direction && Math.abs(lastX - turnX) >= Math.min(31, p.rx * 0.14)) {
          turns.push(e.timeStamp);
          while (turns.length && e.timeStamp - turns[0] > 700) turns.shift();
          turnX = lastX;
          if (turns.length >= 3) {
            tickle(p);
            turns.length = 0;
          }
        }
        if (!direction) turnX = lastX;
        direction = sign;
      }
    }
    lastX = x;
    lastY = y;
    lastTime = e.timeStamp;
  }
  function press(p) {
    holdEye = Infinity;
    if (beat && (beat !== 'copy' || echo || clock() - tapClock > 0.605)) stopBeat();
    memory.stop();
    activity(p, true);
    linger = Infinity;
    tickled = false;
    if (p.q < 0.23 || Math.abs(p.q - 2) < 0.2) hold = clock();
  }
  function cancelHold() {
    if (tapCount) stopBeat();
    hold = since;
  }
  function release(p, distance, cancel) {
    const t = clock();
    const squeeze = hold >= 0 && t - hold >= 0.3 && distance < 9;
    hold = since;
    if (cancel || tickled) return true;
    if (squeeze) {
      stopBeat();
      letGo = t;
      memory.game(0.14);
      tension = Math.max(0.22, grip);
      play('squeak', pan(p.x));
      emit('dust', 10, 0.04);
      announce('Squish!');
      return true;
    }
    if (distance >= 9) return false;
    if (p.macro > 0.85) {
      if (hand.y > p.y - p.ry * 0.46 && Math.abs(hand.x - p.x) < p.rx * 0.67) {
        cross = t;
        play('chirp', pan(hand.x));
      }
      return true;
    }
    if (p.crew > 0.9) {
      heroPet = t;
      return false;
    }
    return p.glass > 0.8;
  }
  function tapped(p, n, physical, at) {
    if (beat && beat !== 'copy') stopBeat();
    poked = clock();
    const copying = record(p, at === undefined ? clock() : at * 0.001);
    memory.tease(true);
    activity(p, true);
    const t = clock();
    if (copying) return true;
    if (physical && t - lastTap < 0.34 && Math.hypot(hand.x - tapX, hand.y - tapY) < 42 && n !== 3) {
      spin = t;
      emit('star', 11, 0.09);
      play('star', pan(p.x));
      lastTap = since;
    } else {
      lastTap = physical ? t : since;
      tapX = hand.x;
      tapY = hand.y;
    }
    if (n > 0 && n !== 3) bat(p);
    if (n === 3) spin = giggle = since;
  }
  function prop(name, p, x, y) {
    stopBeat();
    if (name === 'star' && p.q < 0.2) {
      memory.game(0.21);
      launch(p, x, y);
      return;
    }
    activity(p, true);
    memory.game(0.21);
    props[name] = clock();
    lookX = x;
    lookY = y;
    play(name, pan(x));
    if (name === 'heart') {
      contact.trail('heart', p.color, x, y);
      emit('heart', 7, 0.08);
    }
  }
  function aim(target, eager) {
    if (target) {
      if (!point) play('chirp', pan(target.x));
      point = target;
    } else point = null;
    if (eager && !excited) hug = clock();
    excited = eager;
    lastInput = clock();
    linger = Infinity;
  }

  function idle(p, t, dt, busy) {
    const home = p.q < 0.14;
    const eligible = home && !busy && !actor.held && p.mood !== 4;
    if (eligible && !atRest) {
      idleStart = t;
      nextGlance = t + 3.3;
      nextFidget = t + 6.5;
    }
    atRest = eligible;
    if (!home) {
      linger = Infinity;
      sleeping = false;
      lastInput = t;
      drowsy = 0;
      return;
    }
    if (eligible && t - Math.max(lastInput, idleStart) >= 16.5) sleeping = true;
    drowsy = lerp(drowsy, sleeping ? 1 : 0, 1 - Math.exp(-dt * (sleeping ? 1.44 : 21)));
    if (drowsy > 0.004) {
      p.lids = Math.max(p.lids || 0, 1.04 * drowsy);
      if (drowsy > 0.64) p.mood = 4;
      p.dozing = drowsy;
      p.faceY = 7 * drowsy;
      p.angle += drowsy * (0.109 + 0.035 * Math.sin(t * 2.5));
      compress(p, 0.09 * drowsy);
    }
    if (eligible && !sleeping && t - lastInput > 1.35) {
      if (t >= nextGlance) {
        glance = t;
        glanceNo = (glanceNo + 1) % 3;
        lookX = p.w * [0.28, 0.79, 0.15][glanceNo];
        lookY = p.h * [0.22, 0.43, 0.55][glanceNo];
        nextGlance = t + 3.8 + Math.sin(t) * 0.57;
      }
      if (t >= nextFidget) {
        if (++sequence % 2 === 0) {
          yawn = t;
          idleSound('yawn', pan(p.x));
        } else shiver = t;
        nextFidget = t + 6.2;
      }
    }
    const focus = Math.max(
      windowed(t - glance, 0, 0.22, 0.9, 1.42) * ramp(t - lastInput, 0.6, 1.35),
      windowed(t - Math.max(props.star, props.heart), 0, 0.098, 0.68, 1.05),
    );
    if (focus > 0) {
      const dx = lookX - p.x,
        dy = lookY - p.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      p.lx = lerp(p.lx, dx / d, focus);
      p.ly = lerp(p.ly, dy / d, focus);
      p.head += (0.11 * focus * dx) / d;
    }
    const shake = pulse(t - shiver, 0, 0.49);
    p.angle += 0.068 * shake * Math.sin((t - shiver) * 55);
    ripple(p, t - shiver);
    const stretch = pulse(t - yawn, 0, 1.2);
    if (stretch > 0.001) {
      compress(p, -0.094 * stretch);
      p.lids = Math.max(p.lids || 0, 1.06 * stretch);
      p.yawn = stretch;
      p.wave = p.otherWave = stretch * 0.8;
    }
    const wake = t - awake;
    if (wake < 1) {
      hop(p, wake, 0.14, false);
      p.blink = wake < 0.104;
      p.surprise = pulse(wake, 0.06, 0.56);
    }
  }
  function motion(p, t, dt, pet, age, n) {
    if (beat === 'copy' && actor.held && hold >= 0 && t - hold >= 0.16) stopBeat();
    const hero = p.q < 0.24,
      studio = Math.abs(p.q - 2) < 0.2;
    const petting = pet > 0.01;
    const busy = (age < 1.6 && n !== -1) || t - giggle < 1.12 || t - spin < 0.9;
    if (!beat) idle(p, t, dt, busy);
    const rate = 1 - Math.exp(-dt * 11);
    interest = lerp(interest, point && studio ? 1 : 0, rate);
    excitement = lerp(excitement, excited && p.glass > 0.9 ? 1 : 0, rate);
    if (interest > 0.003 && studio) {
      p.angle += interest * (p.phone ? 0.03 * p.lx : 0.064);
      p.x += interest * p.rx * p.lx * 0.048;
      p.y += interest * p.ry * p.ly * 0.072;
      p.eager = interest;
    }
    const star = t - props.star,
      heart = t - props.heart;
    const love = hero ? pulse(heart, 0, 1.47) : 0;
    p.dilation = Math.max(love, hero ? pulse(star, 0, 1) : 0, excitement, interest * 0.4);
    p.blush = Math.max(pet, love);
    if (p.extra === 3) p.sway += pet * 0.165 * Math.sin(t * 14);
    if (p.extra === 4 && t - glanceAtLens < 0.54) p.glint = (t - glanceAtLens) / 0.54;
    if (p.extra === 2 && p.glint === undefined) p.glint = clamp(((t % 5.4) - 3.5) * 1.28);
    if (!beat && (hero || studio)) {
      if (hero) {
        hop(p, star, 0.155, false);
        compress(p, 0.084 * pulse(heart, 0, 0.3) - 0.049 * pulse(heart, 0.3, 0.54));
        p.tuck = love * 0.63;
      }
      if (n === 0 && spin < t - 1.1) {
        const tempo = personalities[p.personality].hop;
        hop(p, age * tempo, 0.145 * tempo, false);
      } else if (n > 0 && n < 3) compress(p, 0.142 * pulse(age, 0, 0.112) - 0.06 * pulse(age, 0.094, 0.27));
      const double = t - spin;
      if (double < 1.19) hop(p, double, 0.204, true);
      const laugh = Math.max(pulse(t - giggle, 0, 1.15), n === 1 && double > 1.1 ? pulse(age, 0, 1.03) : 0);
      if (laugh > 0.001) {
        p.giggle = laugh;
        p.blush = Math.max(laugh, p.blush);
        p.lids = Math.max(p.lids || 0, laugh * 1.29);
        p.angle += Math.sin(t * 29) * laugh * 0.114;
        p.flap = laugh;
        p.hop += Math.sin(t * 23) * 1.75 * laugh;
        p.mood = 0;
        compress(p, 0.104 * laugh * Math.abs(Math.sin(t * 18)));
      }
      const recoil = t - flinch;
      if (recoil < 0.55) {
        const sensitivity = p.personality === 3 ? 0.19 : p.personality === 2 ? 1.28 : 1;
        p.lids = Math.max(p.lids || 0, sensitivity * 1.48 * pulse(recoil, 0, 0.224));
        p.angle -= sensitivity * 0.104 * pulse(recoil, 0, 0.29);
        p.y += sensitivity * 0.057 * p.ry * pulse(recoil, 0, 0.38);
        p.grin = pulse(recoil, 0.17, 0.55);
      }
      if (petting) p.hop += 0.93 * Math.sin(t * 17) * pet;
      const held = hold >= 0 && actor.held ? ramp(t - hold, 0.3, 0.62) : 0;
      grip = lerp(grip, held, 1 - Math.exp(-dt * (held ? 22 : 33)));
      const off = t - letGo;
      const spring = off < 0.74 ? tension * Math.sin(off * 24) * Math.exp(-off * 6.7) : 0;
      if (grip > 0.001 || off < 0.74) {
        p.squeeze = grip;
        p.tuck = Math.max(p.tuck || 0, grip);
        p.angle += 0.091 * grip * p.lx;
        p.dilation = Math.max(p.dilation, grip * 0.82);
        compress(p, grip * 0.31 - spring * 0.26);
        ripple(p, off);
      }
      const fly = t - fling;
      if (fly < 1.04) {
        const momentum = Math.sin(fly * 16) * Math.exp(-fly * 5);
        p.angle += 0.47 * momentum * flingSide;
        p.kick = pulse(fly, 0, 0.54);
        p.hop += 1.92 * p.kick * Math.sin(fly * 21);
        compress(p, 0.127 * pulse(fly, 0.178, 0.342) - 0.052 * pulse(fly, 0.31, 0.49));
        ripple(p, fly - 0.234, 1.38);
        p.lids = Math.max(p.lids || 0, 1.16 * pulse(fly, 0.27, 0.46));
      }
      if (p.flap) {
        p.wave = Math.max(p.wave, p.flap * (0.74 + 0.62 * Math.sin(t * 28)));
        p.otherWave = p.flap * (0.74 + 0.62 * Math.sin(t * 28 + 0.84));
      }
    }
    if (!beat && hero && !actor.held) {
      if (t - linger > personalities[p.personality].bite - 0.16 * memory.playful && !busy && t - nibble > 2) {
        nibble = t;
        biteX = hand.x;
        biteY = hand.y;
        bit = false;
        linger = Infinity;
      }
      const bite = t - nibble;
      if (bite < 1.03) {
        const extend = windowed(bite, 0, 0.251, 0.379, 0.79);
        const pull = pulse(bite, 0.305, 0.66);
        const dx = amount((biteX - p.x) / p.rx, 0.54);
        const dy = amount((biteY - p.y) / p.ry - 0.337, 0.27);
        p.x += dx * p.rx * (extend * 0.61 - pull * 0.23);
        p.y += dy * p.ry * extend * 0.67;
        p.angle -= 0.29 * dx * extend;
        p.chomp = pulse(bite, 0.201, 0.478);
        p.grin = pulse(bite, 0.34, 1.03);
        p.tuck = extend;
        p.mood = 0;
        p.dilation = extend;
        p.biting = extend;
        if (bite >= 0.252 && !bit) {
          bit = true;
          play('chirp', pan(biteX));
          contact.tug(biteX, biteY);
          announce('Nom!');
        }
      }
      const batAge = t - swat;
      if (batAge < 0.57) {
        const reach = windowed(batAge, 0.062, 0.179, 0.212, 0.535);
        if (!pinnedBat && batAge < 0.181) {
          swatX = hand.x;
          swatY = hand.y;
        }
        const dir = swatX < p.x ? -1 : 1;
        p.angle += dir * (-0.09 * pulse(batAge, 0, 0.095) + 0.13 * reach);
        p.x += dir * reach * p.rx * 0.069;
        p.bat = reach;
        p.batSide = dir;
        p.targetX = swatX;
        p.targetY = swatY;
        if (batAge >= 0.177 && !struck) {
          struck = true;
          contact.bat(swatX, swatY);
          play('bat', pan(swatX));
        }
      }
    }
    if (p.macro > 0.74) {
      if (petting && !p.blink) p.lids = Math.min(p.lids || 0, 0.38);
      p.cross = windowed(t - cross, 0, 0.13, 0.47, 0.84);
      p.dilation = p.cross * 0.55;
      p.blush = pet;
    }
    if (p.crew > 0.85) {
      if (pet > 0.34 && t - heroPet > 0.95) heroPet = t;
      if (n === 3 && age >= 0.84 && age < 1.75) p.sympathy = age - 0.84;
      else p.sympathy = t - heroPet;
      compress(p, 0.104 * pulse(p.sympathy, 0, 0.132) - 0.061 * pulse(p.sympathy, 0.11, 0.35));
      ripple(p, p.sympathy - 0.12);
    }
    if (p.glass > 0.85) {
      const tapAge = t - tap;
      const active = 1 - ramp(t - drift, 0, 0.49);
      pawWeight = lerp(pawWeight, side * active, rate);
      pawX = lerp(pawX, targetPawX, rate);
      pawY = lerp(pawY, targetPawY, rate);
      p.pawSide = side;
      p.pawX = pawX * Math.abs(pawWeight);
      p.pawY = pawY * Math.abs(pawWeight);
      p.tapScale = pulse(tapAge, 0, 0.244) * 0.115 - pulse(tapAge, 0.225, 0.423) * 0.043;
      p.x += p.rx * pawWeight * 0.028;
      p.angle += 0.026 * pawWeight;
      p.y -= excitement * p.ry * (0.038 + 0.028 * Math.sin((t - hug) * 14));
      p.perk = excitement;
      ripple(p, t - hug, 1.18);
    }
    turnsMotion(p, t, busy);
    memory.act(p, t, dt, pet, busy || !!beat, hop, ripple);
  }
  return {
    contact,
    placePaws,
    down,
    lift,
    outside,
    inside,
    get active() {
      return beat;
    },
    layout(space) {
      layout = space;
      const title = document.querySelector('h1');
      layout.ceiling = title.offsetTop + title.offsetHeight;
      stopBeat();
    },
    paint(c, p) {
      marks.paint(c, p, beat === 'star' ? ball : null);
    },
    // Snapshots are requested only by the film clock.
    inspect() {
      return {
        beat,
        ball: beat === 'star' ? ball : null,
        echo,
        taps: tapCount,
        dust: marks.count,
        source: peekFrom,
        top: layout.ceiling,
        floor: layout.heroBottom,
      };
    },
    control(poke) {
      if (poke && (!beat || beat === 'copy')) return;
      stopBeat();
      memory.stop();
      lastInput = clock();
      linger = Infinity;
    },
    memory,
    props,
    reset,
    motion,
    move,
    press,
    cancelHold,
    release,
    tapped,
    prop,
    aim,
    get focus() {
      return point;
    },
    get tickled() {
      return tickled;
    },
    fling() {
      fling = clock();
      flingSide = actor.pullx < 0 ? -1 : 1;
    },
    leave() {
      stopBeat();
      memory.stop();
      linger = Infinity;
      lastTime = since;
    },
    clear() {
      stopBeat(true);
      memory.stop();
      activity(null, false);
      linger = Infinity;
    },
  };
}
