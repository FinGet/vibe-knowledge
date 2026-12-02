# vibe-knowledge

一句话生成一条「Vibe 知识大赏」风格的横屏科普视频：按题材定制的视觉主题、专属动画、公式和图形、AI 配音、字幕、电子 BGM 卡点。基于 Remotion。

## 用法

在本目录打开 Claude Code，输入：

```
/make-video 为什么排队时总觉得旁边那队更快
```

Claude 会依次完成写稿、配画面、配音、自检，最后打开 Studio。在 Studio 里预览满意后，渲染成片：

```bash
npm run render <slug>     # → output/<slug>/<slug>.mp4 + cover.png
```

## 手动流程

```bash
npm run voice <slug>      # script.json → 逐句配音 → timeline.json
npm run check <slug>      # 每个画面截一帧 → output/<slug>/check/contact.png
npm run dev               # Remotion Studio
npm run render <slug>     # 成片（1920×1080，-14 LUFS）
npm run bgm               # 重新合成背景音乐
```

## 目录

| 路径 | 内容 |
|---|---|
| `public/episodes/<slug>/script.json` | 每期的稿子（旁白 + 画面），**唯一需要手写的文件** |
| `public/episodes/<slug>/timeline.json` | voice 脚本生成的时间轴，不要手改 |
| `public/episodes/<slug>/audio/` | 逐句配音（按内容哈希缓存） |
| `src/scenes/` | 画面库，字段说明见 [SCENES.md](SCENES.md) |
| `src/episodes/<slug>/scenes.tsx` | 某一期的专属画面（导出 `SCENES`，其中 `Cover` 自动作为封面） |
| `src/kit.tsx` | 卡点工具：`useBeat` `prog` `Appear` `Draw` `Rich`，音效 `Sfx`，砸字 `Slam` |
| `src/theme.ts` | 主题（配色、字体、外框、入场方式）、安全区 |
| `src/iso.tsx` | 等轴测小引擎：投影、长方体 / 棱台、地面网格、金属球 |
| `.claude/skills/make-video/` | 一句话生成视频的完整流程 |

示例：
- `fei-ji`：飞机为什么能飞，蓝晒图纸主题，142 秒，19 个画面。机翼绕流用 Joukowski 势流解析解实时计算（`src/episodes/fei-ji/flow.ts`）。
- `tai-bei-101`：台北 101 为什么挂一颗大球，等轴测主题，117 秒，18 个画面。楼和阻尼器的晃动用两自由度振动模型数值求解（`src/episodes/tai-bei-101/tmd.ts`），等轴建模用 `src/iso.tsx`。
- `pai-dui-bei-lun`：排队悖论，霓虹主题，107 秒，17 个画面。

## 主题

每期在 script.json 里用 `"theme"` 选择：`blueprint`（工程图纸）、`iso`（等轴测图解）、`chalk`（黑板）、`labbook`（实验记录本）、`neon`（暗底霓虹）。定义在 `src/theme.ts`，可以用 `themeOverrides` 微调。

## 设计辅助 skill（`.claude/skills/`）

| skill | 用途 | 来源 / 授权 |
|---|---|---|
| `make-video` | 一句话生成视频的完整流程 | 本项目 |
| `frontend-design` | 视觉方向、避开「AI 味」的设计原则 | anthropics/skills，见目录内 LICENSE.txt |
| `canvas-design` | 先写设计理念再出图的方法，附带一批 OFL 开源字体 | anthropics/skills，见目录内 LICENSE.txt |
| `theme-factory` | 10 套配色和字体主题 | anthropics/skills，见目录内 LICENSE.txt |
| `ui-ux-pro-max` | 配色、字体搭配、图表类型的本地检索库（偏网页产品） | nextlevelbuilder/ui-ux-pro-max-skill，MIT |
| `remotion-best-practices` | Remotion 官方用法 | remotion-dev/skills |

## 环境

- Node 20+，ffmpeg，系统 Chrome（本机 Remotion 自带的 headless shell 会崩，脚本里已改用系统 Chrome）
- 配音默认用 edge-tts，装在 `.venv` 里：`python3 -m venv .venv && .venv/bin/pip install edge-tts`
- 可选：环境变量 `ELEVENLABS_API_KEY`，在 script.json 里设 `voice.provider: "elevenlabs"` 后使用

## 素材授权

| 素材 | 来源 | 授权 |
|---|---|---|
| `public/sfx/*.wav`（除 whoosh） | Kenney Interface / Sci-Fi / Digital Audio 音效包 | CC0 |
| `public/sfx/whoosh.wav` | 自制：ffmpeg 粉噪 + 带通 + 包络 | 自有 |
| `public/sfx/hit.wav`、`cash.wav` | 自制：ffmpeg 合成（低频下滑正弦 + 噪声 / 两声高频铃） | 自有 |
| `public/music/bgm.mp3` | `scripts/make-bgm.mjs` 程序合成 | 自有 |
| 配音 | edge-tts（微软在线语音） / ElevenLabs | 按各服务条款 |
