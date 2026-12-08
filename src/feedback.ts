// Suoni (Web Audio, nessun file da scaricare) e vibrazione.

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, durMs: number, startOffset = 0, type: OscillatorType = 'sine', gain = 0.25) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + startOffset / 1000;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + durMs / 1000 + 0.02);
}

/** Da chiamare al primo tocco per sbloccare l'audio su iOS */
export function unlockAudio() {
  audio();
}

export const sounds = {
  click: () => tone(1800, 40, 0, 'square', 0.08),
  warning: () => {
    tone(880, 120);
    tone(880, 120, 180);
  },
  tick: () => tone(1200, 60, 0, 'sine', 0.12),
  flag: () => {
    for (let i = 0; i < 4; i++) tone(1000, 220, i * 300, 'square', 0.15);
  },
};

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* non supportato (es. iOS) */
  }
}
