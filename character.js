import { canvas, flatBody } from './engine/fur.js';
import { glassHalo } from './engine/contact.js';
export const moods = ['Happy', 'Wink', 'Wow', 'Chill', 'Sleepy'];
export const extras = ['None', 'Bow', 'Crown', 'Sprout', 'Shades'];
export const backdrops = ['#e3dafe', '#ffdc7a', '#ffb8d2', '#a2e8fb', '#d2f6ad', '#fffaf3'];
const tau = Math.PI * 2;
const ellipse = (c, x, y, w, h, paint, a = 0) => {
  c.beginPath();
  c.ellipse(x, y, w, h, a, 0, tau);
  c.fillStyle = paint;
  c.fill();
};
const pathCache = new Map();
function getPath(data) {
  let p = pathCache.get(data);
  if (!p) {
    p = new Path2D(data);
    pathCache.set(data, p);
  }
  return p;
}
function path(c, data, paint, line = 0) {
  const p = getPath(data);
  if (line) {
    c.strokeStyle = paint;
    c.lineWidth = line;
    c.stroke(p);
  } else {
    c.fillStyle = paint;
    c.fill(p);
  }
}
function gradient(g, stops) {
  stops.forEach(([t, color]) => g.addColorStop(t, color));
  return g;
}
const softSprite = canvas(64);
{
  const sc = softSprite.getContext('2d');
  const g = sc.createRadialGradient(32, 32, 3.2, 32, 32, 32);
  g.addColorStop(0, 'rgba(45,4,16,1)');
  g.addColorStop(1, 'rgba(42,0,30,0)');
  sc.fillStyle = g;
  sc.fillRect(0, 0, 64, 64);
}
const paintCache = new WeakMap();
function paints(c) {
  let set = paintCache.get(c);
  if (set) return set;
  set = {
    blush: gradient(c.createRadialGradient(0, 0, 0, 0, 0, 1), [
      [0, '#ffaea6'],
      [0.36, '#ff7289cd'],
      [0.75, '#ff516465'],
      [1, '#ff505300'],
    ]),
    sweep: gradient(c.createLinearGradient(0, -18, 23, -6), [
      [0, '#fff0'],
      [0.48, '#fff9'],
      [1, '#fff0'],
    ]),
    eyeWhite: gradient(c.createRadialGradient(-0.34, -0.45, 0.038, 0, 0, 1.04), [
      [0, '#fff'],
      [0.45, '#fffefb'],
      [0.74, '#f7f4fa'],
      [0.91, '#e4dce3'],
      [0.97, '#cfbbc2'],
      [1, '#f4d4bb'],
    ]),
    eyeLens: gradient(c.createRadialGradient(-0.21, -0.42, 0.007, 0, 0, 1), [
      [0, '#453438'],
      [0.44, '#1a111b'],
      [0.77, '#0b0710'],
      [0.96, '#22131b'],
      [1, '#170817'],
    ]),
    mouth: gradient(c.createLinearGradient(0, 0, 0, 30), [
      [0, '#160819'],
      [0.65, '#2a0d1b'],
      [1, '#821935'],
    ]),
    tongue: gradient(c.createLinearGradient(0, 18, 0, 32), [
      [0, '#ff8993'],
      [0.4, '#ff506d'],
      [1, '#ee2f55'],
    ]),
    ivory: gradient(c.createLinearGradient(0, 0, 0, 12), [
      [0, '#c5aab1'],
      [0.43, '#fffcf5'],
      [1, '#fff'],
    ]),
    shades: gradient(c.createLinearGradient(-5, -23, 10, 23), [
      [0, '#170f29'],
      [0.25, '#453455'],
      [0.26, '#20172c'],
      [1, '#080617'],
    ]),
    gold: gradient(c.createLinearGradient(-37, 0, 35, 12), [
      [0, '#fa8b06'],
      [0.3, '#fff55b'],
      [0.72, '#ffce0a'],
      [1, '#ef7401'],
    ]),
    pink: gradient(c.createLinearGradient(0, -25, 2, 20), [
      [0, '#ff9cdd'],
      [0.54, '#ff397e'],
      [1, '#c3234c'],
    ]),
    green: gradient(c.createLinearGradient(-20, -52, 11, -14), [
      [0, '#ceff57'],
      [0.5, '#8cd51e'],
      [1, '#357905'],
    ]),
    pad: gradient(c.createRadialGradient(-0.23, -0.42, 0.06, 0, 0, 1.075), [
      [0, '#ffd1c6'],
      [0.28, '#ffb3b1'],
      [0.59, '#ff91a2'],
      [0.82, '#f67287'],
      [0.95, '#ce466b'],
      [1, '#993150'],
    ]),
    padLight: gradient(c.createRadialGradient(-0.2, -0.44, 0, -0.12, -0.29, 0.69), [
      [0, '#fff9ec99'],
      [0.34, '#fffbec38'],
      [1, '#ffe3e000'],
    ]),
    pupil: gradient(c.createRadialGradient(-0.17, -0.2, 0.21, 0, 0, 1), [
      [0, '#120e19'],
      [0.54, '#1b1120'],
      [0.84, '#3a1a2a'],
      [0.965, '#21101f'],
      [1, '#180f1a'],
    ]),
    window: gradient(c.createRadialGradient(-0.32, -0.8, 0, -0.23, -0.65, 0.91), [
      [0, '#fff7eb66'],
      [0.45, '#f8dfff29'],
      [1, '#ffedfe00'],
    ]),
    reflected: gradient(c.createRadialGradient(0.22, 0.94, 0, 0.19, 0.93, 0.65), [
      [0, '#ffa86e99'],
      [0.61, '#f7967836'],
      [1, '#ffae7600'],
    ]),
    lip: gradient(c.createRadialGradient(0, -1, 1, 0, 6, 12), [
      [0, '#180c1b'],
      [0.65, '#2b0d21'],
      [1, '#701733'],
    ]),
    tip: gradient(c.createLinearGradient(0, 10, 0, 18), [
      [0, '#ffa0a3'],
      [0.38, '#ff6e84'],
      [1, '#e63460'],
    ]),
  };
  paintCache.set(c, set);
  return set;
}
function soft(c, x, y, w, h, opacity = 0.45) {
  if (opacity <= 0.004) return;
  const prev = c.globalAlpha;
  c.globalAlpha = prev * opacity;
  c.drawImage(softSprite, x - w, y - h, w * 2, h * 2);
  c.globalAlpha = prev;
}
function eye(c, side, p) {
  // Close the hidden eye behind the mitten so a tilted head never exposes a white rim.
  if (p.cover > 0.91 && (p.peek < 0.04 || p.peekSide !== side)) return;
  const { lx, ly, mood, blink, surprise } = p;
  const close = p.glass || 0;
  c.save();
  c.translate(side * 26.3, side * 1.5 - (p.squeeze || 0) * 5.2);
  if (p.squeeze) c.scale(1 - p.squeeze * 0.056, 1 + p.squeeze * 0.37);

  const r = (side < 0 ? 27.3 : 25.8) * (1 + 0.04 * surprise + 0.077 * (p.squeeze || 0));
  const shut = (mood === 4 && !(p.peek && side < 0)) || p.dozing > 0.85;
  if (blink || p.lids > 0.91 || shut || (mood === 1 && side === 1)) {
    soft(c, 0, 3, 23, 11);
    path(
      c,
      shut ? 'M-15 0Q0 14 15 0' : p.giggle > 0.3 ? 'M-17 6Q-3 -17 16 3' : 'M-15 4Q0 -13 15 4',
      '#200e21',
      5,
    );
    if (p.giggle > 0.3) path(c, side < 0 ? 'M-14 2L-19 -2' : 'M14 2L19 -2', '#30112a', 3);
    c.restore();
    return;
  }
  const lids = p.lids || 0;
  // Draw ambient eye-socket shadows BEFORE clipping so lids never slice a sharp rectangular box into the fur.
  const sockY = 1 - lids * 0.42;
  soft(c, 1, 6, r * 1.49, r * 1.46 * sockY, (0.88 - 0.26 * close) * (1 - lids * 0.25));
  soft(c, 0, 4, r * 1.25, r * 1.22 * sockY, 0.8 * (1 - lids * 0.25));
  if (lids > 0.04) {
    // Close the lids cleanly over the sclera and iris only.
    const gap = r * (1.12 - lids * 1.08);
    const bend = r * lids * 0.47;
    const w = r * 1.02;
    c.beginPath();
    c.moveTo(-w, -gap + bend * 0.84);
    c.quadraticCurveTo(0, -gap - bend * 1.43, w, -gap + bend * 0.84);
    c.lineTo(w, gap + bend * 0.87);
    c.quadraticCurveTo(0, gap - bend * 1.56, -w, gap + bend * 0.87);
    c.closePath();
    c.clip();
  }
  const g = paints(c);
  c.save();
  c.scale(r, r);
  ellipse(c, 0, 0, 1, 1.06, g.eyeWhite);
  c.restore();
  const dilation = p.dilation || 0;
  const cross = p.cross || 0;
  const k = r * (0.545 - 0.1 * surprise + 0.109 * dilation + close * (0.089 - 0.028 * dilation));
  const px = -side * (3.55 + 5.4 * cross) + lx * 8 * (1 - 0.86 * cross);
  const py = -0.3 + ly * (9 - 2.2 * close) + close * 0.8;
  const travel = Math.min(1, (r - k - 0.7) / Math.max(0.001, Math.hypot(px, py)));
  c.translate(px * travel, py * travel);
  c.save();
  c.scale(k, k);
  ellipse(c, 0, 0, 0.95, 1.08, g.eyeLens);
  if (close > 0) {
    c.save();
    c.globalAlpha *= close;
    c.scale(0.95, 1.08);
    ellipse(c, 0, 0, 1, 1, g.pupil);
    ellipse(c, 0, 0, 0.967, 0.967, g.reflected);
    ellipse(c, -0.032, -0.128, 0.912, 0.826, g.window);
    c.restore();
  }
  c.restore();
  ellipse(c, -k * 0.29, -k * 0.42, k * 0.25, k * 0.27, '#fff');
  ellipse(c, k * 0.37, -k * 0.04, k * 0.105, k * 0.115, '#fff');
  ellipse(c, k * 0.28, k * 0.77, k * (0.29 - 0.102 * close), k * 0.054, '#ffffff52', -0.38);
  c.restore();
}
function mouth(c, p) {
  const { mood, surprise } = p;
  c.save();
  c.translate(0, 34);
  if (p.smirk) {
    c.rotate(-0.23 * p.smirk);
    c.scale(1, 1 - 0.48 * p.smirk);
  }
  if (p.chomp > 0.12 || p.grin > 0.18) {
    const smile = 'M-24 0Q1 7 24 0C21 18 -16 26 -24 0Z';
    c.scale(1 + 0.13 * (p.grin || 0), 1 - 0.31 * (p.chomp || 0));
    path(c, smile, '#330e25', 3);
    c.clip(getPath(smile));
    c.fillStyle = paints(c).ivory;
    c.fillRect(-27, -2, 54, 21);
    path(c, 'M-7 1L-7 10 M8 2L8 10', '#eacccd', 1.3);
  } else if (mood === 2 || surprise > 0.4 || p.yawn > 0.05) {
    if (p.yawn) c.scale(0.61 + p.yawn * 0.43, 0.42 + p.yawn * 0.94);
    soft(c, 0, 8, 16, 18);
    if (p.glass) {
      ellipse(c, 0, 6, 9.3, 11.95, paints(c).lip);
      c.clip();
      ellipse(c, 0.5, 16, 7.8, 5.7, paints(c).tip);
      ellipse(c, -1.8, 11.9, 1.94, 0.58, '#ffc3c0a3', -0.18);
    } else {
      ellipse(c, 0, 6, 9, 12, '#230c1e');
      ellipse(c, 0, 13, 5.6, 3.1, '#ff697d');
    }
  } else if (mood === 3 || mood === 4) {
    path(c, 'M-11 1 Q0 12 11 1', '#271022', 4.5);
  } else {
    if (p.squeeze) c.scale(1 + p.squeeze * 0.12, 1 - p.squeeze * 0.31);
    if (p.giggle) c.scale(1 + p.giggle * 0.19, 1 + p.giggle * 0.13);
    const g = paints(c);
    const m =
      'M-25 -1 C-9 3 8 4 25 -1 C29 -2 30 0 29 4 C25 21 15 30 0 30 C-17 30 -26 18 -29 4 Q-30 -2 -25 -1Z';
    soft(c, 0, 12, 43, 29, 0.71);
    path(c, m, g.mouth);
    c.clip(getPath(m));
    ellipse(c, 2, 30, 19, 12, g.tongue);
    ellipse(c, -5, 21.3, 4, 1.1, '#fff5', -0.22);
    path(c, 'M-20 -2L-8 0L-10 9Q-12 14 -16 10Q-18 8 -20 -2Z M10 0L21 -1Q18 10 15 11Q11 12 10 7Z', g.ivory);
  }
  c.restore();
}
function accessory(c, extra, p) {
  const drop = p.drop || 0;
  if (extra && extra !== 4) {
    // Keep the head contact shadow anchored on the fur and fade it in smoothly as the accessory lands.
    const contact = Math.max(0, Math.min(1, 1 - Math.abs(drop) / 140));
    if (contact > 0.01) {
      c.save();
      c.translate(0, p.propY || 0);
      c.rotate(p.propAngle || 0);
      c.translate(extra === 1 ? -59 : extra === 2 ? 24 : 0, -85);
      c.rotate(extra === 1 ? -0.55 : extra === 2 ? 0.23 : 0);
      soft(c, 0, 5, 48 * (0.55 + 0.45 * contact), 14 * (0.55 + 0.45 * contact), 0.45 * contact);
      c.restore();
    }
  }
  c.save();
  c.translate(0, drop + (p.propY || 0));
  c.rotate(p.propAngle || 0);
  if (drop) c.rotate(drop * 0.0015);
  const g = paints(c);
  if (extra === 4) {
    path(c, 'M-68 -12Q0 -22 68 -12', '#231230', 7);
    for (const s of [-1, 1]) {
      c.save();
      c.translate(30 * s, 0);
      c.rotate(s * -0.06);
      c.beginPath();
      c.roundRect(-28, -20, 56, 44, [9, 9, 21, 21]);
      c.fillStyle = g.shades;
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#130921';
      c.stroke();
      path(c, 'M-16 2L-4 -12M-8 7L6 -9', '#ffffffaa', 3.5);
      if (p.glint > 0) {
        c.beginPath();
        c.roundRect(-28, -20, 56, 44, [9, 9, 21, 21]);
        c.clip();
        const left = -76 + p.glint * 152 - 22 * s;
        c.translate(left, 0);
        c.fillStyle = g.sweep;
        c.fillRect(-31, -24, 58, 50);
      }
      c.restore();
    }
  } else if (extra) {
    c.translate(extra === 1 ? -59 : extra === 2 ? 24 : 0, -85);
    c.rotate(extra === 1 ? -0.55 : extra === 2 ? 0.23 : 0);
    if (extra === 2) {
      path(c, 'M-30 1L-39 -36L-16 -22L0 -48L16 -22L39 -36L30 1Q0 10 -30 1', g.gold);
      for (const [x, y] of [
        [-39, -36],
        [0, -48],
        [39, -36],
      ])
        ellipse(c, x, y, 6, 6, '#ffdc26');
      path(c, 'M-26 -5Q0 1 26 -5', '#ff9b00', 3);
      ellipse(c, 0, -18, 6, 8, '#ff5689');
      if (p.glint > 0 && p.glint < 1) {
        c.save();
        c.clip(getPath('M-30 1L-39 -36L-16 -22L0 -48L16 -22L39 -36L30 1Q0 10 -30 1'));
        c.translate(-68 + 124 * p.glint, -12);
        c.fillStyle = g.sweep;
        c.fillRect(-40, -42, 90, 65);
        c.restore();
      }
    } else if (extra === 1) {
      path(c, 'M0 -5Q-39 -47 -39 -3Q-42 31 0 5Q42 32 39 -3Q39 -47 0 -5', g.pink);
      ellipse(c, 0, -4, 12, 14, g.pink);
      ellipse(c, -24, -16, 7, 2, '#ffb5dd', 0.4);
    } else {
      c.rotate(p.sway || 0);
      path(c, 'M0 3Q-9 -24 5 -44', '#4c971c', 6);
      path(c, 'M-3 -18Q-42 -8 -50 -47Q-8 -59 -3 -18M0 -30Q0 -75 53 -66Q46 -30 0 -30', g.green);
    }
  }
  c.restore();
}
export function face(c, p) {
  const { x, y, dx, dy, rx, ry, lx, ly, angle, extra } = p;
  c.save();
  if (p.hiding) {
    for (let i = 0; i < 2; i++) {
      const hand = p.hiding[i];
      c.beginPath();
      c.rect(0, 0, p.w, p.h);
      c.ellipse(hand.x, hand.y, hand.w, hand.h, hand.angle, 0, tau);
      c.clip('evenodd');
    }
  }
  c.translate(x + dx * 0.4, y + dy * 0.4);
  c.rotate(angle);
  c.scale(
    rx / 100,
    (p.macro && p.phone ? (ry / p.stretch) * (p.extra > 0 && p.extra < 4 ? 1 + 0.24 * p.macro : 1) : ry) /
      100,
  );
  c.lineJoin = c.lineCap = 'round';
  c.save();
  const macro = p.macro || 0;
  const close = p.glass || 0;
  c.translate(lx * (12 - 8 * macro - 4 * close), -12 + ly * (10 - 5 * macro - 4 * close) + (p.faceY || 0));
  c.rotate(-0.102 + lx * 0.065 + (p.head || 0));
  if (p.glass) {
    c.translate(0, -3.3 * p.glass);
    c.scale(1 + p.glass * (p.phone ? 0.125 : 0.089), 1 + p.glass * 0.117);
  }
  if (p.twist) {
    c.translate(54 * p.twist, 0);
    c.scale(0.61 + Math.max(p.turnAway, 0) * 0.39, 1);
    c.globalAlpha *= Math.min(1, Math.max(0, p.turnAway * 2 + 0.18));
  }
  const warmth = Math.max(p.blush || 0, (p.squeeze || 0) * 0.75, close * (0.6 + 0.19 * (p.perk || 0)));
  if (warmth > 0.005) {
    for (const sign of [-1, 1]) {
      c.save();
      const puff = p.squeeze || 0;
      c.translate(
        sign * (49 + puff * 3 - (p.phone ? 18 : 0) * macro - 13 * close),
        23 - (p.phone ? 39 : 28) * macro + 7 * close,
      );
      c.scale(21 + puff * 6 + 7 * macro - 6 * close, 14 + puff * 4 + 8 * macro - 4 * close);
      c.globalAlpha *= warmth * 0.86;
      ellipse(c, 0, 0, 1, 1, paints(c).blush);
      c.restore();
    }
  }
  if (p.whistle) {
    ellipse(c, 0, 39, 7, 9, '#230c1e');
    ellipse(c, -1, 43, 4, 2, '#ff6791');
  } else if (!p.noMouth) mouth(c, p);
  // Retract the eyes as soon as the lenses reach the brow. The same
  // occlusion rule is used in the live pose, in the crew and in the PNG.
  if (extra !== 4 || p.drop < -55) {
    eye(c, 1, p);
    eye(c, -1, p);
  } else if (extra === 4) {
    c.rotate(-0.055);
    accessory(c, extra, p);
  }
  if (extra === 4 && p.drop < -55) accessory(c, extra, p);
  c.restore();
  if (extra !== 4 && macro < 0.61) {
    c.globalAlpha *= Math.min(1, (0.61 - macro) * 6);
    accessory(c, extra, p);
  }
  c.restore();
  if (p.paws)
    for (const paw of p.paws) {
      if (paw.halo > 0.001) glassHalo(c, paw);
      printPaw(c, paw);
    }
}

// The front of each toe is a little flatter against the glass than the heel.
// Paint in the paw's own coordinates so pressure never pulls a pad off its toe.
const palm =
  'M0 -.99 C.35 -.99 .47 -.69 .68 -.49 C.97 -.203 1.16 .47 .76 .837 C.53 1.05 .26 .88 0 .845 C-.25 .84 -.55 1.07 -.8 .807 C-1.14 .445 -.993 -.183 -.69 -.495 C-.46 -.72 -.36 -.99 0 -.99Z';
function cushion(c, g, x, y, w, h, angle, heel, weight) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w, h);
  soft(c, 0.015, 0.18, 1.47, 1.46, 0.75);
  soft(c, 0, 0.035, 1.28, 1.3, 0.49);
  if (heel) path(c, palm, g.pad);
  else ellipse(c, 0, 0, 1, 1, g.pad);
  ellipse(c, 0, -0.13, 0.78, 0.83, g.padLight);
  ellipse(c, -0.27, -0.5, heel ? 0.21 : 0.222, 0.105 + weight * 0.028, '#fff8ef96', -0.37);
  ellipse(c, 0.043, -0.58, 0.063, 0.053, '#fffdf289');
  c.restore();
}
function printPaw(c, paw) {
  const contact = paw.front;
  if (contact <= 0.002) return;
  const g = paints(c);
  const weight = paw.pressure;
  const spread = 0.504 + 0.038 * weight;
  c.save();
  // Foreshorten the pads as the wrist rolls palm-forward on approach.
  const reveal = Math.min(1, contact * 3.4);
  const roll = (1 - contact) ** 2;
  c.globalAlpha *= reveal * reveal * (3 - 2 * reveal);
  c.translate(paw.x, paw.y);
  c.rotate(paw.angle);
  c.scale(paw.w, paw.h);
  c.translate(-paw.side * 0.38 * roll, 0.42 * roll);
  c.scale(1 - 0.38 * roll, 1 - 0.81 * roll);
  const w = 0.193 + 0.019 * weight,
    h = 0.229 - 0.007 * weight;
  cushion(c, g, 0, 0.245, 0.49 + 0.047 * weight, 0.346, 0, true, weight);
  cushion(c, g, -spread, -0.314, w, h, -0.49, false, weight);
  cushion(c, g, 0, -0.492, w * 1.065, h * 1.06, 0, false, weight);
  cushion(c, g, spread, -0.314, w, h, 0.49, false, weight);
  c.restore();
}

// Studio choices use the same paint and silhouettes as the full-size actor.
export function sample(key, i, color) {
  const pic = canvas(142),
    c = pic.getContext('2d');
  if (key === 'cut') {
    const pose = neutral({ cut: i, color, extra: 0 }, 142);
    pose.rx = pose.ry = 61;
    c.save();
    c.beginPath();
    c.arc(71, 71, 66, 0, tau);
    c.clip();
    flatBody(c, pose, true);
    c.restore();
  } else if (key === 'mood') {
    face(c, { ...neutral({ extra: 0, mood: i }, 142), rx: 102, ry: 102, y: 66 });
  } else {
    c.translate(71, 71);
    c.lineCap = c.lineJoin = 'round';
    if (!i) {
      c.beginPath();
      c.arc(0, 0, 33, 0, tau);
      c.moveTo(-23, 23);
      c.lineTo(23, -23);
      c.strokeStyle = '#472566';
      c.lineWidth = 7;
      c.stroke();
    } else {
      const [x, y, scale] = [
        [0, 0, 0],
        [59, 85, 1.31],
        [-30, 106, 1.18],
        [0, 116, 1.1],
        [0, 0, 0.87],
      ][i];
      c.scale(scale, scale);
      c.translate(x, y);
      accessory(c, i, {});
    }
  }
  return pic;
}
export function neutral(options, size) {
  // Preserve clear space for the die-cut edge, including the tallest leaf.
  const top = [0.494, 0.515, 0.548, 0.565, 0.494][options.extra];
  const scale = [0.98, 0.96, 0.93, 0.89, 0.98][options.extra] * (options.cut === 2 ? 0.966 : 1);
  return {
    x: size * 0.5,
    y: size * top,
    rx: size * 0.366 * scale,
    ry: size * 0.36 * scale,
    lx: 0,
    ly: 0,
    dx: 0,
    dy: 0,
    angle: 0,
    wave: 0,
    hop: 0,
    surprise: 0,
    ...options,
  };
}
export function artwork(options, format = 'cutout', n = 1024) {
  const image = canvas(n),
    c = image.getContext('2d'),
    p = neutral(options, n);
  if (format === 'avatar') {
    c.fillStyle = backdrops[options.bg];
    c.fillRect(0, 0, n, n);
  }
  flatBody(c, p, n < 420);
  face(c, p);
  if (format === 'sticker') {
    const mask = canvas(n),
      a = mask.getContext('2d');
    for (let i = 0; i < 48; i++)
      a.drawImage(image, Math.cos((i * tau) / 48) * n * 0.03, Math.sin((i * tau) / 48) * n * 0.03);
    a.globalCompositeOperation = 'source-in';
    a.fillStyle = 'white';
    a.fillRect(0, 0, n, n);
    c.globalCompositeOperation = 'destination-over';
    c.drawImage(mask, 0, 0);
  }
  return image;
}

// Prepare the actual file when a format is chosen. The animated preview never touches its pixels.
export function photoSession(options, format) {
  const original = artwork(options, format, 1024);
  const n = 512,
    preview = canvas(n),
    c = preview.getContext('2d');
  const border = format === 'sticker' ? canvas(n).getContext('2d') : null;
  const bloom = gradient(c.createRadialGradient(0, 0, 0, 0, 0, n * 0.95), [
    [0, '#fffde7'],
    [0.55, '#ffeab8a0'],
    [1, '#ffbb7000'],
  ]);
  const look = { ...options };
  const base = neutral(look, n);
  const shot = { ...base };
  const file = original.toDataURL('image/png');
  let start = null;
  function steady() {
    start = null;
    c.clearRect(0, 0, n, n);
    c.drawImage(original, 0, 0, n, n);
  }
  steady();
  function pose(t) {
    if (start === null) return;
    const age = t - start;
    if (age >= 0.91) {
      steady();
      return;
    }
    const peak = (from, to) => Math.sin(Math.PI * Math.max(0, Math.min(1, (age - from) / (to - from))));
    const ready = peak(0, 0.17);
    const smile = peak(0.105, 0.86);
    const wink = peak(0.29, 0.49);
    const wave = peak(0.378, 0.904);
    const flash = peak(0.167, 0.411);
    shot.angle = -0.084 * smile + 0.033 * wave;
    shot.propAngle = 0.13 * ready + 0.078 * smile;
    if (look.extra === 2) shot.propAngle -= 0.23 * smile;
    shot.propY = -7 * peak(0.068, 0.238);
    shot.rx = base.rx * (1 + 0.049 * ready - 0.029 * smile);
    shot.ry = base.ry * (1 - 0.078 * ready + 0.018 * smile);
    shot.y = base.y + ready * 0.042 * n - smile * 0.019 * n;
    shot.dilation = smile;
    shot.blush = smile * 0.74;
    shot.lids = 1.15 * wink;
    shot.blink = wink > 0.84;
    shot.mood = smile > 0.09 ? 0 : base.mood;
    shot.wave = wave * (0.87 + 0.43 * Math.sin(36 * age));
    shot.hop = wave * 0.4;
    shot.glint = Math.max(0, Math.min(1, (age - 0.08) * 2.6));
    c.clearRect(0, 0, n, n);
    if (format === 'avatar') {
      c.fillStyle = backdrops[look.bg];
      c.fillRect(0, 0, n, n);
    }
    flatBody(c, shot);
    face(c, shot);
    if (border) {
      border.clearRect(0, 0, n, n);
      for (let i = 0; i < 16; i++) {
        const angle = (i * tau) / 16;
        border.drawImage(preview, Math.cos(angle) * n * 0.03, Math.sin(angle) * n * 0.03);
      }
      border.globalCompositeOperation = 'source-in';
      border.fillStyle = 'white';
      border.fillRect(0, 0, n, n);
      border.globalCompositeOperation = 'source-over';
      c.globalCompositeOperation = 'destination-over';
      c.drawImage(border.canvas, 0, 0);
      c.globalCompositeOperation = 'source-over';
    }
    if (flash > 0.001) {
      const x = n * (((age - 0.167) / 0.244) * 1.3 - 0.15);
      c.save();
      c.translate(x, n * 0.3);
      c.globalAlpha = flash * 0.5;
      c.fillStyle = bloom;
      c.fillRect(-x, -n * 0.3, n, n);
      c.restore();
    }
  }
  return {
    preview,
    file,
    pose,
    steady,
    capture(t) {
      start = t;
    },
  };
}
