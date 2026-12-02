#!/usr/bin/env node
// 程序合成一首可循环的电子 BGM（自有版权）：pad + 琶音 + 底鼓 + 踩镲 + 低音，带侧链压缩感。
// 用法：npm run bgm [-- --bpm 112 --bars 48 --seed 1 --out public/music/bgm.mp3]
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, unlinkSync } from "node:fs";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const BPM = Number(opt("bpm", 112));
const BARS = Number(opt("bars", 48));
const SEED = Number(opt("seed", 1));
const OUT = opt("out", "public/music/bgm.mp3");
const SR = 44100;
const beat = 60 / BPM;
const len = Math.ceil(BARS * 4 * beat * SR);
const L = new Float32Array(len), R = new Float32Array(len);

let s = SEED * 9301 + 49297;
const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
// i–VI–III–VII（Am F C G），每和弦 1 小节；seed 换调式起点
const roots = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const shift = [0, 2, -3, 5][SEED % 4];
const chordAt = (bar) => roots[bar % 4].map((n) => n + shift);
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));

// sidechain 包络：每拍底鼓后压低 pad/bass
const duck = (t) => { const x = (t % beat) / beat; return 0.35 + 0.65 * Math.min(1, x * 3.2); };

// Pad
for (let bar = 0; bar < BARS; bar++) {
  const notes = chordAt(bar);
  const t0 = bar * 4 * beat, dur = 4 * beat;
  const i0 = Math.floor(t0 * SR), i1 = Math.min(len, Math.floor((t0 + dur) * SR));
  let lpL = 0, lpR = 0;
  for (let i = i0; i < i1; i++) {
    const t = i / SR, lt = t - t0;
    const env = Math.min(1, lt / 0.4) * Math.min(1, (dur - lt) / 0.25);
    let vl = 0, vr = 0;
    for (const n of notes) {
      const f = midi(n - 12);
      vl += saw(t * f * 1.003) + saw(t * f * 0.997);
      vr += saw(t * f * 1.006) + saw(t * f * 0.994);
    }
    const cut = 0.035 + 0.02 * Math.sin(t * 0.4);
    lpL += cut * (vl - lpL); lpR += cut * (vr - lpR);
    const g = 0.06 * env * duck(t);
    L[i] += lpL * g; R[i] += lpR * g;
  }
}

// 琶音（16 分音符）+ 附点八分延迟
const step = beat / 4;
const arpL = new Float32Array(len), arpR = new Float32Array(len);
const pattern = [0, 1, 2, 1, 0, 2, 3, 2, 0, 1, 2, 3, 2, 1, 0, 2].map((x) => (x + Math.floor(rnd() * 0)) % 4);
for (let k = 0; k < BARS * 16; k++) {
  const bar = Math.floor(k / 16);
  const notes = chordAt(bar);
  const idx = pattern[k % 16];
  const n = idx === 3 ? notes[0] + 12 : notes[idx];
  const f = midi(n + 12);
  const t0 = k * step;
  const i0 = Math.floor(t0 * SR), i1 = Math.min(len, i0 + Math.floor(0.22 * SR));
  const vel = (k % 4 === 0 ? 1 : 0.7) * (bar < 2 ? bar / 2 + 0.3 : 1);
  let lp = 0;
  for (let i = i0; i < i1; i++) {
    const lt = (i - i0) / SR;
    const env = Math.exp(-lt * 14);
    const raw = saw(lt * f) * 0.6 + Math.sign(Math.sin(2 * Math.PI * lt * f * 0.5)) * 0.4;
    lp += (0.05 + 0.4 * Math.exp(-lt * 25)) * (raw - lp);
    const v = lp * env * 0.11 * vel;
    arpL[i] += v * (k % 2 ? 0.7 : 1); arpR[i] += v * (k % 2 ? 1 : 0.7);
  }
}
const d = Math.floor(beat * 0.75 * SR);
for (let i = d; i < len; i++) { arpL[i] += arpR[i - d] * 0.35; arpR[i] += arpL[i - d] * 0.35; }
for (let i = 0; i < len; i++) { L[i] += arpL[i]; R[i] += arpR[i]; }

// 底鼓、低音、踩镲：第 3 小节起进入
const startBeat = 8;
for (let b = startBeat; b < BARS * 4; b++) {
  const t0 = b * beat, i0 = Math.floor(t0 * SR);
  // kick
  let ph = 0;
  for (let i = i0; i < Math.min(len, i0 + Math.floor(0.35 * SR)); i++) {
    const lt = (i - i0) / SR;
    ph += (45 + 90 * Math.exp(-lt * 30)) / SR;
    const v = Math.sin(2 * Math.PI * ph) * Math.exp(-lt * 9) * 0.42;
    L[i] += v; R[i] += v;
  }
  // bass：反拍八分
  const bar = Math.floor(b / 4);
  const fb = midi(chordAt(bar)[0] - 24);
  const j0 = Math.floor((t0 + beat / 2) * SR);
  for (let i = j0; i < Math.min(len, j0 + Math.floor(beat * 0.45 * SR)); i++) {
    const lt = (i - j0) / SR;
    const v = (Math.sin(2 * Math.PI * fb * lt) + 0.3 * Math.sin(4 * Math.PI * fb * lt)) * Math.min(1, lt * 200) * Math.exp(-lt * 4) * 0.2;
    L[i] += v; R[i] += v;
  }
  // hat：反拍
  let hp = 0, prev = 0;
  for (let i = j0; i < Math.min(len, j0 + Math.floor(0.06 * SR)); i++) {
    const lt = (i - j0) / SR;
    const n = rnd() * 2 - 1;
    hp = 0.9 * (hp + n - prev); prev = n;
    const v = hp * Math.exp(-lt * 70) * 0.07;
    L[i] += v * 0.8; R[i] += v;
  }
}

// 写 WAV（16-bit 立体声），再转 mp3 并响度归一
let peak = 1e-9; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const buf = Buffer.alloc(44 + len * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + len * 4, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(len * 4, 40);
for (let i = 0; i < len; i++) {
  buf.writeInt16LE(Math.round((L[i] / peak) * 0.9 * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round((R[i] / peak) * 0.9 * 32767), 46 + i * 4);
}
mkdirSync(dirname(OUT), { recursive: true });
const wav = `${OUT}.tmp.wav`;
writeFileSync(wav, buf);
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-b:a", "192k", OUT]);
unlinkSync(wav);
console.log(`✓ ${OUT}：${BPM} BPM，${BARS} 小节，${(len / SR).toFixed(1)} 秒`);
