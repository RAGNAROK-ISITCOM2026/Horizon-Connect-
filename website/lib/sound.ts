// The only Web Audio adapter: knob clicks and the box's double beep. Sound is off by default and only ever
// starts after a user gesture (the AudioContext is created on first use).
let audioCtx: AudioContext | null = null;

/** Knob detent click, press click and the end-of-action beep, as in the prototype. */
export const TONES = {
  detent: { freq: 2600, gain: 0.035 },
  press: { freq: 1400, gain: 0.05 },
  beep: { freq: 2700, gain: 0.05 },
} as const;

/**
 * Plays one short square-wave tick. Returns false when Web Audio is unavailable.
 * Fails OPEN: sound is cosmetic, so a browser without Web Audio simply stays silent and the caller
 * turns the sound toggle off; nothing else depends on it.
 */
export function playTone(freq: number, gain: number): boolean {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    osc.connect(amp).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.04);
    return true;
  } catch (err) {
    console.warn("Web Audio indisponible, son du bouton coupé :", err instanceof Error ? err.message : err);
    return false;
  }
}
