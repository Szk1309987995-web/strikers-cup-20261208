// All sound is synthesised with WebAudio: a kick thump, a pass tick, the referee's whistle
// and a crowd cheer built from filtered noise. No audio files, no network.
export function createAudio() {
  let context = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, filterFreq, type = 'bandpass') {
    const ctx = ensure();
    if (ctx === null || muted) return null;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
    return { source, amp };
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (muted && cheerNodes !== null) {
        try { cheerNodes.source.stop(); } catch { /* already stopped */ }
        cheerNodes = null;
      }
      return muted;
    },
    get muted() {
      return muted;
    },
    kick(power = 1) {
      tone(150, 0.09, 'sine', 0.5 * power, 55);
      noise(0.05, 0.25 * power, 900, 'lowpass');
    },
    pass() {
      tone(220, 0.06, 'triangle', 0.28, 140);
    },
    bounce() {
      tone(110, 0.05, 'sine', 0.18, 70);
    },
    whistle(long = false) {
      const ctx = ensure();
      if (ctx === null || muted) return;
      const blasts = long ? [0, 0.45, 0.9] : [0];
      for (const at of blasts) {
        window.setTimeout(() => tone(2350, long ? 0.32 : 0.5, 'square', 0.12, 2100), at * 1000);
      }
    },
    cheer() {
      const ctx = ensure();
      if (ctx === null || muted) return;
      if (cheerNodes !== null) {
        try { cheerNodes.source.stop(); } catch { /* already stopped */ }
      }
      cheerNodes = noise(2.4, 0.5, 1100);
      tone(660, 0.4, 'sine', 0.08, 880);
    },
  };
}
