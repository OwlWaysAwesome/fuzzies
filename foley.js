// The first sound gesture unlocks one context. Each listening session has its own bus.
let audio, pink, mix, velvet, idleTimer;
const cap = (x) => Math.max(-1, Math.min(1, x));
const voices = new Set();
const recent = new Map();
// Pitch, formant scale, upper partials, duration. Props retain their own material tones.
const timbres = [
  [1.05, 1.02, 0.22, 0.94],
  [1.14, 1.17, 0.28, 0.86],
  [1.26, 1.14, 0.19, 0.91],
  [0.84, 0.79, 0.12, 1.13],
  [0.72, 0.74, 0.07, 1.26],
];
let timbre = timbres[0],
  lastIdle = -10,
  lastTouch = -10,
  voiceUntil = -1;
export function setVoice(mood) {
  timbre = timbres[mood] ?? timbres[0];
}
export function idleSound(effect, x) {
  if (!mix || document.hidden) return;
  const now = audio.currentTime;
  if (now - lastIdle < 4.15 || now - lastTouch < 1.32 || now < voiceUntil || velvet) return;
  lastIdle = now;
  play(effect, x);
}

function velvetNoise() {
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  // Overlapping relaxation times give the soft, low-heavy spectrum of rubbed wool.
  let slow = 0,
    mid = 0,
    fast = 0;
  for (let i = 0; i < data.length; i++) {
    const w = Math.random() * 2 - 1;
    slow = 0.998 * slow + 0.066 * w;
    mid = 0.96 * mid + 0.29 * w;
    fast = 0.66 * fast + 0.74 * w;
    data[i] = 0.18 * (slow + mid + fast + 0.25 * w);
  }
  return buffer;
}

function channel(pan, bus = mix) {
  const node = audio.createStereoPanner();
  node.pan.value = cap(pan);
  node.connect(bus);
  return node;
}

function filter(type, hz, q) {
  const f = audio.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  return f;
}

function volume(value) {
  const g = audio.createGain();
  g.gain.value = value;
  return g;
}

function source(type, hz) {
  if (type === 'air') {
    const s = audio.createBufferSource();
    s.buffer = pink;
    s.loop = true;
    return s;
  }
  const s = audio.createOscillator();
  s.type = type;
  s.frequency.value = hz;
  return s;
}

function bed() {
  const pan = channel(0),
    brush = volume(0),
    warmth = volume(0);
  const wool = filter('bandpass', 760, 0.86),
    throat = filter('lowpass', 152, 3);
  const fibers = source('air'),
    low = source('triangle', 26.24),
    high = source('triangle', 51.61);
  const breath = source('sine', 0.73),
    amplitude = volume(0.76);
  fibers.connect(wool).connect(brush).connect(pan);
  low.connect(throat);
  high.connect(volume(0.74)).connect(throat);
  throat.connect(amplitude).connect(warmth).connect(pan);
  breath.connect(volume(0.23)).connect(amplitude.gain);
  const sources = [low, high, fibers, breath];
  for (const s of sources) s.start();
  return { pan, brush, warmth, wool, sources };
}

// Velocity colors the surface noise independently of the slower breathing layer.
export function rub(speed, heat, x = 0) {
  if (!mix || document.hidden) return;
  const silent = speed < 0.005 && heat < 0.005;
  if (!velvet && silent) return;
  const v = (velvet ??= bed()),
    t = audio.currentTime;
  if (silent && v.end) {
    if (t > v.end) {
      for (const s of v.sources) s.stop();
      v.pan.disconnect();
      velvet = null;
    }
    return;
  }
  v.end = silent ? t + 0.9 : 0;
  v.pan.pan.setTargetAtTime(cap(x), t, 0.065);
  v.wool.frequency.setTargetAtTime(580 + speed * 2300, t, 0.046);
  v.brush.gain.setTargetAtTime(silent ? 0 : Math.sqrt(speed) * 0.83, t, 0.043);
  v.warmth.gain.setTargetAtTime(silent ? 0 : heat * 0.37, t, 0.118);
}

export function stopRub() {
  if (!velvet) return;
  const t = audio.currentTime;
  velvet.brush.gain.setTargetAtTime(0, t, 0.009);
  velvet.warmth.gain.setTargetAtTime(0, t, 0.009);
  for (const s of velvet.sources) s.stop(t + 0.066);
  velvet = null;
}
function listen(enabled) {
  clearTimeout(idleTimer);
  const t = audio.currentTime;
  if (enabled) {
    if (mix) return;
    audio.resume();
    const limiter = audio.createDynamicsCompressor();
    limiter.threshold.value = -17;
    limiter.knee.value = 12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.16;
    mix = volume(0);
    mix.connect(limiter).connect(audio.destination);
    mix.gain.setTargetAtTime(0.49, t, 0.009);
    return;
  }
  if (!mix) return;
  // Fade before stopping all sources, including notes scheduled in the future.
  silencePlay();
  const retiring = mix;
  retiring.gain.setTargetAtTime(0, t, 0.006);
  mix = null;
  for (const s of voices) s.stop(t + 0.04);
  voices.clear();
  stopRub();
  recent.clear();
  voiceUntil = -1;
  setTimeout(() => retiring.disconnect(), 80);
  idleTimer = setTimeout(() => {
    if (!mix) audio.suspend();
  }, 105);
}

export function soundSwitch(button) {
  if (!window.AudioContext) {
    button.hidden = true;
    return;
  }
  let on = false;
  button.onclick = () => {
    audio ??= new AudioContext();
    pink ??= velvetNoise();
    on = !on;
    listen(on);
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Mute sound' : 'Enable sound';
    button.setAttribute('aria-label', button.title);
    if (on) play('chirp', 0.45);
  };
  document.addEventListener('visibilitychange', () => {
    if (on) listen(!document.hidden);
  });
  addEventListener('pagehide', () => {
    if (audio) listen(false);
  });
  addEventListener('pageshow', () => {
    if (on && !document.hidden) listen(true);
  });
}

const scale = [523.25, 587.33, 659.26, 783.99, 880, 1046.5];
let playBus;
export function silencePlay() {
  if (!playBus) return;
  playBus.gain.setTargetAtTime(0, audio.currentTime, 0.009);
  playBus = null;
}

export function play(effect, x = 0, step = 0, late = 0) {
  if (!mix || document.hidden) return;
  const now = audio.currentTime;
  const chatter = effect === 'chirp' || effect === 'trill' || effect === 'hum' || effect === 'gasp';
  const quiet = chatter || effect === 'bat' || effect === 'glass' || effect === 'boop';
  if (quiet && (now - lastTouch < 0.094 || (chatter && now < voiceUntil))) return;
  const cooldown = chatter ? 0.62 : effect === 'bat' || effect === 'glass' ? 0.27 : 0.116;
  if (now - (recent.get(effect) ?? -10) < cooldown) return;
  if (quiet && voices.size >= 18) return;
  lastTouch = now;
  if (chatter || effect === 'laugh' || effect === 'yawn')
    voiceUntil = now + (effect === 'yawn' ? 1.12 : 0.49);
  recent.set(effect, now);
  const game =
    effect === 'chime' ||
    effect === 'boo' ||
    effect === 'snuggle' ||
    effect === 'echo' ||
    effect === 'knock' ||
    effect === 'found';
  if (game && !playBus) {
    playBus = volume(1);
    playBus.connect(mix);
  }
  const pan = channel(x, game ? playBus : mix);
  const pitch = game ? 1 : 0.94 + Math.random() * 0.12;
  let active = 0;
  function layer(type, from, to, dt, len, amp, attack = 0.008, vowel = 0) {
    const t = now + dt,
      s = source(type, from * pitch);
    const envelope = volume(0);
    let node = s;
    if (type === 'air') {
      node = filter('bandpass', from * pitch, 0.86);
      s.connect(node);
    }
    node.frequency.setValueAtTime(from * pitch, t);
    node.frequency.exponentialRampToValueAtTime(to * pitch, t + len * 0.78);
    if (vowel) {
      const formant = filter('bandpass', vowel, 2.1);
      formant.frequency.exponentialRampToValueAtTime(vowel * (to > from ? 1.28 : 0.74), t + len);
      s.connect(formant).connect(envelope);
    } else node.connect(envelope);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(amp, t + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + len);
    envelope.connect(pan);
    active++;
    voices.add(s);
    s.onended = () => {
      voices.delete(s);
      s.disconnect();
      envelope.disconnect();
      if (!--active) pan.disconnect();
    };
    if (type === 'air') s.start(t, Math.random());
    else s.start(t);
    s.stop(t + len + 0.008);
  }
  const air = (...args) => layer('air', ...args);
  const tone = (...args) => layer('sine', ...args);
  const voice = (a, b, delay, len, amp) => {
    const [range, scale, brightness, pace] = timbre;
    a *= range;
    b *= range;
    len *= pace;
    layer('triangle', a, b, delay, len, amp, len * 0.27, 560 * scale);
    layer('sawtooth', a, b, delay, len, amp * brightness, len * 0.29, 1470 * scale);
    tone(a, b, delay, len, amp * 0.36, len * 0.23);
  };
  const bell = (hz, delay, amp) => {
    tone(hz, hz * 0.999, delay, 0.71, amp);
    tone(hz * 2.01, hz * 2, delay, 0.34, amp * 0.28);
    tone(hz * 3.05, hz * 3, delay, 0.155, amp * 0.09);
  };
  switch (effect) {
    case 'chime': {
      const hz = scale[Math.min(5, Math.max(0, step | 0))];
      tone(hz * 1.009, hz, 0, 0.44, 0.26, 0.004);
      tone(hz * 3.96, hz * 3.95, 0, 0.089, 0.048, 0.002);
      tone(hz * 2, hz * 2, 0.006, 0.18, 0.067);
      break;
    }
    case 'boo':
      voice(344, 518, 0, 0.177, 0.27);
      voice(477, 763, 0.139, 0.265, 0.28);
      break;
    case 'knock':
      tone(325, 211, 0, 0.083, 0.23, 0.004);
      break;
    case 'echo': {
      // Compensate for the part of the frame after each measured tap.
      const delay = Math.max(0, 0.021 - late);
      const hz = scale[step % 4];
      tone(hz * 0.77, hz, delay, 0.135, 0.23, 0.009);
      tone(hz * 1.54, hz * 2, delay, 0.085, 0.071, 0.006);
      break;
    }
    case 'snuggle':
      tone(193, 196, 0, 0.94, 0.245, 0.153);
      tone(245, 247, 0.023, 0.86, 0.145, 0.168);
      tone(291, 294, 0.035, 0.93, 0.135, 0.207);
      voice(188, 205, 0, 0.69, 0.14);
      break;
    case 'welcome':
      voice(305, 536, 0, 0.207, 0.33);
      voice(405, 649, 0.116, 0.27, 0.27);
      break;
    case 'hum':
      voice(286, 311, 0, 0.51, 0.22);
      voice(309, 264, 0.21, 0.51, 0.16);
      break;
    case 'gasp':
      air(491, 2250, 0, 0.24, 0.82, 0.081);
      voice(328, 685, 0.043, 0.17, 0.26);
      break;
    case 'trill':
      voice(302, 575, 0, 0.137, 0.28);
      voice(493, 308, 0.089, 0.144, 0.29);
      voice(314, 518, 0.177, 0.171, 0.25);
      break;
    case 'chirp':
      voice(292, 251, 0, 0.148, 0.27);
      voice(247, 680, 0.07, 0.29, 0.38);
      break;
    case 'found':
    case 'laugh':
      for (let i = 0; i < 4; i++) voice(408 + 55 * (i % 2), 757 - 68 * i, 0.103 * i, 0.18, 0.36);
      air(870, 1630, 0, 0.48, 0.56, 0.09);
      break;
    case 'squeak':
      voice(333, 965, 0, 0.19, 0.4);
      tone(478, 99, 0.1, 0.18, 0.3);
      air(1500, 450, 0.09, 0.125, 0.61);
      break;
    case 'yawn':
      air(345, 1120, 0, 0.94, 0.74, 0.36);
      voice(370, 171, 0.13, 0.92, 0.22);
      break;
    case 'sniff':
      air(410, 2900, 0, 0.45, 1.08, 0.27);
      voice(236, 551, 0, 0.41, 0.21);
      break;
    case 'sneeze':
      air(1850, 290, 0, 0.68, 2.8, 0.037);
      air(3800, 1450, 0.043, 0.31, 1.37);
      voice(670, 120, 0.012, 0.49, 0.54);
      tone(216, 56, 0, 0.27, 0.38);
      break;
    case 'star':
      bell(935, 0, 0.23);
      bell(1402, 0.054, 0.16);
      bell(1870, 0.125, 0.09);
      air(2520, 1610, 0, 0.09, 0.42);
      break;
    case 'heart':
      air(1120, 340, 0, 0.37, 1.18, 0.073);
      tone(220, 110, 0.02, 0.32, 0.2);
      for (const n of [0, 4, 7, 11]) {
        const f = 330 * 2 ** (n / 12);
        tone(f, f, 0.049, 1.13, 0.125, 0.166);
      }
      break;
    case 'crown':
      bell(1046, 0, 0.22);
      tone(2385, 2378, 0.01, 0.64, 0.065);
      break;
    case 'sprout':
      tone(180, 431, 0, 0.3, 0.32, 0.034);
      tone(418, 260, 0.089, 0.24, 0.16);
      air(2300, 1200, 0.04, 0.24, 0.55);
      break;
    case 'shades':
      air(3000, 880, 0, 0.086, 1.41);
      tone(440, 122, 0, 0.078, 0.28);
      tone(1460, 2050, 0.033, 0.26, 0.08);
      break;
    case 'bow':
      air(820, 3100, 0, 0.17, 1.18, 0.046);
      tone(548, 212, 0.055, 0.11, 0.17);
      break;
    case 'bat':
      air(435, 2200, 0, 0.132, 1.55, 0.032);
      tone(312, 75, 0.026, 0.143, 0.39);
      break;
    case 'glass':
      tone(252, 206, 0, 0.185, 0.28);
      tone(754, 754, 0, 0.19, 0.071);
      air(640, 235, 0, 0.094, 0.5);
      break;
    case 'saved':
      // The curtain closes twice and the glass rings after the shutter.
      air(2700, 690, 0.17, 0.069, 1.22, 0.004);
      tone(352, 136, 0.17, 0.098, 0.18, 0.003);
      air(1740, 840, 0.229, 0.075, 0.97, 0.003);
      bell(783, 0.256, 0.157);
      bell(1175, 0.312, 0.106);
      break;
    case 'sparkle':
      [494, 622.4, 740, 988].forEach((f, i) => bell(f, i * 0.065, 0.167));
      if (effect === 'sparkle') air(1320, 315, 0, 0.15, 1.23);
      break;
    default:
      tone(350, 135, 0, 0.184, 0.26);
      voice(260, 445, 0.018, 0.172, 0.21);
      air(810, 375, 0, 0.124, 0.61);
  }
}
