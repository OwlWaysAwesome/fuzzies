import { personalities } from './engine/temper.js';
import { clamp, lerp, bump, hash, span, ramp } from './engine/stage.js';
import { play, rub, stopRub } from './foley.js';
import { createPlay } from './engine/play.js';
const note = new Path2D(
  'M-.14 -.72L.74 -1V.37C.74 1.05 -.24 1.08 -.18 .54Q-.14 .18 .53 .14V-.49L.06 -.35V.61C.06 1.2 -.99 1.22 -.91 .68Q-.85 .32 -.14 .36Z',
);

const tau = 2 * Math.PI;
const star = new Path2D(
  'M0 -1L.27 -.37L.96 -.28L.47 .18L.59 .83L0 .52L-.59 .83L-.47 .18L-.96 -.28L-.27 -.37Z',
);
const glint = new Path2D('M0 -1Q.12 -.15 1 0Q.12 .15 0 1Q-.12 .15 -1 0Q-.12 -.15 0 -1');
const heart = new Path2D('M0 .94 C-2 -.5 -.59 -1.54 0 -.63 C.59 -1.54 2 -.5 0 .94');
const colors = ['#ff5881', '#6431db', '#ffa60a', '#ffc809', '#199ad9', '#ea4689'];
const resting = () => document.documentElement.classList.contains('still');
const between = (v, a, b) => v >= a && v < b;
const messages = ['High five!', 'That tickles!', 'Seeing stars!', 'Ah… ah… ACHOO!'];
export function createLife(actor, clock, announce, hand) {
  const sprites = [...document.querySelectorAll('.coats img')];
  const particles = [],
    strokes = [],
    trail = new Float32Array(56);
  const action = createPlay(actor, clock, hand, sprites, emit, announce);
  const pan = () => clamp((2 * actor.x) / innerWidth - 1, -1, 1);
  const pressSpot = new Float32Array(4);
  let tipVelocity = 0,
    tipAngle = 0,
    prevImpulse = 0;
  let speedTarget = 0,
    speedNow = 0,
    soundHat = null,
    sniffed = false;
  let count = 0,
    reaction = -1,
    start = -5,
    sneeze = false,
    hat = -5,
    expression = -5,
    change = -5,
    previousCut = 0,
    dye;
  let last = null,
    bucket = -1,
    brushing = 0,
    petted = -5,
    stroke = [0, 0, 0, 0],
    petEnergy = 0,
    petLean = 0,
    petDx = 0,
    petVx = 0,
    prevAngle = 0,
    prop = 0,
    velocity = 0,
    prevTime = 0,
    wasWink = false,
    winkEnd = -5;
  function emit(type, n, delay = 0) {
    if (resting()) return;
    const dust = type === 'dust',
      t = clock(),
      love = type === 'heart';
    const center = Math.min(actor.size, innerHeight * 0.33);
    for (let i = 0; i < n; i++) {
      const angle = dust ? Math.random() * tau : Math.PI * (1.07 + 0.86 * Math.random());
      const speed = center * (dust ? 1.1 + Math.random() * 3.6 : 1.05 + Math.random() * 1.2);
      const x = actor.x + actor.pullx * 0.45 + center * Math.cos(angle) * (dust ? 0.18 : 0.84);
      const y = actor.y + actor.pully * 0.45 + center * Math.sin(angle) * (dust ? 0.18 : 0.85);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed * (love ? 0.44 : 1),
        vy: love ? -center * 0.98 : Math.sin(angle) * speed,
        type,
        born: t + delay + Math.random() * 0.09,
        ttl: dust ? 1.14 : 0.91,
        r: Math.max(7, center * (0.042 + Math.random() * 0.08)),
        hue: i % 6,
        spin: Math.random() * 6 - 3,
      });
    }
    if (particles.length > 96) particles.splice(0, particles.length - 96);
    actor.flash('thrilled', 0.54);
  }

  function reset() {
    action.reset();
    pressSpot.fill(0);
    tipAngle = tipVelocity = prevImpulse = 0;
    speedTarget = speedNow = 0;
    soundHat = null;
    stopRub();
    particles.length = strokes.length = 0;
    last = dye = null;
    reaction = -1;
    start = hat = expression = petted = change = winkEnd = -5;
    brushing = prop = velocity = prevTime = petEnergy = petLean = petDx = petVx = 0;
    stroke[0] = stroke[1] = stroke[2] = stroke[3] = 0;
    wasWink = false;
  }
  function poke(p, physical, at) {
    const n = count % 4;
    if (!resting() && action.tapped(p, n, physical, at)) {
      reaction = -1;
      start = -5;
      particles.length = 0;
      play('knock', pan());
      return;
    }
    count++;
    announce(messages[n]);
    play(p.personality === 4 ? 'hum' : p.personality === 1 ? 'trill' : 'boop', pan());
    if (resting()) {
      if (n === 3) play('sneeze');
      return;
    }
    reaction = n;
    start = clock();
    sneeze = false;
    sniffed = false;

    if (n === 0) emit('spark', 9, 0.085);
    if (n === 1) emit('heart', 4);
  }
  function brush(e, p) {
    if (
      resting() ||
      action.active ||
      !p ||
      (actor.held && e.pointerType !== 'touch') ||
      (e.buttons && e.pointerType !== 'touch')
    )
      return;
    const x = e.clientX,
      y = e.clientY,
      now = e.timeStamp;
    const dx = x - p.x,
      dy = y - p.y;
    if (Math.hypot(dx / p.rx, dy / p.ry) > 1.1) {
      last = null;
      brushing = 0;
      return;
    }
    if (last) {
      const dt = now - last.now;
      if (dt < 6) return;
      if (dt < 205) {
        const vx = (x - last.x) / dt,
          vy = (y - last.y) / dt;
        const speed = Math.hypot(vx, vy);
        if (speed > 0.025) {
          const scale = Math.min(1.65, 1 / speed);
          petted = clock();
          action.memory.pet(dt, speed);
          const eagerness = personalities[p.personality].pet * (1 + action.memory.affection * 0.49);
          speedTarget = clamp(speed * 0.83);
          brushing += dt;
          // Build petting warmth gradually over ~280ms of brushing so grazing the edge never jolts.
          petEnergy = clamp(
            petEnergy + Math.min(dt, 40) * 0.0032 * eagerness * clamp(speed * 1.4, 0.35, 1),
            0,
            1,
          );
          const tvx = vx * scale,
            tvy = vy * scale;
          stroke[0] = dx;
          stroke[1] = dy;
          stroke[2] = lerp(stroke[2], tvx, 0.24);
          stroke[3] = lerp(stroke[3], tvy, 0.24);
          const c = Math.cos(p.angle),
            s = Math.sin(p.angle);
          const sample = {
            x: (dx * c + dy * s) / p.rx,
            y: (dy * c - dx * s) / p.ry,
            vx: stroke[2],
            vy: stroke[3],
            t: petted,
          };
          const step = Math.floor(petted / 0.043);
          if (strokes.length && step === bucket) strokes.pop();
          bucket = step;
          strokes.push(sample);
          if (strokes.length > 14) strokes.shift();
          if (brushing >= Math.max(460, 1240 / eagerness) && p.glass < 0.5) {
            brushing = 0;
            if (p.macro < 0.25) emit('heart', 6);
            action.contact.trail('fluff', p.color, x, y);
            announce('Happy purrs!');
          }
        }
      } else if (dt >= 205) brushing = 0;
    }
    last = { x, y, now };
  }
  function dress(before, next, point) {
    reaction = -1;
    if (resting()) return;
    const t = clock();
    if (before.mood !== next.mood) {
      expression = t;
      actor.blinkIn = next.mood === 2 ? 4 : 2;
      if (next.mood === 1) emit('star', 3);
    }
    if (before.extra !== next.extra) {
      hat = next.extra ? t : -5;
      soundHat = ['', 'bow', 'crown', 'sprout', 'shades'][next.extra];
    }
    if (before.color !== next.color && point) {
      const x = point.x - actor.x,
        y = point.y - actor.y,
        d = Math.max(1, Math.hypot(x, y));
      dye = { x: x / d, y: y / d, color: before.color, t };
      action.contact.trail('dye', next.color, point.x, point.y);
      play('boop', pan());
    }
    if (before.cut !== next.cut) {
      if (t - change > 0.145) previousCut = before.cut;
      change = t;
      emit('dust', 15, 0.14);
      play('boop', pan());
    }
  }
  function animate(p, t, a) {
    const dt = t - start,
      elapsed = t - hat,
      r = p.size;
    if (p.quiet) return;
    if (action.active && action.active !== 'dust') reaction = -1;
    const firstStep = prevTime === 0;
    const seconds = firstStep ? 0 : clamp(t - prevTime, 0, 0.05);
    prevTime = t;
    const rate = [2.37, 2.94, 2.9, 4.72, 1.25][p.mood];
    const phase = t * rate + 0.225 * Math.sin(t * 1.72);
    const bob = Math.sin(phase),
      shift = Math.sin(phase * 0.54);
    const asleep = p.mood === 4,
      chill = p.mood === 3,
      wow = p.mood === 2;
    const balance = shift * 0.034 + (chill ? 0.067 * Math.sin(phase) : 0);
    const breath = bob * (asleep ? 0.032 : 0.016) + 0.006 * Math.cos(t * 4.11);
    const bounce = wow
      ? 0.042 + 0.032 * Math.abs(bob)
      : chill
        ? 0.038 * Math.sin(phase * 2)
        : Math.cos(phase * 0.57) * 0.012;
    p.y += r * (0.5 * breath - bounce + (asleep ? 0.072 : 0));
    p.x += r * balance * 0.4;
    p.ry *= 1 - breath - (asleep ? 0.1 : 0) + (wow ? 0.026 : 0);
    p.rx *= 1 + breath + (asleep ? 0.048 : 0);
    p.angle += balance + (p.mood === 1 ? 0.066 : asleep ? 0.1 : 0);
    p.hop += 0.27 * Math.sin(phase * 0.54);
    p.head = 0.052 * p.lx - 0.36 * balance;
    // Smooth both blink closing and blink opening so eyelids never pop open in 1 frame.
    if (a.wink > 0) {
      wasWink = true;
      a.blinkIn = Math.min(a.blinkIn, [4.35, 2.45, 5.5, 2.93, 6][p.mood]);
    } else if (wasWink) {
      wasWink = false;
      winkEnd = t;
    }
    if (a.blinkIn > 0 && a.blinkIn < 0.103) p.lids = Math.max(p.lids || 0, 1 - a.blinkIn / 0.103);
    const openAge = t - winkEnd;
    if (openAge >= 0 && openAge < 0.085) p.lids = Math.max(p.lids || 0, 1 - openAge / 0.085);
    if (seconds > 0 && t - petted > 0.085) petEnergy *= Math.exp(-3.4 * seconds);
    const warmth = petEnergy * petEnergy * (3 - 2 * petEnergy);
    const leanBlend =
      seconds > 0 ? 1 - Math.exp(-(warmth > petLean ? 7.5 + 3 * action.memory.affection : 5.5) * seconds) : 0;
    const velBlend = seconds > 0 ? 1 - Math.exp(-6.5 * seconds) : 1;
    petLean += (warmth - petLean) * leanBlend;
    petDx += (clamp(stroke[0], -r * 0.65, r * 0.65) - petDx) * velBlend;
    petVx += (stroke[2] - petVx) * velBlend;
    if (petLean < 0.002 && warmth < 0.002) {
      petLean = 0;
      petEnergy = 0;
      stroke[2] *= 0.85;
      stroke[3] *= 0.85;
    }
    speedNow += ((t - petted < 0.095 ? speedTarget : 0) - speedNow) * velBlend;
    rub(
      speedNow,
      clamp(petLean * (1 + 0.27 * action.memory.affection + (p.personality === 4 ? 0.34 : 0))),
      clamp((2 * hand.x) / p.w - 1, -1, 1),
    );
    p.sweep = petVx * petLean;
    while (strokes.length && t - strokes[0].t > 1.55) strokes.shift();
    if (strokes.length) {
      trail.fill(0);
      const full = strokes.length === 14;
      const newest = strokes[strokes.length - 1].t;
      for (let i = 0; i < strokes.length; i++) {
        const s = strokes[i];
        const age = Math.max(0, t - s.t);
        const intro = clamp(age / 0.065, 0, 1);
        let fade = Math.exp(-1.54 * age) * intro * (0.59 + 0.41 * petLean) * (1 - ramp(age, 0.99, 1.51));
        if (full && i === 0) fade *= clamp(1 - (t - newest) / 0.043, 0, 1);
        const o = i * 4;
        trail[o] = s.x;
        trail[o + 1] = s.y;
        trail[o + 2] = s.vx * fade;
        trail[o + 3] = s.vy * fade;
      }
      p.trail = trail;
      p.trailCount = strokes.length;
    } else {
      p.trail = null;
      p.trailCount = 0;
    }
    if (petLean > 0.005) {
      p.lids = Math.max(p.lids || 0, petLean * 0.62);
      p.angle += 0.068 * petLean * petVx;
      p.x += petDx * petLean * 0.075;
      p.ry *= 1 - 0.048 * petLean;
    }
    p.dx = a.pullx * 0.76;
    p.dy = a.pully * 0.73;
    p.x += 0.48 * p.dx;
    p.y += 0.48 * p.dy;
    p.angle += p.dx * 0.00067;
    p.rx *= 1 + 0.47 * a.press + (Math.abs(p.dx) / r) * 0.13;
    p.ry *= 1 - 0.48 * a.press + (Math.abs(p.dy) / r) * 0.12;
    const poof = t - change;
    p.poof = bump((poof - 0.115) / 0.373);
    if (poof < 0.65) {
      if (poof < 0.145) p.cut = previousCut;
      const jump =
        0.131 * bump(poof / 0.145) -
        0.137 * bump((poof - 0.145) / 0.256) +
        0.043 * bump((poof - 0.39) / 0.25);
      p.rx *= 1 - jump;
      p.ry *= 1 - 0.9 * jump;
      p.ripple += jump * 3;
    }
    if (dye && t - dye.t < 0.66) {
      const k = (t - dye.t) / 0.66;
      p.dye = {
        x: p.x + dye.x * r,
        y: p.y + dye.y * r,
        color: dye.color,
        r: r * 2.65 * (1 - (1 - k) ** 1.7) + 40 * k,
      };
      p.angle += 0.064 * Math.sin(34 * k) * bump(k);
    }
    if (p.extra === 3) p.sway = -p.lx * 0.18 + Math.sin(t * 3.2) * 0.068 + petVx * petLean * 0.14;
    if (p.extra === 4) p.angle -= 0.056;
    if (between(elapsed, 0, 1.16) && p.extra) {
      const shades = p.extra === 4,
        fall = shades ? 0.43 : 0.325;
      const v = elapsed - fall;
      p.drop =
        v < 0
          ? -(shades ? 125 : 156) * (1 - (elapsed / fall) ** 2)
          : 18 * Math.sin(v * 23) * Math.exp(-v * 8.6);
      p.ly = lerp(-1, p.ly, clamp(v * 4));
      p.glint = clamp(v * 1.6);
      if (p.phone && p.q > 1.72 && p.q < 2.26 && !shades) {
        const bow = 0.147 * bump((elapsed + 0.055) / 0.43);
        p.ry *= 1 - bow;
        p.rx *= 1 + 0.41 * bow;
        p.y += bow * r * 0.76;
      }
      if (v > 0) {
        if (soundHat) {
          play(soundHat, pan());
          soundHat = null;
        }
        const impact = 0.105 * Math.sin(v * 24) * Math.exp(-v * 7);
        p.ry *= 1 - impact;
        p.rx *= 1 + impact * 0.45;
        p.y += impact * r * 0.7;
      }
    }
    if (wow && t - expression < 0.67) p.y -= p.ry * 0.106 * bump((t - expression) / 0.64);
    p.wake = p.q * 5 + t * 0.28;
    if (p.q < 0.26 || Math.abs(p.q - 2) < 0.19 || (p.crew > 0.88 && reaction === 3)) {
      switch (reaction) {
        case 0:
          if (dt < 1.12) {
            p.wave = 1.24 * Math.abs(Math.sin(Math.max(0, dt - 0.08) * 9)) * bump(dt / 1.12);
            p.angle -= 0.13 * bump(dt / 1.12);
          }
          break;
        case 2:
          if (dt < 1.98) {
            p.dizzy = dt;
            p.lx = Math.cos(dt * 11);
            p.ly = Math.sin(dt * 11);
            p.angle += 0.24 * Math.sin(dt * 12) * bump(dt / 2);
            p.mood = 2;
          }
          break;
        case 3:
          if (dt < 0.84) {
            if (dt >= 0.44 && !sniffed) {
              play('sniff', pan());
              sniffed = true;
            }
            const k = dt / 0.84;
            p.ly = -k;
            p.rx *= 1 - 0.16 * k;
            p.ry *= 1 + 0.13 * k;
            p.mood = 2;
            p.angle += k * Math.sin(dt * 49) * 0.074;
          } else if (dt < 1.88) {
            if (!sneeze) {
              actor.poke(6);
              sneeze = true;
              emit('dust', 46);
              play('sneeze', pan());
              action.contact.blow(p);
            }
            p.sneeze = bump((dt - 0.84) / 1.04);
            p.blink = dt < 1.36;
            p.mood = 0;
            p.x += Math.sin(dt * 49) * p.rx * 0.032 * p.sneeze;
          }
          break;
      }
    }
    action.motion(p, t, seconds, petLean, dt, reaction);
    // Crest rotation has inertia of its own. A second, faster signal runs through the tips.
    if (firstStep) {
      prevAngle = p.angle;
    } else if (seconds > 0) {
      const turn = clamp(p.angle - prevAngle, -0.32, 0.32);
      prevAngle = p.angle;
      velocity -= turn * 13;
      const n = Math.max(1, Math.ceil(seconds / 0.014));
      for (let j = 0; j < n; j++) {
        velocity += ((-206 * prop - 13 * velocity) * seconds) / n;
        prop += (velocity * seconds) / n;
      }
      prop = clamp(prop, -0.24, 0.24);
      p.lag = prop * 0.25 - turn * 0.31;
    } else {
      p.lag = prop * 0.25;
    }
    // Tips settle after the center. The filter follows impulses, not the scroll position.
    const impulse = p.ripple + a.press * 1.25;
    tipVelocity += clamp(impulse - prevImpulse, -0.51, 0.51) * 3.1;
    prevImpulse = impulse;
    for (let sub = 0; sub < 3; sub++) {
      tipVelocity += ((-390 * tipAngle - 29 * tipVelocity) * seconds) / 3;
      tipAngle += (tipVelocity * seconds) / 3;
    }
    p.lag += clamp(tipAngle, -0.062, 0.062);
    p.propAngle = clamp(prop * (p.extra === 1 ? 1.72 : 1), -0.26, 0.26);
    if (p.extra === 1 && elapsed > 0.325)
      p.propAngle += 0.16 * Math.sin((elapsed - 0.325) * 25) * Math.exp(-6 * (elapsed - 0.325));
    p.propY = 3 * p.rebound - 6 * p.land + p.dy * 0.018;
  }
  function contactSpot(p) {
    if (p.quiet) return;
    const grip = actor.held ? 0.15 + 0.79 * (p.squeeze || 0) : 0;
    const brushing = clock() - petted < 0.13 ? 0.37 * petLean : 0;
    const strength = Math.max(grip, brushing);
    if (strength > 0) {
      const x = hand.x - p.x - 0.48 * p.dx,
        y = hand.y - p.y - 0.48 * p.dy;
      const c = Math.cos(p.angle),
        s = Math.sin(p.angle);
      const a = (x * c + y * s) / p.rx,
        b = (y * c - x * s) / (p.ry * 0.966);
      if (pressSpot[2] < 0.005) {
        pressSpot[0] = a;
        pressSpot[1] = b;
      } else {
        pressSpot[0] += 0.48 * (a - pressSpot[0]);
        pressSpot[1] += 0.48 * (b - pressSpot[1]);
      }
    }
    pressSpot[2] += (strength - pressSpot[2]) * (strength > 0 ? 0.29 : 0.14);
    if (pressSpot[2] < 0.002) pressSpot[2] = 0;
    pressSpot[3] = 0.228 - 0.112 * p.macro + 0.068 * (p.squeeze || 0);
    p.pressSpot = pressSpot;
  }
  function ink(c, p) {
    if (resting()) return;
    const t = clock();
    // Reversible lint and whistle marks live on the film clock. Holding
    // the scroll holds each particle on its ballistic path.
    if (p.q > 1.09 && p.q < 1.73) {
      for (let i = 1; i <= (p.phone ? 24 : 46); i++) {
        const age = span(p.q, 1.09 + hash(i) * 0.2, 1.52 + hash(i + 137) * 0.21);
        if (!age || age === 1) continue;
        const arc = hash(i * 16) * tau,
          speed = 0.3 + 0.48 * hash(i * 12);
        const size = (4 + 9 * hash(i * 8)) * bump(age);
        c.save();
        c.translate(
          p.w * (0.5 + Math.cos(arc) * speed * (0.28 + age)),
          p.h * (0.61 + Math.sin(arc) * speed * (age + 0.21) - age * 0.4 + 0.61 * age * age),
        );
        c.scale(size, size);
        c.rotate(age * 6 + arc);
        if (i % 3 && sprites[i % 6].naturalWidth) c.drawImage(sprites[i % 6], -1, -1, 2, 2);
        else {
          c.fillStyle = i % 2 ? '#fff8ec' : '#5823c9';
          c.fill(glint);
        }
        c.restore();
      }
    }
    if (p.whistle) {
      c.save();
      c.translate(p.x + p.rx * 0.3, p.y + p.ry * 0.21);
      c.scale(p.rx / 100, p.ry / 100);
      c.strokeStyle = '#311640';
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        c.rotate(i === 0 ? -0.48 : 0.41);
        c.beginPath();
        c.moveTo(6, 0);
        c.lineTo(12 + 12 * p.wave, 0);
        c.stroke();
      }
      c.restore();
    }
    if (p.dizzy !== undefined) {
      for (let i = 0; i < 5; i++) {
        const k = p.dizzy * 6 + (i * tau) / 5;
        c.save();
        c.globalAlpha = p.stars ?? 1;
        c.translate(p.x + Math.sin(k) * p.rx * 0.94, p.y + p.ry * (-0.735 + 0.172 * Math.cos(k)));
        c.rotate(k);
        c.scale(0.132 * p.rx, 0.132 * p.rx);
        c.fillStyle = i % 2 ? '#ffca18' : '#7333e2';
        c.fill(star);
        c.restore();
      }
    }
    if (p.sneeze) {
      c.save();
      c.translate(p.x, p.y - p.ry * 0.64);
      c.rotate(-0.16);
      c.scale(0.7 + 0.36 * p.sneeze, 0.7 + 0.36 * p.sneeze);
      c.globalAlpha = clamp(p.sneeze * 4);
      c.font = '700 ' + Math.min(innerWidth * 0.15, p.rx * 0.49) + 'px Fredoka';
      c.textAlign = 'center';
      c.lineJoin = 'round';
      c.lineWidth = p.rx * 0.056;
      c.strokeStyle = '#fff';
      c.fillStyle = '#5120bc';
      c.strokeText('ACHOO!', 0, 0);
      c.fillText('ACHOO!', 0, 0);
      c.restore();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const u = particles[i],
        age = t - u.born,
        k = age / u.ttl;
      if (k >= 1) {
        particles.splice(i, 1);
        continue;
      }
      if (age < 0) continue;
      const r = u.r * (0.7 + 0.42 * bump(k)),
        dust = u.type === 'dust';
      c.save();
      c.translate(u.x + u.vx * age, u.y + u.vy * age + (u.type === 'heart' ? 0 : 240) * age * age);
      c.globalAlpha = clamp((1 - k) * 3);
      c.rotate(u.spin * age);
      c.scale(r, r);
      if (dust && sprites[u.hue]?.naturalWidth) c.drawImage(sprites[u.hue], -1, -1, 2, 2);
      else {
        c.fillStyle = u.type === 'heart' ? '#ff3472' : colors[u.hue];
        c.fill(u.type === 'heart' ? heart : u.type === 'star' ? star : u.type === 'note' ? note : glint);
      }
      c.restore();
    }
    action.contact.paint(c, p);
    action.paint(c, p);
  }

  return {
    action,
    contactSpot,
    reset,
    animate,
    ink,
    brush,
    dress,
    poke,
    emit,
    fling() {
      action.fling();
      emit('dust', 18);
      play('boop');
    },
  };
}
