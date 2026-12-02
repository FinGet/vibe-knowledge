import type { CameraState } from "./camera";
import type { Timeline } from "./types";
import { H, W } from "./theme";

export type Impulse = {
  /** 冲击波圆心 X（px） */
  x: number;
  /** 冲击波圆心 Y（px） */
  y: number;
  /** 扩散进度 0 → 1 */
  progress: number;
  /** 衰减强度 1 → 0 */
  strength: number;
  /** 是否为场景切入主脉冲 */
  isScene: boolean;
};

export type ReactiveField = {
  /** 虚拟交互指针 X（替代鼠标 X） */
  px: number;
  /** 虚拟交互指针 Y（替代鼠标 Y） */
  py: number;
  /** 镜头风速向量（驱动丝线/点阵偏转） */
  vx: number;
  vy: number;
  /** 归一化镜头速度 0~1 */
  speed: number;
  /** 综合活跃能量 0~1（镜头运动 + 卡点脉冲叠加） */
  energy: number;
  /** 当前正在扩散的卡点/切镜冲击波列表 */
  impulses: Impulse[];
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const SCENE_PULSE_FRAMES = 34;
const CUE_PULSE_FRAMES = 26;

/** 根据视觉类型与句序号，决定卡点冲击波在画面中的落点（贴合元素出现区域）。 */
function cueOrigin(visualType: string, cueIndex: number, sceneIndex: number): { x: number; y: number } {
  if (visualType === "compare" || visualType === "choice") {
    return { x: cueIndex % 2 === 0 ? W * 0.32 : W * 0.68, y: H * 0.48 };
  }
  if (visualType === "steps" || visualType === "timeline") {
    const slots = [0.24, 0.5, 0.76];
    return { x: W * slots[cueIndex % slots.length], y: H * 0.48 };
  }
  const zones = [
    { x: W * 0.5, y: H * 0.46 },
    { x: W * 0.36, y: H * 0.44 },
    { x: W * 0.64, y: H * 0.50 },
    { x: W * 0.5, y: H * 0.52 },
  ];
  return zones[(sceneIndex + cueIndex) % zones.length];
}

/**
 * 纯函数合成当前帧的「虚拟交互场」：
 * 把原本由鼠标驱动的 React Bits 动效，转为由镜头运动 + 场景落位 + 旁白卡点脉冲确定性驱动。
 */
export function sampleReactive(timeline: Timeline, camera: CameraState | undefined, frame: number): ReactiveField {
  const vx = camera?.vx ?? 0;
  const vy = camera?.vy ?? 0;
  const speed = camera?.speed ?? 0;
  const impulses: Impulse[] = [];

  for (let si = 0; si < timeline.scenes.length; si++) {
    const s = timeline.scenes[si];
    // 跳过离当前帧太远的场景
    if (frame < s.from - 2 || frame > s.from + s.dur + SCENE_PULSE_FRAMES) continue;

    // 1. 场景切入主脉冲
    const sceneAge = frame - s.from;
    if (sceneAge >= 0 && sceneAge < SCENE_PULSE_FRAMES) {
      const progress = sceneAge / SCENE_PULSE_FRAMES;
      const strength = Math.pow(1 - progress, 1.75);
      impulses.push({
        x: W * 0.5,
        y: H * 0.47,
        progress,
        strength,
        isScene: true,
      });
    }

    // 2. 每句旁白卡点脉冲（元素登场节奏）
    for (let ci = 0; ci < s.cues.length; ci++) {
      const c = s.cues[ci];
      const cueAge = frame - (s.from + c.from);
      if (cueAge >= 0 && cueAge < CUE_PULSE_FRAMES) {
        const progress = cueAge / CUE_PULSE_FRAMES;
        const strength = Math.pow(1 - progress, 1.9) * 0.78;
        const pos = cueOrigin(s.visual.type, ci, si);
        impulses.push({
          x: pos.x,
          y: pos.y,
          progress,
          strength,
          isScene: false,
        });
      }
    }
  }

  // 虚拟指针：静止时沿优雅的利萨如曲线巡航，运镜时被镜头惯性甩向反方向
  const t = frame / 30;
  const idleX = W * 0.5 + Math.sin(t * 0.55) * 340 + Math.cos(t * 0.23) * 120;
  const idleY = H * 0.48 + Math.sin(t * 0.85) * 170;
  const px = clamp(idleX - vx * 1.4, 80, W - 80);
  const py = clamp(idleY - vy * 1.4, 80, H - 80);

  const maxPulse = impulses.reduce((m, p) => Math.max(m, p.strength), 0);
  const energy = clamp(speed * 0.85 + maxPulse * 0.65, 0, 1);

  return { px, py, vx, vy, speed, energy, impulses };
}
