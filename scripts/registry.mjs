#!/usr/bin/env node
// 扫描 public/episodes/*/timeline.json，生成 src/episodes/index.ts（Studio 里每期一个 Composition）。
// 某期有自定义画面时，放在 src/episodes/<slug>/scenes.tsx，导出 SCENES = { 组件名: 组件 }。
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";

const slugs = existsSync("public/episodes")
  ? readdirSync("public/episodes").filter((s) => existsSync(`public/episodes/${s}/timeline.json`)).sort()
  : [];
mkdirSync("src/episodes", { recursive: true });
const lines = ["// 自动生成：node scripts/registry.mjs。不要手改。", 'import type { CustomScenes } from "../Episode";'];
const items = [];
slugs.forEach((slug, i) => {
  lines.push(`import t${i} from "../../public/episodes/${slug}/timeline.json";`);
  const hasCustom = existsSync(`src/episodes/${slug}/scenes.tsx`);
  if (hasCustom) lines.push(`import { SCENES as c${i} } from "./${slug}/scenes";`);
  items.push(`  { timeline: t${i}, custom: ${hasCustom ? `c${i}` : "{}"} },`);
});
lines.push("", "export const EPISODES: { timeline: unknown; custom: CustomScenes }[] = [", ...items, "];", "");
writeFileSync("src/episodes/index.ts", lines.join("\n"));
console.log(`registry：${slugs.length} 期 → src/episodes/index.ts`);
