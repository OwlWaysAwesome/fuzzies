// A mood sets the response times. Fleeting reactions never change the selected look.
import { clamp, lerp, ramp, pulse, windowed } from './stage.js';
import { play, idleSound } from '../foley.js';

export const personalities = [
  { gaze: 10.4, hop: 1.12, swipe: 1.67, swat: 1.48, bite: 2.46, pet: 1.13 },
  { gaze: 11.5, hop: 1.04, swipe: 1.73, swat: 1.01, bite: 1.86, pet: 1.02 },
  { gaze: 14.1, hop: 1.02, swipe: 1.08, swat: 1.51, bite: 2.31, pet: 1.03 },
  { gaze: 4.1, hop: 0.82, swipe: 2.5, swat: 2.26, bite: 2.81, pet: 1.12 },
  { gaze: 3.6, hop: 0.75, swipe: 2.22, swat: 2.55, bite: 2.93, pet: 2.45 },
];

const past = -60;
const tau = Math.PI * 2;
const pan = (x) => clamp((2 * x) / innerWidth - 1, -1, 1);
export function temperament(clock, hand, contact) {
  // The store is deliberately limited to a timestamp. Private windows may deny writes.
  const stamp = 'fuzzies:lastVisit';
  const stress = [];
  let affection = 0,
    playful = 0,
    doubt = 0,
    wary = false,
    calm = 0,
    lastGentle = past,
    irritated = past;
  let welcome = past,
    lastGame = past,
    poke = past,
    dizzy = past,
    spinSign = 1,
    nudge = past;
  let approach = past,
    convergence = 0,
    peek = 0,
    side = 0,
    edgeAt = past,
    paused = Infinity,
    pauseX = 0,
    pauseY = 0;
  let activeMood = 0,
    idleAt = 5,
    quirk = past,
    fidget = 0;
  let prevX,
    prevY,
    prevDist = 0,
    prior = past;
  // The signed rolling arc ignores reversals. At the 6 ms floor, 432 slots span over 2.5 s.
  const turns = new Float32Array(432),
    times = new Float64Array(432);
  let head = 0,
    tail = 0,
    sum = 0;
  function forgetArc() {
    head = tail = 0;
    sum = 0;
  }
  function stop() {
    paused = Infinity;
    side = 0;
    prior = past;
    approach = past;
    forgetArc();
  }
  function visit(first, away, quiet) {
    let seen = false;
    try {
      if (first) seen = Number(localStorage.getItem(stamp)) > 0;
      localStorage.setItem(stamp, String(Date.now()));
    } catch {
      /* The tab clock still works without storage. */
    }
    if ((seen || away > 15000) && !quiet) {
      welcome = clock();
      saidHello = false;
      if (away > 15000) {
        soothe();
        stop();
      }
    }
  }
  function soothe() {
    stress.length = 0;
    wary = false;
    calm = 0;
  }
  function game(boost) {
    lastGame = clock();
    playful = clamp(playful + boost);
  }
  function pauseHere() {
    pauseX = hand.x;
    pauseY = hand.y;
    paused = clock();
  }
  function tease(isPoke) {
    const now = clock();
    if (isPoke) poke = now;
    if (!isPoke && now - irritated < 0.23) return;
    game(0.19);
    irritated = now;
    calm = 0;
    while (stress.length && now - stress[0] > 5) stress.shift();
    stress.push(now);
    if (stress.length > 4) wary = true;
  }
  function pet(ms, speed) {
    if (speed > 0.85) return;
    const t = clock();
    if (t - lastGentle > 0.22) calm = 0;
    lastGentle = t;
    calm += Math.min(ms, 110);
    affection = clamp(affection + Math.min(ms, 70) * 0.00029);
    if (calm >= 960 && stress.length) {
      soothe();
      affection = Math.max(affection, 0.5);
    }
    if (affection > 0.09) lastGame = t;
  }
  function move(p, e, hover, bat) {
    if (!hover || p.q > 0.19) {
      stop();
      return;
    }
    const t = clock(),
      x = hand.x,
      y = hand.y,
      now = e.timeStamp;
    const r = p.radius,
      cx = p.floorX,
      cy = p.floor - r * 1.01;
    const u = (x - cx) / r,
      v = (y - cy) / r;
    const d = Math.hypot(u, v);
    const dt = now - prior;
    if (dt < 6 && prior >= 0) return;
    const edge = Math.min(48, p.w * 0.06);
    side = x < edge ? -1 : x > p.w - edge ? 1 : 0;
    edgeAt = t;
    if (d < 1.29 && !(Math.abs(u) < 0.55 && v > 0.024 && v < 0.57)) {
      if (paused === Infinity || Math.hypot(x - pauseX, y - pauseY) > 6) {
        pauseHere();
      }
    } else paused = Infinity;
    const radial = Math.hypot(u, v + 0.12);
    if (prior >= 0 && dt < 210) {
      const dx = x - prevX,
        dy = y - prevY;
      const speed = Math.hypot(dx, dy) / dt;
      if (speed < 0.95 && radial < 0.36 && radial < prevDist && speed > 0.012) approach = t;
      if (radial > 0.46) approach = past;
      const a = (prevX - cx) / r,
        b = (prevY - cy) / r;
      const prevR = Math.hypot(a, b);
      if (d > 0.32 && d < 2.08 && prevR > 0.32 && prevR < 2.08 && t - dizzy > 2.6) {
        const delta = Math.atan2(a * v - b * u, a * u + b * v);
        if (Math.abs(delta) < 1.22) {
          while (tail !== head && now - times[tail] > 2500) {
            sum -= turns[tail];
            tail = (tail + 1) % times.length;
          }
          turns[head] = delta;
          times[head] = now;
          sum += delta;
          head = (head + 1) % times.length;
          if (Math.abs(sum) >= tau * 2.16) {
            spinSign = Math.sign(sum);
            dizzy = t;
            game(0.43);
            forgetArc();
            play('trill', pan(x));
          }
        } else forgetArc();
      } else forgetArc();
      // Test the swept segment, including fast passes that skip over the paw between frames.
      if (
        bat &&
        speed > personalities[p.personality].swat - 0.21 * playful &&
        Math.abs(sum) < 1.18 &&
        t - dizzy > 2
      ) {
        const vx = u - a,
          vy = v - b;
        for (let dir = -1; dir <= 1; dir += 2) {
          const sx = dir * 0.93 - a,
            sy = (dir < 0 ? 0.24 : 0.18) - b;
          const along = clamp((vx * sx + vy * sy) / Math.max(0.00001, vx * vx + vy * vy));
          if (Math.hypot(sx - vx * along, sy - vy * along) < 0.235) {
            bat(p, prevX + dx * along, prevY + dy * along);
            game(0.08);
            break;
          }
        }
      }
    } else forgetArc();
    prior = now;
    prevX = x;
    prevY = y;
    prevDist = radial;
  }
  let saidHello = false;
  function act(p, t, dt, petting, busy, hop, ripple) {
    const mood = p.personality,
      hero = p.q < 0.2;
    const clear = hero && !busy && !p.squeeze && !p.biting && !p.bat;
    const stillness = t - Math.max(lastGame, hand.seen);
    const change = 1 - Math.exp(-dt * 8);
    if (activeMood !== mood) {
      activeMood = mood;
      idleAt = t + (mood === 4 ? 2.55 : 3.4);
      quirk = past;
    }
    if (t - irritated >= 6 && stress.length) soothe();
    doubt = lerp(doubt, wary ? 1 : 0, 1 - Math.exp(-dt * (wary ? 7 : 15)));
    affection *= Math.exp(-dt * 0.006);
    playful *= Math.exp(-dt * 0.155);
    if (p.playing) {
      peek = convergence = 0;
      return;
    }
    if (t - lastGentle < 3.6) {
      p.blush = Math.max(p.blush, affection * 0.37 * (1 - ramp(t - lastGentle, 0.5, 3.6)));
      if (hero) p.x += p.lx * p.rx * affection * 0.036 * petting;
    }
    if (doubt > 0.008 && !p.macro && !p.glass && !p.squeeze && !p.biting && !p.sneeze) {
      const direction = Math.tanh(((hand.x - p.x) / p.rx) * 3);
      p.lx = lerp(p.lx, direction * 0.94, doubt);
      p.lids = Math.max(p.lids || 0, doubt * 0.54);
      p.head -= direction * doubt * 0.117;
      p.x -= direction * p.rx * 0.055 * doubt;
      p.smirk = 0.91 * doubt;
    }
    const age = t - welcome;
    p.recognition = age >= 0 && age < 1.18;
    if (age >= 0 && age < 1.18) {
      if (!saidHello && age > 0.012) {
        play('welcome', pan(p.x));
        saidHello = true;
      }
      const joy = pulse(age, 0, 0.94);
      p.dilation = Math.max(p.dilation, joy);
      p.blush = Math.max(p.blush, joy * 0.73);
      if (p.macro < 0.3 && !busy) {
        hop(p, age, p.crew || p.glass ? 0.05 : 0.131, false);
        if (!p.glass) p.wave = Math.max(p.wave, joy * (0.58 + 0.41 * Math.sin(age * 22)));
      }
    } else saidHello = false;
    const recent = t - poke;
    if (mood === 4 && recent < 1.45) {
      const stretch = windowed(recent, 0.074, 0.45, 0.73, 1.37);
      p.ry *= 1 + 0.063 * stretch;
      p.y -= p.ry * 0.06 * stretch;
      p.head -= 0.106 * stretch;
      if (stretch > 0.09 && !p.sneeze) {
        p.mood = 0;
        p.lids = Math.max(p.lids || 0, 0.94 - 0.46 * stretch);
      }
    }
    const resting =
      !busy && !p.dozing && !p.squeeze && !p.biting && !p.sneeze && !p.look && !p.crew && stillness > 1.28;
    if (resting && t > idleAt && !p.yawn && age > 1.3) {
      quirk = t;
      fidget++;
      idleAt = t + (mood === 4 ? 4.7 : 5.4) + Math.random() * 1.95;
      if (mood === 4) idleSound('yawn', pan(p.x));
      else if (mood === 3) idleSound('hum', pan(p.x));
      else if (mood === 1 && fidget % 2) idleSound('trill', pan(p.x));
      else if (mood === 0 && fidget % 2 === 0) idleSound('chirp', pan(p.x));
    }
    const q = t - quirk,
      k = pulse(q, 0, 1.27) * ramp(stillness, 0.1, 0.62);
    if (mood === 0 && hero && clear) {
      p.y -= k * p.ry * 0.043 * Math.abs(Math.sin(q * 7));
      p.hop += k * 0.56 * Math.sin(q * 12);
    } else if (mood === 1) {
      p.head += 0.085 * k;
      p.lx = lerp(p.lx, fidget % 2 ? 0.9 : -0.9, k);
      p.smirk = Math.max(p.smirk || 0, k);
    } else if (mood === 2) {
      p.dilation = Math.max(p.dilation, 0.48 + 0.26 * k);
      p.lx = lerp(p.lx, Math.sin(q * 5.2), k);
      p.ly = lerp(p.ly, -0.76, k);
      p.head += k * 0.11 * Math.cos(q * 6);
    } else if (mood === 3) {
      p.head += Math.sin(t * 4.72 - 0.7) * 0.062;
      p.faceY = (p.faceY || 0) + 1.51 * Math.cos(t * 4.72);
    } else if (mood === 4 && k > 0.002 && recent > 1.45 && !busy) {
      p.yawn = k;
      p.ry *= 1 + 0.063 * k;
      p.y -= p.ry * 0.054 * k;
      if (!p.glass && !p.crew) p.wave = p.otherWave = 0.67 * k;
    }
    if (!hero) {
      peek = convergence = 0;
      return;
    }
    const edge = clear && side ? side * ramp(t - edgeAt, 0.34, 0.88) * (1 - ramp(t - edgeAt, 4, 5)) : 0;
    peek = lerp(peek, edge, change);
    p.x += p.rx * 0.079 * peek;
    p.head += peek * 0.154;
    p.lx = lerp(p.lx, Math.sign(peek), Math.abs(peek));
    convergence = lerp(convergence, 1 - ramp(t - approach, 0.42, 1.03), change);
    const focus = convergence > 0.008 ? convergence : 0;
    if (focus > 0 && clear) {
      p.cross = focus;
      if (!p.blink && mood !== 4) p.lids = (p.lids || 0) * (1 - focus * 0.97);
      p.dilation = Math.max(p.dilation, 0.43 * focus);
      p.rx *= 1 + 0.027 * focus;
      p.ry *= 1 + 0.019 * focus;
      p.head -= focus * 0.061;
    }
    if (
      clear &&
      t - paused >= 2.46 &&
      t - paused < 3.22 &&
      t - lastGame < 9 &&
      playful + affection > 0.02 &&
      !p.cross
    ) {
      nudge = t;
      paused = Infinity;
      contact.nudge(pauseX, pauseY);
      idleSound('chirp', pan(pauseX));
    }
    const pokeAge = t - nudge;
    if (pokeAge < 0.82 && !busy) {
      const influence = windowed(pokeAge, 0, 0.174, 0.24, 0.7);
      hop(p, pokeAge * 1.38, 0.045, false);
      p.x += clamp((pauseX - p.x) / p.rx, -1, 1) * p.rx * 0.068 * influence;
      p.head += p.lx * 0.088 * influence;
      p.nudge = influence;
    }
    const whirl = t - dizzy;
    if (whirl < 2.26 && !p.sneeze) {
      const theta = spinSign * whirl * 12.2;
      const spin = windowed(whirl, 0, 0.135, 1.31, 1.7);
      p.lx = lerp(p.lx, Math.cos(theta), spin);
      p.ly = lerp(p.ly, Math.sin(theta), spin);
      p.lids = (p.lids || 0) * (1 - spin);
      p.blink = false;
      if (spin > 0.05) {
        p.dizzy = whirl;
        p.mood = 2;
        p.stars = spin;
      }
      p.angle += 0.176 * Math.sin(theta) * spin + 0.122 * Math.sin(whirl * 43) * pulse(whirl, 1.43, 1.94);
      ripple(p, whirl - 1.59, 1.31);
    }
    if (hero && Math.abs(p.dx) < 1) p.x = p.floorX + clamp(p.x - p.floorX, -p.radius * 0.1, p.radius * 0.1);
  }
  return {
    get affection() {
      return affection;
    },
    get playful() {
      return playful;
    },
    get wary() {
      return doubt;
    },
    get turning() {
      return Math.abs(sum) > 1.3 || clock() - dizzy < 2.12;
    },
    move,
    stop,
    pet,
    game,
    pauseHere,
    tease,
    visit,
    act,
  };
}
