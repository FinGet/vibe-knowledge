// timeline.json 的结构（由 scripts/voice.mjs 根据 script.json 生成）。
export type Line = { text: string; from: number; dur: number };
export type Cue = { text: string; from: number; dur: number; audio: string; lines: Line[] };
export type Visual = { type: string; [key: string]: unknown };
export type Pose = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
};

export type CameraMove =
  | "auto"
  | "pan"
  | "dive"
  | "orbit"
  | "rise"
  | "drop"
  | "pull"
  | "whip-right"
  | "whip-left"
  | "spiral-dive"
  | "orbit-arc"
  | "swoop-over"
  | "swoop-under"
  | "slingshot"
  | "punch-in"
  | "pull-reveal"
  | "pendulum"
  | "diagonal-glide"
  | "drift-peek"
  | "bank-turn";

export type SceneT = {
  id: string;
  chapter?: string;
  from: number;
  dur: number;
  accent?: string;
  sfx?: string | null;
  /** 出处（显示在右下角） */
  source?: string;
  /** 空间镜头模式下的 3D 位姿（不填则自动排布） */
  pose?: Partial<Pose>;
  /** 进入该场景时的运镜风格提示 */
  move?: CameraMove;
  visual: Visual;
  cues: Cue[];
};
export type BgEffect = "auto" | "threads" | "dot-grid" | "orb" | "constellation" | "aurora" | "iridescence" | "beams" | "none";

export type Timeline = {
  slug: string;
  title: string;
  subtitle?: string;
  series?: string;
  theme?: string;
  themeOverrides?: Partial<import("./theme").Theme>;
  /** 镜头模式：flat = 传统切换（默认），spatial = 3D 空间运镜 */
  camera?: "flat" | "spatial";
  /** 空间交互背景动效（space 主题默认 auto → threads） */
  bgEffect?: BgEffect;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  bgm?: string | null;
  bgmVolume?: number;
  scenes: SceneT[];
};
