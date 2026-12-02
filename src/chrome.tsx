import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { BgEffect, SceneT, Timeline } from "./types";
import type { CameraState } from "./camera";
import type { ReactiveField } from "./reactive";
import { SpaceFxLayer, type CanvasBgEffect } from "./space-fx";
import { SpaceShaderLayer, type ShaderBgEffect } from "./space-shaders";
import { accentIn, glowT, H, useTheme, W } from "./theme";
import { rand } from "./kit";

// ============ 背景 ============

export const Background: React.FC<{
  accent: string;
  intensity?: number;
  camera?: CameraState;
  reactive?: ReactiveField;
  bgEffect?: BgEffect;
}> = ({ accent, intensity = 1, camera, reactive, bgEffect }) => {
  const t = useTheme();
  if (t.background === "space") return <SpaceBg accent={accent} intensity={intensity} camera={camera} reactive={reactive} bgEffect={bgEffect} />;
  if (t.background === "iso") return <IsoPaper camera={camera} />;
  if (t.background === "night") return <NightBg />;
  if (t.background === "ledger") return <LedgerPaper />;
  return t.background === "neon" ? <NeonBg accent={accent} intensity={intensity} /> : <GridPaper camera={camera} />;
};

const wrap = (v: number, size: number) => ((v % size) + size) % size;

const SHADER_EFFECTS = new Set<ShaderBgEffect>(["aurora", "iridescence", "beams"]);

/**
 * 深空背景（React Bits 空间感）：
 * 极光星云 + 可插拔交互背景动效（Canvas 2D 与 WebGL GLSL Shader）+ 3 层视差星场。
 */
const SpaceBg: React.FC<{
  accent: string;
  intensity: number;
  camera?: CameraState;
  reactive?: ReactiveField;
  bgEffect?: BgEffect;
}> = ({ accent, intensity, camera, reactive, bgEffect }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const cx = camera?.x ?? 0;
  const cy = camera?.y ?? 0;
  const cz = camera?.z ?? 0;
  const crx = camera?.rx ?? 0;
  const cry = camera?.ry ?? 0;
  const speed = camera?.speed ?? 0;
  const vx = camera?.vx ?? 0;
  const vy = camera?.vy ?? 0;
  const moveAngle = Math.atan2(-vy, -vx) * (180 / Math.PI);
  const resolvedEffect: Exclude<BgEffect, "auto"> = !bgEffect || bgEffect === "auto" ? "threads" : bgEffect;
  const hasFx = resolvedEffect !== "none" && Boolean(reactive);

  // 极光缓慢流动 + 极轻视差
  const ax1 = 26 + Math.sin(frame / 110) * 8 - wrap(cx * 0.004, 40) + 20;
  const ay1 = 28 + Math.cos(frame / 95) * 6 - wrap(cy * 0.004, 30) + 15;
  const ax2 = 76 + Math.cos(frame / 130) * 9;
  const ay2 = 74 + Math.sin(frame / 105) * 7;

  // 三层视差星场：远(0.10) / 中(0.32) / 近(0.85)
  const layers = [
    { count: 65, factor: 0.10, zFactor: 0.06, sizeMin: 1.2, sizeMax: 2.4, op: 0.55, seed: 10, warp: 0 },
    { count: 42, factor: 0.32, zFactor: 0.18, sizeMin: 1.8, sizeMax: 3.6, op: 0.72, seed: 200, warp: 0.45 },
    { count: 22, factor: 0.85, zFactor: 0.42, sizeMin: 2.4, sizeMax: 4.8, op: 0.9, seed: 500, warp: 1.0 },
  ];

  // 空间网格随摄像机平移和潜入流动
  const gridX = wrap(-cx * 0.25, 110);
  const gridY = wrap(-cy * 0.25 - cz * 0.18 + frame * 0.45, 110);

  return (
    <AbsoluteFill style={{ background: t.bg, overflow: "hidden" }}>
      {/* 深空底色与极光星云 */}
      <AbsoluteFill
        style={{
          background: [
            `radial-gradient(ellipse 1300px 820px at ${ax1}% ${ay1}%, rgba(114, 58, 255, ${0.26 * intensity}), transparent 68%)`,
            `radial-gradient(ellipse 1150px 720px at ${ax2}% ${ay2}%, ${accent}24, transparent 66%)`,
            `radial-gradient(ellipse 900px 600px at 50% 108%, rgba(255, 92, 138, ${0.14 * intensity}), transparent 65%)`,
            `linear-gradient(180deg, ${t.bg} 0%, ${t.bg2} 100%)`,
          ].join(", "),
        }}
      />

      {/* 远处空间参考网格（底部地平 + 轻微随视角倾转；点阵模式下弱化避免叠杂） */}
      <div
        style={{
          position: "absolute",
          left: -700,
          right: -700,
          bottom: -240,
          height: 680,
          transform: `perspective(820px) rotateX(${72 - crx * 0.35}deg) rotateZ(${-cry * 0.15}deg)`,
          transformOrigin: "50% 100%",
          backgroundImage: `linear-gradient(rgba(155, 107, 255, 0.22) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(78, 230, 255, 0.18) 1.5px, transparent 1.5px)`,
          backgroundSize: "110px 110px",
          backgroundPosition: `${gridX}px ${gridY}px`,
          maskImage: "linear-gradient(to top, black 8%, transparent 82%)",
          WebkitMaskImage: "linear-gradient(to top, black 8%, transparent 82%)",
          opacity: (resolvedEffect === "dot-grid" ? 0.14 : 0.36 + speed * 0.2) * intensity,
        }}
      />

      {/* React Bits 交互空间动效层（随镜头速度 + 旁白卡点脉冲实时响应） */}
      {hasFx &&
        reactive &&
        (SHADER_EFFECTS.has(resolvedEffect as ShaderBgEffect) ? (
          <SpaceShaderLayer effect={resolvedEffect as ShaderBgEffect} accent={accent} camera={camera} reactive={reactive} intensity={intensity} />
        ) : (
          <SpaceFxLayer effect={resolvedEffect as CanvasBgEffect} accent={accent} camera={camera} reactive={reactive} intensity={intensity} />
        ))}

      {/* 三层视差星点与穿梭光丝 */}
      {layers.map((L, li) =>
        Array.from({ length: L.count }, (_, i) => {
          const s = L.seed + i;
          const baseX = rand(s + 1) * W;
          const baseY = rand(s + 101) * H;
          // 沿 Z 推进时，粒子从画面中心微微向外辐射（太空穿梭感）
          const dirX = (baseX - W / 2) / (W / 2);
          const dirY = (baseY - H / 2) / (H / 2);
          const zPush = -cz * L.zFactor;
          const px = wrap(baseX - cx * L.factor - cry * 18 * L.factor + dirX * zPush * 0.5 + frame * 0.12 * (li + 1), W);
          const py = wrap(baseY - cy * L.factor + crx * 16 * L.factor + dirY * zPush * 0.5, H);
          const size = L.sizeMin + rand(s + 301) * (L.sizeMax - L.sizeMin);
          const twinkle = 0.45 + 0.55 * Math.sin(frame / (22 + (i % 15)) + i * 1.9);
          const col = i % 7 === 0 ? t.hot : i % 3 === 0 ? accent : "#DCD6FF";
          const stretch = 1 + speed * L.warp * 11;
          const isStreaking = stretch > 1.35;
          return (
            <div
              key={`${li}-${i}`}
              style={{
                position: "absolute",
                left: px,
                top: py,
                width: isStreaking ? size * stretch : size,
                height: size,
                borderRadius: size,
                background: col,
                opacity: twinkle * L.op * (0.35 + rand(s + 401) * 0.65) * intensity,
                transform: isStreaking ? `rotate(${moveAngle}deg)` : undefined,
                boxShadow: li >= 1 ? `0 0 ${size * 3.5}px ${col}` : undefined,
              }}
            />
          );
        }),
      )}

      {/* 极淡胶片颗粒 + 四周暗角聚焦 */}
      <Grain amount={t.grain} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 48%, transparent 52%, rgba(3,1,8,0.82) 100%)" }} />
    </AbsoluteFill>
  );
};

/** 账簿纸：米黄纸面 + 浅青横格线 + 左侧双红页边线 + 右侧淡淡的金额栏竖线。 */
const LedgerPaper: React.FC = () => {
  const t = useTheme();
  return (
    <AbsoluteFill style={{ background: t.bg, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 1400px 900px at 45% 38%, rgba(255,253,244,0.6), transparent 72%)` }} />
      <AbsoluteFill style={{ backgroundImage: `repeating-linear-gradient(180deg, transparent 0 43px, rgba(46,107,87,0.16) 43px 44px)`, backgroundPosition: "0 18px" }} />
      <div style={{ position: "absolute", left: 60, top: 0, bottom: 0, width: 2, background: "rgba(198,46,34,0.32)" }} />
      <div style={{ position: "absolute", left: 66, top: 0, bottom: 0, width: 1, background: "rgba(198,46,34,0.32)" }} />
      {[W - 260, W - 180, W - 100].map((x) => (
        <div key={x} style={{ position: "absolute", left: x, top: 0, bottom: 0, width: 1, background: "rgba(46,107,87,0.07)" }} />
      ))}
      <Grain amount={t.grain} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(70,55,25,0.16) 100%)" }} />
    </AbsoluteFill>
  );
};

/** 深夜：近黑底 + 画面中央一团很淡的屏幕暖光 + 细颗粒。 */
const NightBg: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const breathe = 0.85 + 0.15 * Math.sin(frame / 70);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${t.bg} 0%, ${t.bg2} 100%)`, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 1200px 760px at 50% 46%, rgba(255,240,220,${0.05 * breathe}), transparent 70%)` }} />
      <Grain amount={t.grain} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};

/** 等轴测网格纸：30° / 150° 两组斜线 + 竖线，暖灰纸面，四周略压暗。 */
const IsoPaper: React.FC<{ camera?: CameraState }> = ({ camera }) => {
  const t = useTheme();
  const step = 48; // 斜线间距
  const ox = camera ? wrap(-camera.x * 0.35, step * 2) : 0;
  const oy = camera ? wrap(-camera.y * 0.35, step * 2) : 0;
  const line = (deg: number, o: number) => `repeating-linear-gradient(${deg}deg, rgba(31,38,51,${o}) 0 1px, transparent 1px ${step}px)`;
  return (
    <AbsoluteFill style={{ background: t.bg, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 1400px 900px at 45% 40%, rgba(255,255,255,0.45), transparent 72%)` }} />
      <AbsoluteFill
        style={{
          backgroundImage: [line(60, 0.055), line(120, 0.055), `repeating-linear-gradient(90deg, rgba(31,38,51,0.035) 0 1px, transparent 1px ${step * 1.1547}px)`].join(","),
          backgroundPosition: `${ox}px ${oy}px`,
        }}
      />
      <Grain amount={t.grain} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(60,50,30,${t.id === "yingzao" ? 0.2 : 0.12}) 100%)` }} />
    </AbsoluteFill>
  );
};

/** 网格纸：细网格 + 粗网格 + 纸张颗粒 + 晒图不均匀的明暗。 */
const GridPaper: React.FC<{ camera?: CameraState }> = ({ camera }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 90) * 30;
  const gx = camera ? wrap(-camera.x * 0.4, 120) : 0;
  const gy = camera ? wrap(-camera.y * 0.4, 120) : 0;
  return (
    <AbsoluteFill style={{ background: t.bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 1300px 900px at ${38 + drift / 30}% 30%, ${t.bg2}, transparent 70%), radial-gradient(ellipse 900px 700px at 85% 90%, rgba(0,0,0,0.22), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${t.faint} 1px, transparent 1px), linear-gradient(90deg, ${t.faint} 1px, transparent 1px)`,
          backgroundSize: "24px 24px",
          backgroundPosition: `${gx}px ${gy}px`,
          opacity: 0.45,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${t.faint} 1.5px, transparent 1.5px), linear-gradient(90deg, ${t.faint} 1.5px, transparent 1.5px)`,
          backgroundSize: "120px 120px",
          backgroundPosition: `${gx - 1}px ${gy - 1}px`,
        }}
      />
      <Grain amount={t.grain} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 60%, rgba(0,0,0,0.28) 100%)" }} />
    </AbsoluteFill>
  );
};

/** 纸张颗粒：SVG 噪声，叠加混合。 */
export const Grain: React.FC<{ amount: number; seed?: number }> = ({ amount, seed = 3 }) => {
  if (amount <= 0) return null;
  return (
    <AbsoluteFill style={{ mixBlendMode: "overlay", opacity: amount * 0.5 }}>
      <svg width={W} height={H}>
        <filter id={`grain${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

const NeonBg: React.FC<{ accent: string; intensity: number }> = ({ accent, intensity }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const particles = Array.from({ length: 90 }, (_, i) => {
    const x = rand(i + 1) * W;
    const speed = 0.25 + rand(i + 101) * 0.9;
    const y = (((rand(i + 201) * H - frame * speed) % H) + H) % H;
    const size = 1.5 + rand(i + 301) * 3.5;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(frame / 25 + i));
    return { x, y, size, o: tw * (0.25 + rand(i + 401) * 0.6) * intensity };
  });
  const gridShift = (frame * 1.2) % 80;
  return (
    <AbsoluteFill style={{ background: t.bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 1100px 700px at 50% 42%, ${accent}26, transparent 70%), radial-gradient(ellipse 1600px 600px at 50% 115%, ${t.accents.violet}22, transparent 70%), linear-gradient(180deg, ${t.bg} 0%, ${t.bg2} 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -600,
          right: -600,
          bottom: -200,
          height: 600,
          transform: "perspective(700px) rotateX(70deg)",
          transformOrigin: "50% 100%",
          backgroundImage: `linear-gradient(${accent}33 2px, transparent 2px), linear-gradient(90deg, ${accent}33 2px, transparent 2px)`,
          backgroundSize: "80px 80px",
          backgroundPosition: `0 ${gridShift}px`,
          maskImage: "linear-gradient(to top, black 10%, transparent 85%)",
          WebkitMaskImage: "linear-gradient(to top, black 10%, transparent 85%)",
          opacity: 0.5 * intensity,
        }}
      />
      {particles.map((p, i) => (
        <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: p.size, height: p.size, borderRadius: p.size, background: i % 5 === 0 ? t.hot : accent, opacity: p.o, boxShadow: `0 0 ${p.size * 4}px ${accent}` }} />
      ))}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 55%, #000000cc 100%)" }} />
    </AbsoluteFill>
  );
};

// ============ 外框 ============

type FrameProps = { timeline: Timeline; scene: SceneT | undefined; index: number; camera?: CameraState };

export const Frame: React.FC<FrameProps> = (props) => {
  const t = useTheme();
  if (t.chrome === "hud") return <HudFrame {...props} />;
  if (t.chrome === "iso") return <IsoFrame {...props} />;
  if (t.chrome === "status") return <StatusBar {...props} />;
  if (t.chrome === "ledger") return <LedgerFrame {...props} />;
  return t.chrome === "drawing" ? <DrawingFrame {...props} /> : <TopBar {...props} />;
};

/** 空间 HUD 外框（深空主题）：左上系列与章节胶囊，右上实时 3D 摄像机坐标，下方细发光进度条。 */
const HudFrame: React.FC<FrameProps> = ({ timeline, scene, index, camera }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const progress = Math.min(1, frame / Math.max(1, timeline.durationInFrames));
  const accent = accentIn(t, scene?.accent);
  const total = timeline.scenes.length;
  const cx = Math.round((camera?.x ?? 0) / 10);
  const cy = Math.round((camera?.y ?? 0) / 10);
  const cz = Math.round((camera?.z ?? 0) / 10);
  return (
    <div style={{ position: "absolute", top: 40, left: 76, right: 76, pointerEvents: "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: t.font.body }}>
          <span style={{ fontSize: 20, color: t.dim, letterSpacing: 3 }}>{timeline.series ?? "VIBE 知识"}</span>
          <span style={{ width: 6, height: 6, borderRadius: 6, background: accent, boxShadow: glowT(t, accent, 0.7) }} />
          <span style={{ fontSize: 24, fontWeight: 700, color: t.ink, letterSpacing: 1 }}>{scene?.chapter ?? timeline.title}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, fontFamily: t.font.label, fontSize: 18, color: t.dim, letterSpacing: 1 }}>
          <span>
            POS <span style={{ color: t.ink }}>{cx}</span> / <span style={{ color: t.ink }}>{cy}</span> / <span style={{ color: accent }}>{cz}</span>
          </span>
          <span style={{ color: t.ink, fontWeight: 600 }}>
            {String(index + 1).padStart(2, "0")}
            <span style={{ color: t.dim }}> / {String(total).padStart(2, "0")}</span>
          </span>
        </div>
      </div>
      <div style={{ marginTop: 14, height: 3, borderRadius: 2, background: "rgba(180,165,255,0.14)", overflow: "hidden" }}>
        <div
          style={{
            width: `${progress * 100}%`,
            height: "100%",
            borderRadius: 2,
            background: `linear-gradient(90deg, ${t.accents.violet}, ${accent})`,
            boxShadow: glowT(t, accent, 0.6),
          }}
        />
      </div>
    </div>
  );
};

/** 账页外框：左上系列名 + 章节，右上「第 n 页」，下面一道会计用的双横线，上面那条随进度变实。 */
const LedgerFrame: React.FC<FrameProps> = ({ timeline, scene, index }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const progress = Math.min(1, frame / timeline.durationInFrames);
  const total = timeline.scenes.length;
  const x0 = 90, x1 = W - 90;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 46, left: 90, display: "flex", alignItems: "baseline", gap: 20, fontFamily: t.font.body, color: t.ink }}>
        <span style={{ fontSize: 22, color: t.dim, letterSpacing: 2 }}>{timeline.series ?? "VIBE 知识"}</span>
        <span style={{ width: 1, height: 20, background: t.ink, opacity: 0.25, alignSelf: "center" }} />
        <span style={{ fontSize: 26, fontWeight: 700 }}>{scene?.chapter ?? ""}</span>
      </div>
      <div style={{ position: "absolute", top: 42, right: 90, display: "flex", alignItems: "baseline", gap: 10, fontFamily: t.font.body, color: t.ink }}>
        <span style={{ fontSize: 22, color: t.dim }}>第</span>
        <span style={{ fontFamily: t.font.num, fontSize: 34, fontWeight: 600 }}>{String(index + 1).padStart(2, "0")}</span>
        <span style={{ fontSize: 22, color: t.dim }}>页 / 共 {total} 页</span>
      </div>
      <svg width={W} height={110} style={{ position: "absolute", top: 0, left: 0 }}>
        <line x1={x0} x2={x1} y1={94} y2={94} stroke={t.ink} strokeOpacity={0.15} strokeWidth={2} />
        <line x1={x0} x2={x0 + (x1 - x0) * progress} y1={94} y2={94} stroke={t.ink} strokeOpacity={0.75} strokeWidth={2} />
        <line x1={x0} x2={x1} y1={99} y2={99} stroke={t.ink} strokeOpacity={0.15} strokeWidth={1} />
      </svg>
    </AbsoluteFill>
  );
};

/** 等轴测外框：左上系列名 + 章节，右上一排等轴小方块表示进度（每个画面一块）。 */
const IsoFrame: React.FC<FrameProps> = ({ timeline, scene, index }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const total = timeline.scenes.length;
  const cur = timeline.scenes[index];
  const within = cur ? Math.min(1, Math.max(0, (frame - cur.from) / cur.dur)) : 0;
  const s = 11; // 方块半宽
  const cube = (x: number, y: number, h: number, fill: number, key: number) => {
    const c = 0.866 * s;
    const top = `M ${x} ${y - h} l ${c} ${-s / 2} l ${c} ${s / 2} l ${-c} ${s / 2} z`;
    const left = `M ${x} ${y - h} l ${c} ${s / 2} v ${h} l ${-c} ${-s / 2} z`;
    const right = `M ${x + 2 * c} ${y - h} l ${-c} ${s / 2} v ${h} l ${c} ${-s / 2} z`;
    const on = fill >= 1, part = fill > 0 && fill < 1;
    return (
      <g key={key}>
        <path d={left} fill={on || part ? "#BFC5C3" : "none"} stroke={t.ink} strokeOpacity={0.35} strokeWidth={1} />
        <path d={right} fill={on || part ? "#9AA3A1" : "none"} stroke={t.ink} strokeOpacity={0.35} strokeWidth={1} />
        <path d={top} fill={part ? t.hot : on ? "#E3E6E4" : "none"} stroke={t.ink} strokeOpacity={0.35} strokeWidth={1} />
      </g>
    );
  };
  const gap = 2 * 0.866 * s + 3;
  const x0 = W - 90 - total * gap;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 52, left: 90, display: "flex", alignItems: "baseline", gap: 22, fontFamily: t.font.body, color: t.ink }}>
        <span style={{ fontSize: 22, color: t.dim, letterSpacing: 2 }}>{timeline.series ?? "VIBE 知识"}</span>
        <span style={{ width: 1, height: 22, background: t.ink, opacity: 0.25, alignSelf: "center" }} />
        <span style={{ fontSize: 26, fontWeight: 700 }}>{scene?.chapter ?? ""}</span>
      </div>
      <svg width={W} height={140} style={{ position: "absolute", top: 0, left: 0 }}>
        {timeline.scenes.map((_, i) => cube(x0 + i * gap, 78, i === index ? 6 + 8 * within : i < index ? 6 : 4, i < index ? 1 : i === index ? 0.5 : 0, i))}
      </svg>
    </AbsoluteFill>
  );
};

/** 手机状态栏：左边系列名和章节，右边一节随片子进度耗尽的电池（低于 20% 变红）。 */
const StatusBar: React.FC<FrameProps> = ({ timeline, scene }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const left = Math.max(0, 1 - frame / timeline.durationInFrames);
  const low = left < 0.2;
  const col = low ? t.hot : t.ink;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 50, left: 90, display: "flex", alignItems: "baseline", gap: 20, fontFamily: t.font.body, color: t.ink }}>
        <span style={{ fontSize: 22, color: t.dim, letterSpacing: 2 }}>{timeline.series ?? "VIBE 知识"}</span>
        <span style={{ width: 1, height: 20, background: t.ink, opacity: 0.25, alignSelf: "center" }} />
        <span style={{ fontSize: 26, fontWeight: 700 }}>{scene?.chapter ?? ""}</span>
      </div>
      <div style={{ position: "absolute", top: 50, right: 90, display: "flex", alignItems: "center", gap: 12, fontFamily: t.font.num, color: col }}>
        <span style={{ fontSize: 24, fontWeight: 600 }}>{Math.round(left * 100)}%</span>
        <div style={{ position: "relative", width: 52, height: 24, border: `2px solid ${col}`, borderRadius: 6, opacity: 0.9 }}>
          <div style={{ position: "absolute", left: 2, top: 2, bottom: 2, width: `${left * 44}px`, background: col, borderRadius: 2 }} />
          <div style={{ position: "absolute", right: -7, top: 6, width: 4, height: 8, background: col, borderRadius: 2 }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 出处：画面右下角一行小字。 */
export const SourceNote: React.FC<{ scene: SceneT | undefined }> = ({ scene }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  if (!scene?.source) return null;
  const o = interpolate(frame - scene.from, [8, 20, scene.dur - 8, scene.dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", right: 90, bottom: 30, opacity: o * 0.85, fontFamily: t.font.body, fontSize: 20, color: t.dim, letterSpacing: 1 }}>
      资料：{scene.source}
    </div>
  );
};

/** 工程图框：双线边框 + 顶边刻度尺（进度）+ 右上角标题栏。 */
const DrawingFrame: React.FC<FrameProps> = ({ timeline, scene, index }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const progress = frame / timeline.durationInFrames;
  const accent = accentIn(t, scene?.accent);
  const M = 34;
  const rulerX0 = M + 260, rulerX1 = W - M - 560, rulerY = M + 46;
  const ticks = 60;
  const total = timeline.scenes.length;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} fill="none" stroke={t.ink} strokeOpacity={0.55} strokeWidth={2} />
        <rect x={M + 8} y={M + 8} width={W - 2 * M - 16} height={H - 2 * M - 16} fill="none" stroke={t.ink} strokeOpacity={0.25} strokeWidth={1} />
        {[[M, M], [W - M, M], [M, H - M], [W - M, H - M]].map(([x, y], i) => (
          <g key={i} stroke={t.ink} strokeOpacity={0.6} strokeWidth={1.5}>
            <line x1={x - 14} y1={y} x2={x + 14} y2={y} />
            <line x1={x} y1={y - 14} x2={x} y2={y + 14} />
          </g>
        ))}
        <line x1={rulerX0} y1={rulerY} x2={rulerX1} y2={rulerY} stroke={t.ink} strokeOpacity={0.35} strokeWidth={1.5} />
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const x = rulerX0 + ((rulerX1 - rulerX0) * i) / ticks;
          const major = i % 10 === 0;
          const passed = i / ticks <= progress;
          return <line key={i} x1={x} x2={x} y1={rulerY} y2={rulerY - (major ? 16 : 8)} stroke={passed ? t.ink : t.dim} strokeOpacity={passed ? 0.9 : 0.35} strokeWidth={major ? 2 : 1.2} />;
        })}
        <path d={`M ${rulerX0 + (rulerX1 - rulerX0) * progress} ${rulerY + 4} l -9 14 h 18 z`} fill={accent} />
        <g transform={`translate(${W - M - 520} ${M + 8})`} stroke={t.ink} strokeOpacity={0.45} strokeWidth={1.5} fill="none">
          <rect width={512} height={64} />
          <line x1={330} y1={0} x2={330} y2={64} />
          <line x1={420} y1={0} x2={420} y2={64} />
        </g>
      </svg>
      <div style={{ position: "absolute", top: M + 8, right: M + 8, width: 512, height: 64, display: "flex", alignItems: "center", fontFamily: t.font.body, color: t.ink }}>
        <div style={{ width: 330, padding: "0 20px", fontSize: 24, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{scene?.chapter ?? timeline.title}</div>
        <div style={{ width: 90, textAlign: "center", fontSize: 18, color: t.dim }}>图号</div>
        <div style={{ width: 92, textAlign: "center", fontFamily: t.font.num, fontWeight: 600, fontSize: 30, letterSpacing: 1 }}>
          {String(index + 1).padStart(2, "0")}
          <span style={{ color: t.dim, fontSize: 20 }}>/{String(total).padStart(2, "0")}</span>
        </div>
      </div>
      <div style={{ position: "absolute", top: M + 26, left: M + 26, fontFamily: t.font.body, fontSize: 22, color: t.dim, letterSpacing: 2 }}>{timeline.series ?? "VIBE 知识"}</div>
    </AbsoluteFill>
  );
};

/** 霓虹主题：顶部进度条。 */
const TopBar: React.FC<FrameProps> = ({ timeline, scene }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const progress = frame / timeline.durationInFrames;
  const accent = accentIn(t, scene?.accent);
  return (
    <div style={{ position: "absolute", top: 44, left: 80, right: 80 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: t.font.body, fontSize: 22, letterSpacing: 4 }}>
        <span style={{ color: t.dim }}>{timeline.series ?? "VIBE 知识"}</span>
        <span style={{ color: accent, textShadow: glowT(t, accent, 0.4) }}>{scene?.chapter ?? ""}</span>
      </div>
      <div style={{ marginTop: 14, height: 4, borderRadius: 2, background: t.faint }}>
        <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 2, background: `linear-gradient(90deg, ${t.accents.violet}, ${accent})`, boxShadow: glowT(t, accent, 0.4) }} />
      </div>
    </div>
  );
};

// ============ 字幕 ============

export const Subtitles: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  let current: { text: string; start: number } | null = null;
  for (const s of timeline.scenes) {
    if (frame < s.from || frame >= s.from + s.dur) continue;
    for (const c of s.cues) {
      for (const l of c.lines) {
        const start = s.from + c.from + l.from;
        if (frame >= start && frame < start + l.dur) current = { text: l.text, start };
      }
    }
  }
  if (!current) return null;
  const o = interpolate(frame - current.start, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 120, right: 120, top: 925, display: "flex", justifyContent: "center" }}>
      <div style={{ opacity: o, transform: `translateY(${(1 - o) * 8}px)`, fontFamily: t.font.body, fontWeight: t.subtitle.weight, fontSize: 48, lineHeight: 1.35, color: t.subtitle.color, textAlign: "center", textShadow: t.subtitle.shadow, letterSpacing: 2 }}>
        {current.text}
      </div>
    </div>
  );
};
