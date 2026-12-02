#!/usr/bin/env node
// 读 public/episodes/<slug>/script.json → 逐句 TTS → 生成 timeline.json（场景时长 = 配音时长）。
// 用法：npm run voice <slug> [-- --provider edge|elevenlabs|say] [--force]
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const force = args.includes("--force");
if (!slug) { console.error("用法：npm run voice <slug>"); process.exit(1); }
if (!/^[a-z0-9-]+$/.test(slug)) { console.error("slug 只能用小写字母、数字和 -（例如 xin-xi-lun）"); process.exit(1); }

const dir = join("public/episodes", slug);
const script = JSON.parse(readFileSync(join(dir, "script.json"), "utf8"));
const FPS = 30;
const voice = { provider: "edge", name: "zh-CN-YunxiNeural", rate: "+10%", ...(script.voice ?? {}) };
if (flag("provider")) voice.provider = flag("provider");
const audioDir = join(dir, "audio");
mkdirSync(audioDir, { recursive: true });

const KNOWN = ["title", "statement", "person", "number", "timeline", "outro", "steps", "compare", "bars", "plot", "formula", "network", "dots", "wave", "image", "choice", "slam", "custom"];

// {显示|读音}：字幕显示前者，TTS 读后者
const display = (s) => s.replace(/\{([^|}]*)\|([^}]*)\}/g, "$1").replace(/\*\*/g, "");
const spoken = (s) => s.replace(/\{([^|}]*)\|([^}]*)\}/g, "$2").replace(/\*\*/g, "");

const splitSentences = (text) =>
  (text.match(/[^。！？!?；;\n]+[。！？!?；;]*[」”"]?/g) ?? []).map((s) => s.trim()).filter((s) => display(s).replace(/[，。！？、；：,.!?\s]/g, "").length > 0);

const MAX = 22; // 横屏一行字幕的上限
const visibleLen = (s) => [...s.replace(/[，。！？、；：“”「」,.!?;:\s]/g, "")].length;
function toLines(text) {
  const clean = display(text).replace(/[。；;]+$/g, "");
  const chunks = clean.split(/(?<=[，、：,:])/).map((c) => c.trim()).filter(Boolean);
  const out = [];
  let cur = "";
  for (const c of chunks) {
    if (cur && visibleLen(cur + c) > MAX) { out.push(cur); cur = c; } else cur += c;
  }
  if (cur) out.push(cur);
  const final = [];
  for (const l of out) {
    const chars = [...l];
    if (visibleLen(l) <= MAX + 3) { final.push(l); continue; }
    const n = Math.ceil(chars.length / MAX);
    const size = Math.ceil(chars.length / n);
    for (let i = 0; i < chars.length; i += size) final.push(chars.slice(i, i + size).join(""));
  }
  return final.map((l) => l.replace(/[，、：；。,:;]+$/g, ""));
}

function synth(text, out) {
  const tmp = `${out}.tmp.mp3`;
  if (voice.provider === "edge") {
    const bin = existsSync(".venv/bin/edge-tts") ? ".venv/bin/edge-tts" : "edge-tts";
    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = spawnSync(bin, ["--voice", voice.name, `--rate=${voice.rate}`, `--pitch=${voice.pitch ?? "+0Hz"}`, "--text", text, "--write-media", tmp], { encoding: "utf8" });
      if (r.status === 0) break;
      if (attempt === 3) throw new Error(`edge-tts 失败：${r.stderr}`);
    }
  } else if (voice.provider === "elevenlabs") {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new Error("缺少 ELEVENLABS_API_KEY");
    const id = voice.id ?? "pNInz6obpgDQGcFmaJgB";
    const body = JSON.stringify({ text, model_id: voice.model ?? "eleven_multilingual_v2", voice_settings: { stability: 0.45, similarity_boost: 0.8, speed: voice.speed ?? 1.05 } });
    const r = spawnSync("curl", ["-sS", "-f", "-X", "POST", `https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_128`, "-H", `xi-api-key: ${key}`, "-H", "Content-Type: application/json", "--data-binary", "@-", "-o", tmp], { input: body, encoding: "utf8" });
    if (r.status !== 0) throw new Error(`ElevenLabs 失败：${r.stderr}`);
  } else if (voice.provider === "qwen" || voice.provider === "clone") {
    const bin = join(process.env.HOME ?? "", "AI-Models/bin/my-tts");
    const wav = `${out}.tmp.wav`;
    const cliArgs = [
      "--text", text,
      "--out", wav,
      "--voice", voice.voice ?? "sc",
      "--lang", voice.lang ?? "Chinese",
      "--speed", String(voice.speed ?? 1.0),
    ];
    if (voice.model) cliArgs.push("--model", voice.model);
    if (voice.refAudio) cliArgs.push("--ref-audio", voice.refAudio);
    if (voice.refText) cliArgs.push("--ref-text", voice.refText);
    const r = spawnSync(bin, cliArgs, { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`my-tts 失败：${r.stderr || r.stdout}`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-ar", "44100", "-b:a", "192k", tmp]);
    execFileSync("rm", [wav]);
  } else if (voice.provider === "say") {
    const aiff = `${out}.aiff`;
    execFileSync("say", ["-v", voice.name.startsWith("zh-") ? "Tingting" : voice.name, "-r", "210", "-o", aiff, text]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", aiff, "-ar", "44100", tmp]);
    execFileSync("rm", [aiff]);
  } else throw new Error(`未知 provider：${voice.provider}`);
  // 裁掉首尾静音，节奏更紧
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-af",
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse",
    "-ar", "44100", "-b:a", "192k", out]);
  execFileSync("rm", [tmp]);
}

const duration = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }));

const GAP = 6; // 句间停顿（帧）
let cursor = 0;
const scenes = [];
const warnings = [];
let n = 0;
for (const [si, s] of script.scenes.entries()) {
  const id = s.id ?? `s${String(si + 1).padStart(2, "0")}`;
  if (!s.visual?.type) throw new Error(`${id} 缺少 visual.type`);
  if (!KNOWN.includes(s.visual.type)) throw new Error(`${id} 的 visual.type「${s.visual.type}」不存在，可选：${KNOWN.join(", ")}`);
  const sentences = splitSentences(s.narration ?? "");
  const lead = s.lead ?? 6;
  let t = lead;
  const cues = [];
  for (const sent of sentences) {
    const say = spoken(sent);
    const hash = createHash("sha1").update(JSON.stringify([voice, say])).digest("hex").slice(0, 12);
    const file = join(audioDir, `${hash}.mp3`);
    if (force || !existsSync(file)) { synth(say, file); n++; process.stdout.write("."); }
    const dur = Math.ceil(duration(file) * FPS);
    const lines = toLines(sent);
    const total = lines.reduce((a, l) => a + Math.max(1, visibleLen(l)), 0);
    let lf = 0;
    const timed = lines.map((l, i) => {
      const d = i === lines.length - 1 ? dur - lf : Math.round((dur * Math.max(1, visibleLen(l))) / total);
      const r = { text: l, from: lf, dur: d + (i === lines.length - 1 ? GAP : 0) };
      lf += d;
      return r;
    });
    cues.push({ text: display(sent), from: t, dur, audio: file.replace(/^public\//, ""), lines: timed });
    t += dur + GAP;
  }
  const minDur = Math.round((s.minSeconds ?? (cues.length ? 0 : 2.5)) * FPS);
  const dur = Math.max(t + (s.tail ?? 8), minDur) + Math.round((s.hold ?? 0) * FPS);
  // 节拍检查：visual 里的 at / *At 不能超过本画面句数，否则元素会挤到最后才出现
  const beats = [];
  const words = [];
  const walk = (v, path) => {
    if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${path}[${i}]`));
      // 列表项没写 at 时默认第 i 句出现
      if (/items$|events$|lines$|waves$/.test(path)) v.forEach((x, i) => { if (x && typeof x === "object" && x.at === undefined) beats.push([`${path}[${i}] 默认`, i]); });
    } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      if ((k === "at" || /At$/.test(k)) && typeof x === "number") beats.push([`${path}.${k}`, x]);
      else if ((k === "at" || /At$/.test(k)) && typeof x === "string") words.push([`${path}.${k}`, x]);
      else walk(x, `${path}.${k}`);
    }
  };
  walk(s.visual, "visual");
  for (const [where, at] of beats) if (cues.length && at >= cues.length) warnings.push(`${id} 的 ${where}=${at}，但只有 ${cues.length} 句旁白（0~${cues.length - 1}），用小数如 ${(cues.length - 1) + 0.5} 让它在最后一句中途出现`);
  // 词级卡点 "i@词"：句子要存在，词要在那句里（按显示文字找）
  for (const [where, at] of words) {
    const m = /^(\d*)@(.+)$/.exec(at);
    if (!m) { warnings.push(`${id} 的 ${where}="${at}" 写法不对，应为 "2@词" 或 "@词"`); continue; }
    const pool = m[1] === "" ? cues : [cues[Number(m[1])]].filter(Boolean);
    if (!pool.length) warnings.push(`${id} 的 ${where}="${at}"：没有第 ${m[1]} 句（只有 0~${cues.length - 1}）`);
    else if (!pool.some((c) => c.text.includes(m[2]))) warnings.push(`${id} 的 ${where}="${at}"：句子里找不到「${m[2]}」`);
  }
  if (dur / FPS > 12) warnings.push(`${id} 有 ${(dur / FPS).toFixed(1)} 秒，超过 12 秒，考虑拆成两个画面`);
  scenes.push({ id, chapter: s.chapter, from: cursor, dur, accent: s.accent, sfx: s.sfx === undefined ? (si === 0 ? null : "whoosh") : s.sfx, pose: s.pose, move: s.move, returnTo: s.returnTo, audioLead: s.audioLead, visual: s.visual, source: s.source, cues });
  cursor += dur;
}

// 章节标签向后继承
let chapter;
for (const s of scenes) { if (s.chapter) chapter = s.chapter; else s.chapter = chapter; }

const bgm = script.bgm === null ? null : script.bgm ?? (existsSync("public/music/bgm.mp3") ? "music/bgm.mp3" : null);
const timeline = { slug, title: script.title, subtitle: script.subtitle, series: script.series, theme: script.theme ?? "neon", themeOverrides: script.themeOverrides, camera: script.camera, bgEffect: script.bgEffect, fps: FPS, width: 1920, height: 1080, durationInFrames: cursor, bgm, bgmVolume: script.bgmVolume ?? 0.12, scenes };
const out = join(dir, "timeline.json");
writeFileSync(`${out}.tmp`, JSON.stringify(timeline, null, 2) + "\n");
renameSync(`${out}.tmp`, out);

execFileSync("node", ["scripts/registry.mjs"], { stdio: "inherit" });
console.log(`\n✓ ${slug}：${scenes.length} 个画面，${(cursor / FPS).toFixed(1)} 秒，新合成 ${n} 句配音（${voice.provider} · ${voice.name}）`);
for (const s of scenes) console.log(`  ${s.id.padEnd(16)} ${(s.dur / FPS).toFixed(1).padStart(5)}s  ${s.cues.map((c, i) => `[${i}]${c.text}`).join(" ")}`);
for (const w of warnings) console.log(`  ! ${w}`);
