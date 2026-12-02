import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { Appear, Rich, prog, useBeat, type Beat } from "../../kit";
import { useTheme } from "../../theme";
import type { Timeline } from "../../types";
import { Solid, line, ngon, poly, proj, rect, screenShift, type P2, type V3, type Warp } from "../../iso";
import { sampleAt, solveJoint } from "./joint";

const AREA_H = 765;
const WOOD = "#D2AE7C";
const WOOD_D = "#B48555";
const WALL = "#A8684A";
const TILE = "#6E716B";
const STONE = "#C4BDB0";
const SLOT = "#3A2F27";

// ---------- 小工具 ----------

const Callout: React.FC<{ p: P2; to: P2; text: string; k: number; hot?: boolean; size?: number; align?: "left" | "right" }> = ({ p, to, text, k, hot, size = 40, align = "left" }) => {
  const t = useTheme();
  const col = hot ? t.hot : t.ink;
  const e = Math.min(1, k * 1.4);
  return (
    <g opacity={k}>
      <circle cx={p[0]} cy={p[1]} r={5} fill={col} />
      <path d={line([p, [p[0] + (to[0] - p[0]) * e, p[1] + (to[1] - p[1]) * e]])} stroke={col} strokeWidth={1.8} />
      <text x={to[0] + (align === "left" ? 14 : -14)} y={to[1] + size * 0.36} textAnchor={align === "left" ? "start" : "end"} fontFamily={t.font.display} fontWeight={900} fontSize={size} fill={col} stroke={t.bg} strokeWidth={7} paintOrder="stroke">
        {text}
      </text>
    </g>
  );
};

const Caption: React.FC<{ text: string; at?: Beat; x: number; y: number; w: number; kicker?: string; size?: number }> = ({ text, at = 0, x, y, w, kicker, size = 54 }) => {
  const t = useTheme();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w }}>
      <Appear at={at}>
        {kicker && <div style={{ fontFamily: t.font.body, fontSize: 28, color: t.dim, marginBottom: 16, letterSpacing: 2 }}>{kicker}</div>}
        <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: size, lineHeight: 1.35, color: t.ink, textWrap: "balance" }}>
          <Rich text={text} color={t.hot} />
        </div>
      </Appear>
    </div>
  );
};

const sway = (topPx: number, H: number, s: number, ground = 0): Warp => (p) => screenShift(p, (ground + topPx * Math.pow(Math.max(0, p[2]) / H, 1.4)) / s);

// ============ 应县木塔（示意比例） ============
// 八角形，外观五层六檐；基座两层台基；每层：墙身、斗拱带、檐口、屋面、平座。

type Part = { plan: P2[]; z0: number; z1: number; topScale?: number; color: string; bays?: number };
const ROT = Math.PI / 8;
const buildPagoda = (): { parts: Part[]; H: number } => {
  const parts: Part[] = [];
  parts.push({ plan: ngon(19.5, 8, ROT), z0: 0, z1: 2, color: STONE });
  parts.push({ plan: ngon(17.5, 8, ROT), z0: 2, z1: 4, color: STONE });
  const storeys = [
    { r: 15.1, h: 7.4 },
    { r: 14.2, h: 6.2 },
    { r: 13.4, h: 5.8 },
    { r: 12.6, h: 5.4 },
    { r: 11.8, h: 5.0 },
  ];
  let z = 4;
  storeys.forEach((st, i) => {
    const last = i === storeys.length - 1;
    parts.push({ plan: ngon(st.r, 8, ROT), z0: z, z1: z + st.h, color: WALL, bays: 3 });
    z += st.h;
    parts.push({ plan: ngon(st.r + 1.2, 8, ROT), z0: z, z1: z + 1.5, color: WOOD_D, bays: 7 });
    z += 1.5;
    const er = st.r + 5.2;
    parts.push({ plan: ngon(er, 8, ROT), z0: z, z1: z + 0.5, color: WOOD });
    z += 0.5;
    const rh = last ? 6.5 : 2.8;
    const top = last ? 0.06 : (storeys[i + 1].r + 0.6) / er;
    parts.push({ plan: ngon(er, 8, ROT), z0: z, z1: z + rh, topScale: top, color: TILE });
    z += rh;
    if (!last) {
      parts.push({ plan: ngon(storeys[i + 1].r + 2.2, 8, ROT), z0: z - 0.4, z1: z + 1.2, color: WOOD, bays: 6 });
      z += 1.2;
    }
  });
  // 塔刹
  parts.push({ plan: ngon(1.6, 8, ROT), z0: z - 0.5, z1: z + 1.2, color: WOOD_D });
  z += 1.2;
  const H = z + 9.5;
  // 统一缩放到 67.31 m
  const k = 67.31 / H;
  return { parts: parts.map((p) => ({ ...p, plan: p.plan.map(([x, y]) => [x * k, y * k] as P2), z0: p.z0 * k, z1: p.z1 * k })), H: 67.31 };
};
const PAGODA = buildPagoda();

const PagodaDraw: React.FC<{ s: number; o: P2; top?: number; ground?: boolean }> = ({ s, o, top = 0, ground = true }) => {
  const t = useTheme();
  const warp = sway(top, PAGODA.H, s);
  const last = PAGODA.parts[PAGODA.parts.length - 1];
  const spire0 = proj(warp([0, 0, last.z1]), s, o);
  const spire1 = proj(warp([0, 0, PAGODA.H]), s, o);
  return (
    <g>
      {ground && (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const v = -32 + i * 8;
            return (
              <g key={i} stroke={t.ink} strokeOpacity={0.1}>
                <path d={line([proj([v, -32, 0], s, o), proj([v, 32, 0], s, o)])} />
                <path d={line([proj([-32, v, 0], s, o), proj([32, v, 0], s, o)])} />
              </g>
            );
          })}
        </g>
      )}
      {PAGODA.parts.map((p, i) => (
        <Solid key={i} plan={p.plan} z0={p.z0} z1={p.z1} topScale={p.topScale} color={p.color} s={s} o={o} warp={warp} bays={p.bays} stroke={t.ink} strokeWidth={1.1} />
      ))}
      <path d={line([spire0, spire1])} stroke={t.ink} strokeWidth={Math.max(2, s * 0.5)} strokeLinecap="round" />
      {[0.25, 0.45, 0.62].map((u, i) => {
        const p = proj(warp([0, 0, last.z1 + (PAGODA.H - last.z1) * u]), s, o);
        return <ellipse key={i} cx={p[0]} cy={p[1]} rx={s * (1.3 - i * 0.3)} ry={s * (0.65 - i * 0.15)} fill="none" stroke={t.ink} strokeWidth={1.6} />;
      })}
    </g>
  );
};

type PagodaHeroProps = { heightAt?: Beat; labels?: { text: string; at?: Beat; z: number; hot?: boolean }[]; caption?: string; captionAt?: Beat; kicker?: string; sway?: number };

export const PagodaHero: React.FC<PagodaHeroProps> = (p) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const s = 9.6;
  const o: P2 = [700, 740];
  const top = (p.sway ?? 0) * Math.sin((2 * Math.PI * frame) / (2.6 * fps));
  const hK = p.heightAt !== undefined ? prog(frame, beat(p.heightAt), 26) : 0;
  const x = o[0] + 330;
  const y0 = proj([0, 0, 0], s, o)[1], y1 = proj([0, 0, PAGODA.H], s, o)[1];
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <PagodaDraw s={s} o={o} top={top} />
        {hK > 0 && (
          <g opacity={hK} stroke={t.ink} strokeWidth={1.6}>
            <line x1={x - 12} x2={x + 12} y1={y0} y2={y0} />
            <line x1={x} x2={x} y1={y0} y2={y0 + (y1 - y0) * hK} />
            {hK >= 1 && <line x1={x - 12} x2={x + 12} y1={y1} y2={y1} />}
            <text x={x + 24} y={(y0 + y1) / 2} fontFamily={t.font.num} fontWeight={900} fontSize={48} fill={t.ink} stroke="none">
              67.31 米
            </text>
          </g>
        )}
        {(p.labels ?? []).map((l, i) => {
          const k = prog(frame, beat(l.at ?? i), 16);
          const a = proj(sway(top, PAGODA.H, s)([-9, 9, l.z]), s, o);
          return <Callout key={i} p={a} to={[a[0] - 200, a[1]]} text={l.text} k={k} hot={l.hot} align="right" size={38} />;
        })}
      </svg>
      {p.caption && <Caption text={p.caption} at={p.captionAt ?? 0} kicker={p.kicker} x={1240} y={200} w={600} />}
    </AbsoluteFill>
  );
};

// ============ 榫卯：燕尾榫爆炸图 ============
// 柱顶开一个里宽外窄的卯口，梁头做成同样形状的榫，从上往下插入，横向就拔不出来。

const DOVE: P2[] = [
  [-0.05, -0.46],
  [1.08, -0.3],
  [1.08, 0.3],
  [-0.05, 0.46],
];

type JointProps = {
  /** 爆炸（梁抬起）→ 插入的时刻 */
  dropAt?: Beat;
  /** 开始时就是插好的 */
  assembled?: boolean;
  /** 试着横向拔 */
  pullAt?: Beat;
  labels?: { text: string; part: "tenon" | "mortise" | "wide" | "narrow"; at?: Beat; hot?: boolean }[];
  caption?: string;
  captionAt?: Beat;
};

export const MortiseJoint: React.FC<JointProps> = (p) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const s = 72;
  const o: P2 = [560, 610];
  const drop = p.assembled ? 1 : p.dropAt !== undefined ? interpolate(frame, [beat(p.dropAt), beat(p.dropAt) + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.5, 0, 0.3, 1.2) }) : 0;
  const lift = 3.6 * (1 - drop);
  const pullK = p.pullAt !== undefined ? prog(frame, beat(p.pullAt), 10) : 0;
  // 拔：先动一点点，然后被燕尾卡住，来回抖
  const pull = pullK * (0.07 + 0.03 * Math.sin((frame / fps) * 26));
  const at: V3 = [pull, 0, lift];
  const zTop = 6;
  const tenonZ0 = Math.max(4.6 + lift, zTop); // 插进去的部分藏在柱子里
  const slot = DOVE.map(([x, y]) => proj([x, y, zTop], s, o));
  const labelAt = (part: string): P2 => {
    switch (part) {
      case "tenon":
        return proj([0.5 + pull, 0.38, 6 + lift], s, o);
      case "mortise":
        return proj([0.5, 0, zTop], s, o);
      case "wide":
        return proj([0, 0.46, zTop], s, o);
      default:
        return proj([1.08, 0.3, zTop], s, o);
    }
  };
  const labelTo: Record<string, P2> = { tenon: [1000, 120], mortise: [1000, 300], wide: [180, 330], narrow: [1000, 470] };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <Solid plan={ngon(1.0, 28)} z0={0} z1={zTop} color={WOOD} s={s} o={o} stroke={t.ink} strokeWidth={0.6} />
        <path d={poly(slot)} fill={SLOT} stroke={t.ink} strokeWidth={1.4} />
        {/* 年轮 */}
        {[0.35, 0.6, 0.85].map((r, i) => (
          <path key={i} d={poly(ngon(r, 28).map(([x, y]) => proj([x, y, zTop], s, o)))} fill="none" stroke={t.ink} strokeOpacity={0.14} strokeWidth={1} />
        ))}
        {tenonZ0 < 6 + lift && <Solid plan={DOVE.map(([x, y]) => [x + 0.04, y * 0.94] as P2)} z0={tenonZ0 - lift} z1={6} at={at} color={WOOD_D} s={s} o={o} stroke={t.ink} />}
        <Solid plan={[[1.08, -0.55], [6.5, -0.55], [6.5, 0.55], [1.08, 0.55]]} z0={4.6} z1={6} at={at} color={WOOD_D} s={s} o={o} stroke={t.ink} />
        {drop < 0.98 && (
          <g opacity={1 - drop}>
            <path d={line([proj([0.5, 0, 6.2], s, o), proj([0.5, 0, 6 + lift - 1.6], s, o)])} stroke={t.ink} strokeWidth={2} strokeDasharray="6 6" />
          </g>
        )}
        {pullK > 0 && (
          <g opacity={pullK}>
            <path d={line([proj([6.8, 0, 5.3], s, o), proj([8.6, 0, 5.3], s, o)])} stroke={t.ink} strokeWidth={8} strokeLinecap="round" />
            <path d={`M ${proj([9.1, 0, 5.3], s, o).join(" ")} l -34 -2 l 14 26 z`} fill={t.ink} />
            <g transform={`translate(${proj([1.08, 0, 6], s, o).join(" ")})`}>
              <path d="M -16 -16 L 16 16 M 16 -16 L -16 16" stroke={t.hot} strokeWidth={6} strokeLinecap="round" />
            </g>
          </g>
        )}
        {(p.labels ?? []).map((l, i) => {
          const k = prog(frame, beat(l.at ?? i), 14);
          const a = labelAt(l.part);
          return <Callout key={i} p={a} to={labelTo[l.part]} text={l.text} k={k} hot={l.hot} align={labelTo[l.part][0] < a[0] ? "right" : "left"} />;
        })}
      </svg>
      {p.caption && <Caption text={p.caption} at={p.captionAt ?? 0} x={1240} y={560} w={600} size={46} />}
    </AbsoluteFill>
  );
};

// ============ 斗拱：一层层叠起来 ============
// 单位：斗口。栌斗坐在柱顶，上面十字交叉的拱，拱头托着小斗，再往上一层更长的拱，最上面是枋。

type Piece = { plan: P2[]; z0: number; z1: number; topScale?: number; color: string; layer: number; name?: string };
const box = (hx: number, hy: number, z0: number, z1: number, layer: number, c: P2 = [0, 0], color = WOOD, name?: string): Piece => ({ plan: rect(hx, hy, c), z0, z1, color, layer, name });
/** 拱：下半截短一点，拱头像被削过（卷杀）。 */
const arm = (axis: "x" | "y", half: number, z0: number, layer: number, name?: string): Piece[] => {
  const w = 0.32;
  const lo = axis === "x" ? rect(half - 0.45, w) : rect(w, half - 0.45);
  const hi = axis === "x" ? rect(half, w) : rect(w, half);
  return [
    { plan: lo, z0, z1: z0 + 0.35, color: WOOD, layer, name },
    { plan: hi, z0: z0 + 0.35, z1: z0 + 0.8, color: WOOD, layer, name },
  ];
};
/** 斗：下半截收小。 */
const dou = (h: number, c: P2, z0: number, layer: number, name?: string): Piece[] => [
  { plan: rect(h * 0.78, h * 0.78, c), z0, z1: z0 + 0.3 * h * 1.2, topScale: 1 / 0.78, c, color: WOOD_D, layer, name } as Piece & { c: P2 },
  { plan: rect(h, h, c), z0: z0 + 0.36 * h, z1: z0 + 0.6 * h * 1.25, color: WOOD_D, layer, name },
];

const DOUGONG: (Piece & { c?: P2 })[] = [
  ...dou(1.25, [0, 0], 0, 1, "ludou"),
  ...arm("y", 3.0, 0.95, 2, "gong"),
  ...arm("x", 3.0, 0.95, 2),
  ...[[0, 2.6], [0, -2.6], [2.6, 0], [-2.6, 0], [0, 0]].flatMap(([x, y]) => dou(0.5, [x, y], 1.75, 3)),
  ...arm("y", 4.4, 2.4, 4),
  ...arm("x", 4.4, 2.4, 4),
  ...[[0, 4.0], [0, -4.0], [4.0, 0], [-4.0, 0], [0, 0]].flatMap(([x, y]) => dou(0.5, [x, y], 3.2, 5)),
  box(0.4, 6.4, 3.85, 4.75, 6, [0, 0], WOOD, "fang"),
  box(5.2, 0.4, 3.85, 4.75, 6, [0, 0], WOOD),
];

type DougongProps = { assembleAt?: Beat; assembled?: boolean; shakeAt?: Beat; labels?: { text: string; part: "ludou" | "gong" | "fang"; at?: Beat; hot?: boolean }[]; caption?: string; captionAt?: Beat; kicker?: string; layout?: "left" | "center" };

export const Dougong: React.FC<DougongProps> = (p) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const s = 52;
  const o: P2 = [p.layout === "center" ? 960 : 640, 640];
  const start = p.assembleAt !== undefined ? beat(p.assembleAt) : -999;
  const gap = 1.5;
  const lift = (layer: number) => (p.assembled ? 0 : gap * layer * (1 - prog(frame, start + layer * 7, 16)));
  const shakeK = p.shakeAt !== undefined ? prog(frame, beat(p.shakeAt), 20) : 0;
  const w = (2 * Math.PI) / (1.1 * fps);
  const slip = (layer: number) => shakeK * 0.22 * layer * Math.sin(w * frame - layer * 0.45);
  const ground = shakeK * 0.5 * Math.sin(w * frame);
  const order = [...DOUGONG].sort((a, b) => a.layer - b.layer || a.z0 - b.z0 || (a.plan[0][0] + a.plan[0][1]) - (b.plan[0][0] + b.plan[0][1]));
  const anchor = (name: string): P2 => {
    const pc = DOUGONG.find((q) => q.name === name)!;
    const cx = pc.plan.reduce((a, q) => a + q[0], 0) / pc.plan.length, cy = pc.plan.reduce((a, q) => a + q[1], 0) / pc.plan.length;
    const ext = name === "gong" ? [0, 3.0] : name === "fang" ? [0, 6.0] : [0, 1.0];
    return proj(screenShift([cx + ext[0], cy + ext[1], pc.z1 + lift(pc.layer)], (slip(pc.layer) + ground) ), s, o);
  };
  const labelTo: Record<string, P2> = { fang: [1120, 110], gong: [1120, 300], ludou: [1120, 490] };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <Solid plan={ngon(1.6, 28)} z0={-5} z1={0} color={WOOD} s={s} o={o} warp={(q) => screenShift(q, ground)} stroke={t.ink} strokeWidth={0.6} />
        {order.map((pc, i) => (
          <Solid key={i} plan={pc.plan} z0={pc.z0} z1={pc.z1} topScale={pc.topScale} c={pc.c} at={[0, 0, lift(pc.layer)]} color={pc.color} s={s} o={o} warp={(q) => screenShift(q, slip(pc.layer) + ground)} stroke={t.ink} strokeWidth={1.2} />
        ))}
        {shakeK > 0 &&
          [2, 3, 4, 5, 6].map((L) => {
            const v = Math.abs(Math.cos(w * frame - L * 0.45));
            const z = DOUGONG.filter((q) => q.layer === L).reduce((a, q) => Math.min(a, q.z0), 99);
            const a = proj(screenShift([1.2, 1.2, z], slip(L) + ground), s, o);
            return (
              <g key={L} opacity={shakeK * v} stroke={t.hot} strokeWidth={3} strokeLinecap="round">
                <line x1={a[0] - 70} x2={a[0] - 40} y1={a[1]} y2={a[1]} />
                <line x1={a[0] + 40} x2={a[0] + 70} y1={a[1]} y2={a[1]} />
              </g>
            );
          })}
        {(p.labels ?? []).map((l, i) => {
          const k = prog(frame, beat(l.at ?? i), 14);
          return <Callout key={i} p={anchor(l.part)} to={labelTo[l.part]} text={l.text} k={k} hot={l.hot} />;
        })}
      </svg>
      {p.caption && <Caption text={p.caption} at={p.captionAt ?? 0} kicker={p.kicker} x={1240} y={p.labels?.length ? 560 : 220} w={600} size={p.labels?.length ? 44 : 54} />}
    </AbsoluteFill>
  );
};

// ============ 对照实验：钉死 vs 榫卯（振动台） ============
// 位移和受力来自 joint.ts 的数值解，画面放大显示。

type ShakeProps = { from: number; to: number; capAt?: Beat; labelsAt?: Beat };

const FrameDraw: React.FC<{ o: P2; s: number; g: number; rel: number; nailed: boolean; slipping: number }> = ({ o, s, g, rel, nailed, slipping }) => {
  const t = useTheme();
  const H = 6.9;
  const warp: Warp = (p) => screenShift(p, (g + (p[2] > 0 ? rel * Math.min(1, p[2] / H) : 0)) / s);
  const joints: V3[] = [
    [-3, 0, 6],
    [3, 0, 6],
  ];
  return (
    <g>
      <Solid plan={rect(5.4, 3.4)} z0={-0.7} z1={0} color={STONE} s={s} o={o} warp={(p) => screenShift(p, g / s)} stroke={t.ink} />
      {[-3, 3].map((x) => (
        <Solid key={x} plan={ngon(0.38, 14, 0, [x, 0])} z0={0} z1={6} color={WOOD} s={s} o={o} warp={warp} stroke={t.ink} strokeWidth={0.8} />
      ))}
      <Solid plan={rect(3.7, 0.42)} z0={6} z1={6.9} color={WOOD_D} s={s} o={o} warp={warp} stroke={t.ink} />
      <Solid plan={rect(4.8, 2.8)} z0={6.9} z1={8.8} topScale={0.45} color={TILE} s={s} o={o} warp={warp} stroke={t.ink} />
      {joints.map((j, i) => {
        const p = proj(warp(j), s, o);
        return nailed ? (
          <g key={i}>
            <rect x={p[0] - 13} y={p[1] - 13} width={26} height={26} fill="#2E2E2E" stroke={t.ink} />
            <circle cx={p[0] - 5} cy={p[1] - 5} r={2.5} fill="#AAA" />
            <circle cx={p[0] + 5} cy={p[1] + 5} r={2.5} fill="#AAA" />
          </g>
        ) : (
          <circle key={i} cx={p[0]} cy={p[1]} r={16 + 8 * slipping} fill="none" stroke={t.hot} strokeWidth={3} opacity={slipping} />
        );
      })}
    </g>
  );
};

export const ShakeTest: React.FC<ShakeProps> = ({ from, to, capAt, labelsAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const beat = useBeat();
  const sim = solveJoint({ fy: 2 });
  const tau = from + (to - from) * Math.min(1, frame / Math.max(1, durationInFrames - 12));
  const gpx = 2600, xpx = 520;
  const g = sampleAt(sim.ground, sim.dt, tau) * gpx;
  const capK = capAt !== undefined ? prog(frame, beat(capAt), 16) : 0;
  const labelK = prog(frame, beat(labelsAt), 14);
  const Fmax = sim.peakF.rigid * 1.05;
  const tw = 640, th = 150, ty = 560;
  const panels = [
    { cx: 480, nailed: true, label: "铁件钉死", x: sim.rigid.x, f: sim.rigid.f },
    { cx: 1440, nailed: false, label: "榫卯", x: sim.joint.x, f: sim.joint.f },
  ];
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <line x1={960} x2={960} y1={20} y2={AREA_H - 20} stroke={t.ink} strokeOpacity={0.18} strokeDasharray="6 8" />
        {panels.map((pn, i) => {
          const rel = sampleAt(pn.x, sim.dt, tau) * xpx;
          const f = sampleAt(pn.f, sim.dt, tau);
          const slipping = pn.nailed ? 0 : Math.max(0, (Math.abs(f) - 1.9) / 0.1);
          const pts: P2[] = [];
          for (let j = 0; j <= 600; j++) {
            const tt = (j / 600) * 12;
            if (tt > tau) break;
            pts.push([pn.cx - tw / 2 + (tw * tt) / 12, ty + th / 2 - (sampleAt(pn.f, sim.dt, tt) / Fmax) * (th / 2 - 4)]);
          }
          const yCap = (th / 2 - 4) * (2 / Fmax);
          return (
            <g key={i}>
              <FrameDraw o={[pn.cx, 470]} s={38} g={g} rel={rel} nailed={pn.nailed} slipping={Math.min(1, slipping)} />
              <text x={pn.cx - tw / 2} y={44} opacity={labelK} fontFamily={t.font.display} fontWeight={900} fontSize={46} fill={t.ink}>
                {pn.label}
              </text>
              <rect x={pn.cx - tw / 2} y={ty} width={tw} height={th} fill="#FFFFFF" fillOpacity={0.45} stroke={t.ink} strokeOpacity={0.25} />
              <rect x={pn.cx - tw / 2} y={ty} width={(tw * sim.shakeEnd) / 12} height={th} fill={t.cool} fillOpacity={0.07} />
              <line x1={pn.cx - tw / 2} x2={pn.cx + tw / 2} y1={ty + th / 2} y2={ty + th / 2} stroke={t.ink} strokeOpacity={0.2} />
              <path d={line(pts)} stroke={pn.nailed ? t.ink : t.cool} strokeWidth={2.6} fill="none" />
              <text x={pn.cx - tw / 2 + 10} y={ty + 26} fontFamily={t.font.body} fontSize={22} fill={t.dim}>
                接头受力
              </text>
              <text x={pn.cx - tw / 2 + (tw * sim.shakeEnd) / 12 + 10} y={ty + th - 10} fontFamily={t.font.body} fontSize={22} fill={t.dim}>
                震停
              </text>
              {!pn.nailed && capK > 0 && (
                <g opacity={capK} stroke={t.hot} strokeWidth={2} strokeDasharray="8 6">
                  <line x1={pn.cx - tw / 2} x2={pn.cx - tw / 2 + tw * capK} y1={ty + th / 2 - yCap} y2={ty + th / 2 - yCap} />
                  <line x1={pn.cx - tw / 2} x2={pn.cx - tw / 2 + tw * capK} y1={ty + th / 2 + yCap} y2={ty + th / 2 + yCap} />
                  <text x={pn.cx + tw / 2 + 12} y={ty + th / 2 - yCap + 8} fontFamily={t.font.display} fontWeight={900} fontSize={28} fill={t.hot} stroke="none">
                    到这就滑
                  </text>
                </g>
              )}
            </g>
          );
        })}
        <text x={960} y={AREA_H - 6} textAnchor="middle" fontFamily={t.font.body} fontSize={22} fill={t.dim}>
          单自由度示意模型，变形放大显示，两边受力用同一个刻度
        </text>
      </svg>
    </AbsoluteFill>
  );
};

// ============ 滞回曲线：面积就是被吃掉的能量 ============

export const Hysteresis: React.FC<{ areaAt?: Beat; rigidAt?: Beat }> = ({ areaAt = 1, rigidAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const beat = useBeat();
  const sim = solveJoint({ fy: 2 });
  const tau = Math.min(sim.shakeEnd + 1, 0.3 + (sim.shakeEnd + 1) * Math.min(1, frame / Math.max(1, durationInFrames * 0.75)));
  const areaK = prog(frame, beat(areaAt), 18);
  const rigidK = prog(frame, beat(rigidAt), 14);
  const plot = (cx: number, cy: number, w: number, h: number, xs: number[], fs: number[], xm: number, fm: number, fill: boolean, col: string) => {
    const pts: P2[] = [];
    const n = Math.round(tau / sim.dt);
    for (let i = 0; i < n; i += 8) pts.push([cx + (xs[i] / xm) * (w / 2), cy - (fs[i] / fm) * (h / 2)]);
    const d = line(pts);
    return (
      <g>
        <line x1={cx - w / 2} x2={cx + w / 2} y1={cy} y2={cy} stroke={t.ink} strokeOpacity={0.35} />
        <line x1={cx} x2={cx} y1={cy - h / 2} y2={cy + h / 2} stroke={t.ink} strokeOpacity={0.35} />
        <text x={cx + w / 2} y={cy + 34} textAnchor="end" fontFamily={t.font.body} fontSize={24} fill={t.dim}>
          变形
        </text>
        <text x={cx + 12} y={cy - h / 2 + 4} fontFamily={t.font.body} fontSize={24} fill={t.dim}>
          受力
        </text>
        {fill && <path d={d} fill={t.hot} fillOpacity={0.22 * areaK} stroke="none" fillRule="nonzero" />}
        <path d={d} fill="none" stroke={col} strokeWidth={3} strokeLinejoin="round" />
      </g>
    );
  };
  const xmJ = sim.peakX.joint * 1.15, fmJ = 2 * 1.25;
  const xmR = sim.peakX.rigid * 1.1, fmR = sim.peakF.rigid * 1.1;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <g opacity={rigidK}>
          {plot(400, 360, 460, 460, sim.rigid.x, sim.rigid.f, xmR, fmR, false, t.ink)}
          <text x={400} y={60} textAnchor="middle" fontFamily={t.font.display} fontWeight={900} fontSize={44} fill={t.ink}>
            铁件钉死
          </text>
          <text x={400} y={680} textAnchor="middle" fontFamily={t.font.body} fontWeight={600} fontSize={30} fill={t.dim}>
            来回走同一条直线，接头不耗能
          </text>
        </g>
        {plot(1250, 360, 760, 520, sim.joint.x, sim.joint.f, xmJ, fmJ, true, t.cool)}
        <text x={1250} y={60} textAnchor="middle" fontFamily={t.font.display} fontWeight={900} fontSize={44} fill={t.ink}>
          榫卯
        </text>
        <g opacity={areaK}>
          <path d="M 1560 210 Q 1640 180 1700 150" stroke={t.hot} strokeWidth={2.4} fill="none" />
          <text x={1710} y={150} fontFamily={t.font.display} fontWeight={900} fontSize={38} fill={t.hot}>
            这块面积
          </text>
          <text x={1710} y={196} fontFamily={t.font.display} fontWeight={900} fontSize={38} fill={t.hot}>
            ＝被吃掉的能量
          </text>
        </g>
        <text x={1250} y={680} textAnchor="middle" fontFamily={t.font.body} fontWeight={600} fontSize={30} fill={t.dim}>
          中间「捏拢」：榫头被拔出一点，晃回来时先在缝里空滑
        </text>
      </svg>
    </AbsoluteFill>
  );
};

// ============ 柱础：柱子只是放在石头上 ============

export const BaseSlide: React.FC<{ shakeAt?: Beat; labels?: { text: string; at?: Beat }[]; caption?: string; captionAt?: Beat }> = ({ shakeAt = 1, labels = [], caption, captionAt = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const s = 46;
  const o: P2 = [620, 560];
  const k = prog(frame, beat(shakeAt), 20);
  const w = (2 * Math.PI) / (0.9 * fps);
  const g = k * 1.3 * Math.sin(w * frame);
  // 柱脚摩擦滑移：柱子跟不上地面，只跟一小部分（示意）
  const col = k * 0.35 * Math.sin(w * frame - 0.6);
  const ground: Warp = (p) => screenShift(p, g);
  const column: Warp = (p) => screenShift(p, col);
  const slideV = Math.abs(Math.cos(w * frame));
  const foot = proj(screenShift([1.15, 1.15, 1.0], col), s, o);
  const marks = labels.map((l, i) => prog(frame, beat(l.at ?? i), 14));
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <Solid plan={rect(6, 4.5)} z0={-1.4} z1={-0.8} color={STONE} s={s} o={o} warp={ground} stroke={t.ink} />
        {[-3, 0, 3].map((v) => (
          <path key={v} d={line([proj(ground([v, -4.5, -0.8]), s, o), proj(ground([v, 4.5, -0.8]), s, o)])} stroke={t.ink} strokeOpacity={0.25} />
        ))}
        <Solid plan={rect(2.1, 2.1)} z0={-0.8} z1={0} color={STONE} s={s} o={o} warp={ground} stroke={t.ink} />
        <Solid plan={ngon(1.75, 28)} z0={0} z1={0.5} topScale={0.86} color={STONE} s={s} o={o} warp={ground} stroke={t.ink} strokeWidth={0.6} />
        <Solid plan={ngon(1.5, 28)} z0={0.5} z1={1.0} color={STONE} s={s} o={o} warp={ground} stroke={t.ink} strokeWidth={0.6} />
        <Solid plan={ngon(1.15, 28)} z0={1.0} z1={11} color={WOOD} s={s} o={o} warp={column} stroke={t.ink} strokeWidth={0.6} />
        <g opacity={k * slideV} stroke={t.hot} strokeWidth={3.5} strokeLinecap="round">
          <line x1={foot[0] - 120} x2={foot[0] - 84} y1={foot[1] + 4} y2={foot[1] + 4} />
          <line x1={foot[0] + 12} x2={foot[0] + 48} y1={foot[1] + 4} y2={foot[1] + 4} />
        </g>
        {labels.map((l, i) => {
          const a = i === 0 ? proj(column([0, 1.15, 6]), s, o) : proj(ground([0, 1.75, 0.3]), s, o);
          return <Callout key={i} p={a} to={[1000, i === 0 ? 180 : 470]} text={l.text} k={marks[i]} />;
        })}
      </svg>
      {caption && <Caption text={caption} at={captionAt} x={1240} y={560} w={600} size={46} />}
    </AbsoluteFill>
  );
};

// ============ 封面 ============

export const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  const lines = timeline.title.split("\n");
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <PagodaDraw s={13} o={[1420, 1040]} />
      </svg>
      <div style={{ position: "absolute", left: 120, top: 150 }}>
        {lines.map((l, i) => (
          <div key={i} style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: i === 0 ? 190 : 92, lineHeight: 1.18, color: t.ink, letterSpacing: i === 0 ? 8 : 0 }}>
            <Rich text={l} color={t.hot} />
          </div>
        ))}
        {timeline.subtitle && <div style={{ marginTop: 34, fontFamily: t.font.body, fontSize: 46, color: t.dim, fontWeight: 600 }}>{timeline.subtitle}</div>}
        <div style={{ marginTop: 60, display: "inline-block", border: `3px solid ${t.hot}`, color: t.hot, fontFamily: t.font.display, fontWeight: 900, fontSize: 40, padding: "6px 16px", letterSpacing: 6 }}>营造</div>
      </div>
    </AbsoluteFill>
  );
};

export const SCENES = { PagodaHero, MortiseJoint, Dougong, ShakeTest, Hysteresis, BaseSlide, Cover };
