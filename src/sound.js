// Small sounds, made with the Web Audio API and no files: a blip for a jump, a ding
// for corn, a thud for a hit and a little fanfare for an escape. Everything is guarded,
// so a browser with no audio (or a screenshot run, which never calls it) just stays
// quiet instead of throwing.
export function createSound() {
  let context = null;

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

  /** Unlock audio on the first user gesture; callers ignore the result. */
  function unlock() {
    const audio = ensure();
    if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
  }

  function tone(frequency, seconds, kind, gainValue, when = 0) {
    const audio = ensure();
    if (audio === null) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = kind;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(gainValue, audio.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + when + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(audio.currentTime + when);
      oscillator.stop(audio.currentTime + when + seconds);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    unlock,
    jump() {
      tone(420, 0.12, 'sine', 0.12);
      tone(640, 0.1, 'sine', 0.08, 0.05);
    },
    corn() {
      tone(880, 0.09, 'triangle', 0.12);
      tone(1320, 0.12, 'triangle', 0.09, 0.06);
    },
    hit() {
      tone(140, 0.22, 'sawtooth', 0.16);
      tone(90, 0.25, 'square', 0.1, 0.04);
    },
    escape() {
      tone(523, 0.14, 'triangle', 0.14);
      tone(659, 0.14, 'triangle', 0.14, 0.12);
      tone(784, 0.2, 'triangle', 0.14, 0.24);
      tone(1047, 0.3, 'triangle', 0.12, 0.36);
    },
    /** A short alarmed chirp when the farmer closes in behind the turkey. */
    spotted() {
      tone(980, 0.08, 'square', 0.09);
      tone(1240, 0.1, 'square', 0.09, 0.09);
    },
    /** Air rushing past as the turkey slides low under the knife. */
    slide() {
      tone(300, 0.16, 'sine', 0.1);
      tone(180, 0.18, 'sine', 0.08, 0.05);
    },
    /** A bright ping for a near miss, a streak or a good hiding spot. */
    bonus() {
      tone(1175, 0.09, 'triangle', 0.11);
      tone(1568, 0.14, 'triangle', 0.1, 0.07);
    },
    /** A two-note lift when the run crosses into a new stage. */
    stage() {
      tone(392, 0.12, 'triangle', 0.12);
      tone(587, 0.18, 'triangle', 0.12, 0.11);
    },
  };
}
