import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { Appear, Rich, prog, useBeat, type Beat } from "../../kit";
import { useTheme, type Theme } from "../../theme";
import type { Timeline } from "../../types";
import { Ball, Block, C30, Ground, line, poly, proj, screenShift, shade, type P2, type V3, type Warp } from "../../iso";
import { sample, solveTmd } from "./tmd";

const AREA_H = 765;
const FH = 4.43; // 平均层高（米）：屋顶 448 m / 101 层
const TOP = 508; // 含塔尖
const GLASS = "#9DBDB6"; // 幕墙青绿
const STEEL = "#C9CDD0";

// ============ 台北 101 的等轴示意模型 ============
// 比例是示意：基座棱台 + 8 节「竹节」（每节 8 层、上宽下窄）+ 顶部 + 塔尖。

type Seg = { z0: number; z1: number; b0: number; b1?: number; floors?: number; color?: string };
const SEGS: Seg[] = [
  { z0: 0, z1: 25 * FH, b0: 30, b1: 23, floors: 6 },
  { z0: 25 * FH, z1: 26 * FH, b0: 24.5, color: "#7F9C97" },
  ...Array.from({ length: 8 }, (_, k) => ({ z0: (26 + 8 * k) * FH, z1: (34 + 8 * k) * FH, b0: 19, b1: 24.5, floors: 4 })),
  { z0: 90 * FH, z1: 92 * FH, b0: 20, color: "#7F9C97" },
  { z0: 92 * FH, z1: 96 * FH, b0: 15, floors: 2 },
  { z0: 96 * FH, z1: 101 * FH, b0: 10.5 },
];

/** 楼在高度 z 处的左右位移（像素）：一阶振型近似 (z/H)^1.6。 */
const swayAt = (topPx: number) => (z: number) => topPx * Math.pow(Math.max(0, z) / TOP, 1.6);

type TowerDrawProps = {
  s: number;
  o: P2;
  /** 塔顶位移（像素） */
  top?: number;
  /** 窗口里的球相对楼的位移（像素） */
  ball?: number;
  /** 剖开 86~90 层的窗口：0 不剖，1 完全打开 */
  cut?: number;
  /** 球周围的高亮圈 */
  glow?: number;
  podium?: boolean;
  ground?: boolean;
  id: string;
  color?: string;
};

/** 楼在 z 处 +y 面的半宽（只在第 8 节里用） */
const hyAt = (z: number) => {
  const s = SEGS[9];
  const f = (z - s.z0) / (s.z1 - s.z0);
  return s.b0 + ((s.b1 ?? s.b0) - s.b0) * f;
};

export const ballPos = (s: number, o: P2, top = 0, ball = 0): P2 => {
  const z = 88 * FH;
  const u = swayAt(top)(z);
  return proj(screenShift([0, hyAt(z) - 4, z], (u + ball) / s), s, o);
};

const TowerDraw: React.FC<TowerDrawProps> = ({ s, o, top = 0, ball = 0, cut = 0, glow = 0, podium = true, ground = true, id, color = GLASS }) => {
  const t = useTheme();
  const sw = swayAt(top);
  const warp: Warp = (p) => screenShift(p, sw(p[2]) / s);
  const P = (p: V3) => proj(warp(p), s, o);
  // 剖切窗口（在第 8 节的 +y 面上，86.4~89.6 层）
  const za = 86.4 * FH, zb = 89.6 * FH;
  const win = [P([-13, hyAt(za), za]), P([13, hyAt(za), za]), P([13, hyAt(zb), zb]), P([-13, hyAt(zb), zb])];
  const [bx, by] = ballPos(s, o, top, ball);
  const spire0 = P([0, 0, 101 * FH]);
  const spire1 = P([0, 0, TOP]);
  return (
    <g>
      {ground && <Ground s={s} o={o} half={70} step={10} color={t.ink} opacity={0.12} />}
      {podium && <Block c={[-4, -62]} z0={0} z1={26} b0={[44, 24]} color={STEEL} s={s} o={o} floors={5} strokeWidth={1.2} />}
      {SEGS.map((g, i) => (
        <Block key={i} c={[0, 0]} z0={g.z0} z1={g.z1} b0={[g.b0, g.b0]} b1={[g.b1 ?? g.b0, g.b1 ?? g.b0]} color={g.color ?? color} s={s} o={o} warp={warp} floors={g.floors ?? 0} strokeWidth={1.3} />
      ))}
      <path d={line([spire0, spire1])} stroke={t.ink} strokeWidth={Math.max(2, 3.2 * s)} strokeLinecap="round" />
      {cut > 0 && (
        <g opacity={cut}>
          <path d={poly(win)} fill="#2A313B" stroke={t.ink} strokeWidth={1.4} />
          <Ball cx={bx} cy={by} r={Math.max(3, 2.75 * s)} id={id} glow={0} />
        </g>
      )}
      {glow > 0 && (
        <g opacity={glow}>
          <circle cx={bx} cy={by} r={24 + 10 * (1 - glow)} fill="none" stroke={t.hot} strokeWidth={3} />
          <circle cx={bx} cy={by} r={40 + 10 * (1 - glow)} fill="none" stroke={t.hot} strokeWidth={1.5} strokeOpacity={0.5} />
        </g>
      )}
    </g>
  );
};

/** 风：从左往右的流线。 */
const Wind: React.FC<{ x0: number; x1: number; y0: number; y1: number; k: number; n?: number; seed?: number }> = ({ x0, x1, y0, y1, k, n = 9, seed = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  if (k <= 0.01) return null;
  return (
    <g opacity={k}>
      {Array.from({ length: n }, (_, i) => {
        const y = y0 + ((y1 - y0) * (i + 0.5)) / n;
        const speed = 9 + ((i * 7 + seed) % 5) * 2;
        const len = 120 + ((i * 13 + seed) % 4) * 40;
        const span = x1 - x0 + len;
        const x = x0 - len + ((frame * speed + i * 211 + seed * 97) % span);
        const wob = Math.sin((frame + i * 20) / 9) * 4;
        return <path key={i} d={`M ${x} ${y + wob} q ${len / 2} ${-8} ${len} 0`} stroke={t.cool} strokeWidth={2.4} strokeLinecap="round" fill="none" strokeOpacity={0.75} />;
      })}
    </g>
  );
};

/** 侧边说明块：小标签 + 一两行字。 */
const Side: React.FC<{ kicker?: string; text?: string; at?: Beat; x: number; y: number; w: number; size?: number }> = ({ kicker, text, at = 0, x, y, w, size = 52 }) => {
  const t = useTheme();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w }}>
      <Appear at={at}>
        {kicker && <div style={{ fontFamily: t.font.body, fontSize: 28, color: t.dim, marginBottom: 18, letterSpacing: 2 }}>{kicker}</div>}
        {text && (
          <div style={{ fontFamily: t.font.display, fontWeight: 700, fontSize: size, lineHeight: 1.35, color: t.ink, textWrap: "balance" }}>
            <Rich text={text} color={t.hot} />
          </div>
        )}
      </Appear>
    </div>
  );
};

/** 引线标注：从点 p 拉到文字。 */
const Callout: React.FC<{ p: P2; to: P2; text: string; k: number; hot?: boolean; align?: "left" | "right"; size?: number }> = ({ p, to, text, k, hot, align = "left", size = 32 }) => {
  const t = useTheme();
  const col = hot ? t.hot : t.ink;
  const mid: P2 = [to[0], to[1]];
  return (
    <g opacity={k}>
      <circle cx={p[0]} cy={p[1]} r={4.5} fill={col} />
      <path d={line([p, [p[0] + (mid[0] - p[0]) * Math.min(1, k * 1.4), p[1] + (mid[1] - p[1]) * Math.min(1, k * 1.4)]])} stroke={col} strokeWidth={1.8} fill="none" />
      <text
        x={to[0] + (align === "left" ? 14 : -14)}
        y={to[1] + size * 0.35}
        textAnchor={align === "left" ? "start" : "end"}
        fontFamily={t.font.body}
        fontWeight={700}
        fontSize={size}
        fill={col}
        stroke={t.bg}
        strokeWidth={6}
        paintOrder="stroke"
      >
        {text}
      </text>
    </g>
  );
};

// ============ 1. 大楼主镜头 ============

type TowerHeroProps = {
  layout?: "center" | "left";
  /** 塔顶晃动幅度（像素，示意放大） */
  sway?: number;
  /** 屏幕上来回一趟的秒数 */
  period?: number;
  swayAt?: Beat;
  windAt?: Beat;
  cutAt?: Beat;
  zoomAt?: Beat;
  heightAt?: Beat;
  labels?: { text: string; floor: number; at?: Beat; hot?: boolean }[];
  kicker?: string;
  caption?: string;
  captionAt?: Beat;
  /** 在说明区画一条晃动曲线，并标出一个周期 */
  trace?: Beat;
  traceLabel?: string;
};

export const TowerHero: React.FC<TowerHeroProps> = (p) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const left = p.layout === "left";
  const s = 1.3;
  const o: P2 = [left ? 520 : 960, 715];
  const period = p.period ?? 2.2;
  const swayK = p.swayAt !== undefined ? prog(frame, beat(p.swayAt), 30) : p.sway ? 1 : 0;
  const top = (p.sway ?? 0) * swayK * Math.sin((2 * Math.PI * frame) / (period * fps));
  const cut = p.cutAt !== undefined ? prog(frame, beat(p.cutAt), 16) : 0;
  const glowK = p.cutAt !== undefined ? prog(frame, beat(p.cutAt) + 6, 16) : 0;
  const zoom = p.zoomAt !== undefined ? interpolate(frame, [beat(p.zoomAt), beat(p.zoomAt) + 42], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.6, 0, 0.2, 1) }) : 0;
  const ballRel = cut > 0 ? -top * 0.35 : 0;
  const [bx, by] = ballPos(s, o, top, ballRel);
  const Z = 1 + zoom * 8;
  const tx = zoom * (960 - bx * Z);
  const ty = zoom * (AREA_H / 2 - by * Z);
  const wind = p.windAt !== undefined ? prog(frame, beat(p.windAt), 20) : 0;
  const hK = p.heightAt !== undefined ? prog(frame, beat(p.heightAt), 24) : 0;
  const traceK = p.trace !== undefined ? prog(frame, beat(p.trace), 20) : 0;
  const edge = (z: number): P2 => {
    const seg = SEGS.find((g) => z >= g.z0 && z <= g.z1) ?? SEGS[SEGS.length - 1];
    const f = (z - seg.z0) / Math.max(1e-6, seg.z1 - seg.z0);
    const hb = seg.b0 + ((seg.b1 ?? seg.b0) - seg.b0) * f;
    return proj(screenShift([hb, -hb, z], swayAt(top)(z) / s), s, o);
  };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <g transform={`translate(${tx} ${ty}) scale(${Z})`}>
          <g style={{ vectorEffect: "non-scaling-stroke" }}>
            <TowerDraw s={s} o={o} top={top} ball={ballRel} cut={Math.max(cut, zoom)} glow={glowK * (1 - zoom)} id="hero" />
          </g>
          <Wind x0={o[0] - 520} x1={o[0] - 60} y0={60} y1={560} k={wind * (1 - zoom)} />
        </g>
        {hK > 0 && zoom < 0.05 && (
          <g opacity={hK}>
            {(() => {
              const a = edge(0), b = edge(TOP);
              const x = Math.max(a[0], b[0]) + 70;
              const y0 = a[1] - 0, y1 = proj([0, 0, TOP], s, o)[1];
              const yy = y0 + (y1 - y0) * hK;
              return (
                <g stroke={t.ink} strokeWidth={1.6}>
                  <line x1={x - 12} x2={x + 12} y1={y0} y2={y0} />
                  <line x1={x} x2={x} y1={y0} y2={yy} />
                  {hK >= 1 && <line x1={x - 12} x2={x + 12} y1={y1} y2={y1} />}
                  <text x={x + 22} y={(y0 + y1) / 2} fontFamily={t.font.num} fontWeight={800} fontSize={44} fill={t.ink} stroke="none">
                    508 m
                  </text>
                </g>
              );
            })()}
          </g>
        )}
        {zoom < 0.05 &&
          (p.labels ?? []).map((l, i) => {
            const k = prog(frame, beat(l.at ?? i), 16);
            const a = edge(l.floor * FH);
            const to: P2 = [left ? 860 : a[0] + 170, a[1]];
            return <Callout key={i} p={a} to={to} text={l.text} k={k} hot={l.hot} />;
          })}
        {traceK > 0 && <SwayTrace x={1080} y={430} w={700} h={200} k={traceK} period={period} sway={p.sway ?? 0} label={p.traceLabel} />}
      </svg>
      {(p.caption || p.kicker) && <Side kicker={p.kicker} text={p.caption} at={p.captionAt ?? 0} x={left ? 1080 : 1260} y={left ? 120 : 160} w={left ? 720 : 560} />}
    </AbsoluteFill>
  );
};

/** 晃动曲线：随时间滚动，标出一个周期。 */
const SwayTrace: React.FC<{ x: number; y: number; w: number; h: number; k: number; period: number; sway: number; label?: string }> = ({ x, y, w, h, k, period, label }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const secs = 2.2 * period; // 显示两个多周期
  const pts: P2[] = [];
  for (let i = 0; i <= 160; i++) {
    const u = i / 160;
    const tt = frame / fps - secs * (1 - u);
    pts.push([x + w * u * k, y + h / 2 - (h / 2 - 10) * Math.sin((2 * Math.PI * tt) / period)]);
  }
  // 周期括号：取最近一个波峰
  const nowT = frame / fps;
  const lastPeak = Math.floor((nowT - period / 4) / period) * period + period / 4;
  const xa = x + w * (1 - (nowT - lastPeak + period) / secs);
  const xb = xa + (w * period) / secs;
  return (
    <g>
      <line x1={x} x2={x + w} y1={y + h / 2} y2={y + h / 2} stroke={t.ink} strokeOpacity={0.25} strokeWidth={1} />
      <path d={line(pts)} stroke={t.cool} strokeWidth={4} fill="none" strokeLinecap="round" />
      {k >= 1 && xa > x && (
        <g stroke={t.ink} strokeWidth={1.6}>
          <line x1={xa} x2={xa} y1={y - 6} y2={y + 14} />
          <line x1={xb} x2={xb} y1={y - 6} y2={y + 14} />
          <line x1={xa} x2={xb} y1={y + 4} y2={y + 4} />
          <text x={(xa + xb) / 2} y={y - 16} textAnchor="middle" fontFamily={t.font.body} fontWeight={700} fontSize={32} fill={t.ink} stroke="none">
            {label ?? "一个来回"}
          </text>
        </g>
      )}
    </g>
  );
};

// ============ 3. 钢尺类比 ============

export const RulerAnalogy: React.FC<{ caption?: string; captionAt?: Beat; towerAt?: Beat }> = ({ caption, captionAt = 1, towerAt = 0.5 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const ph = Math.sin((2 * Math.PI * frame) / (1.6 * fps));
  // 钢尺：插在底座上，高 300 单位，s = 1
  const s1 = 1.9, o1: P2 = [600, 640];
  const rulerH = 150;
  const bend1 = (z: number) => 70 * ph * Math.pow(Math.max(0, z - 30) / rulerH, 1.8);
  const warp1: Warp = (p) => screenShift(p, bend1(p[2]) / s1);
  const towerK = prog(frame, beat(towerAt), 16);
  const s2 = 1.0, o2: P2 = [1350, 690];
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <Ground s={s1} o={o1} half={60} step={12} color={t.ink} opacity={0.1} />
        <Block c={[0, 0]} z0={0} z1={30} b0={[46, 32]} color="#B9A58A" s={s1} o={o1} />
        <Block c={[0, 0]} z0={30} z1={30 + rulerH} b0={[16, 1.2]} color={STEEL} s={s1} o={o1} warp={warp1} floors={10} floorOpacity={0.4} />
        <text x={o1[0] - 250} y={o1[1] - 180} fontFamily={t.font.body} fontWeight={700} fontSize={36} fill={t.ink}>
          钢尺
        </text>
        <g opacity={towerK}>
          <TowerDraw s={s2} o={o2} top={60 * ph} podium={false} ground id="ruler" />
          <text x={o2[0] + 140} y={o2[1] - 420} fontFamily={t.font.body} fontWeight={700} fontSize={36} fill={t.ink}>
            高楼
          </text>
        </g>
      </svg>
      {caption && (
        <div style={{ position: "absolute", top: 40, width: "100%", textAlign: "center" }}>
          <Appear at={captionAt}>
            <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 72, color: t.ink }}>
              <Rich text={caption} color={t.hot} />
            </div>
          </Appear>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ============ 4. 阻尼器剖面 ============
// 单位：米。87~92 层的空间（示意），球直径 5.5 m，8 根钢索，底部液压阻尼器和防撞环。

type RoomProps = {
  labels?: { text: string; part: "ball" | "plates" | "cables" | "top" | "dampers" | "dia"; at?: Beat; hot?: boolean }[];
  /** 球相对楼的摆幅（米） */
  swing?: number;
  /** 讲相位：楼和球一起动，画箭头和相位小图 */
  phase?: Beat;
  big?: { text: string; sub?: string; at?: Beat };
  revealAt?: Beat;
};

const ROOM = { half: 6.5, h: 14, s: 26, ballZ: 5.6, r: 2.75 };

export const DamperRoom: React.FC<RoomProps> = (p) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const { half, h, s, ballZ, r } = ROOM;
  const o: P2 = [620, 560];
  const w = (2 * Math.PI) / (2.4 * fps);
  const phaseK = p.phase !== undefined ? prog(frame, beat(p.phase), 20) : 0;
  // 楼（房间）位移和球的相对位移；相位差约 97°（tmd.ts 的数值结果）
  const lag = (97 * Math.PI) / 180;
  const B = phaseK * 1.1 * Math.sin(w * frame);
  const R = (p.swing ?? 0.9) * Math.sin(w * frame - lag * phaseK);
  const reveal = p.revealAt !== undefined ? prog(frame, beat(p.revealAt), 24) : 1;
  const room: Warp = (q) => screenShift(q, B);
  const P = (q: V3) => proj(room(q), s, o);
  const ballC: V3 = [0, 0, ballZ];
  const bc = proj(screenShift(room(ballC), R), s, o);
  // 钢索：顶部吊点 → 球的吊环（跟着球动）
  const corners: P2[] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  const cables = corners.flatMap(([sx, sy]) =>
    [-0.35, 0.35].map((d) => {
      const topP = P([sx * 3.4 + d * sy, sy * 3.4 - d * sx, h]);
      const bot = proj(screenShift(room([sx * 1.75 + d * sy * 0.6, sy * 1.75 - d * sx * 0.6, ballZ + 2.1]), R), s, o);
      return { topP, bot, front: sx + sy > 0 };
    }),
  );
  const dampers = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const top = proj(screenShift(room([1.9 * Math.cos(a), 1.9 * Math.sin(a), ballZ - 2.2]), R), s, o);
    const bot = P([4.7 * Math.cos(a), 4.7 * Math.sin(a), 0.5]);
    return { top, bot, front: Math.cos(a) + Math.sin(a) > 0.2 };
  });
  const ring = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * 2 * Math.PI;
    return P([3.3 * Math.cos(a), 3.3 * Math.sin(a), 1.1]);
  });
  const cradle = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * 2 * Math.PI;
    return proj(screenShift(room([2.5 * Math.cos(a), 2.5 * Math.sin(a), ballZ + 2.1]), R), s, o);
  });
  const glassL = [P([-half, -half, 0]), P([-half, half, 0]), P([-half, half, h]), P([-half, -half, h])];
  const glassR = [P([-half, -half, 0]), P([half, -half, 0]), P([half, -half, h]), P([-half, -half, h])];
  const mull = (k: number) => [line([P([-half, -half + (2 * half * k) / 6, 0]), P([-half, -half + (2 * half * k) / 6, h])]), line([P([-half + (2 * half * k) / 6, -half, 0]), P([-half + (2 * half * k) / 6, -half, h])])];
  const drawDamper = (d: (typeof dampers)[number], i: number) => (
    <g key={`d${i}`}>
      <path d={line([d.bot, d.top])} stroke={t.ink} strokeWidth={13} strokeLinecap="round" />
      <path d={line([d.bot, [(d.bot[0] + d.top[0]) / 2, (d.bot[1] + d.top[1]) / 2]])} stroke="#8E969B" strokeWidth={9} strokeLinecap="round" />
      <path d={line([[(d.bot[0] + d.top[0]) / 2, (d.bot[1] + d.top[1]) / 2], d.top])} stroke={STEEL} strokeWidth={5} strokeLinecap="round" />
    </g>
  );
  const labelPos = (part: string): P2 => {
    switch (part) {
      case "ball":
        return [bc[0] + r * s * 0.5, bc[1] - r * s * 0.2];
      case "plates":
        return [bc[0] + r * s * 0.7, bc[1] + r * s * 0.45];
      case "cables":
        return [(cables[7].topP[0] + cables[7].bot[0]) / 2, (cables[7].topP[1] + cables[7].bot[1]) / 2];
      case "top":
        return P([3.4, 3.4, h]);
      case "dampers":
        return [(dampers[1].top[0] + dampers[1].bot[0]) / 2, (dampers[1].top[1] + dampers[1].bot[1]) / 2];
      default:
        return bc;
    }
  };
  const labY: Record<string, number> = { top: 70, cables: 180, ball: 290, plates: 470, dia: 370, dampers: 580 };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="hatch101" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="10" stroke={t.ink} strokeWidth="1.4" strokeOpacity="0.55" />
          </pattern>
        </defs>
        <g opacity={reveal}>
          {/* 地板 + 两面玻璃幕墙（后墙） */}
          <path d={poly([P([-half, -half, 0]), P([half, -half, 0]), P([half, half, 0]), P([-half, half, 0])])} fill="#E2DED5" stroke={t.ink} strokeWidth={1.5} />
          <path d={poly(glassL)} fill={GLASS} fillOpacity={0.35} stroke={t.ink} strokeWidth={1.5} />
          <path d={poly(glassR)} fill={GLASS} fillOpacity={0.5} stroke={t.ink} strokeWidth={1.5} />
          {[1, 2, 3, 4, 5].map((k) =>
            mull(k).map((d, j) => <path key={`${k}${j}`} d={d} stroke={t.ink} strokeOpacity={0.25} strokeWidth={1} />),
          )}
          {[1, 2, 3].map((k) => (
            <path key={`fl${k}`} d={line([P([-half, half, (h * k) / 3.2]), P([-half, -half, (h * k) / 3.2]), P([half, -half, (h * k) / 3.2])])} stroke={t.ink} strokeOpacity={0.35} strokeWidth={1.2} fill="none" strokeDasharray="6 6" />
          ))}
          {/* 顶部钢梁 */}
          <Block c={[0, -3.4]} z0={h - 0.7} z1={h} b0={[half, 0.35]} color="#8E969B" s={s} o={o} warp={room} strokeWidth={1.2} />
          <Block c={[0, 3.4]} z0={h - 0.7} z1={h} b0={[half, 0.35]} color="#8E969B" s={s} o={o} warp={room} strokeWidth={1.2} />
          {/* 防撞环 */}
          <path d={poly(ring)} fill="none" stroke={t.ink} strokeWidth={6} />
          <path d={poly(ring)} fill="none" stroke={STEEL} strokeWidth={3} />
          {dampers.filter((d) => !d.front).map(drawDamper)}
          {cables.filter((c) => !c.front).map((c, i) => <path key={`cb${i}`} d={line([c.topP, c.bot])} stroke={t.ink} strokeWidth={3} />)}
          <Ball cx={bc[0]} cy={bc[1]} r={r * s} id="room" plates={41} />
          <path d={poly(cradle)} fill="none" stroke={t.ink} strokeWidth={7} />
          <path d={poly(cradle)} fill="none" stroke={STEEL} strokeWidth={3.5} />
          {cables.filter((c) => c.front).map((c, i) => <path key={`cf${i}`} d={line([c.topP, c.bot])} stroke={t.ink} strokeWidth={3} />)}
          {dampers.filter((d) => d.front).map(drawDamper)}
          {/* 前沿剖切面：楼板厚度 + 剖面线 */}
          <path d={poly([P([half, half, 0]), P([-half, half, 0]), P([-half, half, -0.8]), P([half, half, -0.8])])} fill="url(#hatch101)" stroke={t.ink} strokeWidth={1.5} />
          <path d={poly([P([half, -half, 0]), P([half, half, 0]), P([half, half, -0.8]), P([half, -half, -0.8])])} fill="url(#hatch101)" stroke={t.ink} strokeWidth={1.5} />
        </g>
        {/* 标注 */}
        {(p.labels ?? []).map((l, i) => {
          const k = prog(frame, beat(l.at ?? i), 16);
          if (l.part === "dia") {
            const x0 = bc[0] - r * s, x1 = bc[0] + r * s, y = bc[1] + 6;
            return (
              <g key={i} opacity={k}>
                <line x1={x0 + 4} x2={x0 + 4 + (x1 - x0 - 8) * k} y1={y} y2={y} stroke={t.ink} strokeWidth={2} />
                <path d={`M ${x0 + 2} ${y} l 14 -7 v 14 z M ${x1 - 2} ${y} l -14 -7 v 14 z`} fill={t.ink} opacity={k >= 1 ? 1 : 0} />
                <Callout p={[x1 - 2, y]} to={[1060, 370]} text={l.text} k={k} size={36} />
              </g>
            );
          }
          return <Callout key={i} p={labelPos(l.part)} to={[1060, labY[l.part] ?? 300]} text={l.text} k={k} hot={l.hot} size={36} />;
        })}
        {phaseK > 0 && <PhaseArrows k={phaseK} B={B} R={R} o={o} t={t} w={w} frame={frame} lag={lag} />}
      </svg>
      {p.big && (
        <div style={{ position: "absolute", left: 1390, top: 300, width: 520 }}>
          <Appear at={p.big.at ?? 0}>
            <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: 150, lineHeight: 1, color: t.hot, letterSpacing: -2 }}>
              {p.big.text}
            </div>
            {p.big.sub && <div style={{ fontFamily: t.font.body, fontWeight: 700, fontSize: 34, color: t.ink, marginTop: 12 }}>{p.big.sub}</div>}
          </Appear>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** 相位：楼往哪边动（冷色箭头）、球往哪边拽（热色箭头），右边一张小图画两条曲线和「慢 1/4 拍」。 */
const PhaseArrows: React.FC<{ k: number; B: number; R: number; o: P2; t: Theme; w: number; frame: number; lag: number }> = ({ k, B, R, o, t, w, frame, lag }) => {
  const arrow = (x: number, y: number, len: number, col: string, label: string) => {
    const dir = Math.sign(len) || 1;
    const L = Math.max(40, Math.abs(len));
    return (
      <g>
        <line x1={x} x2={x + dir * L} y1={y} y2={y} stroke={col} strokeWidth={10} strokeLinecap="round" />
        <path d={`M ${x + dir * (L + 26)} ${y} l ${-dir * 30} -20 v 40 z`} fill={col} />
        <text x={x} y={y - 26} textAnchor="middle" fontFamily={t.font.body} fontWeight={700} fontSize={32} fill={col} stroke={t.bg} strokeWidth={6} paintOrder="stroke">
          {label}
        </text>
      </g>
    );
  };
  // 楼的速度方向 = cos(wt)；球对楼的拉力方向 = 球相对位移 R
  const v = Math.cos(w * frame);
  const gx = 1150, gy = 470, gw = 620, gh = 170;
  const pts = (ph: number) =>
    Array.from({ length: 121 }, (_, i): P2 => {
      const u = i / 120;
      return [gx + gw * u, gy + gh / 2 - (gh / 2 - 12) * Math.sin(w * (frame - (1 - u) * 2.2 * ((2 * Math.PI) / w)) - ph)];
    });
  const xq = gx + gw - (gw * (lag / (2 * Math.PI))) / 2.2;
  return (
    <g opacity={k}>
      {arrow(o[0] - 60, o[1] + 130, 150 * v, t.cool, "楼在动")}
      {arrow(o[0] - 60, 70, 150 * Math.sign(R) * Math.min(1, Math.abs(R) * 1.6), t.hot, "球在拽")}
      <line x1={gx} x2={gx + gw} y1={gy + gh / 2} y2={gy + gh / 2} stroke={t.ink} strokeOpacity={0.25} />
      <path d={line(pts(0))} stroke={t.cool} strokeWidth={4} fill="none" />
      <path d={line(pts(lag))} stroke={t.hot} strokeWidth={4} fill="none" />
      <g stroke={t.ink} strokeWidth={1.6}>
        <line x1={xq} x2={gx + gw} y1={gy - 12} y2={gy - 12} />
        <line x1={xq} x2={xq} y1={gy - 22} y2={gy - 2} />
        <line x1={gx + gw} x2={gx + gw} y1={gy - 22} y2={gy - 2} />
      </g>
      <text x={gx + gw - 6} y={gy - 34} textAnchor="end" fontFamily={t.font.body} fontWeight={700} fontSize={30} fill={t.ink}>
        慢四分之一拍
      </text>
      <text x={gx} y={gy + gh + 44} fontFamily={t.font.body} fontWeight={700} fontSize={28} fill={t.cool}>
        楼
      </text>
      <text x={gx + 60} y={gy + gh + 44} fontFamily={t.font.body} fontWeight={700} fontSize={28} fill={t.hot}>
        球
      </text>
    </g>
  );
};

// ============ 5. 对照实验（全片的「啊哈」） ============
// 两栋一样的楼吹同一阵风，左边没球，右边有球。位移来自 tmd.ts 的数值解，画面放大显示。

type DuelProps = { from: number; to: number; stat?: Beat; labelsAt?: Beat };

export const Duel: React.FC<DuelProps> = ({ from, to, stat, labelsAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const beat = useBeat();
  const sim = solveTmd({ mu: 0.01 });
  const tau = from + (to - from) * Math.min(1, frame / Math.max(1, durationInFrames - 16));
  const px = 70 / sim.peakBare;
  const bare = sample(sim.bare, sim.dt, tau) * px;
  const tower = sample(sim.tower, sim.dt, tau) * px;
  const ball = sample(sim.ball, sim.dt, tau) * px * 0.05;
  const wind = sample(sim.wind, sim.dt, tau);
  const s = 0.95;
  const panels = [
    { cx: 480, top: bare, ball: 0, cut: 0, label: "没有阻尼器", arr: sim.bare, col: t.dim },
    { cx: 1440, top: tower, ball, cut: 1, label: "有阻尼器", arr: sim.tower, col: t.cool },
  ];
  const labelK = prog(frame, beat(labelsAt), 14);
  const rms = (a: number[], t0: number, t1: number) => {
    const i0 = Math.round(t0 / sim.dt), i1 = Math.round(t1 / sim.dt);
    let s2 = 0;
    for (let i = i0; i < i1; i++) s2 += a[i] * a[i];
    return Math.sqrt(s2 / Math.max(1, i1 - i0));
  };
  const cut = Math.round((1 - rms(sim.tower, 0, 80) / rms(sim.bare, 0, 80)) * 100);
  const statK = stat !== undefined ? prog(frame, beat(stat), 16) : 0;
  const tw = 620, th = 130, ty = 600;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <line x1={960} x2={960} y1={20} y2={AREA_H - 20} stroke={t.ink} strokeOpacity={0.18} strokeDasharray="6 8" />
        {panels.map((pn, i) => {
          const o: P2 = [pn.cx, 540];
          const pts: P2[] = [];
          const n = 220;
          for (let j = 0; j <= n; j++) {
            const tt = (j / n) * 80;
            if (tt > tau) break;
            pts.push([pn.cx - tw / 2 + (tw * tt) / 80, ty + th / 2 - (sample(pn.arr, sim.dt, tt) / sim.peakBare) * (th / 2 - 6)]);
          }
          return (
            <g key={i}>
              <TowerDraw s={s} o={o} top={pn.top} ball={pn.ball} cut={pn.cut} glow={pn.cut ? 0.9 : 0} podium={false} id={`duel${i}`} />
              <Wind x0={pn.cx - 470} x1={pn.cx - 40} y0={40} y1={430} k={wind} n={7} seed={i + 1} />
              <text x={pn.cx - tw / 2} y={40} opacity={labelK} fontFamily={t.font.display} fontWeight={900} fontSize={46} fill={pn.cut ? t.ink : t.dim}>
                {pn.label}
              </text>
              <rect x={pn.cx - tw / 2} y={ty} width={tw} height={th} fill="#FFFFFF" fillOpacity={0.5} stroke={t.ink} strokeOpacity={0.25} />
              <rect x={pn.cx - tw / 2} y={ty} width={(tw * 34) / 80} height={th} fill={t.cool} fillOpacity={0.08} />
              <line x1={pn.cx - tw / 2} x2={pn.cx + tw / 2} y1={ty + th / 2} y2={ty + th / 2} stroke={t.ink} strokeOpacity={0.2} />
              <path d={line(pts)} stroke={pn.cut ? t.cool : t.ink} strokeOpacity={pn.cut ? 1 : 0.7} strokeWidth={3} fill="none" />
              <text x={pn.cx - tw / 2 + 10} y={ty + th - 12} fontFamily={t.font.body} fontSize={22} fill={t.dim}>
                有风
              </text>
              <text x={pn.cx - tw / 2 + (tw * 34) / 80 + 10} y={ty + th - 12} fontFamily={t.font.body} fontSize={22} fill={t.dim}>
                风停
              </text>
            </g>
          );
        })}
        <text x={960} y={AREA_H - 6} textAnchor="middle" fontFamily={t.font.body} fontSize={22} fill={t.dim}>
          两自由度示意模型，晃动幅度放大显示，加速播放
        </text>
      </svg>
      {statK > 0 && (
        <div style={{ position: "absolute", left: 1585, top: 110, opacity: statK, transform: `translateY(${(1 - statK) * 20}px)` }}>
          <div style={{ display: "inline-block", background: "#FBFAF7", border: `2px solid ${t.ink}`, padding: "14px 24px", boxShadow: `8px 8px 0 ${shade(t.bg, -0.18)}` }}>
            <div style={{ fontFamily: t.font.body, fontSize: 26, color: t.dim, fontWeight: 700 }}>整体晃动</div>
            <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: 80, color: t.hot, lineHeight: 1.05 }}>−{cut}%</div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ============ 6. 身边的同类 ============

export const Siblings: React.FC<{ items: { title: string; sub: string; at?: Beat }[] }> = ({ items }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const ph = Math.sin((2 * Math.PI * frame) / (2 * fps));
  const ks = items.map((it, i) => prog(frame, beat(it.at ?? i), 18));
  const xs = [330, 960, 1590];
  // 上海中心：一摞逐渐收小、逐层扭转的圆角三角（示意）
  const shanghai = () => {
    const s = 0.62, o: P2 = [xs[1], 560];
    const layers = 26;
    const out: React.ReactNode[] = [];
    for (let i = 0; i < layers; i++) {
      const z0 = (632 * i) / layers, z1 = (632 * (i + 1)) / layers;
      const r0 = 34 - 16 * (i / layers);
      const rot = (i / layers) * (120 * Math.PI) / 180;
      const pts = (z: number, r: number) =>
        Array.from({ length: 3 }, (_, j): V3 => {
          const a = rot + (j * 2 * Math.PI) / 3;
          return [r * Math.cos(a), r * Math.sin(a), z];
        });
      const bot = pts(z0, r0), top = pts(z1, r0 - 0.6);
      // 每层画三个侧面，按朝向排序
      const faces = [0, 1, 2]
        .map((j) => {
          const a = bot[j], b = bot[(j + 1) % 3];
          const nx = (a[1] + b[1]) / 2, ny = -(a[0] + b[0]) / 2;
          const depth = (a[0] + b[0] + a[1] + b[1]) / 2;
          return { d: poly([a, b, top[(j + 1) % 3], top[j]].map((q) => proj(q, s, o))), depth, light: nx - ny };
        })
        .sort((u, v) => u.depth - v.depth);
      faces.forEach((f, j) => out.push(<path key={`${i}-${j}`} d={f.d} fill={shade(GLASS, f.light > 0 ? 0.1 : -0.12)} stroke={t.ink} strokeWidth={0.8} strokeOpacity={0.6} />));
    }
    const ballP = proj([0, 0, 580], s, o);
    out.push(<circle key="b" cx={ballP[0]} cy={ballP[1]} r={8} fill={t.hot} stroke={t.ink} strokeWidth={1.5} />);
    return out;
  };
  // 高压线 + 防振锤
  const line3 = () => {
    const x0 = xs[2] - 230, x1 = xs[2] + 230, y = 260;
    const sag = (u: number) => y + 70 * 4 * u * (1 - u);
    const pts: P2[] = Array.from({ length: 41 }, (_, i) => [x0 + ((x1 - x0) * i) / 40, sag(i / 40) + Math.sin(frame / 5 + i / 3) * 1.5 * (1 - Math.abs(i / 20 - 1))]);
    const tower = (x: number) => (
      <g stroke={t.ink} strokeWidth={2.2} fill="none">
        <path d={`M ${x - 40} 560 L ${x - 10} 230 L ${x + 10} 230 L ${x + 40} 560`} />
        <path d={`M ${x - 60} 260 h 120`} />
        {[300, 360, 420, 490].map((yy, i) => (
          <path key={i} d={`M ${x - 10 - ((yy - 230) / 330) * 30} ${yy} L ${x + 10 + ((yy - 230) / 330) * 30} ${yy + 40}`} strokeOpacity={0.6} />
        ))}
      </g>
    );
    const dx = x0 + 70, dy = sag(70 / (x1 - x0)) + 2;
    const bob = 6 * ph;
    return (
      <g>
        {tower(x0)}
        {tower(x1)}
        <path d={line(pts)} stroke={t.ink} strokeWidth={3} fill="none" />
        <line x1={dx} x2={dx} y1={dy} y2={dy + 18} stroke={t.ink} strokeWidth={3} />
        <path d={`M ${dx - 46} ${dy + 18 + bob} Q ${dx} ${dy + 12} ${dx + 46} ${dy + 18 - bob}`} stroke={t.ink} strokeWidth={3} fill="none" />
        <rect x={dx - 66} y={dy + 8 + bob} width={26} height={20} rx={8} fill={t.hot} stroke={t.ink} strokeWidth={1.5} />
        <rect x={dx + 40} y={dy + 8 - bob} width={26} height={20} rx={8} fill={t.hot} stroke={t.ink} strokeWidth={1.5} />
        <circle cx={dx} cy={dy + 20} r={52} fill="none" stroke={t.hot} strokeWidth={2} strokeDasharray="5 5" />
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <g opacity={ks[0]}>
          <TowerDraw s={0.68} o={[xs[0], 560]} top={14 * ph} ball={-6 * ph} cut={1} glow={0.8} podium={false} id="sib" />
        </g>
        <g opacity={ks[1] ?? 0}>{shanghai()}</g>
        <g opacity={ks[2] ?? 0}>{line3()}</g>
      </svg>
      {items.map((it, i) => (
        <div key={i} style={{ position: "absolute", left: xs[i] - 270, width: 540, top: 600, textAlign: "center", opacity: ks[i], transform: `translateY(${(1 - ks[i]) * 16}px)` }}>
          <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 46, color: t.ink }}>{it.title}</div>
          <div style={{ fontFamily: t.font.body, fontWeight: 600, fontSize: 30, color: t.dim, marginTop: 8 }}>{it.sub}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

// ============ 封面 ============

export const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  const s = 1.55;
  const o: P2 = [1450, 1010];
  const [bx, by] = ballPos(s, o, 0, 0);
  const ix = 1000, iy = 560, ir = 190;
  const lines = timeline.title.split("\n");
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <TowerDraw s={s} o={o} cut={1} glow={0} podium id="cover" />
        <circle cx={bx} cy={by} r={30} fill="none" stroke={t.hot} strokeWidth={3} />
        <line x1={bx - 28} y1={by + 8} x2={ix + ir * 0.97} y2={iy + ir * 0.25} stroke={t.hot} strokeWidth={2} />
        <circle cx={ix} cy={iy} r={ir} fill="#2A313B" stroke={t.ink} strokeWidth={3} />
        <g>
          {[-0.55, -0.2, 0.2, 0.55].map((d, i) => (
            <line key={i} x1={ix + d * 150} y1={iy - ir + 8} x2={ix + d * 90} y2={iy - 20} stroke="#C9CDD0" strokeWidth={3} />
          ))}
          <Ball cx={ix} cy={iy + 40} r={110} id="cover-big" plates={21} glow={0.4} />
        </g>
        <circle cx={ix} cy={iy} r={ir} fill="none" stroke={t.hot} strokeWidth={4} />
      </svg>
      <div style={{ position: "absolute", left: 110, top: 120 }}>
        {lines.map((l, i) => (
          <div key={i} style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: i === 0 ? 150 : 96, lineHeight: 1.12, color: t.ink, letterSpacing: i === 0 ? -2 : 0 }}>
            <Rich text={l} color={t.hot} />
          </div>
        ))}
        {timeline.subtitle && <div style={{ marginTop: 30, fontFamily: t.font.body, fontSize: 46, color: t.dim, fontWeight: 600 }}>{timeline.subtitle}</div>}
      </div>
    </AbsoluteFill>
  );
};

export const SCENES = { TowerHero, RulerAnalogy, DamperRoom, Duel, Siblings, Cover };
