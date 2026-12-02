#!/usr/bin/env node
// 自检：类型检查 → 打包 → 每个画面截两帧 → 拼成两张总览图。
//   contact.png        读到最后一句时（看元素是否齐全、有没有重叠）
//   contact-start.png  画面开始 0.7 秒时（看有没有空画面：除非内容需要，开头不能只剩背景）
// 用法：npm run check <slug> [id1,id2]
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { browserArgs } from "./chrome.mjs";

// pnpm 会把 `--` 原样传进来，跳过它
const args = process.argv.slice(2).filter((a) => a !== "--");
const slug = args[0];
if (!slug) { console.error("用法：npm run check <slug>"); process.exit(1); }
const t = JSON.parse(readFileSync(`public/episodes/${slug}/timeline.json`, "utf8"));
const out = `output/${slug}/check`;
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/start`, { recursive: true });
execFileSync("npx", ["tsc", "--noEmit"], { stdio: "inherit" });
const bundle = `output/.bundle`;
execFileSync("npx", ["remotion", "bundle", "src/index.ts", "--out-dir", bundle, "--log=error"], { stdio: "inherit" });
const only = args[1]?.split(",");
t.scenes.forEach((s, i) => {
  if (only && !only.includes(s.id)) return;
  const last = s.cues[s.cues.length - 1];
  const f = s.from + Math.min(s.dur - 8, last ? last.from + Math.round(last.dur * 0.6) : Math.round(s.dur * 0.7));
  const name = `${String(i + 1).padStart(2, "0")}-${s.id}.png`;
  execFileSync("npx", ["remotion", "still", bundle, slug, `${out}/${name}`, `--frame=${f}`, "--scale=0.5", "--log=error", ...browserArgs], { stdio: "inherit" });
  execFileSync("npx", ["remotion", "still", bundle, slug, `${out}/start/${name}`, `--frame=${s.from + 21}`, "--scale=0.5", "--log=error", ...browserArgs], { stdio: "inherit" });
  process.stdout.write(`${s.id} `);
});
execFileSync("npx", ["remotion", "still", bundle, `${slug}-cover`, `${out}/00-cover.png`, "--scale=0.5", "--log=error", ...browserArgs], { stdio: "inherit" });
const cols = 4;
const shots = readdirSync(out).filter((f) => f.endsWith(".png")).length;
execFileSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", `${out}/*.png`, "-vf", `scale=480:-1,tile=${cols}x${Math.ceil(shots / cols)}:padding=6:color=0x222222`, "-frames:v", "1", `${out}/contact.png`]);
const starts = readdirSync(`${out}/start`).filter((f) => f.endsWith(".png")).length;
execFileSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", `${out}/start/*.png`, "-vf", `scale=480:-1,tile=${cols}x${Math.ceil(starts / cols)}:padding=6:color=0x222222`, "-frames:v", "1", `${out}/contact-start.png`]);
console.log(`\n✓ ${out}/contact.png\n✓ ${out}/contact-start.png`);
