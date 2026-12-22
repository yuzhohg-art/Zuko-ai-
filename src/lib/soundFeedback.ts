let audioCtx: AudioContext | null = null;
let prefs = {
  soundOnCopy: false,
  soundOnReply: false,
};

export function configureSoundFeedback(next: {
  soundOnCopy?: boolean;
  soundOnReply?: boolean;
}): void {
  prefs = {
    soundOnCopy: Boolean(next.soundOnCopy),
    soundOnReply: Boolean(next.soundOnReply),
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => undefined);
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playCopySound(force = false): void {
  if (!force && !prefs.soundOnCopy) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // Ignore audio playback restrictions silently
  }
}

export function playReplySuccessSound(force = false): void {
  if (!force && !prefs.soundOnReply) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, start: 0, duration: 0.14, peak: 0.05 }, // C5
      { freq: 659.25, start: 0.075, duration: 0.2, peak: 0.055 }, // E5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = now + note.start;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(note.peak, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      osc.stop(t0 + note.duration + 0.01);
    }
  } catch {
    // Ignore audio playback restrictions silently
  }
}
