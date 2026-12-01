// Tiny synthesized sounds through WebAudio: no audio files, no network. Every
// call is guarded, so a browser without audio (or with it blocked) just plays
// silently and the game goes on.

export function createSound() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!enabled) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + dur);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  return {
    plant() { tone(520, 0.12, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.08, 0.06); },
    water() { tone(880, 0.08, 'sine', 0.1); tone(660, 0.08, 'sine', 0.1, 0.07); tone(990, 0.12, 'sine', 0.08, 0.14); },
    harvest() { tone(523, 0.1, 'triangle', 0.12); tone(659, 0.1, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); },
    coin() { tone(988, 0.09, 'square', 0.05); tone(1319, 0.14, 'square', 0.05, 0.08); },
    denied() { tone(180, 0.14, 'sawtooth', 0.05); },
    day() { tone(392, 0.12, 'triangle', 0.1); tone(523, 0.18, 'triangle', 0.1, 0.1); },
    toggle() { enabled = !enabled; return enabled; },
  };
}
