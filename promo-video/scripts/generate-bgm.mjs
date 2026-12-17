import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const DURATION_SEC = 38;
const TOTAL_SAMPLES = SAMPLE_RATE * DURATION_SEC;
const BPM = 112;
const BEAT_SEC = 60 / BPM;

const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Uplifting modern tech progression: Gmaj7 -> A6 -> Bm7 -> Dmaj7
const CHORDS = [
  [55, 59, 62, 66, 71], // Gmaj7
  [57, 61, 64, 66, 69], // A6
  [59, 62, 66, 69, 74], // Bm7
  [50, 57, 62, 66, 69], // Dmaj7
];

const ARP_PATTERNS = [
  [71, 74, 78, 81, 78, 74, 71, 66],
  [69, 73, 76, 81, 76, 73, 69, 64],
  [74, 78, 81, 86, 81, 78, 74, 69],
  [74, 78, 81, 85, 81, 78, 74, 69],
];

// Deterministic PRNG for clean hi-hat/shaker texture
let seed = 1337;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed / 0xffffffff) * 2 - 1;
};

function addSample(idx, l, r) {
  if (idx < 0 || idx >= TOTAL_SAMPLES) return;
  left[idx] += l;
  right[idx] += r;
}

function renderPad(startSec, durSec, notes, gain) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.35);
    const release = Math.min(1, (durSec - t) / 0.5);
    const env = attack * release * gain;
    let l = 0;
    let r = 0;
    for (let n = 0; n < notes.length; n++) {
      const f = midiToFreq(notes[n]);
      const pan = (n / Math.max(1, notes.length - 1)) * 0.6 - 0.3;
      const w =
        Math.sin(2 * Math.PI * f * t) * 0.7 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.15 +
        Math.sin(2 * Math.PI * (f * 1.002) * t) * 0.15;
      l += w * (0.5 - pan);
      r += w * (0.5 + pan);
    }
    const norm = env / notes.length;
    addSample(start + i, l * norm, r * norm);
  }
}

function renderPluck(startSec, midi, gain, pan = 0) {
  const dur = 0.55;
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  const f = midiToFreq(midi);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * 6.5) * gain;
    const wave =
      Math.sin(2 * Math.PI * f * t) * 0.78 +
      Math.sin(2 * Math.PI * f * 2 * t) * 0.16 * Math.exp(-t * 10) +
      Math.sin(2 * Math.PI * f * 3 * t) * 0.06 * Math.exp(-t * 14);
    addSample(start + i, wave * env * (0.5 - pan * 0.4), wave * env * (0.5 + pan * 0.4));
  }
}

function renderBass(startSec, durSec, midi, gain) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  const f = midiToFreq(midi - 12);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.04) * Math.exp(-t * 1.6) * Math.min(1, (durSec - t) / 0.08) * gain;
    const wave = Math.sin(2 * Math.PI * f * t) * 0.85 + Math.sin(2 * Math.PI * f * 2 * t) * 0.15;
    addSample(start + i, wave * env, wave * env);
  }
}

function renderKick(startSec, gain) {
  const dur = 0.22;
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 48 + 95 * Math.exp(-t * 32);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 16) * gain;
    const s = Math.sin(phase) * env;
    addSample(start + i, s, s);
  }
}

function renderShaker(startSec, gain, pan = 0) {
  const dur = 0.06;
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(dur * SAMPLE_RATE);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 65) * gain;
    const n = rand();
    // High-pass difference filter
    const hp = (n - prev) * 0.5;
    prev = n;
    addSample(start + i, hp * env * (0.5 - pan * 0.35), hp * env * (0.5 + pan * 0.35));
  }
}

function renderTransitionChime(startSec) {
  const notes = [74, 78, 81, 86];
  notes.forEach((m, idx) => {
    renderPluck(startSec + idx * 0.045, m, 0.14, (idx - 1.5) * 0.25);
  });
}

// 1. Build chord bars across the 38s timeline
const barSec = BEAT_SEC * 4;
const totalBars = Math.ceil(DURATION_SEC / barSec);

for (let bar = 0; bar < totalBars; bar++) {
  const barStart = bar * barSec;
  const chordIdx = bar % CHORDS.length;
  const chord = CHORDS[chordIdx];
  const arp = ARP_PATTERNS[chordIdx];
  const isIntroHook = barStart < 4.8;
  const isOutro = barStart >= 32.0;

  // Warm pad throughout
  renderPad(barStart, barSec + 0.25, chord, isIntroHook ? 0.2 : 0.28);

  // Bass on beat 1 and 3 after hook
  if (!isIntroHook && !isOutro) {
    renderBass(barStart, BEAT_SEC * 2, chord[0], 0.26);
    renderBass(barStart + BEAT_SEC * 2, BEAT_SEC * 2, chord[0], 0.18);
  } else if (isOutro) {
    renderBass(barStart, barSec, 50, 0.24); // Resolve on D
  }

  // Arpeggio 8th notes
  for (let step = 0; step < 8; step++) {
    const stepTime = barStart + step * (BEAT_SEC / 2);
    if (stepTime >= DURATION_SEC - 1.5) break;
    const energy = isIntroHook ? 0.09 : isOutro ? 0.12 : 0.16;
    const pan = step % 2 === 0 ? -0.35 : 0.35;
    renderPluck(stepTime, arp[step], energy, pan);
  }

  // Soft beat groove during feature showcase (5s .. 32s)
  if (!isIntroHook && !isOutro) {
    for (let beat = 0; beat < 4; beat++) {
      const bt = barStart + beat * BEAT_SEC;
      if (beat === 0 || beat === 2) {
        renderKick(bt, 0.32);
      }
      renderShaker(bt + BEAT_SEC * 0.5, 0.09, beat % 2 === 0 ? -0.3 : 0.3);
    }
  }
}

// 2. Scene transition chimes (5s, 12s, 19s, 26s, 32s)
[5, 12, 19, 26, 32].forEach((sec) => renderTransitionChime(sec));

// 3. Final resolving Dmaj9 shimmer at 34s
renderPad(33.5, 4.5, [50, 57, 62, 66, 69, 76], 0.32);

// 4. Master fade-in (0.4s) & fade-out (2.2s) + soft peak normalization
let peak = 0;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const fadeIn = Math.min(1, t / 0.4);
  const fadeOut = Math.min(1, Math.max(0, (DURATION_SEC - t) / 2.2));
  const env = fadeIn * fadeOut;
  left[i] *= env;
  right[i] *= env;
  peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
}

const scale = peak > 0 ? 0.82 / peak : 1;

// 5. Write 16-bit Stereo PCM WAV
const numChannels = 2;
const bitsPerSample = 16;
const blockAlign = (numChannels * bitsPerSample) / 8;
const byteRate = SAMPLE_RATE * blockAlign;
const dataSize = TOTAL_SAMPLES * blockAlign;
const buffer = Buffer.alloc(44 + dataSize);

buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(numChannels, 22);
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(byteRate, 28);
buffer.writeUInt16LE(blockAlign, 32);
buffer.writeUInt16LE(bitsPerSample, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

let offset = 44;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const l = Math.max(-1, Math.min(1, left[i] * scale));
  const r = Math.max(-1, Math.min(1, right[i] * scale));
  buffer.writeInt16LE(Math.round(l * 32767), offset);
  buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
  offset += 4;
}

const outPath = path.resolve(process.cwd(), 'public', 'bgm.wav');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, buffer);
console.log(`Generated ${outPath} (${(buffer.length / 1024 / 1024).toFixed(2)} MB)`);
