// Contact marks share the face layer. All distances here are in CSS pixels.
import { canvas, coats } from './fur.js';
import { bump, clamp, lerp, hash, ramp } from './stage.js';

const tau = 2 * Math.PI;
const love = new Path2D('M0 .94 C-2 -.5 -.59 -1.54 0 -.63 C.59 -1.54 2 -.5 0 .94');
function haze(stops) {
  const image = canvas(96);
  const ctx = image.getContext('2d');
  const fill = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 96, 96);
  return image;
}
const powder = coats.map((c) =>
  haze([
    [0, c[3] + '00'],
    [0.47, c[3] + 'bd'],
    [1, c[4] + '00'],
  ]),
);
const mist = haze([
  [0, '#fff2e330'],
  [0.51, '#ffd3b930'],
  [0.71, '#fff4e9ab'],
  [1, '#fff7ed00'],
]);

export function createContact(clock, hand, sprites) {
  const motes = Array.from({ length: 10 }, (_, i) => ({
    phase: i * 2.4,
    radius: 18 + hash(i + 12) * 25,
    size: 4 + hash(i + 42) * 5,
  }));
  let pulseAt = -20,
    pulseX = 0,
    pulseY = 0;
  let clingAt, dyeAt, hitAt, tugAt, gustAt, fogAt, previous;
  let hitX, hitY, tugX, tugY, sourceX, sourceY, targetX, targetY, fogX, fogY, fogSide;
  let dyeColor, fluffColor, pink, enabled;
  // A curious gaze can follow one visible tuft from the preceding frame.
  const tuft = { x: 0, y: 0 };
  function reset() {
    pulseAt = clingAt = dyeAt = hitAt = tugAt = gustAt = fogAt = previous = -20;
    enabled = false;
  }
  reset();
  function trail(kind, color, x, y) {
    const t = clock();
    if (kind === 'dye') {
      dyeColor = color;
      dyeAt = t;
    } else {
      fluffColor = color;
      pink = kind === 'heart';
      clingAt = t;
    }
    if (!enabled)
      for (const m of motes) {
        m.x = x;
        m.y = y;
      }
    enabled = true;
  }
  function impact(c, x, y, age, tug) {
    const k = age / (tug ? 0.51 : 0.41);
    if (k < 0 || k >= 1) return;
    c.save();
    c.translate(x, y);
    c.rotate(tug ? -0.48 : 0.2);
    c.globalAlpha = 1 - k * k;
    c.lineWidth = 3.2 - 2 * k;
    c.lineCap = 'round';
    c.strokeStyle = tug ? '#ffdeec' : '#fff8dc';
    const rad = tug ? 23 + 11 * Math.cos(11 * k) * (1 - k) : 6 + 37 * Math.sqrt(k);
    c.beginPath();
    c.ellipse(0, 0, rad * (tug ? 1 + 0.43 * bump(k) : 1), rad, 0, 0, tau);
    c.stroke();
    for (let j = 0; j < (tug ? 4 : 11); j++) {
      c.rotate(tau / (tug ? 4 : 11));
      const r = rad + 5 + (tug ? 0 : (14 + 30 * hash(j)) * k);
      c.strokeStyle = j % 2 ? '#fff5c2' : tug ? '#ff789d' : '#492084';
      c.beginPath();
      c.moveTo(r, 0);
      c.lineTo(r + 2 + (tug ? 7 : 19) * bump(k), 0);
      c.stroke();
      if (!tug) {
        c.fillStyle = j % 2 ? '#ffbe12' : '#fe5489';
        c.beginPath();
        c.arc(r * 1.4, -7, 3.6 * (1 - k), 0, tau);
        c.fill();
      }
    }
    c.restore();
  }

  function gust(c, age, color) {
    if (age < 0 || age > 0.91) return;
    const dx = targetX - sourceX,
      dy = targetY - sourceY;
    const distance = Math.hypot(dx, dy);
    const k = age / 0.91;
    c.save();
    c.translate(targetX, targetY);
    c.rotate(Math.atan2(dy, dx));
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const start = k * 1.72 - i * 0.061;
      const width = (19 + 8 * i) * bump(k);
      c.globalAlpha = 0.84 * bump(k);
      c.strokeStyle = i % 2 ? '#fff0d2' : '#ffffff';
      c.lineWidth = 2.9 - i * 0.32;
      c.beginPath();
      for (let j = 0; j < 23; j++) {
        const u = start - 0.019 * j;
        if (u < 0) break;
        const phase = u * 12 + i * 1.26;
        const X = u < 0.5 ? -distance * (1 - u * 2) : (u - 0.5) * 317;
        c.lineTo(X + width * 0.83 * Math.cos(phase), width * Math.sin(phase));
      }
      c.stroke();
    }
    for (let j = 0; j < 18; j++) {
      const u = clamp((k - hash(j + 41) * 0.21) * 1.37);
      const X = u < 0.38 ? -distance * (1 - u / 0.38) : (u - 0.38) * (180 + 421 * hash(j));
      const Y = (31 + 81 * hash(j + 3)) * Math.sin(u * 8 + j) * bump(u);
      const r = 4 + 8 * hash(j + 5);
      c.globalAlpha = bump(u);
      const mote = sprites[j % 2 ? color : j % 6];
      if (mote?.naturalWidth) c.drawImage(mote, X - r, Y - r, r * 2, r * 2);
    }
    c.restore();
  }
  function paint(c, p) {
    const t = clock(),
      elapsed = clamp(t - previous, 0, 0.05);
    previous = t;
    if (p.q < 0.28) {
      impact(c, hitX, hitY, t - hitAt, false);
      impact(c, tugX, tugY, t - tugAt, true);
      gust(c, t - gustAt, p.color);
      const age = t - pulseAt;
      if (age >= 0 && age < 0.52) {
        const k = age / 0.52;
        c.save();
        c.translate(pulseX, pulseY);
        c.globalAlpha = 0.87 * bump(k);
        c.lineWidth = 2.6 - 1.6 * k;
        c.strokeStyle = '#ffe6c9';
        c.beginPath();
        c.arc(0, 0, 11 + 19 * k + 6 * Math.sin(k * 11), 0, tau);
        c.stroke();
        c.restore();
      }
    }
    if (p.paws) {
      for (const paw of p.paws) {
        const k = paw.front;
        if (k <= 0 || k >= 1) continue;
        const r = paw.w * (0.67 + 0.93 * k);
        c.save();
        c.globalAlpha = 0.44 * bump(k);
        c.drawImage(mist, paw.x - r, paw.y - r, r * 2, r * 2);
        c.restore();
      }
    }
    const fog = (t - fogAt) / 0.54;
    if (fog < 1 && p.glass > 0.9) {
      c.save();
      const r = 19 + 29 * Math.sqrt(fog);
      c.globalAlpha = 0.82 * (1 - fog);
      c.drawImage(mist, fogX - r, fogY - r, r * 2, r * 2);
      c.restore();
    }
    if (!enabled) return;
    const dye = clamp((t - dyeAt) / 1.5),
      fluff = clamp((t - clingAt) / 3.17);
    if (dye >= 1 && fluff >= 1) {
      enabled = false;
      return;
    }
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const release = ramp(fluff, 0.68, 1);
      const f = 1 - Math.exp(-elapsed * (23 - i * 1.84) * (dye < 1 ? 1 : 1 - release));
      m.x = lerp(m.x, hand.x, f);
      m.y = lerp(m.y, hand.y, f);
      const phi = m.phase + t * (1.86 + 0.082 * i);
      const cos = Math.cos(phi),
        sin = Math.sin(phi);
      c.save();
      c.translate(m.x, m.y);
      if (dye < 1) {
        const r = (24 + 7 * i) * (1 - dye * 0.35);
        c.globalAlpha = 0.34 * (1 - dye);
        if (i % 3 === 0) c.drawImage(powder[dyeColor], -r, -r, r * 2, r * 2);
        c.globalAlpha = 0.82 * (1 - dye);
        c.fillStyle = coats[dyeColor][3];
        c.beginPath();
        c.arc(cos * m.radius, sin * m.radius, 1 + (i % 3), 0, tau);
        c.fill();
      }
      if (fluff < 1 && i < 9) {
        const r = m.radius * (1 + 1.5 * release);
        const x = cos * r,
          y = sin * r * 0.82 - release * 33;
        if (i === 6) {
          tuft.x = m.x + x;
          tuft.y = m.y + y;
        }
        c.translate(x, y);
        c.rotate(sin * 0.48);
        c.scale(m.size, m.size);
        c.globalAlpha = (1 - release) * ramp(fluff, 0, 0.04);
        if (i % (pink ? 2 : 4) === 0) {
          c.fillStyle = i % 4 ? '#ff8fa1' : '#ff396d';
          c.lineWidth = 0.29;
          c.strokeStyle = '#fff4ed';
          c.stroke(love);
          c.fill(love);
        } else if (sprites[fluffColor]?.naturalWidth) c.drawImage(sprites[fluffColor], -1, -1, 2, 2);
      }
      c.restore();
    }
  }
  return {
    get tuft() {
      const age = clock() - clingAt;
      return enabled && age > 0.12 && age < 2.9 ? tuft : null;
    },
    trail,
    reset,
    paint,
    nudge(x, y) {
      pulseAt = clock() + 0.09;
      pulseX = x;
      pulseY = y;
    },
    bat(x, y) {
      hitAt = clock();
      hitX = x;
      hitY = y;
    },
    tug(x, y) {
      tugAt = clock();
      tugX = x;
      tugY = y;
    },
    blow(p) {
      gustAt = clock();
      sourceX = p.x;
      sourceY = p.y + p.ry * 0.29;
      targetX = hand.x;
      targetY = hand.y;
    },
    mist(x, y, side) {
      if (clock() - fogAt < 0.085 && side === fogSide) return;
      fogAt = clock();
      fogX = x;
      fogY = y;
      fogSide = side;
    },
  };
}

// All of the little marks share the face layer and its clock. Prepare the ink
// once so adding samples, a missed catch or a footfall never grows a list.
const twinkle = new Path2D('M0 -1 Q.08 -.1 .73 0 Q.08 .1 0 1 Q-.08 .1 -.73 0 Q-.08 -.1 0 -1Z');
const warmLight = haze([
  [0, '#fff4c2df'],
  [0.34, '#ffde795e'],
  [1, '#ffbf2300'],
]);
// The star spins inside a soap-thin shell. Its reflections stay in the stage light.
function bubble() {
  const image = haze([
    [0, '#fff7ba00'],
    [0.65, '#fff7ba20'],
    [0.86, '#ffc66e66'],
    [0.94, '#fff4c6ac'],
    [0.968, '#fffaf4ef'],
    [1, '#ffdaac00'],
  ]);
  const c = image.getContext('2d');
  c.fillStyle = '#fffcf3';
  c.beginPath();
  c.ellipse(25, 18, 10, 3, -0.65, 0, tau);
  c.fill();
  c.beginPath();
  c.arc(40, 10, 2.7, 0, tau);
  c.fill();
  c.globalAlpha = 0.7;
  c.beginPath();
  c.ellipse(73, 77, 7, 1.9, -0.68, 0, tau);
  c.fill();
  return image;
}
const shell = bubble();
const roseLight = haze([
  [0, '#ffedd1ed'],
  [0.28, '#ffc4aaad'],
  [0.51, '#ffd0bf88'],
  [0.66, '#ffe4c952'],
  [1, '#ff9ca000'],
]);
const silk = coats.map((c) =>
  haze([
    [0, '#fff9ecff'],
    [0.15, c[5] + 'c9'],
    [0.46, c[4] + '77'],
    [1, c[3] + '00'],
  ]),
);

export function glassHalo(c, paw) {
  const k = paw.halo;
  const r = paw.w * (1.32 + 0.31 * k);
  c.save();
  c.globalAlpha = 0.82 * k;
  c.drawImage(roseLight, paw.x - r, paw.y - r, r * 2, r * 2);
  c.restore();
}

function glimmer(c, x, y, size, ink, rotation) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(size, size);
  c.fillStyle = ink;
  c.fill(twinkle);
  c.restore();
}

export function playMarks(clock) {
  const star = document.querySelector('.star img');
  const samples = new Float32Array(16 * 2),
    ages = new Float64Array(16);
  const bursts = Array.from({ length: 3 }, () => ({ time: -10 }));
  let cursor = 0,
    count = 0,
    slot = 0,
    fading = -10;
  function add(x, y) {
    const t = clock();
    if (count && t - ages[(cursor + 15) % 16] < 0.009) return;
    samples[2 * cursor] = x;
    samples[2 * cursor + 1] = y;
    ages[cursor] = t;
    cursor = (cursor + 1) % 16;
    count = Math.min(16, count + 1);
  }
  function burst(x, y, r, life = 0.32) {
    const b = bursts[slot];
    slot = (slot + 1) % bursts.length;
    b.x = x;
    b.y = y;
    b.r = r;
    b.time = clock();
    b.life = life;
    fading = b.time + life;
  }
  function paint(c, p, ball) {
    const t = clock();
    if (!ball && !count && t > fading) return;
    c.save();
    if (count) {
      const glow = silk[p.color];
      c.lineCap = 'round';
      c.strokeStyle = coats[p.color][4];
      let x0 = 0,
        y0 = 0;
      for (let j = 0; j < count; j++) {
        const i = (cursor + 15 - j) % 16;
        const age = t - ages[i];
        if (age > 0.35) {
          count = j;
          break;
        }
        const k = 1 - age / 0.35;
        const x = samples[i * 2],
          y = samples[i * 2 + 1] - age * 27;
        const r = 5 + k * 12;
        c.globalAlpha = k * k * 0.69;
        c.drawImage(glow, x - r, y - r, r * 2, r * 2);
        if (j && (x0 - x) ** 2 + (y0 - y) ** 2 < 14400) {
          c.lineWidth = 0.6 + 1.92 * k;
          c.beginPath();
          c.moveTo(x0, y0);
          c.lineTo(x, y);
          c.stroke();
        }
        if (i % 3 === 0) {
          c.globalAlpha = k * 0.95;
          glimmer(
            c,
            x + Math.sin(i) * 10,
            y + Math.cos(i) * 13,
            k * (5 + hash(i) * 4),
            i % 2 ? '#fffdf1' : coats[p.color][3],
            age * 3,
          );
        }
        x0 = x;
        y0 = y;
      }
    }
    if (ball) {
      const r = ball.r;
      c.globalAlpha = 1;
      c.drawImage(warmLight, ball.x - r * 1.68, ball.y - r * 1.68, 3.36 * r, 3.36 * r);
      c.save();
      c.translate(ball.x, ball.y);
      c.rotate(ball.turn);
      if (star.naturalWidth) c.drawImage(star, -r * 0.88, -r * 0.88, 1.76 * r, 1.76 * r);
      else glimmer(c, 0, 0, r, '#ffbd00', 0);
      c.restore();
      c.drawImage(shell, ball.x - r, ball.y - r, r * 2, r * 2);
    }
    for (let i = 0; i < bursts.length; i++) {
      const b = bursts[i],
        k = (t - b.time) / b.life;
      if (!(k >= 0 && k < 1)) continue;
      const r = b.r * (0.3 + 1.15 * (1 - (1 - k) ** 2));
      c.globalAlpha = (1 - k * k) * 0.96;
      for (let j = 0; j < 7; j++) {
        const a = (tau * j) / 7 + 0.5 * i;
        const size = Math.min(10, b.r * 0.34) * (0.58 + 0.52 * hash(j + 1)) * Math.sqrt(1 - k);
        glimmer(
          c,
          b.x + Math.cos(a) * r,
          b.y + Math.sin(a) * r * 0.69 - k * 8,
          size,
          j % 2 ? '#fffbe6' : '#ffbf19',
          a * 0.55 + k,
        );
      }
    }
    c.restore();
  }
  return {
    add,
    burst,
    paint,
    get count() {
      return count;
    },
    clear() {
      count = cursor = 0;
      fading = -10;
      for (let i = 0; i < bursts.length; i++) bursts[i].time = -10;
    },
  };
}
