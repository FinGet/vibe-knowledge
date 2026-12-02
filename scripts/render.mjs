#!/usr/bin/env node
// 渲染成片 + 封面：npm run render <slug>  → output/<slug>/<slug>.mp4、cover.png
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { browserArgs } from "./chrome.mjs";

// pnpm 会把 `--` 原样传进来，跳过它
const args = process.argv.slice(2).filter((a) => a !== "--");
const slug = args[0];
if (!slug) { console.error("用法：npm run render <slug>"); process.exit(1); }
const out = `output/${slug}`;
mkdirSync(out, { recursive: true });
const raw = `${out}/${slug}.raw.mp4`;
execFileSync("npx", ["remotion", "render", "src/index.ts", slug, raw, "--codec=h264", "--crf=18", "--audio-bitrate=320k", ...browserArgs], { stdio: "inherit" });
// 整体响度 -14 LUFS（抖音/B站常用）
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", `${out}/${slug}.mp4`], { stdio: "inherit" });
execFileSync("rm", [raw]);
execFileSync("npx", ["remotion", "still", "src/index.ts", `${slug}-cover`, `${out}/cover.png`, ...browserArgs], { stdio: "inherit" });
console.log(`✓ ${out}/${slug}.mp4\n✓ ${out}/cover.png`);
