// All sound is synthesised with WebAudio — no audio files to load, nothing
// over the network. A kick is a thump, a whistle is two tones, a goal is a
// crowd of filtered noise swelling and fading.
export function createAudio() {
  let context = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function thump(frequency, duration, gainValue) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.4), ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function whistleBlast(times) {
    const ctx = ensure();
    if (!ctx || muted) return;
    times.forEach((at, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const start = ctx.currentTime + at;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.05, start + 0.02);
      gain.gain.setValueAtTime(0.05, start + 0.16);
      gain.gain.linearRampToValueAtTime(0.0001, start + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.22);
      void i;
    });
  }

  function startCheer() {
    const ctx = ensure();
    if (!ctx || muted) return;
    stopCheer();
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.25);
    gain.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 2.2);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    cheerNodes = { source, gain };
    source.stop(ctx.currentTime + 2.4);
  }

  function stopCheer() {
    if (!cheerNodes) return;
    try {
      cheerNodes.source.stop();
    } catch {
      // Already stopped.
    }
    cheerNodes = null;
  }

  return {
    unlock() {
      ensure();
    },
    kick(power = 1) {
      thump(150 + power * 60, 0.12, 0.22 * power + 0.06);
    },
    click() {
      thump(700, 0.05, 0.08);
    },
    whistle(kind) {
      if (kind === 'kickoff') whistleBlast([0, 0.28]);
      else if (kind === 'fulltime') whistleBlast([0, 0.3, 0.6]);
      else whistleBlast([0]);
    },
    cheer() {
      startCheer();
    },
    setMuted(value) {
      muted = value;
      if (muted) stopCheer();
    },
    isMuted() {
      return muted;
    },
  };
}
