import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { CameraState } from "./camera";
import type { ReactiveField } from "./reactive";
import { H, isLightTheme, useTheme, W } from "./theme";
import { rand } from "./kit";

export type CanvasBgEffect = "threads" | "dot-grid" | "orb" | "constellation";

type FxProps = {
  effect: CanvasBgEffect;
  accent: string;
  camera?: CameraState;
  reactive: ReactiveField;
  intensity?: number;
};

const wrap = (v: number, size: number) => ((v % size) + size) % size;

/** 把 #RRGGBB 解析成 [r, g, b]，供 Canvas 2D 精确控制透明度。 */
function hexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [130, 180, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (rgb: [number, number, number], a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/**
 * 1. Threads（React Bits 交互光丝 / 丝绸波纹）
 * 28 条横向发光丝线横贯深空：
 * - 随镜头 XY 视差缓缓流动，高速运镜时被气浪推弯并提亮；
 * - 虚拟交互指针靠近处丝线轻柔避让；
 * - 旁白卡点 / 切镜脉冲沿丝线向外传播高亮涟漪。
 */
type Palette = {
  accent: [number, number, number];
  secondary: [number, number, number];
  hot: [number, number, number];
  light: boolean;
};

function drawThreads(
  ctx: CanvasRenderingContext2D,
  frame: number,
  pal: Palette,
  camera: CameraState | undefined,
  reactive: ReactiveField,
  intensity: number,
) {
  const { accent, secondary, hot, light } = pal;
  const t = frame / 30;
  const cx = camera?.x ?? 0;
  const cy = camera?.y ?? 0;
  const speed = reactive.speed;
  const lines = 28;
  const stepX = 32;

  ctx.save();
  ctx.globalCompositeOperation = light ? "source-over" : "lighter";

  for (let i = 0; i < lines; i++) {
    const u = i / (lines - 1); // 0..1
    const depth = 0.35 + (i % 5) * 0.16;
    const baseY = H * (0.14 + u * 0.72) + wrap(-cy * 0.14 * depth, 140) - 70;
    const phase = i * 0.55 + t * (0.65 + (i % 3) * 0.18) - cx * 0.0009 * depth;
    const amp = (18 + (i % 4) * 11) * (1 + speed * 0.85);

    const col = i % 7 === 0 ? hot : i % 2 === 0 ? accent : secondary;
    const baseAlpha = (light ? 0.08 + 0.12 * Math.sin(u * Math.PI) + speed * 0.1 : 0.09 + 0.14 * Math.sin(u * Math.PI) + speed * 0.12) * intensity;

    ctx.beginPath();
    let maxBoost = 0;
    for (let x = -stepX; x <= W + stepX; x += stepX) {
      const nx = x / W;
      // 多谐波丝绸起伏
      let y =
        baseY +
        Math.sin(nx * 5.2 + phase) * amp +
        Math.cos(nx * 9.5 - phase * 1.3 + i) * (amp * 0.34);

      // 镜头横向/纵向风力弯曲
      y += -reactive.vy * 0.22 * Math.sin(nx * Math.PI) * depth;

      // 虚拟指针靠近时产生平滑排斥（模拟 React Bits 鼠标拨开丝线）
      const dxp = x - reactive.px;
      const dyp = y - reactive.py;
      const dp = Math.hypot(dxp, dyp);
      if (dp < 260) {
        const push = Math.pow(1 - dp / 260, 2);
        y += (dyp >= 0 ? 1 : -1) * push * 58;
        maxBoost = Math.max(maxBoost, push * 0.5);
      }

      // 卡点 / 切镜冲击波：沿丝线传播弹性波纹
      for (const imp of reactive.impulses) {
        const ringR = imp.progress * 960;
        const d = Math.hypot(x - imp.x, y - imp.y);
        const band = Math.abs(d - ringR);
        if (band < 150) {
          const wave = Math.cos((band / 150) * (Math.PI * 0.5)) * imp.strength;
          y += (y >= imp.y ? 1 : -1) * wave * 42;
          maxBoost = Math.max(maxBoost, wave * 0.9);
        }
      }

      if (x === -stepX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    ctx.strokeStyle = rgba(col, baseAlpha + maxBoost * 0.32);
    ctx.lineWidth = 1.15 + maxBoost * 1.8 + (i % 5 === 0 ? 0.5 : 0);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 2. DotGrid（React Bits 磁力点阵 + 卡点冲击波）
 * 空间等距点阵：
 * - 随摄像机 XY/Z 产生无缝视差平移与缩放呼吸；
 * - 虚拟指针周围点位磁力外推并点亮；
 * - 每次切镜或旁白卡点从落点炸开一圈高亮弹性波纹！
 */
function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  frame: number,
  pal: Palette,
  camera: CameraState | undefined,
  reactive: ReactiveField,
  intensity: number,
) {
  const { accent, secondary, hot, light } = pal;
  const cx = camera?.x ?? 0;
  const cy = camera?.y ?? 0;
  const cz = camera?.z ?? 0;
  const speed = reactive.speed;
  const spacing = 54;
  const ox = wrap(-cx * 0.32, spacing);
  const oy = wrap(-cy * 0.32, spacing);
  const zBreath = 1 + Math.sin(cz * 0.0005 + frame * 0.015) * 0.02;

  ctx.save();
  ctx.globalCompositeOperation = light ? "source-over" : "lighter";

  for (let gx = -spacing; gx <= W + spacing; gx += spacing) {
    for (let gy = -spacing; gy <= H + spacing; gy += spacing) {
      let x = W / 2 + (gx + ox - W / 2) * zBreath;
      let y = H / 2 + (gy + oy - H / 2) * zBreath;
      let r = 1.7;
      let boost = 0;
      let useHot = false;

      // 虚拟指针磁力场
      const dxp = x - reactive.px;
      const dyp = y - reactive.py;
      const dp = Math.hypot(dxp, dyp);
      if (dp < 240 && dp > 0.1) {
        const f = Math.pow(1 - dp / 240, 2);
        x += (dxp / dp) * f * 24;
        y += (dyp / dp) * f * 24;
        r += f * 2.2;
        boost = Math.max(boost, f * 0.65);
      }

      // 卡点 / 切镜冲击波环
      for (const imp of reactive.impulses) {
        const ringR = imp.progress * (imp.isScene ? 1050 : 780);
        const dx = x - imp.x;
        const dy = y - imp.y;
        const d = Math.hypot(dx, dy);
        const band = Math.abs(d - ringR);
        const width = imp.isScene ? 145 : 115;
        if (band < width && d > 0.1) {
          const w = Math.cos((band / width) * (Math.PI * 0.5)) * imp.strength;
          x += (dx / d) * w * 30;
          y += (dy / d) * w * 30;
          r += w * 3.4;
          if (w > boost) {
            boost = w;
            useHot = imp.isScene && band < width * 0.45;
          }
        }
      }

      // 边缘暗角自然淡出，不抢 HUD 和字幕
      const edgeX = 1 - Math.pow((x - W / 2) / (W * 0.62), 2);
      const edgeY = 1 - Math.pow((y - H / 2) / (H * 0.62), 2);
      const vignette = Math.max(0.08, Math.min(1, edgeX * edgeY));
      const alpha = (0.14 + boost * 0.72) * vignette * intensity;
      const col = useHot ? hot : boost > 0.18 ? accent : secondary;

      // 高速运镜时把点轻微拉成速度短线
      if (speed > 0.14 && boost < 0.3) {
        const len = speed * 14;
        const ang = Math.atan2(-reactive.vy, -reactive.vx);
        ctx.strokeStyle = rgba(col, alpha * 0.9);
        ctx.lineWidth = r * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      } else {
        ctx.fillStyle = rgba(col, alpha);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/**
 * 3. Orb（React Bits 呼吸能量光环）
 * 悬浮在画面后方的多层有机发光星环：
 * - 随 3D 摄像机角度产生透视倾斜与视差偏移；
 * - 随时间流动变形，自带两颗绕轨光点；
 * - 卡点 / 切镜时瞬间呼吸膨胀，并剥离出一圈向外扩散的冲击光环。
 */
function drawOrb(
  ctx: CanvasRenderingContext2D,
  frame: number,
  pal: Palette,
  camera: CameraState | undefined,
  reactive: ReactiveField,
  intensity: number,
) {
  const { accent, secondary, hot, light } = pal;
  const t = frame / 30;
  const cx = camera?.x ?? 0;
  const cy = camera?.y ?? 0;
  const crx = camera?.rx ?? 0;
  const cry = camera?.ry ?? 0;
  const energy = reactive.energy;

  const orbX = W * 0.5 + wrap(-cx * 0.08 + W * 0.5, W) * 0.18 - W * 0.09 + (reactive.px - W * 0.5) * 0.08;
  const orbY = H * 0.48 + wrap(-cy * 0.08 + H * 0.5, H) * 0.18 - H * 0.09 + (reactive.py - H * 0.5) * 0.08;
  const baseR = 290 + Math.sin(t * 1.1) * 14 + energy * 42;

  ctx.save();
  ctx.globalCompositeOperation = light ? "source-over" : "lighter";

  // 柔和外光晕
  const glow = ctx.createRadialGradient(orbX, orbY, baseR * 0.25, orbX, orbY, baseR * 1.85);
  glow.addColorStop(0, rgba(secondary, (light ? 0.07 : 0.14 + energy * 0.12) * intensity));
  glow.addColorStop(0.55, rgba(accent, (light ? 0.05 : 0.11 + energy * 0.1) * intensity));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(orbX, orbY, baseR * 1.85, 0, Math.PI * 2);
  ctx.fill();

  // 透视压扁比例（随镜头 rx / ry 微微倾斜）
  const scaleX = Math.max(0.72, Math.cos((cry * Math.PI) / 180));
  const scaleY = Math.max(0.72, Math.cos((crx * Math.PI) / 180));

  ctx.save();
  ctx.translate(orbX, orbY);
  ctx.scale(scaleX, scaleY);

  // 5 层有机扰动发光环
  const rings = 5;
  const steps = 96;
  for (let k = 0; k < rings; k++) {
    const col = k === 0 ? accent : k === 4 ? hot : secondary;
    const r0 = baseR + (k - 2) * 14;
    const turb = (12 + k * 4) * (1 + energy * 1.15);
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const wobble =
        Math.sin(a * 3 + t * (1.2 + k * 0.2) + k) * turb +
        Math.cos(a * 5 - t * (1.6 - k * 0.15) + k * 2) * (turb * 0.45);
      const rr = r0 + wobble;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = rgba(col, (0.22 + (k === 2 ? 0.16 : 0) + energy * 0.22) * intensity);
    ctx.lineWidth = k === 2 ? 3.2 : 1.6;
    ctx.stroke();
  }

  // 两颗绕轨发光卫星
  for (let m = 0; m < 2; m++) {
    const ang = t * (m === 0 ? 0.9 : -0.65) + m * Math.PI;
    const sr = baseR + (m === 0 ? 34 : -26);
    const sx = Math.cos(ang) * sr;
    const sy = Math.sin(ang) * sr;
    const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, 36);
    g.addColorStop(0, rgba(m === 0 ? accent : hot, 0.85 * intensity));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // 卡点 / 切镜时剥离扩散的冲击光环
  for (const imp of reactive.impulses) {
    const rr = baseR + imp.progress * (imp.isScene ? 560 : 380);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(imp.isScene ? accent : hot, imp.strength * 0.45 * intensity);
    ctx.lineWidth = imp.isScene ? 2.8 : 1.6;
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * 4. Constellation（React Bits 3D 星座连线粒子）
 * 76 颗带深度的空间粒子：
 * - 随 3D 摄像机产生真实视差，邻近粒子自动连出极细发光星座线；
 * - 虚拟指针靠近处主动牵引连线；
 * - 旁白卡点脉冲扫过时，被波及的粒子瞬间点亮并扩大连线半径！
 */
function drawConstellation(
  ctx: CanvasRenderingContext2D,
  frame: number,
  pal: Palette,
  camera: CameraState | undefined,
  reactive: ReactiveField,
  intensity: number,
) {
  const { accent, secondary, hot, light } = pal;
  const cx = camera?.x ?? 0;
  const cy = camera?.y ?? 0;
  const cz = camera?.z ?? 0;
  const crx = camera?.rx ?? 0;
  const cry = camera?.ry ?? 0;
  const speed = reactive.speed;
  const count = 76;

  type Pt = { x: number; y: number; depth: number; r: number; boost: number; col: [number, number, number] };
  const pts: Pt[] = [];

  for (let i = 0; i < count; i++) {
    const depth = 0.28 + rand(i + 701) * 0.72;
    const baseX = rand(i + 17) * W;
    const baseY = rand(i + 217) * H;
    const dirX = (baseX - W / 2) / (W / 2);
    const dirY = (baseY - H / 2) / (H / 2);
    const zPush = -cz * 0.22 * depth;
    const x = wrap(baseX - cx * 0.42 * depth - cry * 12 * depth + dirX * zPush * 0.45 + Math.sin(frame / 75 + i) * 18, W);
    const y = wrap(baseY - cy * 0.42 * depth + crx * 12 * depth + dirY * zPush * 0.45 + Math.cos(frame / 85 + i) * 14, H);

    let boost = 0;
    const dp = Math.hypot(x - reactive.px, y - reactive.py);
    if (dp < 220) boost = Math.max(boost, (1 - dp / 220) * 0.65);

    for (const imp of reactive.impulses) {
      const ringR = imp.progress * (imp.isScene ? 980 : 720);
      const band = Math.abs(Math.hypot(x - imp.x, y - imp.y) - ringR);
      if (band < 130) {
        boost = Math.max(boost, Math.cos((band / 130) * (Math.PI * 0.5)) * imp.strength);
      }
    }

    const col = i % 9 === 0 ? hot : i % 3 === 0 ? accent : secondary;
    pts.push({ x, y, depth, r: 1.5 + depth * 2.2 + boost * 2.2, boost, col });
  }

  ctx.save();
  ctx.globalCompositeOperation = light ? "source-over" : "lighter";

  // 星座连线（高速运镜时柔和淡出，落位后清晰呈现）
  const lineFade = Math.max(0.2, 1 - speed * 0.65);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const maxDist = 185 + a.boost * 75;
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < maxDist) {
        const k = (1 - d / maxDist) * lineFade * (0.24 + Math.max(a.boost, b.boost) * 0.48) * intensity;
        ctx.strokeStyle = rgba(a.boost > 0.25 || b.boost > 0.25 ? accent : secondary, k);
        ctx.lineWidth = 0.85 + Math.max(a.boost, b.boost) * 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  // 粒子本体（高速时拉出短光轨）
  const ang = Math.atan2(-reactive.vy, -reactive.vx);
  for (const p of pts) {
    const alpha = (0.38 + p.depth * 0.35 + p.boost * 0.5) * intensity;
    if (speed > 0.18 && p.depth > 0.55) {
      const len = speed * 26 * p.depth;
      ctx.strokeStyle = rgba(p.col, alpha);
      ctx.lineWidth = p.r * 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(ang) * len, p.y + Math.sin(ang) * len);
      ctx.stroke();
    } else {
      ctx.fillStyle = rgba(p.col, alpha);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export const SpaceFxLayer: React.FC<FxProps> = ({ effect, accent, camera, reactive, intensity = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);
    const light = isLightTheme(t);
    const pal: Palette = {
      accent: hexRgb(accent),
      // 浅色主题用墨灰/冷色作底线，深色主题用主题冷色或辅色，彻底去掉写死的紫色
      secondary: hexRgb(light ? t.dim : t.cool),
      hot: hexRgb(t.hot),
      light,
    };

    switch (effect) {
      case "threads":
        drawThreads(ctx, frame, pal, camera, reactive, intensity);
        break;
      case "dot-grid":
        drawDotGrid(ctx, frame, pal, camera, reactive, intensity);
        break;
      case "orb":
        drawOrb(ctx, frame, pal, camera, reactive, intensity);
        break;
      case "constellation":
        drawConstellation(ctx, frame, pal, camera, reactive, intensity);
        break;
    }
  }, [effect, accent, frame, camera, reactive, intensity, t]);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <canvas ref={canvasRef} width={W} height={H} style={{ width: W, height: H, display: "block" }} />
    </AbsoluteFill>
  );
};
