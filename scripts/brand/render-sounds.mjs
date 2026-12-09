#!/usr/bin/env node
/**
 * Renders INCREP's interface sounds from scratch (pure synthesis, no samples),
 * so they are original assets of the project with no third-party licence.
 *
 * Palette, in keeping with the Japanese look of the app:
 *   - mokugyo-like wood knocks for taps and countdown ticks;
 *   - koto-like plucks (Karplus-Strong) on the yo pentatonic scale;
 *   - a rin (temple bowl) bell with inharmonic partials for the big moments.
 *
 * Usage: npm run brand:sounds   → writes assets/sounds/*.wav (16-bit mono).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sounds');

// Deterministic noise so every render is byte-identical.
let seed = 0x1234567;
const rand = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return ((seed >>> 0) / 0xffffffff) * 2 - 1;
};

const buf = (seconds) => new Float32Array(Math.ceil(seconds * RATE));
const note = (name) => {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  const semis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
};

function mix(target, src, at = 0, gain = 1) {
  const off = Math.round(at * RATE);
  for (let i = 0; i < src.length && off + i < target.length; i++) target[off + i] += src[i] * gain;
  return target;
}

/** Short wooden knock: a pitched body that drops slightly, plus a soft click. */
function wood(freq, seconds = 0.09, decay = 38) {
  const out = buf(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const f = freq * (1 + 0.35 * Math.exp(-t * 90));
    phase += (2 * Math.PI * f) / RATE;
    const body = Math.sin(phase) + 0.25 * Math.sin(phase * 2.71);
    const click = rand() * Math.exp(-t * 900) * 0.6;
    out[i] = (body * Math.exp(-t * decay) + click) * Math.min(1, t * RATE / 24);
  }
  return out;
}

/** Plucked string (Karplus-Strong) with a brightness control. */
function pluck(freq, seconds = 0.8, brightness = 0.5, damping = 0.996) {
  const out = buf(seconds);
  const period = Math.max(2, Math.round(RATE / freq));
  const line = new Float32Array(period);
  for (let i = 0; i < period; i++) line[i] = rand();
  let idx = 0;
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    const cur = line[idx];
    const next = line[(idx + 1) % period];
    const filtered = damping * (brightness * cur + (1 - brightness) * 0.5 * (cur + next));
    line[idx] = filtered;
    out[i] = cur * 0.7 + prev * 0.3;
    prev = cur;
    idx = (idx + 1) % period;
  }
  // Gentle fade-out so the tail never clicks.
  const fade = Math.round(0.06 * RATE);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

/** Rin bell: inharmonic partials with their own decays and a slow beat. */
function bell(freq, seconds = 1.8, strike = 1) {
  const partials = [
    [1, 1, 2.2],
    [2.76, 0.5, 3.4],
    [5.4, 0.28, 5.5],
    [8.93, 0.14, 8],
  ];
  const out = buf(seconds);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [ratio, amp, dec] of partials) {
      const beat = 1 + 0.06 * Math.sin(2 * Math.PI * 2.3 * t);
      v += amp * Math.sin(2 * Math.PI * freq * ratio * t + ratio) * Math.exp(-t * dec) * (ratio === 1 ? beat : 1);
    }
    v += strike * rand() * Math.exp(-t * 400) * 0.15;
    out[i] = v * Math.min(1, (t * RATE) / 30);
  }
  return out;
}

/** Small room: a few feedback combs into an all-pass, mixed in lightly. */
function room(dry, wet = 0.18, tail = 0.5) {
  const out = new Float32Array(dry.length + Math.round(tail * RATE));
  out.set(dry);
  const combs = [1116, 1188, 1277, 1356].map((d) => ({ d, b: new Float32Array(d), i: 0 }));
  const ap = { d: 556, b: new Float32Array(556), i: 0 };
  for (let n = 0; n < out.length; n++) {
    const x = n < dry.length ? dry[n] : 0;
    let s = 0;
    for (const c of combs) {
      const y = c.b[c.i];
      c.b[c.i] = x + y * 0.78;
      c.i = (c.i + 1) % c.d;
      s += y;
    }
    s /= combs.length;
    const y = ap.b[ap.i];
    ap.b[ap.i] = s + y * 0.5;
    ap.i = (ap.i + 1) % ap.d;
    out[n] += (y - s * 0.5) * wet;
  }
  return out;
}

function normalize(samples, peakDb) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const g = peak ? 10 ** (peakDb / 20) / peak : 1;
  return samples.map((v) => v * g);
}

function wav(samples) {
  // Short fade at both ends so no sound starts or stops with a click.
  const edge = Math.round(0.008 * RATE);
  for (let i = 0; i < edge && i < samples.length; i++) samples[samples.length - 1 - i] *= i / edge;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

// Yo pentatonic around D: D E G A B.
const SOUNDS = {
  // Every button press: a soft, low wood knock.
  tap: () => normalize(room(wood(620, 0.07, 55), 0.08, 0.12), -12),
  // Chips, segments, steppers: lighter and higher.
  select: () => normalize(wood(1250, 0.05, 80), -15),
  // Switches.
  'toggle-on': () => normalize(room(mix(mix(buf(0.3), pluck(note('A5'), 0.22, 0.4)), pluck(note('D6'), 0.25, 0.4), 0.06), 0.12, 0.2), -9),
  'toggle-off': () => normalize(room(mix(mix(buf(0.3), pluck(note('D6'), 0.22, 0.4)), pluck(note('A5'), 0.25, 0.4), 0.06), 0.12, 0.2), -11),
  // A set logged: a bright two-string pluck, the "one more step" sound.
  'set-done': () => normalize(room(mix(mix(buf(0.6), pluck(note('A5'), 0.55, 0.55), 0, 0.9), pluck(note('E6'), 0.5, 0.5), 0.045, 0.7), 0.16, 0.35), -4),
  // Last seconds of the rest.
  tick: () => normalize(wood(880, 0.08, 45), -8),
  // Rest over: a rin bell.
  'rest-end': () => normalize(room(mix(buf(1.8), bell(note('A5'), 1.8)), 0.15, 0.4), -3),
  // Undo: a soft step down.
  undo: () => normalize(room(mix(mix(buf(0.35), pluck(note('E5'), 0.25, 0.35)), pluck(note('B4'), 0.28, 0.35), 0.07), 0.12, 0.2), -10),
  // Workout complete: rising koto arpeggio resolving onto the bell.
  complete: () => {
    const out = buf(2.4);
    ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'].forEach((n, i) => mix(out, pluck(note(n), 1.1, 0.5, 0.997), i * 0.085, 0.8));
    mix(out, bell(note('D6'), 1.9, 0.6), 0.5, 0.55);
    return normalize(room(out, 0.2, 0.6), -3);
  },
  // New personal record: quick shimmer up and a high bell.
  record: () => {
    const out = buf(2);
    ['A5', 'B5', 'D6', 'E6', 'A6'].forEach((n, i) => mix(out, pluck(note(n), 0.8, 0.65, 0.996), i * 0.055, 0.7));
    mix(out, bell(note('A6'), 1.6, 0.8), 0.28, 0.5);
    return normalize(room(out, 0.22, 0.6), -3);
  },
};

mkdirSync(OUT, { recursive: true });
for (const [name, render] of Object.entries(SOUNDS)) {
  const file = join(OUT, `${name}.wav`);
  const samples = render();
  writeFileSync(file, wav(samples));
  console.log(`${name}.wav  ${(samples.length / RATE).toFixed(2)} s`);
}
