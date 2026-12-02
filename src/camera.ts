import { Easing, interpolate } from "remotion";
import type { CameraMove, Pose, SceneT } from "./types";
import { H, W } from "./theme";

/** 3D 舞台透视焦距（px）：越大越接近长焦，越小空间畸变越强。 */
export const PERSPECTIVE = 1400;

/** 默认最长转场保留帧数（供 Episode 延展上一幕飞掠退场）。 */
export const TRANSITION_FRAMES = 26;

/** 片尾「拉远俯瞰整张知识星图」占用的尾段帧数（30fps 下约 3.6 秒）。 */
export const OVERVIEW_FRAMES = 108;

export type TrajectoryKind =
  | "continue"
  | "zoom-in"
  | "zoom-bottom"
  | "zoom-top"
  | "zoom-left"
  | "zoom-right"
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
  | "bank-turn"
  | "dolly-in"
  | "dolly-out"
  | "pan-left"
  | "pan-right"
  | "tilt-up"
  | "tilt-down"
  | "crane-up"
  | "crane-down"
  | "dolly-zoom"
  | "whip-pan"
  | "hard-cut"
  | "dissolve"
  | "fade-black";

export type IdleKind = "push" | "orbit-drift" | "tilt-float" | "pull-slow";

export type ScenePlan = {
  pose: Pose;
  move: TrajectoryKind;
  /** 左右/正反方向（+1 或 -1），让同一种轨迹也能镜像变化。 */
  dir: 1 | -1;
  /** 停留在画面内时的镜头呼吸性格。 */
  idle: IdleKind;
};

export type CameraState = Pose & {
  /** 当前帧镜头移动速度向量（用于驱动星场视差与速度线）。 */
  vx: number;
  vy: number;
  vz: number;
  /** 归一化速度 0~1，转场峰值接近 1，静止悬浮接近 0。 */
  speed: number;
  /** 当前主场景索引。 */
  activeIndex: number;
  /** 进入当前场景的过渡进度 0~1（1 表示镜头已落位）。 */
  transitionProgress: number;
  /** 片尾拉远俯瞰整张知识星图的进度 0~1（0 为正常观看）。 */
  overviewProgress: number;
  /** 动态透视焦距（px）：平时 1400，希区柯克滑动变焦（dolly-zoom）时动态拉扯畸变。 */
  perspective: number;
  /** 黑场淡入淡出遮罩强度 0~1（fade-black 转场峰值接近 1）。 */
  cutFade: number;
  /** 当前正在执行的轨迹/剪辑类型。 */
  move: TrajectoryKind;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 字符串确定性哈希，让不同期视频自动生成各不相同的运镜节奏。 */
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** 兼容旧的简写 move 名称，映射到具体 3D 轨迹。 */
function resolveExplicitMove(move: CameraMove, dir: 1 | -1): TrajectoryKind | null {
  switch (move) {
    case "auto":
      return null;
    case "pan":
      return dir > 0 ? "whip-right" : "whip-left";
    case "dive":
      return "spiral-dive";
    case "orbit":
      return "orbit-arc";
    case "rise":
      return "swoop-under";
    case "drop":
      return "swoop-over";
    case "pull":
      return "pull-reveal";
    default:
      return move;
  }
}

/** 根据题材/画面类型/章节变化与防重复历史，为每一幕挑出最有节奏感的 3D 轨迹。 */
function pickTrajectory(
  scene: SceneT,
  prev: SceneT | undefined,
  index: number,
  seed: number,
  recent: TrajectoryKind[],
): { move: TrajectoryKind; dir: 1 | -1 } {
  const dir: 1 | -1 = (seed + index * 7) % 2 === 0 ? 1 : -1;
  if (scene.move && scene.move !== "auto") {
    const explicit = resolveExplicitMove(scene.move, dir);
    if (explicit) return { move: explicit, dir };
  }

  // 换大章节或结尾：优先大气的空间跃迁
  if (scene.visual.type === "outro") return { move: "pull-reveal", dir };
  if (prev && scene.chapter && prev.chapter && scene.chapter !== prev.chapter) {
    const chapterPool: TrajectoryKind[] = ["pull-reveal", "orbit-arc", "bank-turn"];
    const pick = chapterPool[(seed + index) % chapterPool.length];
    return { move: pick, dir };
  }

  // 按视觉类型构建优先候选池（保证语义贴合，同时避免机械重复）
  const vt = scene.visual.type;
  let pool: TrajectoryKind[];
  if (vt === "slam" || vt === "number") {
    pool = ["punch-in", "spiral-dive", "slingshot", "whip-right"];
  } else if (vt === "formula" || vt === "plot" || vt === "bars") {
    pool = ["spiral-dive", "drift-peek", "punch-in", "diagonal-glide"];
  } else if (vt === "compare" || vt === "choice") {
    pool = ["orbit-arc", "pendulum", "bank-turn", "whip-left"];
  } else if (vt === "timeline" || vt === "steps") {
    pool = ["whip-right", "diagonal-glide", "slingshot", "bank-turn"];
  } else {
    pool = [
      "orbit-arc",
      "swoop-over",
      "swoop-under",
      "slingshot",
      "bank-turn",
      "pendulum",
      "diagonal-glide",
      "drift-peek",
      "whip-right",
      "whip-left",
      "spiral-dive",
      "punch-in",
    ];
  }

  // 过滤掉最近 3 幕用过的轨迹，强迫产生丰富变化
  const fresh = pool.filter((m) => !recent.includes(m));
  const candidates = fresh.length > 0 ? fresh : pool.filter((m) => m !== recent[recent.length - 1]);
  const chosen = candidates[(seed + index * 13) % candidates.length] ?? "orbit-arc";
  return { move: chosen, dir };
}

/**
 * 为整期视频规划 3D 空间坐标、轨迹类型与停留呼吸风格。
 */
export function computePlans(scenes: SceneT[], slug = "default"): ScenePlan[] {
  const seed = hashStr(slug);
  const plans: ScenePlan[] = [];
  const recent: TrajectoryKind[] = [];
  const idles: IdleKind[] = ["push", "orbit-drift", "tilt-float", "pull-slow"];

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const idle: IdleKind = s.visual.type === "outro" ? "pull-slow" : idles[(seed + i * 3) % idles.length];

    if (i === 0) {
      plans.push({
        pose: {
          x: s.pose?.x ?? 0,
          y: s.pose?.y ?? 0,
          z: s.pose?.z ?? 0,
          rx: s.pose?.rx ?? 0,
          ry: s.pose?.ry ?? 0,
          rz: s.pose?.rz ?? 0,
        },
        move: "punch-in",
        dir: 1,
        idle,
      });
      continue;
    }

    const prev = plans[i - 1].pose;

    // 1. 空间回访（returnTo）：镜头倒飞回前面某幕的 3D 坐标继续讲第 2 阶段（微偏移 -40px Z 防止 Z-fighting）
    if (s.returnTo) {
      const targetIdx = scenes.slice(0, i).findIndex((sc) => sc.id === s.returnTo);
      if (targetIdx >= 0) {
        const anchor = plans[targetIdx].pose;
        const dir: 1 | -1 = (seed + i) % 2 === 0 ? 1 : -1;
        plans.push({
          pose: {
            x: s.pose?.x ?? anchor.x,
            y: s.pose?.y ?? anchor.y,
            z: s.pose?.z ?? anchor.z - 40,
            rx: s.pose?.rx ?? anchor.rx,
            ry: s.pose?.ry ?? anchor.ry,
            rz: s.pose?.rz ?? anchor.rz,
          },
          move: "pull-reveal",
          dir,
          idle,
        });
        continue;
      }
    }

    const { move, dir } = pickTrajectory(s, scenes[i - 1], i, seed, recent);
    recent.push(move);
    if (recent.length > 3) recent.shift();

    let dx = 0;
    let dy = 0;
    let dz = -800;
    let rx = 0;
    let ry = 0;
    let rz = 0;

    switch (move) {
      case "continue":
        // 同台演进：保持在同一视觉舞台中心，极轻推进（供连续视觉元素无缝演变）
        dx = 0;
        dy = 0;
        dz = -140;
        rx = prev.rx;
        ry = prev.ry;
        rz = prev.rz;
        break;
      case "zoom-in":
        dx = 0;
        dy = 0;
        dz = -520;
        rx = prev.rx;
        ry = prev.ry;
        rz = 0;
        break;
      case "zoom-bottom":
        dx = 0;
        dy = 260;
        dz = -420;
        rx = 4;
        ry = prev.ry * 0.5;
        rz = 0;
        break;
      case "zoom-top":
        dx = 0;
        dy = -260;
        dz = -420;
        rx = -4;
        ry = prev.ry * 0.5;
        rz = 0;
        break;
      case "zoom-left":
        dx = -380;
        dy = 0;
        dz = -420;
        rx = 0;
        ry = -6;
        rz = 0;
        break;
      case "zoom-right":
        dx = 380;
        dy = 0;
        dz = -420;
        rx = 0;
        ry = 6;
        rz = 0;
        break;
      case "whip-right":
        dx = 2100;
        dy = -160 * dir;
        dz = -520;
        rx = 0;
        ry = 11;
        rz = 1.2;
        break;
      case "whip-left":
        dx = -2100;
        dy = 160 * dir;
        dz = -520;
        rx = 0;
        ry = -11;
        rz = -1.2;
        break;
      case "spiral-dive":
        dx = dir * 420;
        dy = -dir * 260;
        dz = -2150;
        rx = 4;
        ry = -dir * 9;
        rz = 0;
        break;
      case "orbit-arc":
        dx = dir * 1950;
        dy = -dir * 380;
        dz = -960;
        rx = -4;
        ry = dir * 19;
        rz = -dir * 2;
        break;
      case "swoop-over":
        dx = dir * 640;
        dy = 1380;
        dz = -920;
        rx = 11;
        ry = -dir * 7;
        rz = -dir * 1.4;
        break;
      case "swoop-under":
        dx = dir * 640;
        dy = -1380;
        dz = -920;
        rx = -11;
        ry = dir * 7;
        rz = dir * 1.4;
        break;
      case "slingshot":
        dx = dir * 1850;
        dy = -dir * 1050;
        dz = -860;
        rx = -7;
        ry = dir * 14;
        rz = dir * 2.2;
        break;
      case "punch-in":
        dx = dir * 180;
        dy = -dir * 110;
        dz = -2050;
        rx = 2;
        ry = -dir * 4;
        rz = 0;
        break;
      case "pull-reveal":
        dx = dir * 2400;
        dy = -dir * 920;
        dz = -1480;
        rx = -6 * dir;
        ry = dir * 16;
        rz = dir * 2;
        break;
      case "pendulum":
        dx = dir * 1920;
        dy = 240;
        dz = -680;
        rx = 4;
        ry = dir * 13;
        rz = -dir * 2.4;
        break;
      case "diagonal-glide":
        dx = dir * 1680;
        dy = -dir * 1180;
        dz = -1080;
        rx = -8 * dir;
        ry = dir * 12;
        rz = dir * 1.6;
        break;
      case "drift-peek":
        dx = dir * 1550;
        dy = dir * 340;
        dz = -760;
        rx = 3;
        ry = -dir * 16;
        rz = 0;
        break;
      case "bank-turn":
        dx = dir * 2050;
        dy = -dir * 620;
        dz = -1120;
        rx = -5;
        ry = dir * 18;
        rz = dir * 2.6;
        break;
      case "dolly-in":
        // 推镜头：直线推进压缩周围环境，聚焦细节或情绪爆发点
        dx = 0;
        dy = 0;
        dz = -1280;
        rx = prev.rx * 0.4;
        ry = prev.ry * 0.4;
        rz = 0;
        break;
      case "dolly-out":
        // 拉镜头：大幅后拉揭示全局环境，制造反转或孤寂感
        dx = 0;
        dy = -80;
        dz = 1180;
        rx = -3;
        ry = 0;
        rz = 0;
        break;
      case "pan-left":
        // 左摇镜头：机位近乎固定，水平向左转动连接两个主体
        dx = -1750;
        dy = 0;
        dz = -120;
        rx = 0;
        ry = -14;
        rz = 0;
        break;
      case "pan-right":
        // 右摇镜头：水平向右转动连接两个主体
        dx = 1750;
        dy = 0;
        dz = -120;
        rx = 0;
        ry = 14;
        rz = 0;
        break;
      case "tilt-up":
        // 上摇镜头：机位固定向上仰摇，揭示高处/宏大主体
        dx = 0;
        dy = -1220;
        dz = -120;
        rx = 11;
        ry = 0;
        rz = 0;
        break;
      case "tilt-down":
        // 下摇镜头：机位固定向下俯摇，揭示下方细节或结果
        dx = 0;
        dy = 1220;
        dz = -120;
        rx = -11;
        ry = 0;
        rz = 0;
        break;
      case "crane-up":
        // 升降镜头（升摇臂）：大幅垂直爬升 + 俯视压角，适合宏大揭示
        dx = dir * 320;
        dy = -1480;
        dz = 460;
        rx = -10;
        ry = dir * 6;
        rz = 0;
        break;
      case "crane-down":
        // 升降镜头（降摇臂）：从高空垂直降落贴近主体
        dx = dir * 320;
        dy = 1480;
        dz = -580;
        rx = 8;
        ry = -dir * 6;
        rz = 0;
        break;
      case "dolly-zoom":
        // 希区柯克变焦：空间纵深推进 + 透视焦距反向拉扯，制造强烈心理眩晕冲击
        dx = 0;
        dy = 0;
        dz = -880;
        rx = 0;
        ry = 0;
        rz = 0;
        break;
      case "whip-pan":
        // 极速甩镜遮挡转场：超快水平甩动制造“伪一镜到底”
        dx = dir * 2600;
        dy = 0;
        dz = -260;
        rx = 0;
        ry = dir * 16;
        rz = dir * 2.5;
        break;
      case "hard-cut":
      case "dissolve":
      case "fade-black":
        // 剪辑转场（硬切/叠化/黑场淡入淡出）：切换到干净的新坐标平面，不带运镜拖尾
        dx = dir * 2200;
        dy = 0;
        dz = -900;
        rx = 0;
        ry = 0;
        rz = 0;
        break;
    }

    plans.push({
      pose: {
        x: s.pose?.x ?? Math.round(prev.x + dx),
        y: s.pose?.y ?? Math.round(prev.y + dy),
        z: s.pose?.z ?? Math.round(prev.z + dz),
        rx: s.pose?.rx ?? clamp(rx, -14, 14),
        ry: s.pose?.ry ?? clamp(ry, -22, 22),
        rz: s.pose?.rz ?? clamp(rz, -4, 4),
      },
      move,
      dir,
      idle,
    });
  }
  return plans;
}

/** 兼容导出：只取 3D 坐标数组。 */
export const computePoses = (scenes: SceneT[], slug = "default"): Pose[] => computePlans(scenes, slug).map((p) => p.pose);

// 多种缓动曲线，让不同运镜拥有截然不同的加速度手感
const easeSmooth = Easing.bezier(0.35, 0, 0.15, 1);
const easeSnap = Easing.bezier(0.16, 1, 0.3, 1);
const easeExpoInOut = Easing.bezier(0.65, 0, 0.18, 1);
const easeGentle = Easing.bezier(0.42, 0, 0.22, 1);
const easeFastOut = Easing.bezier(0.12, 0.92, 0.24, 1);

/** 不同轨迹各自的时长（帧），快慢错落才有节奏感。 */
function trajectoryDuration(move: TrajectoryKind): number {
  switch (move) {
    case "continue":
      return 14;
    case "zoom-in":
    case "zoom-bottom":
    case "zoom-top":
    case "zoom-left":
    case "zoom-right":
      return 18;
    case "whip-right":
    case "whip-left":
      return 15;
    case "punch-in":
      return 16;
    case "drift-peek":
      return 20;
    case "swoop-over":
    case "swoop-under":
    case "pendulum":
    case "bank-turn":
      return 22;
    case "orbit-arc":
    case "slingshot":
    case "diagonal-glide":
      return 24;
    case "spiral-dive":
    case "pull-reveal":
      return 26;
    case "hard-cut":
      return 1;
    case "whip-pan":
      return 10;
    case "dissolve":
      return 16;
    case "fade-black":
      return 22;
    case "pan-left":
    case "pan-right":
    case "tilt-up":
    case "tilt-down":
      return 20;
    case "dolly-in":
    case "dolly-out":
      return 24;
    case "crane-up":
    case "crane-down":
    case "dolly-zoom":
      return 28;
  }
}

/** 计算画面内停留时的 3D 失重漂浮偏移。 */
function idleOffset(idle: IdleKind, local: number, dur: number, idx: number): Pose {
  const f = Math.max(0, local);
  const p = clamp(f / Math.max(1, dur), 0, 1);
  switch (idle) {
    case "push":
      return {
        x: Math.sin(f / 54 + idx * 1.7) * 12,
        y: Math.cos(f / 66 + idx * 2.1) * 9,
        z: -68 * p,
        rx: Math.cos(f / 60 + idx) * 0.7,
        ry: Math.sin(f / 48 + idx) * 1.1,
        rz: Math.sin(f / 85 + idx) * 0.25,
      };
    case "orbit-drift":
      return {
        x: (p - 0.5) * 34 + Math.sin(f / 48 + idx) * 10,
        y: Math.cos(f / 62 + idx) * 10,
        z: -36 * p,
        rx: Math.sin(f / 56 + idx) * 0.8,
        ry: (p - 0.5) * 4.2,
        rz: (p - 0.5) * -0.5,
      };
    case "tilt-float":
      return {
        x: Math.sin(f / 50 + idx * 1.3) * 16,
        y: (0.5 - p) * 26 + Math.cos(f / 52 + idx) * 10,
        z: -48 * p,
        rx: (p - 0.5) * 2.4,
        ry: Math.sin(f / 42 + idx * 1.9) * 1.4,
        rz: Math.cos(f / 70 + idx) * 0.45,
      };
    case "pull-slow":
      return {
        x: Math.sin(f / 58 + idx) * 10,
        y: Math.cos(f / 70 + idx) * 8,
        z: 46 * p,
        rx: Math.cos(f / 64 + idx) * 0.6,
        ry: Math.sin(f / 52 + idx) * 1.0,
        rz: 0,
      };
  }
}

const addPose = (a: Pose, b: Pose): Pose => ({
  x: a.x + b.x,
  y: a.y + b.y,
  z: a.z + b.z,
  rx: a.rx + b.rx,
  ry: a.ry + b.ry,
  rz: a.rz + b.rz,
});

/**
 * 12 种真实弯曲的 3D 摄像机轨迹插值器：
 * 保证 rawT=0 时严格等于 from，rawT=1 时严格等于 to，中段各自呈现完全不同的空间曲线、倾斜压弯与速度感。
 */
function interpolateTrajectory(from: Pose, to: Pose, rawT: number, move: TrajectoryKind, dir: 1 | -1): { pose: Pose; progress: number } {
  const bell = Math.sin(rawT * Math.PI); // 0 → 1 → 0 单峰拱形
  const sWave = Math.sin(rawT * Math.PI * 2); // 0 → +1 → 0 → -1 → 0 S形双波

  switch (move) {
    case "continue":
    case "zoom-in":
    case "zoom-bottom":
    case "zoom-top":
    case "zoom-left":
    case "zoom-right": {
      // 同台演进 / 局部特写推入：零回拉、零晃动，丝滑推进到同一舞台的下一阶段
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t),
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t),
          rz: lerp(from.rz, to.rz, t),
        },
      };
    }

    case "whip-right":
    case "whip-left": {
      const s = move === "whip-right" ? 1 : -1;
      const t = easeSnap(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, easeGentle(rawT)) - bell * 90,
          z: lerp(from.z, to.z, t) + bell * 220,
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t) - s * bell * 16,
          rz: lerp(from.rz, to.rz, t) + s * bell * 9.5, // 高速横甩带明显侧倾压弯
        },
      };
    }

    case "spiral-dive": {
      const t = easeExpoInOut(rawT);
      const angle = rawT * Math.PI * 2;
      const radius = bell * 440;
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t) + Math.cos(angle) * radius * dir,
          y: lerp(from.y, to.y, t) + Math.sin(angle) * radius * 0.7,
          z: lerp(from.z, to.z, t), // 笔直向深空钻入，不回拉
          rx: lerp(from.rx, to.rx, t) + Math.sin(angle) * bell * 9,
          ry: lerp(from.ry, to.ry, t) + Math.cos(angle) * bell * 11 * dir,
          rz: lerp(from.rz, to.rz, t) + dir * bell * 16, // 螺旋滚转
        },
      };
    }

    case "orbit-arc": {
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t) + dir * bell * 420, // 向外鼓出的星际轨道弧线
          y: lerp(from.y, to.y, t) - bell * 180,
          z: lerp(from.z, to.z, t) + bell * 520,
          rx: lerp(from.rx, to.rx, t) - bell * 6,
          ry: lerp(from.ry, to.ry, t) - dir * bell * 26, // 中段大幅侧视环绕
          rz: lerp(from.rz, to.rz, t) + dir * bell * 6,
        },
      };
    }

    case "swoop-over": {
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t) - bell * 560, // 向上翻越山脊弧线
          z: lerp(from.z, to.z, t) + bell * 360,
          rx: lerp(from.rx, to.rx, t) - sWave * 16 - bell * 8, // 抬头翻越再低头俯冲
          ry: lerp(from.ry, to.ry, t) + dir * bell * 8,
          rz: lerp(from.rz, to.rz, t) + dir * sWave * 5,
        },
      };
    }

    case "swoop-under": {
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t) + bell * 560, // 向下低空掠过再拉升
          z: lerp(from.z, to.z, t) + bell * 340,
          rx: lerp(from.rx, to.rx, t) + sWave * 16 + bell * 8,
          ry: lerp(from.ry, to.ry, t) - dir * bell * 8,
          rz: lerp(from.rz, to.rz, t) - dir * sWave * 5,
        },
      };
    }

    case "slingshot": {
      // 非对称 X/Y 缓动，走出优雅的 J 形引力弹弓曲线
      const tx = easeFastOut(rawT);
      const ty = easeExpoInOut(rawT);
      const tz = easeSmooth(rawT);
      return {
        progress: tz,
        pose: {
          x: lerp(from.x, to.x, tx),
          y: lerp(from.y, to.y, ty),
          z: lerp(from.z, to.z, tz) + bell * 260,
          rx: lerp(from.rx, to.rx, ty) - dir * bell * 7,
          ry: lerp(from.ry, to.ry, tx) + dir * bell * 14,
          rz: lerp(from.rz, to.rz, tz) + dir * bell * 10,
        },
      };
    }

    case "punch-in": {
      // 极速穿刺：零回拉，直接穿过上一幕冲向后方
      const t = easeSnap(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) - bell * 140,
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t) + dir * bell * 6,
          rz: lerp(from.rz, to.rz, t) + dir * bell * 4.5,
        },
      };
    }

    case "pull-reveal": {
      // 换章大拉远：前半程高高拉离星域，俯瞰空间后再俯冲落位
      const t = easeExpoInOut(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t) - bell * 280,
          z: lerp(from.z, to.z, t) + bell * 760,
          rx: lerp(from.rx, to.rx, t) - bell * 10,
          ry: lerp(from.ry, to.ry, t) + dir * bell * 14,
          rz: lerp(from.rz, to.rz, t) - dir * bell * 5,
        },
      };
    }

    case "pendulum": {
      // 钟摆横移：像荡秋千一样走下垂 U 形弧线
      const t = easeGentle(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t) + bell * 480,
          z: lerp(from.z, to.z, t) + bell * 240,
          rx: lerp(from.rx, to.rx, t) + bell * 9,
          ry: lerp(from.ry, to.ry, t) - dir * sWave * 12,
          rz: lerp(from.rz, to.rz, t) - dir * bell * 11,
        },
      };
    }

    case "diagonal-glide": {
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) + bell * 280,
          rx: lerp(from.rx, to.rx, t) + dir * bell * 8,
          ry: lerp(from.ry, to.ry, t) - dir * bell * 12,
          rz: lerp(from.rz, to.rz, t) + dir * bell * 6,
        },
      };
    }

    case "drift-peek": {
      // 侧身绕入：先以 24° 侧角逼近，最后优雅回正
      const t = easeSmooth(rawT);
      const peek = Math.sin(Math.pow(rawT, 0.75) * Math.PI);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t) - dir * peek * 260,
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) + peek * 180,
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t) + dir * peek * 24,
          rz: lerp(from.rz, to.rz, t) - dir * peek * 4,
        },
      };
    }

    case "bank-turn": {
      // 战机压弯：先轻微反向蓄力再大倾角切入目标
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t) - dir * sWave * 300,
          y: lerp(from.y, to.y, t) - bell * 240,
          z: lerp(from.z, to.z, t) + bell * 400,
          rx: lerp(from.rx, to.rx, t) - bell * 7,
          ry: lerp(from.ry, to.ry, t) + dir * bell * 18,
          rz: lerp(from.rz, to.rz, t) + dir * bell * 13,
        },
      };
    }

    case "dolly-in":
    case "dolly-out": {
      const t = easeSmooth(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t),
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t),
          rz: lerp(from.rz, to.rz, t),
        },
      };
    }

    case "pan-left":
    case "pan-right": {
      const t = easeExpoInOut(rawT);
      const sign = move === "pan-right" ? 1 : -1;
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) + bell * 120,
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t) + sign * bell * 22,
          rz: lerp(from.rz, to.rz, t),
        },
      };
    }

    case "tilt-up":
    case "tilt-down": {
      const t = easeExpoInOut(rawT);
      const sign = move === "tilt-up" ? 1 : -1;
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) + bell * 120,
          rx: lerp(from.rx, to.rx, t) + sign * bell * 18,
          ry: lerp(from.ry, to.ry, t),
          rz: lerp(from.rz, to.rz, t),
        },
      };
    }

    case "crane-up":
    case "crane-down": {
      const t = easeGentle(rawT);
      const sign = move === "crane-up" ? -1 : 1;
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t) + dir * bell * 220,
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) + bell * 420,
          rx: lerp(from.rx, to.rx, t) + sign * bell * 12,
          ry: lerp(from.ry, to.ry, t) + dir * bell * 8,
          rz: lerp(from.rz, to.rz, t),
        },
      };
    }

    case "dolly-zoom": {
      // 希区柯克滑动变焦：前推同时在 evalPose 里动态压缩 perspective，制造强烈心理眩晕感
      const t = easeExpoInOut(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) - bell * 320,
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t),
          rz: lerp(from.rz, to.rz, t) + bell * 2.2 * dir,
        },
      };
    }

    case "whip-pan": {
      const t = easeSnap(rawT);
      return {
        progress: t,
        pose: {
          x: lerp(from.x, to.x, t),
          y: lerp(from.y, to.y, t),
          z: lerp(from.z, to.z, t) + bell * 160,
          rx: lerp(from.rx, to.rx, t),
          ry: lerp(from.ry, to.ry, t) + dir * bell * 34,
          rz: lerp(from.rz, to.rz, t) + dir * bell * 6,
        },
      };
    }

    case "hard-cut":
    case "dissolve":
    case "fade-black": {
      // 剪辑类转场：摄像机直接落位到目标平面，由 Episode.tsx 负责干脆硬切/叠化/黑场淡入淡出
      return {
        progress: rawT,
        pose: to,
      };
    }
  }
}

/** 计算整张知识星图的 3D 包围盒中心与干净的 3/4 俯瞰拉远位姿（斜角展开纵深，避免卡片堆叠遮挡）。 */
function computeOverviewPose(plans: ScenePlan[], orbitT: number): Pose {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const p of plans) {
    minX = Math.min(minX, p.pose.x);
    maxX = Math.max(maxX, p.pose.x);
    minY = Math.min(minY, p.pose.y);
    maxY = Math.max(maxY, p.pose.y);
    minZ = Math.min(minZ, p.pose.z);
    maxZ = Math.max(maxZ, p.pose.z);
  }
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const spanX = Math.max(2400, maxX - minX);
  const spanY = Math.max(1600, maxY - minY);
  const pullZ = Math.max(3600, spanX * 0.72, spanY * 1.15);

  // 居中平视略带轻柔水平环绕，让星图稳稳落在画面正中偏上，完全避开底部标题
  return {
    x: midX + lerp(280, -180, orbitT),
    y: midY + 220,
    z: maxZ + pullZ,
    rx: 2,
    ry: lerp(10, -4, orbitT),
    rz: 0,
  };
}

/** 计算任意帧上的纯摄像机位姿。 */
function evalPose(
  scenes: SceneT[],
  plans: ScenePlan[],
  frame: number,
): { pose: Pose; activeIndex: number; transitionProgress: number; overviewProgress: number; perspective: number; cutFade: number; move: TrajectoryKind } {
  if (scenes.length === 0) {
    return { pose: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, activeIndex: 0, transitionProgress: 1, overviewProgress: 0, perspective: PERSPECTIVE, cutFade: 0, move: "punch-in" };
  }

  let idx = scenes.findIndex((s) => frame >= s.from && frame < s.from + s.dur);
  if (idx < 0) idx = frame < scenes[0].from ? 0 : scenes.length - 1;

  const cur = scenes[idx];
  const plan = plans[idx];
  const local = frame - cur.from;
  const curIdle = idleOffset(plan.idle, local, cur.dur, idx);

  // 第一幕开场：从深空俯冲推入
  if (idx === 0) {
    const rawT = interpolate(local, [0, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const t0 = easeSnap(rawT);
    const bell = Math.sin(rawT * Math.PI);
    return {
      pose: {
        x: plan.pose.x + curIdle.x * t0,
        y: plan.pose.y + (1 - t0) * 110 + curIdle.y * t0,
        z: plan.pose.z + (1 - t0) * 520 + curIdle.z * t0,
        rx: plan.pose.rx + (1 - t0) * -8 + curIdle.rx * t0,
        ry: plan.pose.ry + bell * 6 + curIdle.ry * t0,
        rz: plan.pose.rz + bell * 3 + curIdle.rz * t0,
      },
      activeIndex: 0,
      transitionProgress: t0,
      overviewProgress: 0,
      perspective: PERSPECTIVE,
      cutFade: 0,
      move: plan.move,
    };
  }

  const prevScene = scenes[idx - 1];
  const prevPlan = plans[idx - 1];
  const fromPose = addPose(prevPlan.pose, idleOffset(prevPlan.idle, prevScene.dur, prevScene.dur, idx - 1));
  const toPose = addPose(plan.pose, curIdle);

  const baseDur = trajectoryDuration(plan.move);
  const transDur = plan.move === "hard-cut" ? 1 : Math.min(baseDur, Math.max(10, Math.floor(cur.dur * 0.45)));
  const rawT = interpolate(local, [0, transDur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  let basePose: Pose;
  let transProg: number;
  if (rawT >= 1) {
    basePose = toPose;
    transProg = 1;
  } else {
    const res = interpolateTrajectory(fromPose, toPose, rawT, plan.move, plan.dir);
    basePose = res.pose;
    transProg = res.progress;
  }

  // 希区柯克滑动变焦（dolly-zoom）：在转场中段把透视焦距剧烈压窄再回弹，制造背景急剧拉伸的眩晕冲击
  const bell = Math.sin(rawT * Math.PI);
  const perspective = plan.move === "dolly-zoom" && rawT < 1 ? Math.round(PERSPECTIVE - bell * 820) : PERSPECTIVE;
  // 黑场淡入淡出（fade-black）：在转场中段平滑压黑再淡入
  const cutFade = plan.move === "fade-black" && rawT < 1 ? Math.sin(rawT * Math.PI) : 0;

  return { pose: basePose, activeIndex: idx, transitionProgress: transProg, overviewProgress: 0, perspective, cutFade, move: plan.move };
}

/** 采样当前帧摄像机完整状态（含差分速度，用于星场速度线与景深）。 */
export function sampleCamera(scenes: SceneT[], plans: ScenePlan[], frame: number): CameraState {
  const cur = evalPose(scenes, plans, frame);
  const prev = evalPose(scenes, plans, Math.max(0, frame - 1));
  const vx = cur.pose.x - prev.pose.x;
  const vy = cur.pose.y - prev.pose.y;
  const vz = cur.pose.z - prev.pose.z;
  const mag = Math.hypot(vx, vy, vz * 0.9);
  const speed = clamp(mag / 250, 0, 1);
  return {
    ...cur.pose,
    vx,
    vy,
    vz,
    speed,
    activeIndex: cur.activeIndex,
    transitionProgress: cur.transitionProgress,
    overviewProgress: cur.overviewProgress,
    perspective: cur.perspective,
    cutFade: cur.cutFade,
    move: cur.move,
  };
}

/**
 * 与 CSS 3D `worldTransform(cam)` + `perspective(PERSPECTIVE)` 完全像素对齐的 3D → 2D 投影，
 * 用于在 SVG 层绘制精准连接全部知识节点的星座光轨。
 */
export function projectPoint(p: { x: number; y: number; z: number }, cam: Pose): { x: number; y: number; z: number; scale: number; visible: boolean } {
  const deg = Math.PI / 180;
  // 1. T(-cam)
  let x = p.x - cam.x;
  let y = p.y - cam.y;
  let z = p.z - cam.z;

  // 2. Ry(-cam.ry)
  const ay = -cam.ry * deg;
  const cy = Math.cos(ay),
    sy = Math.sin(ay);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  x = x1;
  z = z1;

  // 3. Rx(-cam.rx)
  const ax = -cam.rx * deg;
  const cx = Math.cos(ax),
    sx = Math.sin(ax);
  const y2 = y * cx - z * sx;
  const z2 = y * sx + z * cx;
  y = y2;
  z = z2;

  // 4. Rz(-cam.rz)
  const az = -cam.rz * deg;
  const cz = Math.cos(az),
    sz = Math.sin(az);
  const x3 = x * cz - y * sz;
  const y3 = x * sz + y * cz;
  x = x3;
  y = y3;

  // 5. CSS perspective(PERSPECTIVE)
  const denom = PERSPECTIVE - z;
  if (denom <= 60) return { x: W / 2, y: H / 2, z, scale: 0, visible: false };
  const scale = PERSPECTIVE / denom;
  return { x: W / 2 + x * scale, y: H / 2 + y * scale, z, scale, visible: true };
}

/** 场景在 3D 世界中的正向变换：M_scene = T * Ry * Rx * Rz */
export const sceneTransform = (p: Pose): string =>
  `translate3d(${p.x}px, ${p.y}px, ${p.z}px) rotateY(${p.ry}deg) rotateX(${p.rx}deg) rotateZ(${p.rz}deg)`;

/** 摄像机对 3D 世界的逆向变换：M_cam = Rz^-1 * Rx^-1 * Ry^-1 * T^-1 */
export const worldTransform = (c: Pose): string =>
  `rotateZ(${-c.rz}deg) rotateX(${-c.rx}deg) rotateY(${-c.ry}deg) translate3d(${-c.x}px, ${-c.y}px, ${-c.z}px)`;
