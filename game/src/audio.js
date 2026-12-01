// Synthesized sound effects. No audio files: every blip is an
// oscillator through a tiny envelope, created only after the first
// user gesture so browsers never block it.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    shoot() { tone(880, 0.07, 'square', 0.05, 440); },
    collect() { tone(660, 0.09, 'sine', 0.12, 1320); },
    nearMiss() { tone(1200, 0.06, 'triangle', 0.09, 1800); },
    kill() { tone(220, 0.12, 'sawtooth', 0.1, 60); },
    pulse() { tone(180, 0.3, 'sine', 0.16, 720); },
    hit() { tone(160, 0.35, 'sawtooth', 0.18, 40); },
    waveClear() { tone(523, 0.12, 'sine', 0.12); setTimeout(() => tone(784, 0.16, 'sine', 0.12), 110); },
    gameOver() { tone(392, 0.25, 'triangle', 0.14, 196); setTimeout(() => tone(262, 0.4, 'triangle', 0.14, 131), 220); },
  };
}
