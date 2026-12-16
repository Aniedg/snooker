// Short, damped impact samples synthesized locally with Web Audio.
let audioCtx;
const samples = new Map();
const lastPlayed = new Map();

function context() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function sample(ctx, kind) {
  if (samples.has(kind)) return samples.get(kind);
  const duration = { cue: 0.055, ball: 0.045, cushion: 0.11, pocket: 0.23 }[kind];
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 6389;
  let lowNoise = 0;
  let midNoise = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const noise = seed / 2147483648;
    lowNoise = 0.97 * lowNoise + 0.03 * noise;
    midNoise = 0.82 * midNoise + 0.18 * noise;
    const crisp = noise - midNoise;
    if (kind === 'ball') {
      // Phenolic ball contact: a broadband snap with a very short hard resonance.
      data[i] = 0.72 * crisp * Math.exp(-t * 680)
        + 0.22 * Math.sin(2 * Math.PI * 1840 * t) * Math.exp(-t * 310)
        + 0.13 * midNoise * Math.exp(-t * 165);
    } else if (kind === 'cue') {
      // Leather tip on ball: lower and softer than a ball-to-ball collision.
      data[i] = 0.32 * crisp * Math.exp(-t * 500)
        + 0.32 * midNoise * Math.exp(-t * 155)
        + 0.22 * Math.sin(2 * Math.PI * 410 * t) * Math.exp(-t * 195);
    } else if (kind === 'cushion') {
      // Rubber and cloth absorb most of the high frequencies.
      data[i] = 0.48 * midNoise * Math.exp(-t * 85)
        + 0.32 * lowNoise * Math.exp(-t * 48)
        + 0.18 * Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t * 110);
    } else {
      const bottom = Math.max(0, t - 0.09);
      const bottomHit = t >= 0.09
        ? (0.45 * midNoise + 0.16 * Math.sin(2 * Math.PI * 240 * bottom)) * Math.exp(-bottom * 80)
        : 0;
      data[i] = 0.35 * lowNoise * Math.exp(-t * 24) + bottomHit;
    }
  }
  samples.set(kind, buffer);
  return buffer;
}

function play(kind, volume, rate = 1, x = 0) {
  try {
    const ctx = context();
    const now = ctx.currentTime;
    const last = lastPlayed.get(kind) || -Infinity;
    if (now - last < (kind === 'cushion' ? 0.03 : 0.012)) return;
    lastPlayed.set(kind, now);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = sample(ctx, kind);
    source.playbackRate.value = rate;
    gain.gain.value = Math.min(0.3, volume);
    source.connect(gain);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-0.45, Math.min(0.45, x / 1.755 * 0.45));
      gain.connect(pan).connect(ctx.destination);
    } else {
      gain.connect(ctx.destination);
    }
    source.start();
  } catch (error) {
    console.warn('Audio playback failed:', error);
  }
}

export function playCueStrikeSound(power, x = 0) {
  play('cue', 0.045 + Math.sqrt(power) * 0.14, 1, x);
}

export function playBallCollisionSound(speed, x = 0) {
  if (speed > 0.12) play('ball', 0.025 + Math.sqrt(speed) * 0.09, 1, x);
}

export function playCushionCollisionSound(speed, x = 0) {
  if (speed > 0.12) play('cushion', 0.025 + Math.sqrt(speed) * 0.075, 1, x);
}

export function playPocketDropSound(x = 0) {
  play('pocket', 0.16, 1, x);
}
