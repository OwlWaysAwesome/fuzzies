// One native scroll track. The camera and its contact poses are reversible.
// Time is reserved for responses and tiny shifts of balance at rest.
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
export const lerp = (a, b, u) => a + (b - a) * u;
export const span = (x, a, b) => clamp((x - a) / (b - a));
export const ease = (x) => x * x * (3 - 2 * x);
export const ramp = (x, a, b) => ease(span(x, a, b));
export const bump = (x) => Math.sin(Math.PI * clamp(x));
export const pulse = (x, a, b) => bump(span(x, a, b));
export const windowed = (q, a, b, c, d) => ramp(q, a, b) - ramp(q, c, d);
export const hash = (i) => {
  const n = Math.sin(i * 47.8 + 6.1) * 1064.56;
  return n - Math.floor(n);
};
const $ = (s) => document.querySelector(s);
const beats = [...document.querySelectorAll('.beat')];
const frames = beats.map((b) => b.querySelector('.frame'));
const title = $('h1'),
  star = $('.star'),
  heart = $('.heart');
const box = (q) => $(q).getBoundingClientRect();
export function measure() {
  const w = document.documentElement.clientWidth,
    h = box('.frame').height;
  const phone = matchMedia('(max-width:760px) and (orientation:portrait)').matches;
  const short = !phone && h <= 600;
  const marks = beats.map((el, i) => ({
    id: el.id,
    top: i === 4 ? document.documentElement.scrollHeight - innerHeight : el.offsetTop,
    height: el.offsetHeight,
  }));
  // Keep the floor and the type independent of the current transform on the lettering.
  const crown = title.offsetTop + title.offsetHeight * 0.84;
  const heroR = Math.min(phone ? w * 0.34 : w * 0.21, h * (phone ? 0.21 : 0.245));
  const floor = phone ? h * 0.795 : h * 0.908;
  const hero = [w / 2, (crown + floor) / 2, Math.min(heroR, (floor - crown) / 2.18)];
  const dive = [w / 2, h * 1.068, hero[2] * 3.94];
  const top = box('.studio-head').bottom,
    bottom = box('.controls').top;
  const studio = phone
    ? [w / 2, (top + bottom) / 2, Math.min(w * 0.305, (bottom - top) / 2.62)]
    : [w * (short ? 0.23 : 0.27), h * 0.55, Math.min(w * (short ? 0.148 : 0.18), h * 0.288)];
  const group = [
    w * 0.5,
    phone ? h * 0.565 : h * 0.574,
    phone ? Math.min(w * 0.159, h * 0.108) : Math.min(w * 0.097, h * 0.167),
  ];
  const companions = (
    phone
      ? [
          [0.224, 0.363],
          [0.775, 0.363],
          [0.215, 0.768],
          [0.785, 0.768],
        ]
      : [
          [0.104, 0.566],
          [0.288, 0.66],
          [0.712, 0.64],
          [0.896, 0.548],
        ]
  ).map(([x, y]) => [x * w, y * h, phone ? Math.min(w * 0.122, h * 0.073) : Math.min(w * 0.065, h * 0.117)]);
  const feelBottom = box('.feel-lead').bottom;
  const lastTop = box('.take-lead').bottom;
  const lastBottom = box('.ending').top;
  const end = [
    w / 2,
    (lastTop + lastBottom) / 2,
    Math.min((lastBottom - lastTop) / 2.34, w * (phone ? 0.352 : 0.24)),
  ];
  return {
    w,
    h,
    phone,
    marks,
    hero,
    dive,
    studio,
    group,
    companions,
    end,
    crown,
    top,
    bottom,
    lastTop,
    lastBottom,
    feelBottom,
    heroBottom: box('.hero-lead').top,
    obstacles: [star, heart, $('.poke')].map((el, i) => {
      const b = el.getBoundingClientRect();
      // The thick ink and prop silhouettes live inside their transparent hit areas.
      const y = i === 2 ? b.top + b.height * 0.5 : el.offsetTop + el.offsetHeight * 0.5;
      const r = i === 2 ? b.height * 0.51 : el.offsetWidth * (phone ? 0.49 : 0.45);
      return {
        x: b.left + b.width * 0.5,
        y,
        r,
        baseY: y,
        baseR: r,
      };
    }),
  };
}
export function progress(y, { marks }) {
  let i = 0;
  while (i < 3 && y >= marks[i + 1].top) i++;
  return i + span(y, marks[i].top, marks[i + 1].top);
}
export function shot(s, q, outfit, quiet = false) {
  const { w, h, phone } = s;
  const i = Math.min(3, Math.floor(q)),
    u = q - i;
  const A = [s.hero, s.dive, s.studio, s.group][i];
  const B = [s.dive, s.studio, s.group, s.end][i];
  // Lift the wardrobe out of the typography. The silhouette still has the same floor.
  function fit(point) {
    const [x, y, r] = point;
    if (!outfit) return point;
    if (point === s.dive) return [x, y, r * 0.754];
    const compact =
      point === s.studio && !phone ? 0.89 : point === s.end ? 0.745 : point === s.hero ? 0.754 : 0.805;
    return [x, y + r * 0.165, r * compact];
  }
  const a = fit(A),
    b = fit(B);
  const load = i === 3 ? pulse(u, 0.14, 0.26) : pulse(u, 0.12, 0.31),
    spring = i === 3 ? pulse(u, 0.22, 0.38) : pulse(u, 0.252, 0.5);
  const land = i === 3 ? pulse(u, 0.81, 0.91) : pulse(u, 0.68, 0.805),
    rebound = i === 3 ? pulse(u, 0.89, 0.96) : pulse(u, 0.79, 0.915);
  const trip = i === 3 ? span(u, 0.2, 0.84) : span(u, 0.26, 0.72);
  const arc = 4 * trip * (1 - trip);
  const move = i === 3 ? lerp(trip, ease(trip), 0.45) : ease(trip);
  const k = i === 0 ? move * move : i === 1 ? 1 - (1 - move) ** 2 : move;
  let x = lerp(a[0], b[0], k),
    y = lerp(a[1], b[1], k),
    size = lerp(a[2], b[2], k);
  const macro = i === 0 ? k : i === 1 ? 1 - k : 0;
  const crew = windowed(q, 2.73, 2.94, 3.075, 3.285);
  const glass = ramp(q, 3.72, 3.88);
  const approach = pulse(q, 3.18, 3.8);
  const bound = Math.sin(8 * Math.PI * span(q, 3.18, 3.8));
  const shake = pulse(q, 1.065, 1.43) * Math.sin((q - 1) * 88);
  let squash = 0.22 * load - 0.127 * spring + 0.184 * land - 0.056 * rebound;
  let angle = -0.052 + 0.12 * windowed(q, 1.36, 1.92, 2.2, 2.79) + 0.106 * shake;
  if (i === 0) {
    y -= h * 0.145 * arc;
    angle += 0.17 * arc - 0.083 * load;
    size *= 1 + 0.054 * land;
  } else if (i === 1) {
    x += shake * size * 0.033;
    y -= h * 0.23 * arc;
    angle -= 0.42 * arc;
  } else if (i === 2) {
    y -= h * (phone ? 0.137 : 0.155) * arc;
    angle += 0.38 * arc;
    x += size * 0.083 * (land - rebound);
  } else {
    y -= h * 0.038 * approach * Math.abs(bound);
    angle += 0.095 * approach * bound;
    x += size * 0.085 * approach * bound;
    size *= 1 + 0.065 * land;
    squash += 0.048 * approach * Math.cos(16 * Math.PI * trip);
  }
  const look = windowed(u, 0.04, 0.115, 0.365, 0.65);
  const lx = [0, phone ? 0 : -1, phone ? 0 : 1, 0][i] * look;
  const ly = [1, phone ? 0.96 : 0.46, phone ? 0.7 : -0.4, -0.25][i] * look;
  const wave = pulse(q, 2.602, 2.946);
  y += size * squash * (1 - macro) * 0.79;
  return {
    q,
    x,
    y,
    size,
    w,
    h,
    phone,
    macro,
    crew,
    glass,
    squash,
    shake,
    angle,
    look,
    lx,
    ly,
    load,
    land,
    rebound,
    quiet,
    hop: bound * approach * 1.55,
    wave: wave * (0.76 + 0.23 * Math.sin(q * 55)),
    lift: arc,
    shadow: (1 - arc * 0.86) * (1 - macro),
    ripple: land - 0.5 * rebound,
    stretch: 1 + macro * Math.max(0, (h * 0.99) / (s.dive[2] * (outfit ? 0.754 : 1)) - 1),
  };
}
let former = -1,
  lastTitleTransform = '',
  lastStarTransform = '',
  lastHeartTransform = '';
export function compose(p, t, quiet, props, obstacles) {
  const { q } = p;
  const alpha = [
    1 - ramp(q, 0.15, 0.295),
    windowed(q, 0.674, 0.844, 1.07, 1.214),
    windowed(q, p.phone ? 1.735 : 1.61, p.phone ? 1.896 : 1.84, 2.1, 2.285),
    windowed(q, 2.685, 2.86, 3.09, 3.24),
    ramp(q, 3.9, 3.995),
  ];
  const act = Math.round(q);
  frames.forEach((f, i) => {
    const opacity = String(+alpha[i].toFixed(4));
    if (f.style.opacity !== opacity) f.style.opacity = opacity;
    const off = alpha[i] < 0.75;
    if (off !== f.inert) f.inert = off;
  });
  if (former !== act) {
    document.body.dataset.act = beats[act].id;
    former = act;
  }
  if (alpha[0]) {
    const tension = quiet ? 0 : p.load;
    const titleT =
      tension > 0.0005
        ? 'scale(' + (1 + 0.021 * tension).toFixed(4) + ',' + (1 - 0.068 * tension).toFixed(4) + ')'
        : 'none';
    if (titleT !== lastTitleTransform) {
      title.style.transform = titleT;
      lastTitleTransform = titleT;
    }
    const swing = quiet ? 0 : Math.sin(t * 1.6) * 0.04;
    const spin = quiet ? 1 : span(t - props.star, 0, 0.87);
    const squeeze = quiet ? 1 : span(t - props.heart, 0, 0.74);
    const pop = pulse(spin, 0.081, 0.67);
    const wind = pulse(spin, 0, 0.16);
    const squash =
      0.35 * pulse(squeeze, 0, 0.3) -
      0.2 * pulse(squeeze, 0.29, 0.58) +
      0.09 * pulse(squeeze, 0.58, 0.81) -
      0.03 * pulse(squeeze, 0.81, 1);
    const turn = 6.283185 * ramp(spin, 0.085, 0.83) - 0.35 * wind + 0.2 * pulse(spin, 0.69, 1);
    // Apply the same translation to hit clearance and paint without remeasuring the DOM.
    const starY = -p.load * 36 + swing * 110 - pop * (p.phone ? 22 : 46) + wind * 9;
    const heartY = -p.load * 53 - swing * 126;
    obstacles[0].y = obstacles[0].baseY + starY;
    obstacles[0].r = obstacles[0].baseR * (1 + pop * 0.2 - wind * 0.16);
    obstacles[1].y = obstacles[1].baseY + heartY;
    obstacles[1].r = obstacles[1].baseR * (1 + Math.max(squash * 0.67, -squash));
    const starT =
      'translate3d(0,' +
      starY.toFixed(2) +
      'px,0) rotate(' +
      (-0.3 + swing - 0.36 * p.load + turn).toFixed(4) +
      'rad) scale(' +
      (1 + pop * 0.2 - wind * 0.16).toFixed(3) +
      ')';
    if (starT !== lastStarTransform) {
      star.style.transform = starT;
      lastStarTransform = starT;
    }
    const heartT =
      'translate3d(0,' +
      heartY.toFixed(2) +
      'px,0) rotate(' +
      (0.31 - swing + 0.42 * p.load + squash * 0.6).toFixed(4) +
      'rad) scale(' +
      (1 + squash * 0.67).toFixed(3) +
      ',' +
      (1 - squash).toFixed(3) +
      ')';
    if (heartT !== lastHeartTransform) {
      heart.style.transform = heartT;
      lastHeartTransform = heartT;
    }
  }
  return act;
}

// Bake the light pool once per camera change. Tiny seeds drift on three depth planes.
export function atmosphere(canvas) {
  const c = canvas.getContext('2d');
  const palette = [
    [225, 214, 255],
    [255, 211, 197],
    [255, 217, 205],
    [255, 238, 174],
    [255, 244, 215],
  ];
  const light = document.createElement('canvas'),
    g = light.getContext('2d');
  light.width = 128;
  light.height = 128;
  const shadowSprite = document.createElement('canvas'),
    sg = shadowSprite.getContext('2d');
  shadowSprite.width = 64;
  shadowSprite.height = 64;
  const shade = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, '#63224d52');
  shade.addColorStop(1, '#63224d00');
  sg.fillStyle = shade;
  sg.fillRect(0, 0, 64, 64);
  const motes = Array.from({ length: 43 }, (_, idx) => {
    const i = idx + 1;
    const depth = 1 + (i % 3);
    return {
      i,
      depth,
      hx: hash(7 * i),
      hy: hash(i + 332) + 3,
      r: (0.76 + hash(i * 17)) * (depth * 0.92),
    };
  });
  let prev = -1;
  return (p, actors, t) => {
    const { w, h, q, phone } = p;
    const qKey = Math.round(q * 240);
    if (prev !== qKey) {
      const k = Math.min(3, Math.floor(q)),
        rgb = palette[k].map((n, i) => lerp(n, palette[k + 1][i], ease(q - k)));
      const grad = g.createRadialGradient(66 + 15 * Math.sin(q * 2), 50, 2, 64, 57, 98);
      grad.addColorStop(0, 'rgb(' + rgb.map((n) => lerp(n, 255, 0.38)).join(',') + ')');
      grad.addColorStop(0.66, 'rgb(' + rgb.join(',') + ')');
      grad.addColorStop(1, 'rgb(' + rgb.map((n, i) => n - [9, 18, 3][i]).join(',') + ')');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      prev = qKey;
    }
    c.globalAlpha = 1;
    c.drawImage(light, 0, 0, w, h);
    const quiet = p.quiet;
    const count = phone ? 21 : 43;
    c.fillStyle = '#fff';
    for (let idx = 0; idx < count; idx++) {
      const m = motes[idx];
      const x = w * m.hx + (quiet ? 0 : m.depth * 6 * Math.sin(m.i + t * 0.49));
      const y = ((m.hy - (quiet ? 0 : (0.086 * q + 0.004 * t) * m.depth)) % 1) * h;
      c.globalAlpha = 0.34 + 0.2 * Math.sin(t * 0.7 + m.i);
      c.beginPath();
      c.arc(x, y, m.r, 0, Math.PI * 2);
      c.fill();
    }
    for (const a of actors) {
      if (a.shadow <= 0.001) continue;
      const rx = a.radius * 1.31,
        ry = a.radius * 0.152;
      c.globalAlpha = clamp(a.shadow);
      c.drawImage(shadowSprite, a.floorX - rx, a.floor - ry, rx * 2, ry * 2);
    }
    c.globalAlpha = 1;
  };
}

// The letters inherit the impulse that reaches their edge of the frame.
// Transform inner words only, so the measured line never moves under the header.
const words = frames.map((f) => [...f.querySelectorAll('h2 span')]);
const wordTransforms = words.map((list) => list.map(() => ''));
export function typeMotion(p) {
  const { q, quiet } = p;
  const press = quiet ? 0 : pulse(q, 3.84, 3.995);
  const impulses = [
    0,
    p.shake * 0.55 + (p.sweep || 0) * 0.65,
    p.land - (p.poof || 0),
    p.land + (p.tap || 0),
    press,
  ];
  for (let i = 1; i < words.length; i++) {
    if (+frames[i].style.opacity === 0) continue;
    const list = words[i],
      prevList = wordTransforms[i];
    for (let j = 0; j < list.length; j++) {
      const k = quiet ? 0 : impulses[i] * (j % 2 ? -1 : 1);
      const nextT =
        Math.abs(k) > 0.0005
          ? 'translate3d(0,' +
            (-Math.abs(k) * 0.037).toFixed(4) +
            'em,0) rotate(' +
            (k * 2.9).toFixed(3) +
            'deg) scaleY(' +
            (1 - 0.065 * k).toFixed(4) +
            ')'
          : 'none';
      if (nextT !== prevList[j]) {
        list[j].style.transform = nextT;
        prevList[j] = nextT;
      }
    }
  }
}
