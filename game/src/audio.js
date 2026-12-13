/**
 * Gesture-gated procedural WebAudio synthesizer for Moonlit Reel.
 * Produces all game audio in code with zero external audio files.
 */

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let lastReelClickAt = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playNoiseBurst(duration, filterFreq, gainPeak, q = 1.2) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const sampleCount = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }

    const src = audio.createBufferSource();
    src.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playCast(power = 0.7) {
    const audio = ensureContext();
    if (!audio) return;
    playNoiseBurst(0.22 + power * 0.12, 650 + power * 550, 0.11, 0.9);
    playTone(260 + power * 120, 620 + power * 180, 0.18, 'triangle', 0.055);
  }

  function playSplash(heavy = false) {
    playNoiseBurst(heavy ? 0.36 : 0.22, heavy ? 420 : 880, heavy ? 0.18 : 0.12, 0.8);
    playTone(heavy ? 180 : 320, heavy ? 85 : 155, heavy ? 0.2 : 0.13, 'sine', heavy ? 0.11 : 0.08);
  }

  function playNibble() {
    playTone(480, 360, 0.075, 'sine', 0.065);
  }

  function playBite(hasMoonbell = false) {
    playTone(540, 880, 0.11, 'triangle', 0.14);
    playTone(740, 1120, 0.16, 'sine', 0.11, 0.055);
    if (hasMoonbell) {
      playTone(1480, 1460, 0.22, 'sine', 0.09, 0.04);
    }
  }

  function playHookSet(clean = false) {
    playTone(340, 680, 0.12, 'triangle', 0.14);
    if (clean) {
      playTone(680, 1020, 0.18, 'sine', 0.12, 0.07);
    }
  }

  function playReelTick(tension = 0.5, surging = false) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const minGap = surging ? 0.065 : 0.095;
    if (now - lastReelClickAt < minGap) return;
    lastReelClickAt = now;
    const pitch = surging ? 780 + tension * 480 : 380 + tension * 340;
    playTone(pitch, pitch * 0.86, 0.032, surging ? 'sawtooth' : 'square', surging ? 0.045 : 0.025);
  }

  function playSnap() {
    playNoiseBurst(0.18, 1600, 0.16, 1.5);
    playTone(420, 110, 0.26, 'sawtooth', 0.13);
  }

  function playEscape() {
    playTone(380, 210, 0.24, 'triangle', 0.1);
    playTone(250, 140, 0.26, 'sine', 0.09, 0.11);
  }

  function playCatch(rarity = 'common') {
    const notes = rarity === 'legendary' || rarity === 'epic'
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : rarity === 'rare'
        ? [523.25, 659.25, 783.99, 1046.5]
        : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      playTone(freq, freq * 1.005, 0.26, 'triangle', 0.11, idx * 0.075);
    });
  }

  function playCoin() {
    playTone(1046.5, 1318.5, 0.1, 'sine', 0.1);
    playTone(1568, 1568, 0.2, 'sine', 0.095, 0.065);
  }

  function playUiClick() {
    playTone(580, 660, 0.045, 'sine', 0.05);
  }

  return {
    unlock,
    setMuted,
    isMuted,
    playCast,
    playSplash,
    playNibble,
    playBite,
    playHookSet,
    playReelTick,
    playSnap,
    playEscape,
    playCatch,
    playCoin,
    playUiClick,
  };
}
