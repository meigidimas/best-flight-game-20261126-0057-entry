// audio.js — procedural sound for Merpati Express, no audio files.
// One clear job: synthesise the engine hum, wind, ring chime, touchdown
// thud and crash crunch with the Web Audio API, starting on first input.
export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineGain = null, windGain = null, windSrc = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return false;
    }
    // Engine: two detuned sawtooth oscillators through a low-pass filter.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 55.7;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter); engineOsc2.connect(filter);
    filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); engineOsc2.start();
    // Wind: looped filtered noise whose gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(ctx.destination);
    windSrc.start();
    started = true;
    return true;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  return {
    // Call from any user gesture (click / key) so the browser allows audio.
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = m ? 0 : engineGain.gain.value; },
    isMuted() { return muted; },
    // Per-frame: engine pitch follows throttle, wind follows airspeed.
    update(throttle, speed, flying) {
      if (!ctx || !started || muted) return;
      const target = flying ? 0.05 + throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(48 + throttle * 70 + speed * 0.4, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.12, speed * 0.0016) : 0, ctx.currentTime, 0.15);
    },
    ring() { tone(880, 0.25, 'sine', 0.22); tone(1318, 0.4, 'sine', 0.18, 0.09); },
    touchdown() { tone(120, 0.25, 'sine', 0.3); tone(70, 0.3, 'triangle', 0.25, 0.02); },
    crash() {
      tone(90, 0.5, 'sawtooth', 0.3);
      tone(55, 0.7, 'square', 0.2, 0.08);
    },
    click() { tone(660, 0.08, 'sine', 0.15); },
    missionComplete() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'sine', 0.2, i * 0.12));
    },
  };
}
