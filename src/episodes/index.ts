// 自动生成：node scripts/registry.mjs。不要手改。
import type { CustomScenes } from "../Episode";
import t0 from "../../public/episodes/fei-ji/timeline.json";
import { SCENES as c0 } from "./fei-ji/scenes";
import t1 from "../../public/episodes/lao-shu-sai-dao/timeline.json";
import { SCENES as c1 } from "./lao-shu-sai-dao/scenes";
import t2 from "../../public/episodes/pai-dui-bei-lun/timeline.json";
import t3 from "../../public/episodes/sun-mao/timeline.json";
import { SCENES as c3 } from "./sun-mao/scenes";
import t4 from "../../public/episodes/tai-bei-101/timeline.json";
import { SCENES as c4 } from "./tai-bei-101/scenes";
import t5 from "../../public/episodes/zhu-yi-li/timeline.json";
import { SCENES as c5 } from "./zhu-yi-li/scenes";

export const EPISODES: { timeline: unknown; custom: CustomScenes }[] = [
  { timeline: t0, custom: c0 },
  { timeline: t1, custom: c1 },
  { timeline: t2, custom: {} },
  { timeline: t3, custom: c3 },
  { timeline: t4, custom: c4 },
  { timeline: t5, custom: c5 },
];
