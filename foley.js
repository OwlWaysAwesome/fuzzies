// Short, gesture-triggered foley. No audio context or audio fetch on page load.
let audio, master, noise;
let enabled = false;
export function soundSwitch(button) {
  if (!window.AudioContext) {
    button.hidden = true;
    return;
  }
  button.onclick = () => {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.connect(audio.destination);
      noise = audio.createBuffer(1, audio.sampleRate * 0.45, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    enabled = !enabled;
    if (enabled) audio.resume();
    master.gain.setTargetAtTime(enabled ? 0.28 : 0, audio.currentTime, 0.008);
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute sound' : 'Enable sound';
    button.setAttribute('aria-label', button.title);
    if (enabled) play('boop');
  };
}
function note(hz, end, delay, length, level, noiseBand = false) {
  const t = audio.currentTime + delay,
    gain = audio.createGain();
  const src = noiseBand ? audio.createBufferSource() : audio.createOscillator();
  let node = src;
  if (noiseBand) {
    src.buffer = noise;
    node = audio.createBiquadFilter();
    node.type = 'bandpass';
    node.Q.value = 0.75;
    src.connect(node);
  }
  node.frequency.setValueAtTime(hz, t);
  node.frequency.exponentialRampToValueAtTime(end, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  node.connect(gain);
  gain.connect(master);
  src.onended = () => {
    src.disconnect();
    node.disconnect();
    gain.disconnect();
  };
  src.start(t);
  src.stop(t + length + 0.01);
}
export function play(effect) {
  if (!enabled) return;
  switch (effect) {
    case 'boop':
      note(365, 660, 0, 0.2, 0.38);
      note(1060, 770, 0, 0.095, 0.1);
      break;
    case 'sneeze':
      note(480, 2300, 0, 0.34, 0.95, true);
      note(1800, 230, 0.04, 0.39, 0.72, true);
      break;
    case 'slap':
      note(450, 5400, 0, 0.18, 0.5, true);
      note(240, 60, 0.14, 0.18, 0.6);
      note(960, 160, 0.14, 0.125, 0.54, true);
      break;
    case 'saved':
      [523, 659, 784].forEach((v, i) => note(v, v, i * 0.055, 0.43, 0.23));
      break;
    case 'sparkle':
      [832, 1248, 1664].forEach((v, i) => note(v, v + 2, i * 0.056, 0.24, 0.16));
      break;
  }
}
