import { canvas, flatBody } from './engine/fur.js';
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
    pad: gradient(c.createLinearGradient(0, -14, 0, 12), [
      [0, '#ffd4d1'],
      [0.48, '#ff9eb0'],
      [1, '#e06384'],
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
  const { lx, ly, mood, blink, surprise } = p;
  c.save();
  c.translate(side * 26.3, side * 1.5);

  const r = (side < 0 ? 27.3 : 25.8) * (1 + 0.04 * surprise);
  if (blink || p.lids > 0.91 || mood === 4 || (mood === 1 && side === 1)) {
    soft(c, 0, 3, 23, 11);
    path(c, mood === 4 ? 'M-15 0Q0 14 15 0' : 'M-15 4Q0 -13 15 4', '#200e21', 5);
    c.restore();
    return;
  }
  const lids = p.lids || 0;
  // Draw ambient eye-socket shadows BEFORE clipping so lids never slice a sharp rectangular box into the fur.
  const sockY = 1 - lids * 0.42;
  soft(c, 1, 6, r * 1.49, r * 1.46 * sockY, 0.88 * (1 - lids * 0.25));
  soft(c, 0, 4, r * 1.25, r * 1.22 * sockY, 0.8 * (1 - lids * 0.25));
  if (lids > 0.04) {
    // Close the lids cleanly over the sclera and iris only.
    const gap = r * (1.15 - lids * 0.96);
    c.beginPath();
    c.moveTo(-r - 4, -gap);
    c.quadraticCurveTo(0, -gap - 6, r + 4, -gap);
    c.lineTo(r + 4, gap);
    c.quadraticCurveTo(0, gap - 6, -r - 4, gap);
    c.closePath();
    c.clip();
  }
  const g = paints(c);
  c.save();
  c.scale(r, r);
  ellipse(c, 0, 0, 1, 1.06, g.eyeWhite);
  c.restore();
  c.translate(-side * 3.55 + lx * 8, -0.3 + ly * 9);
  const k = r * (0.545 - 0.1 * surprise);
  c.save();
  c.scale(k, k);
  ellipse(c, 0, 0, 0.95, 1.08, g.eyeLens);
  c.restore();
  ellipse(c, -k * 0.29, -k * 0.42, k * 0.25, k * 0.27, '#fff');
  ellipse(c, k * 0.37, -k * 0.04, k * 0.105, k * 0.115, '#fff');
  ellipse(c, k * 0.28, k * 0.77, k * 0.29, k * 0.054, '#ffffff52', -0.38);
  c.restore();
}
function mouth(c, p) {
  const { mood, surprise } = p;
  c.save();
  c.translate(0, 34);
  if (mood === 2 || surprise > 0.4) {
    soft(c, 0, 8, 16, 18);
    ellipse(c, 0, 6, 9, 12, '#230c1e');
    ellipse(c, 0, 13, 5.6, 3.1, '#ff697d');
  } else if (mood === 3 || mood === 4) {
    path(c, 'M-11 1 Q0 12 11 1', '#271022', 4.5);
  } else {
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
        const highlight = gradient(c.createLinearGradient(left, -18, left + 23, -6), [
          [0, '#fff0'],
          [0.48, '#fff9'],
          [1, '#fff0'],
        ]);
        c.fillStyle = highlight;
        c.fillRect(-30, -22, 60, 48);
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
  c.translate(lx * (12 - 8 * macro), -12 + ly * (10 - 5 * macro) + (p.faceY || 0));
  c.rotate(-0.102 + lx * 0.065 + (p.head || 0));
  if (p.glass) c.scale(1 + p.glass * 0.135, 1 + p.glass * 0.094);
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
  if (p.glass > 0.5) {
    const pad = paints(c).pad;
    const pressAlpha = Math.min(1, (p.glass - 0.5) * 2);
    const palm =
      'M0 -4.8 C7.6 -4.8 11.6 0.4 10.8 6 C10.1 10.6 5.6 11.8 0 10.2 C-5.6 11.8 -10.1 10.6 -10.8 6 C-11.6 0.4 -7.6 -4.8 0 -4.8 Z';
    c.globalAlpha = pressAlpha;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(84 * side, 38);
      c.rotate(side * 0.24);
      // Snug fur-socket shadows hugging each bean so they sit naturally inside the plush mitten.
      soft(c, 0, 4.5, 13.5, 10.2, 0.28);
      soft(c, -9.2, -6.2, 5.6, 6.4, 0.22);
      soft(c, 0, -9.6, 5.8, 6.6, 0.22);
      soft(c, 9.2, -6.2, 5.6, 6.4, 0.22);
      path(c, palm, pad);
      ellipse(c, -9.2, -6.8, 3.8, 4.7, pad, -0.34);
      ellipse(c, 0, -10.2, 4, 4.9, pad);
      ellipse(c, 9.2, -6.8, 3.8, 4.7, pad, 0.34);
      // Soft velvety glass-pressed sheen across the palm and toes.
      ellipse(c, -2.8, 0.6, 3.6, 1.5, '#ffffff70', -0.22);
      ellipse(c, -9.6, -8.2, 1.4, 0.9, '#ffffff55', -0.34);
      ellipse(c, -0.5, -11.7, 1.5, 0.9, '#ffffff55');
      ellipse(c, 8.7, -8.2, 1.4, 0.9, '#ffffff55', 0.34);
      c.restore();
    }
  }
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
