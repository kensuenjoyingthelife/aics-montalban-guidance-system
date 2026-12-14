/**
 * Zero-dependency Node.js Procedural SFX Synthesizer
 * Generates studio-usable 44.1kHz 16-bit PCM WAV sound effects for Remotion.
 */
import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const OUT_DIR = path.resolve('public/audio/sfx');
fs.mkdirSync(OUT_DIR, { recursive: true });

function writeWav(filename, samples) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT_DIR, filename), buffer);
}

// Deterministic PRNG for noise
let seed = 1337;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646 * 2 - 1;
}

// Simple low-pass filter on array
function lowPass(data, cutoffHz) {
  const rc = 1.0 / (cutoffHz * 2 * Math.PI);
  const dt = 1.0 / SAMPLE_RATE;
  const alpha = dt / (rc + dt);
  const out = new Float32Array(data.length);
  out[0] = data[0];
  for (let i = 1; i < data.length; i++) {
    out[i] = out[i - 1] + alpha * (data[i] - out[i - 1]);
  }
  return out;
}

// 1. Pop Bubble (crisp upward pitch chirp for UI cards & badges)
function genPopBubble() {
  const dur = 0.14;
  const len = Math.floor(SAMPLE_RATE * dur);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = t / dur;
    const freq = 340 + 680 * Math.pow(p, 0.65);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.sin(Math.PI * Math.pow(p, 0.5)) * Math.exp(-p * 4.5);
    out[i] = Math.sin(phase) * env * 0.85;
  }
  writeWav('pop_bubble.wav', out);
}

// 2. Whoosh Fast (filtered noise sweep for scene cuts / transitions)
function genWhoosh(filename, dur, maxFreq, gain) {
  const len = Math.floor(SAMPLE_RATE * dur);
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const env = Math.sin(Math.PI * p) * Math.sin(Math.PI * p);
    raw[i] = rand() * env;
  }
  const filtered = lowPass(raw, maxFreq);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const p = i / len;
    // Add subtle tonal body sweep
    const body = Math.sin(2 * Math.PI * (120 + 260 * Math.sin(Math.PI * p)) * (i / SAMPLE_RATE)) * 0.15 * Math.sin(Math.PI * p);
    out[i] = (filtered[i] * 2.4 + body) * gain;
  }
  writeWav(filename, out);
}

// 3. Boom Sub (cinematic sub-bass drop for hook / dramatic reveal)
function genBoomSub() {
  const dur = 0.95;
  const len = Math.floor(SAMPLE_RATE * dur);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = t / dur;
    const freq = 115 * Math.exp(-t * 6.5) + 36;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const decay = Math.exp(-t * 3.8);
    const punch = t < 0.03 ? rand() * Math.exp(-t * 120) * 0.35 : 0;
    out[i] = (Math.sin(phase) * 0.9 + Math.sin(phase * 2) * 0.15) * attack * decay + punch;
  }
  writeWav('boom_sub.wav', out);
}

// 4. Riser Short (0.6s tension sweep leading into hook cut)
function genRiserShort() {
  const dur = 0.65;
  const len = Math.floor(SAMPLE_RATE * dur);
  const raw = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const freq = 180 + 720 * p * p;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.pow(p, 2.2) * (1 - Math.max(0, (p - 0.95) * 20));
    raw[i] = (Math.sin(phase) * 0.45 + rand() * 0.35) * env;
  }
  writeWav('riser_short.wav', lowPass(raw, 2200));
}

// 5. Ding Chime (warm harmonic bell for Bible verse / positive highlight)
function genDingChime() {
  const dur = 0.7;
  const len = Math.floor(SAMPLE_RATE * dur);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 5.2);
    const s =
      Math.sin(2 * Math.PI * 880 * t) * 0.55 +
      Math.sin(2 * Math.PI * 1318.5 * t) * 0.3 +
      Math.sin(2 * Math.PI * 1760 * t) * 0.15;
    out[i] = s * env * 0.7;
  }
  writeWav('ding_chime.wav', out);
}

genPopBubble();
genWhoosh('whoosh_fast.wav', 0.28, 1600, 0.75);
genWhoosh('whoosh_soft.wav', 0.32, 900, 0.55);
genWhoosh('whoosh_deep.wav', 0.55, 500, 0.85);
genBoomSub();
genRiserShort();
genDingChime();

console.log('Generated 7 procedural SFX WAV files in public/audio/sfx/');
