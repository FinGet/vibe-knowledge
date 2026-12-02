# 画面库（visual.type）

所有画面都在 1920×765 的安全区里（顶部是进度条，底部是字幕）。

通用约定：
- `at` 表示元素在本画面第几句旁白开始时出现，从 0 开始数；小数表示句中，例如 `1.5` 是第 2 句读到一半。
- **词级卡点**：`at` 也可以写成 `"1@五点五"`，表示第 2 句念到这个词时出现（按字数比例估算）；`"@词"` 在所有句子里找。词要按**字幕显示的文字**写（`{5.5|五点五}` 要写 `"0@5.5"`）。原则是「没念到不露面」，找不到词时 `npm run voice` 会告警。
- 文字字段支持 `**重点**` 发光高亮和 `\n` 换行。
- 颜色字段只能用这几个名字：`cyan` `violet` `magenta` `amber` `green` `red`。它们会映射到当前主题的颜色：在图纸类主题里，`amber`、`magenta`、`red` 都会变成热色，`cyan` 会变成冷色。

| type | 适合 | 字段 |
|---|---|---|
| `title` | 开场钩子、章节大标题 | `title`，`kicker?`（短的中文小标签），`subtitle?` |
| `statement` | 金句、结论、反问 | `text` 或 `lines: [{text, at?}]`，`kicker?`，`size?`（默认 88） |
| `person` | 人物登场（不用照片，左侧显示发光字标） | `name`，`en?`，`years?`，`role?`，`quote?`（第 2 句时出现），`initials?` |
| `number` | 一个关键数字 | `value`，`from?`，`decimals?`，`prefix?`，`suffix?`，`label?`，`note?`，`at?` |
| `timeline` | 历史脉络（横向，建议 3～5 个事件） | `events: [{year, text, at?}]`，`title?` |
| `steps` | 流程、因果链、要点列表（横排，建议 2～4 项） | `items: [{title, desc?, at?}]`，`title?` |
| `compare` | 两种做法或观点的对比 | `left / right: {title, items[], color?, at?}`，`title?`，`vs?` |
| `bars` | 几个数值比大小 | `items: [{label, value, color?, at?}]`，`unit?`，`max?`，`title?` |
| `plot` | 函数曲线、趋势 | `expr`（x 的 JS 表达式）或 `curves: [{expr, color?, label?, at?}]`，`domain: [a,b]`，`range?`，`xLabel?`，`yLabel?`，`marks?: [{x, label, at?, curve?}]`，`area?`，`caption?`，`captionAt?` |
| `formula` | 公式推演（KaTeX） | `tex`，`notes?: [{text, at?}]`，`title?`，`at?`，`size?` |
| `dots` | 概率、比例（100 个人里有几个） | `highlight`，`total?`（默认 100），`cols?`，`color?`，`highlightAt?`，`label?`，`caption?`，`captionAt?` |
| `network` | 网络、涌现、神经元、社交关系 | `nodes?`（默认 36），`connectAt?`，`caption?`，`captionAt?`，`title?` |
| `wave` | 波、信号、噪声、叠加 | `waves: [{freq, amp?（像素，默认 60）, color?, label?, at?}]`，`sum?`，`sumAt?`，`caption?`，`title?` |
| `image` | 用户提供的图片（放在 `public/episodes/<slug>/img/`） | `src`（相对 public 的路径），`caption?`，`captionAt?`，`title?` |
| `slam` | 一个关键数字或关键词砸在屏幕正中（放大落下、抖动、闪光、重击音效）。全片 6～8 次以内 | `value`，`unit?`，`label?`，`labelAt?`，`note?`，`noteAt?`，`at?`，`sfx?`（默认 `hit`），`hot?` |
| `choice` | 一个问题 + 两个选项（慎用：只在真正有争议的两难时用，不要当开场套路） | `question`，`a`，`b`，`aAt?`，`bAt?`，`qAt?` |
| `outro` | 结尾落回生活 + 关注引导 | `title`，`text?`（第 2 句时出现），`cta?`（第 3 句时出现） |
| `custom` | 本期专属动画 | `component`（`src/episodes/<slug>/scenes.tsx` 导出的 `SCENES` 里的名字），`props?` |

`plot` 的 `expr` 示例：`"Math.log2(x)"`、`"1/(1+Math.exp(-x))"`、`"x >= 0 ? Math.pow(x, 0.88) : -2.25 * Math.pow(-x, 0.88)"`。

script.json 里每个画面的其他字段：

| 字段 | 说明 |
|---|---|
| `id` | 画面名，同一期内唯一 |
| `chapter` | 顶栏右侧的章节名，后面的画面自动继承 |
| `accent` | 主色，同一章节内保持一致 |
| `narration` | 旁白，`{显示|读音}` 可以让字幕和配音不同 |
| `sfx` | 入场音效：`whoosh`（默认，第一个画面除外）`hit`（重击）`cash`（收银）`pop` `tick` `drop` `glass` `bong` `computer` `field` `sync` `thrust` `confirm`，`null` 表示不要音效。画面里任意节拍的音效用 `src/kit.tsx` 的 `<Sfx>`，砸字用 `<Slam>` |
| `lead` / `tail` | 画面开始前、结束后的留白，单位是帧（默认 6 / 8） |
| `hold` | 句子读完后额外停留的秒数（结尾画面、让观众先猜的画面常用） |
| `source` | 出处，显示在画面右下角一行小字。画面上有具体数字、人名、年份、引文时都要写 |
| `minSeconds` | 画面的最短时长；没有旁白的纯画面默认 2.5 秒 |
