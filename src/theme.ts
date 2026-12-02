import { createContext, useContext } from "react";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadBarlowC } from "@remotion/google-fonts/BarlowCondensed";
import { loadFont as loadNotoSerifSC } from "@remotion/google-fonts/NotoSerifSC";
import { loadFont as loadIBMPlexMono } from "@remotion/google-fonts/IBMPlexMono";
import { loadFont as loadNotoSansSC } from "@remotion/google-fonts/NotoSansSC";
import { loadFont as loadArchivo } from "@remotion/google-fonts/Archivo";

// ============ 主题系统 ============
// 每期在 script.json 里选 "theme"（见 THEMES），也可以用 "themeOverrides" 微调颜色。
// 设计原则：配色和字体从题材里来，不同题材用不同主题。全片只有一个「热」强调色。

const ZH_SANS = `"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif`;
const ZH_SERIF = `"Songti SC", "STSong", serif`;

/** 字体按主题懒加载，只下载用到的字体。 */
const loaded = new Set<string>();
const fontLoaders: Record<string, () => string> = {
  inter: () => loadInter("normal", { weights: ["400", "600", "800", "900"], subsets: ["latin"] }).fontFamily,
  barlowC: () => loadBarlowC("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily,
  notoSerifSC: () => loadNotoSerifSC("normal", { weights: ["600", "900"], ignoreTooManyRequestsWarning: true }).fontFamily,
  notoSansSC: () => loadNotoSansSC("normal", { weights: ["700", "900"], ignoreTooManyRequestsWarning: true }).fontFamily,
  archivo: () => loadArchivo("normal", { weights: ["600", "800"], subsets: ["latin"] }).fontFamily,
  plexMono: () => loadIBMPlexMono("normal", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily,
};
const family: Record<string, string> = {};
const fam = (key: string) => {
  if (!loaded.has(key)) {
    family[key] = `"${fontLoaders[key]()}"`;
    loaded.add(key);
  }
  return family[key];
};

export type Theme = {
  id: string;
  /** 背景：grid = 网格纸（蓝图/方格纸/黑板），neon = 暗底粒子，iso = 等轴测网格纸，space = 深空视差星场 */
  background: "grid" | "neon" | "iso" | "night" | "ledger" | "space";
  /** 外框：drawing = 工程图框 + 刻度进度，bar = 顶部进度条，iso = 左上章节 + 右上等轴小方块进度，ledger = 账页页码 + 双横线进度，hud = 空间 HUD 坐标外框 */
  chrome: "drawing" | "bar" | "iso" | "status" | "ledger" | "hud";
  /** 入场：plot = 绘图仪画出（擦除式），rise = 模糊上浮，lift = 从下方轻轻落位（无模糊） */
  enter: "plot" | "rise" | "lift";
  bg: string;
  bg2: string;
  ink: string;
  dim: string;
  faint: string;
  hot: string;
  cool: string;
  /** 场景 accent 名字 → 颜色 */
  accents: Record<string, string>;
  /** 发光强度，印刷感主题为 0 */
  glowK: number;
  /** 纸张颗粒感 0~1 */
  grain: number;
  font: { display: string; body: string; num: string; label: string };
  displayWeight: number;
  /** 卡片圆角：图纸类主题用直角 */
  radius: number;
  /** 卡片底色 */
  panel: string;
  subtitle: { color: string; shadow: string; weight: number };
};

const neon = (): Theme => ({
  id: "neon",
  background: "neon",
  chrome: "bar",
  enter: "rise",
  bg: "#04060C",
  bg2: "#0A1022",
  ink: "#EAF2FF",
  dim: "#8191B0",
  faint: "#2A3550",
  hot: "#FF4FD8",
  cool: "#3DE8FF",
  accents: { cyan: "#3DE8FF", violet: "#9D6BFF", magenta: "#FF4FD8", amber: "#FFC24B", green: "#4BFFA5", red: "#FF5A6E" },
  glowK: 1,
  grain: 0,
  font: { display: `${fam("inter")}, ${ZH_SANS}`, body: ZH_SANS, num: `${fam("inter")}, ${ZH_SANS}`, label: `${fam("plexMono")}, ${ZH_SANS}` },
  displayWeight: 900,
  radius: 28,
  panel: "rgba(11,20,40,0.8)",
  subtitle: { color: "#EAF2FF", shadow: "0 3px 0 #000, 0 0 18px #000, 0 0 4px #000", weight: 700 },
});

// 蓝晒工程图：普鲁士蓝图纸 + 蓝白图线 + 国际橙（航空警示色）
const blueprint = (): Theme => {
  const hot = "#FF5A1F";
  const cool = "#8FD3FF";
  return {
    id: "blueprint",
    background: "grid",
    chrome: "drawing",
    enter: "plot",
    bg: "#0E2F5A",
    bg2: "#123B6E",
    ink: "#EAF1FB",
    dim: "#9DB4D4",
    faint: "rgba(234,241,251,0.16)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#C9B8FF", magenta: hot, amber: hot, red: hot, green: "#A6E3B0", hot, cool, ink: "#EAF1FB" },
    glowK: 0.18,
    grain: 0.55,
    font: { display: `${fam("notoSerifSC")}, ${ZH_SERIF}`, body: ZH_SANS, num: `${fam("barlowC")}, ${ZH_SANS}`, label: `${fam("barlowC")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 0,
    panel: "rgba(9,34,70,0.72)",
    subtitle: { color: "#F4F8FD", shadow: "0 2px 0 rgba(6,22,46,0.9), 0 0 14px rgba(6,22,46,0.85)", weight: 600 },
  };
};

// 黑板：墨绿板面 + 粉笔白 + 粉笔黄（数学、物理推导）
const chalk = (): Theme => {
  const hot = "#FFD84D";
  const cool = "#9EE6D6";
  return {
    id: "chalk",
    background: "grid",
    chrome: "drawing",
    enter: "plot",
    bg: "#1B3A32",
    bg2: "#22463C",
    ink: "#F1F3EC",
    dim: "#A9BDB4",
    faint: "rgba(241,243,236,0.10)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#D7C4FF", magenta: "#FF9BB0", amber: hot, red: "#FF9BB0", green: "#B7F0A0", hot, cool, ink: "#F1F3EC" },
    glowK: 0.1,
    grain: 0.8,
    font: { display: `${fam("notoSerifSC")}, ${ZH_SERIF}`, body: ZH_SANS, num: `${fam("barlowC")}, ${ZH_SANS}`, label: `${fam("barlowC")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 0,
    panel: "rgba(20,46,39,0.75)",
    subtitle: { color: "#F6F7F2", shadow: "0 2px 0 rgba(10,26,22,0.9), 0 0 14px rgba(10,26,22,0.85)", weight: 600 },
  };
};

// 实验记录本：冷灰方格纸 + 墨蓝 + 红铅笔（生物、心理、社会实验）
const labbook = (): Theme => {
  const hot = "#D63A2F";
  const cool = "#2B5BA8";
  return {
    id: "labbook",
    background: "grid",
    chrome: "drawing",
    enter: "plot",
    bg: "#E6E9E8",
    bg2: "#DADFDE",
    ink: "#18243A",
    dim: "#5B6678",
    faint: "rgba(24,36,58,0.12)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#6A4FB3", magenta: hot, amber: "#C77A12", red: hot, green: "#2F7D4F", hot, cool, ink: "#18243A" },
    glowK: 0,
    grain: 0.45,
    font: { display: `${fam("notoSerifSC")}, ${ZH_SERIF}`, body: ZH_SANS, num: `${fam("barlowC")}, ${ZH_SANS}`, label: `${fam("barlowC")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 0,
    panel: "rgba(255,255,255,0.55)",
    subtitle: { color: "#101828", shadow: "0 0 10px rgba(230,233,232,0.95), 0 0 3px rgba(230,233,232,1)", weight: 700 },
  };
};

// 等轴测：暖灰图纸 + 等轴网格 + 墨色线 + 琥珀色（唯一热色），冷色是玻璃幕墙的青绿（建筑、机械、城市系统）
const iso = (): Theme => {
  const hot = "#E0780E";
  const cool = "#2F7F7A";
  return {
    id: "iso",
    background: "iso",
    chrome: "iso",
    enter: "lift",
    bg: "#EEEBE4",
    bg2: "#E5E1D8",
    ink: "#1F2633",
    dim: "#6A6F78",
    faint: "rgba(31,38,51,0.09)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#5E5A9E", magenta: hot, amber: hot, red: hot, green: cool, hot, cool, ink: "#1F2633" },
    glowK: 0,
    grain: 0.35,
    font: { display: `${fam("notoSansSC")}, ${ZH_SANS}`, body: ZH_SANS, num: `${fam("archivo")}, ${ZH_SANS}`, label: `${fam("archivo")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 6,
    panel: "rgba(255,255,255,0.62)",
    subtitle: { color: "#151B26", shadow: "0 0 10px rgba(238,235,228,0.95), 0 0 3px rgba(238,235,228,1)", weight: 700 },
  };
};

// 营造：宣纸 + 墨线 + 朱砂（唯一热色，批注用）+ 石青，标题用宋体刻本味（古建筑、器物、传统工艺）
const yingzao = (): Theme => {
  const hot = "#C23A22";
  const cool = "#2D6A84";
  return {
    id: "yingzao",
    background: "iso",
    chrome: "iso",
    enter: "lift",
    bg: "#F0E9DA",
    bg2: "#E7DEC9",
    ink: "#2A2522",
    dim: "#7A6F63",
    faint: "rgba(42,37,34,0.09)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#5B4E7A", magenta: hot, amber: hot, red: hot, green: "#4E7F62", hot, cool, ink: "#2A2522" },
    glowK: 0,
    grain: 0.6,
    font: { display: `${fam("notoSerifSC")}, ${ZH_SERIF}`, body: ZH_SANS, num: `${fam("notoSerifSC")}, ${ZH_SERIF}`, label: `${fam("notoSerifSC")}, ${ZH_SERIF}` },
    displayWeight: 900,
    radius: 2,
    panel: "rgba(255,252,244,0.6)",
    subtitle: { color: "#221D1A", shadow: "0 0 10px rgba(240,233,218,0.95), 0 0 3px rgba(240,233,218,1)", weight: 700 },
  };
};

// 深夜屏幕：近黑的蓝灰底 + 暖白文字 + 通知红（唯一热色）（注意力、心理、消费、社交媒体）
const signal = (): Theme => {
  const hot = "#FF3B30";
  const cool = "#7FA7E8";
  return {
    id: "signal",
    background: "night",
    chrome: "status",
    enter: "lift",
    bg: "#101318",
    bg2: "#181C24",
    ink: "#F2F1EE",
    dim: "#8D93A0",
    faint: "rgba(242,241,238,0.08)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#B4A5F0", magenta: hot, amber: hot, red: hot, green: "#7FD1A8", hot, cool, ink: "#F2F1EE" },
    glowK: 0.12,
    grain: 0.25,
    font: { display: `${fam("notoSansSC")}, ${ZH_SANS}`, body: ZH_SANS, num: `${fam("archivo")}, ${ZH_SANS}`, label: `${fam("archivo")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 14,
    panel: "rgba(255,255,255,0.05)",
    subtitle: { color: "#F7F6F3", shadow: "0 2px 0 rgba(0,0,0,0.9), 0 0 14px rgba(0,0,0,0.9)", weight: 600 },
  };
};

// 账本：米黄账簿纸 + 横格线 + 红色页边线 + 墨绿黑字 + 赤字红（唯一热色，只标亏空和结论）（钱、收入、贫富、个人财务）
const zhangben = (): Theme => {
  const hot = "#C62E22";
  const cool = "#2E6B57";
  return {
    id: "zhangben",
    background: "ledger",
    chrome: "ledger",
    enter: "lift",
    bg: "#F1EDE1",
    bg2: "#E9E3D3",
    ink: "#1D2A26",
    dim: "#66706A",
    faint: "rgba(29,42,38,0.10)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#5A5A86", magenta: hot, amber: hot, red: hot, green: cool, hot, cool, ink: "#1D2A26" },
    glowK: 0,
    grain: 0.45,
    font: { display: `${fam("notoSerifSC")}, ${ZH_SERIF}`, body: ZH_SANS, num: `${fam("barlowC")}, ${ZH_SANS}`, label: `${fam("barlowC")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 2,
    panel: "rgba(255,253,246,0.6)",
    subtitle: { color: "#141D1A", shadow: "0 0 10px rgba(241,237,225,0.95), 0 0 3px rgba(241,237,225,1)", weight: 700 },
  };
};

// 深空（React Bits 质感）：极暗曜石紫底 + 极光星云 + 玻璃态浮空卡片 + 珊瑚粉热色 + 电光青/紫冷色
const space = (): Theme => {
  const hot = "#FF5C8A";
  const cool = "#4EE6FF";
  return {
    id: "space",
    background: "space",
    chrome: "hud",
    enter: "lift",
    bg: "#05020C",
    bg2: "#0D0722",
    ink: "#F4F2FF",
    dim: "#928DB0",
    faint: "rgba(180,165,255,0.14)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#9B6BFF", magenta: hot, amber: "#FFB84D", green: "#4DFFA6", red: hot, hot, cool, ink: "#F4F2FF" },
    glowK: 0.78,
    grain: 0.12,
    font: { display: `${fam("inter")}, ${ZH_SANS}`, body: ZH_SANS, num: `${fam("inter")}, ${ZH_SANS}`, label: `${fam("plexMono")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 22,
    panel: "rgba(14,10,32,0.74)",
    subtitle: { color: "#F7F5FF", shadow: "0 3px 0 rgba(5,2,12,0.95), 0 0 22px rgba(5,2,12,0.95), 0 0 6px rgba(5,2,12,1)", weight: 700 },
  };
};

// 极简画廊（浅色 3D 空间）：暖白雾面空间 + 石墨黑字 + 朱砂红（唯一热色）+ 克莱因蓝
const gallery = (): Theme => {
  const hot = "#E5482B";
  const cool = "#2B5CE6";
  return {
    id: "gallery",
    background: "grid",
    chrome: "hud",
    enter: "lift",
    bg: "#F4F3EE",
    bg2: "#ECEAE2",
    ink: "#171A21",
    dim: "#686D78",
    faint: "rgba(23,26,33,0.08)",
    hot,
    cool,
    accents: { cyan: cool, violet: "#5A4FCF", magenta: hot, amber: "#D97706", green: "#1E8E64", red: hot, hot, cool, ink: "#171A21" },
    glowK: 0,
    grain: 0.25,
    font: { display: `${fam("notoSansSC")}, ${ZH_SANS}`, body: ZH_SANS, num: `${fam("archivo")}, ${ZH_SANS}`, label: `${fam("plexMono")}, ${ZH_SANS}` },
    displayWeight: 900,
    radius: 18,
    panel: "rgba(255,255,255,0.82)",
    subtitle: { color: "#14171F", shadow: "0 0 12px rgba(244,243,238,0.98), 0 0 4px rgba(244,243,238,1)", weight: 700 },
  };
};

export const THEMES: Record<string, () => Theme> = { neon, blueprint, chalk, labbook, iso, yingzao, signal, zhangben, space, gallery };

/** 判断当前主题是否为浅色底（根据 bg 相对亮度自动适配混合模式与阴影）。 */
export const isLightTheme = (t: Theme): boolean => {
  const m = /^#?([0-9a-f]{6})$/i.exec(t.bg.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 155;
};

const cache = new Map<string, Theme>();
export const getTheme = (id?: string, overrides?: Partial<Theme>): Theme => {
  const key = `${id}|${JSON.stringify(overrides ?? {})}`;
  if (!cache.has(key)) cache.set(key, { ...(THEMES[id ?? "neon"] ?? neon)(), ...(overrides ?? {}) });
  return cache.get(key)!;
};

export const ThemeContext = createContext<Theme | null>(null);
export const useTheme = (): Theme => useContext(ThemeContext) ?? getTheme("neon");

export const accentIn = (t: Theme, name?: string) => (name && t.accents[name]) || t.cool;

/** 文字发光：按主题的 glowK 缩放，印刷感主题基本不发光。 */
export const glowT = (t: Theme, color: string, s = 1) => {
  const k = s * t.glowK;
  if (k <= 0.01) return "none";
  return `0 0 ${8 * k}px ${color}, 0 0 ${24 * k}px ${color}99, 0 0 ${60 * k}px ${color}55`;
};
export const boxT = (t: Theme, color: string, s = 1) => {
  const k = s * t.glowK;
  if (k <= 0.01) return "none";
  return `0 0 ${12 * k}px ${color}aa, 0 0 ${40 * k}px ${color}44, inset 0 0 ${18 * k}px ${color}22`;
};

// 16:9 横屏
export const W = 1920;
export const H = 1080;
/** 主画面安全区：顶部留给外框，底部留给字幕。 */
export const SAFE = { top: 120, bottom: 885 };
