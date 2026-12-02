# vibe-knowledge

一句话 → 横屏科普视频。完整流程见 `.agents/skills/make-video/SKILL.md`（已软链接兼容 `.claude/skills` 与 `CLAUDE.md`），画面字段见 `SCENES.md`。

- 画幅固定为 16:9 横屏 1920×1080，画面按左右分栏排版。
- 每期只手写 `public/episodes/<slug>/script.json`（和可选的 `src/episodes/<slug>/scenes.tsx`）。`timeline.json` 和 `src/episodes/index.ts` 由脚本生成，不要手改。
- **空间感与颜色解耦**：3D 空间运镜（`"camera": "spatial"` + 片尾知识星图）和 7 种叙事交互背景（`"bgEffect"`）是基础物料，自动适配深色与浅色主题，不要把空间感绑定到某一种配色。
- 改了 `src/scenes/` 里的通用画面后，用 `npm run check <slug>` 看示例期 `fei-ji`（blueprint）、`tai-bei-101`（iso）和 `pai-dui-bei-lun`（neon）有没有被改坏。
- 预览用 Studio（`npm run dev`），成片由用户自己执行 `npm run render <slug>`。
- 每期先定视觉方向再写稿（见 skill 第 2 步）：主题从题材里来，可参考 `.agents/skills/theme-factory/themes/` 用 `themeOverrides` 定制，不要默认用单一配色；全片只用一个热色。
- 颜色和字体一律用 `useTheme()`，不要在画面组件里写死。
- 自定义组件不能放进 Composition 的 props，Episode 会按 slug 去 `src/episodes/index.ts` 查。
- 动画只能由 `useCurrentFrame()` 驱动；需要随机数时用 `rand(seed)`。
