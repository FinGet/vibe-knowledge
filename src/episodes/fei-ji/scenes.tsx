import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Appear, Draw, Rich, prog, useBeat, useScene } from "../../kit";
import { useTheme } from "../../theme";
import type { Timeline } from "../../types";
import { at as posAt, solveFlow, type Flow, type Pt } from "./flow";

const AREA_H = 765;

// ============ 机翼绕流 ============
// 物理来自 Joukowski 势流解析解（flow.ts），不是手摆的动画。

type AirflowProps = {
  alpha?: number;
  /** 迎角扫动：从 alpha 变到 alphaTo，sweepAt 句开始，持续 sweepSec 秒 */
  alphaTo?: number;
  sweepAt?: number;
  sweepSec?: number;
  /** 反弯度（倒飞） */
  inverted?: boolean;
  layout?: "full" | "left";
  streamlines?: number | false;
  smoke?: number | false;
  pulse?: number | false;
  pressure?: number | false;
  downwash?: number | false;
  lift?: number | false;
  liftLabel?: string;
  myth?: number | false;
  dims?: number | false;
  caption?: string;
  captionAt?: number;
  notes?: { text: string; at?: number }[];
  /** 封面等静态场景用：所有元素直接完成 */
  still?: boolean;
};

export const Airflow: React.FC<AirflowProps> = (p) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const { fps } = { fps: 30 };
  const B = (v: number | false | undefined) => (v === false || v === undefined ? null : p.still ? -999 : beat(v));

  // 迎角（可扫动）
  let alpha = p.alpha ?? 6;
  if (p.alphaTo !== undefined) {
    const s = beat(p.sweepAt ?? 0);
    alpha = alpha + (p.alphaTo - alpha) * prog(frame, s, (p.sweepSec ?? 2.5) * fps);
    alpha = Math.round(alpha * 4) / 4;
  }
  const flow = solveFlow(alpha, { camber: p.inverted ? -0.09 : 0.09 });

  const left = p.layout === "left";
  const S = left ? 148 : 190;
  const cx = left ? 640 : 960;
  const cy = AREA_H / 2 + (left ? 0 : 10);
  const X = (x: number) => cx + x * S;
  const Y = (y: number) => cy - y * S;
  const path = (pts: Pt[]) => pts.map((q, i) => `${i ? "L" : "M"}${X(q.x).toFixed(1)},${Y(q.y).toFixed(1)}`).join(" ");
  const foil = path(flow.airfoil) + " Z";
  const le = flow.airfoil.reduce((m, q) => (q.x < m.x ? q : m));
  const te = flow.airfoil.reduce((m, q) => (q.x > m.x ? q : m));

  const clipW = left ? 1250 : 1920;
  const fade = (x: number) => Math.min(1, Math.max(0, (X(x) - 40) / 160), Math.max(0, (clipW - 40 - X(x)) / 160));

  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="14" stroke={t.ink} strokeOpacity={0.55} strokeWidth="2" />
          </pattern>
          <clipPath id="view">
            <rect x={0} y={0} width={clipW} height={AREA_H} />
          </clipPath>
          <filter id="soft" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <linearGradient id="fadeX" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.07" stopColor="#fff" stopOpacity="1" />
            <stop offset={left ? 0.8 : 0.93} stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fadeY" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.1" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.9" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id="fadeM" maskUnits="userSpaceOnUse" x={0} y={0} width={clipW} height={AREA_H}>
            <rect width={clipW} height={AREA_H} fill="url(#fadeX)" />
          </mask>
          <mask id="fadeM2" maskUnits="userSpaceOnUse" x={0} y={0} width={clipW} height={AREA_H}>
            <rect width={clipW} height={AREA_H} fill="url(#fadeY)" />
          </mask>
          <marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
        </defs>
        <g clipPath="url(#view)" mask="url(#fadeM)"><g mask="url(#fadeM2)">
          {B(p.pressure) !== null && <Pressure flow={flow} X={X} Y={Y} S={S} cx={cx} cy={cy} w={clipW} o={prog(frame, B(p.pressure)!, 24)} />}
          {B(p.streamlines) !== null &&
            flow.lines.map((l, i) => (
              <Draw key={i} d={path(l.pts.filter((_, k) => k % 3 === 0))} stroke={t.ink} strokeOpacity={0.26} strokeWidth={1.6} fill="none" length={4200} progress={prog(frame, B(p.streamlines)! + i * 0.6, 40)} />
            ))}
          {B(p.smoke) !== null && <Smoke flow={flow} X={X} Y={Y} fade={fade} frame={frame} start={B(p.smoke)!} color={t.cool} />}
          {B(p.downwash) !== null && <Quiver flow={flow} X={X} Y={Y} S={S} start={B(p.downwash)!} frame={frame} color={t.cool} w={clipW} />}
        </g></g>
        {B(p.pulse) !== null && <Pulse flow={flow} X={X} Y={Y} start={B(p.pulse)!} frame={frame} te={te} />}
        {/* 翼型剖面：轮廓 + 剖面线 */}
        <path d={foil} fill={t.bg} />
        <path d={foil} fill="url(#hatch)" opacity={p.still ? 1 : prog(frame, 6, 16)} />
        <Draw d={foil} stroke={t.ink} strokeWidth={3} fill="none" length={2400} progress={p.still ? 1 : prog(frame, 0, 18)} />
        {B(p.myth) !== null && <Myth flow={flow} X={X} Y={Y} le={le} te={te} start={B(p.myth)!} frame={frame} />}
        {B(p.dims) !== null && <Dims le={le} te={te} X={X} Y={Y} alpha={alpha} start={B(p.dims)!} frame={frame} />}
        {B(p.lift) !== null && <LiftArrow flow={flow} X={X} Y={Y} start={B(p.lift)!} frame={frame} label={p.liftLabel ?? "升力"} />}
      </svg>
      {(p.caption || p.notes) && (
        <div style={{ position: "absolute", left: left ? 1270 : 160, right: 120, top: left ? 0 : undefined, bottom: left ? 0 : 30, display: "flex", flexDirection: "column", justifyContent: left ? "center" : "flex-end", gap: 28 }}>
          {p.caption && (
            <Appear at={p.captionAt ?? 0.5}>
              <div style={{ fontFamily: t.font.display, fontWeight: 600, fontSize: 48, lineHeight: 1.45, color: t.ink }}>
                <Rich text={p.caption} />
              </div>
            </Appear>
          )}
          {p.notes?.map((n, i) => (
            <Appear key={i} at={n.at ?? i + 1}>
              <div style={{ display: "flex", gap: 16, fontFamily: t.font.body, fontSize: 36, lineHeight: 1.5, color: t.dim }}>
                <span style={{ flex: "0 0 24px", height: 2, marginTop: 26, background: t.dim }} />
                <span>
                  <Rich text={n.text} />
                </span>
              </div>
            </Appear>
          ))}
        </div>
      )}
    </AbsoluteFill>
  );
};

type Map2 = { X: (x: number) => number; Y: (y: number) => number };

/** 压强场：低压（吸力）用热色，高压用冷色，柔化成「风洞油流」的质感。 */
const Pressure: React.FC<Map2 & { flow: Flow; S: number; cx: number; cy: number; w: number; o: number }> = ({ flow, X, Y, S, cx, cy, w, o }) => {
  const t = useTheme();
  const cells = useMemo(() => {
    const out: { x: number; y: number; c: string; a: number }[] = [];
    const step = 22;
    for (let py = 0; py < AREA_H; py += step) {
      for (let px = 0; px < w; px += step) {
        const x = (px + step / 2 - cx) / S;
        const y = (cy - (py + step / 2)) / S;
        const cp = flow.cp(x, y);
        if (cp === null) continue;
        if (cp < -0.05) out.push({ x: px, y: py, c: t.hot, a: Math.min(0.85, -cp * 0.62) });
        else if (cp > 0.05) out.push({ x: px, y: py, c: t.cool, a: Math.min(0.7, cp * 0.9) });
      }
    }
    return out;
  }, [flow, S, cx, cy, w, t.hot, t.cool]);
  return (
    <g filter="url(#soft)" opacity={o}>
      {cells.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={23} height={23} fill={c.c} opacity={c.a} />
      ))}
      {/* 防止 X/Y 未使用的 lint：压强图只依赖像素网格 */}
      <rect x={X(0)} y={Y(0)} width={0} height={0} />
    </g>
  );
};

/** 烟线：沿流线运动的短划，速度越快划痕越长。 */
const Smoke: React.FC<Map2 & { flow: Flow; fade: (x: number) => number; frame: number; start: number; color: string }> = ({ flow, X, Y, fade, frame, start, color }) => {
  const ts = 0.05;
  const T = flow.lines[0].pts.length * flow.dt;
  const gap = 0.55;
  const appear = prog(frame, start, 20);
  const els: React.ReactNode[] = [];
  flow.lines.forEach((l, li) => {
    const n = Math.floor(T / gap);
    for (let k = 0; k < n; k++) {
      const tau = (((frame - start) * ts + k * gap + li * 0.17) % T + T) % T;
      if (tau < 0.15) continue;
      const a = posAt(l.pts, flow.dt, tau);
      const b = posAt(l.pts, flow.dt, tau - 0.14);
      const o = fade(a.x) * appear;
      if (o <= 0.02) continue;
      els.push(<line key={`${li}-${k}`} x1={X(b.x)} y1={Y(b.y)} x2={X(a.x)} y2={Y(a.y)} stroke={color} strokeWidth={3.2} strokeLinecap="round" opacity={0.85 * o} />);
    }
  });
  return <g>{els}</g>;
};

/** 同时释放的一排烟：证伪「等时假说」。 */
const Pulse: React.FC<Map2 & { flow: Flow; start: number; frame: number; te: Pt }> = ({ flow, X, Y, start, frame, te }) => {
  const t = useTheme();
  const over = flow.lines.filter((l) => l.over);
  const under = flow.lines.filter((l) => !l.over);
  // 贴上表面的烟越过后缘 0.9 个单位时定格，留出时间看清差距
  const iStop = over[0].pts.findIndex((q) => q.x > te.x + 0.9);
  const tauStop = (iStop > 0 ? iStop : over[0].pts.length - 1) * flow.dt;
  const tau = Math.min(tauStop, 1.6 + Math.max(0, frame - start) * 0.05);
  const frozen = tau >= tauStop;
  const ptsOver = over.map((l) => posAt(l.pts, flow.dt, tau));
  const ptsUnder = under.map((l) => posAt(l.pts, flow.dt, tau));
  const poly = (ps: Pt[]) => ps.map((q, i) => `${i ? "L" : "M"}${X(q.x)},${Y(q.y)}`).join(" ");
  const hiTop = posAt(over[0].pts, flow.dt, tau);
  const hiBot = posAt(under[under.length - 1].pts, flow.dt, tau);
  const o = prog(frame, start, 8);
  return (
    <g opacity={o}>
      <path d={poly([...ptsUnder].reverse())} stroke={t.cool} strokeWidth={3} fill="none" />
      <path d={poly(ptsOver)} stroke={t.cool} strokeWidth={3} fill="none" />
      {[...ptsOver, ...ptsUnder].map((q, i) => (
        <circle key={i} cx={X(q.x)} cy={Y(q.y)} r={5} fill={t.cool} />
      ))}
      <circle cx={X(hiTop.x)} cy={Y(hiTop.y)} r={11} fill={t.hot} />
      <circle cx={X(hiBot.x)} cy={Y(hiBot.y)} r={11} fill={t.ink} />
      <text x={X(hiTop.x)} y={Y(hiTop.y) - 26} fill={t.hot} fontSize={34} fontWeight={700} textAnchor="middle" fontFamily={t.font.body}>上方</text>
      <text x={X(hiBot.x)} y={Y(hiBot.y) + 52} fill={t.ink} fontSize={34} fontWeight={700} textAnchor="middle" fontFamily={t.font.body}>下方</text>
      {/* 后缘基准线 + 差距标注 */}
      <line x1={X(te.x)} x2={X(te.x)} y1={Y(te.y) - 240} y2={Y(te.y) + 200} stroke={t.ink} strokeOpacity={0.6} strokeWidth={2} strokeDasharray="10 8" />
      <text x={X(te.x)} y={Y(te.y) + 236} fill={t.dim} fontSize={30} textAnchor="middle" fontFamily={t.font.body}>后缘</text>
      {frozen && (
        <g opacity={prog(frame, start + (tauStop - 1.6) / 0.05, 12)}>
          <line x1={X(hiBot.x)} x2={X(hiTop.x)} y1={Y(te.y) - 300} y2={Y(te.y) - 300} stroke={t.hot} strokeWidth={3} markerStart="url(#ah)" markerEnd="url(#ah)" />
          <text x={(X(hiBot.x) + X(hiTop.x)) / 2} y={Y(te.y) - 320} fill={t.hot} fontSize={38} fontWeight={800} textAnchor="middle" fontFamily={t.font.display}>上方领先这么多</text>
        </g>
      )}
    </g>
  );
};

/** 速度方向箭头场：前方上洗、后方下洗。为了看得见，竖直分量放大 2 倍。 */
const Quiver: React.FC<Map2 & { flow: Flow; S: number; start: number; frame: number; color: string; w: number }> = ({ flow, X, Y, S, start, frame, color, w }) => {
  const t = useTheme();
  const arrows = useMemo(() => {
    const out: { x: number; y: number; ang: number }[] = [];
    for (let gx = -4.6; gx <= 4.8; gx += 0.6) {
      for (let gy = -1.6; gy <= 1.65; gy += 0.55) {
        if (X(gx) > w - 60) continue;
        const v = flow.vel(gx, gy);
        if (!v) continue;
        if (Math.abs(gx) < 2.3 && Math.abs(gy) < 0.45) continue;
        out.push({ x: gx, y: gy, ang: Math.atan2(v.y * 2, v.x) });
      }
    }
    return out;
  }, [flow, X, w]);
  return (
    <g>
      {arrows.map((a, i) => {
        const o = prog(frame, start + (a.x + 4.6) * 4, 10);
        const len = 0.34 * S;
        const x0 = X(a.x), y0 = Y(a.y);
        const down = a.x > 1.6 && a.ang < -0.04;
        return (
          <line key={i} x1={x0 - (Math.cos(a.ang) * len) / 2} y1={y0 + (Math.sin(a.ang) * len) / 2} x2={x0 + (Math.cos(a.ang) * len) / 2} y2={y0 - (Math.sin(a.ang) * len) / 2} stroke={down ? t.hot : color} strokeOpacity={down ? 0.95 : 0.7} strokeWidth={down ? 4 : 3} markerEnd="url(#ah)" opacity={o} />
        );
      })}
    </g>
  );
};

/** 等时假说的示意：上下两条路程。 */
const Myth: React.FC<Map2 & { flow: Flow; le: Pt; te: Pt; start: number; frame: number }> = ({ flow, X, Y, le, te, start, frame }) => {
  const t = useTheme();
  const iLe = flow.airfoil.indexOf(le);
  const iTe = flow.airfoil.indexOf(te);
  const ring = flow.airfoil;
  const seg = (a: number, b: number) => {
    const out: Pt[] = [];
    for (let i = a; i !== b; i = (i + 1) % ring.length) out.push(ring[i]);
    out.push(ring[b]);
    return out;
  };
  // 上表面：后缘 → 前缘（参数方向逆时针），下表面：前缘 → 后缘
  const upper = seg(iTe, iLe).map((q) => ({ x: q.x, y: q.y + 0.09 }));
  const lower = seg(iLe, iTe).map((q) => ({ x: q.x, y: q.y - 0.09 }));
  const d = (ps: Pt[]) => ps.map((q, i) => `${i ? "L" : "M"}${X(q.x)},${Y(q.y)}`).join(" ");
  const top = Math.max(...upper.map((q) => q.y));
  const bot = Math.min(...lower.map((q) => q.y));
  return (
    <g fontFamily={t.font.body}>
      <Draw d={d([...upper].reverse())} stroke={t.hot} strokeWidth={6} strokeDasharray="2 14" fill="none" strokeLinecap="round" length={1600} progress={prog(frame, start, 30)} />
      <Draw d={d(lower)} stroke={t.cool} strokeWidth={6} fill="none" strokeLinecap="round" length={1600} progress={prog(frame, start + 10, 30)} />
      <g opacity={prog(frame, start + 20, 10)}>
        <text x={X(0)} y={Y(top) - 34} fill={t.hot} fontSize={38} fontWeight={700} textAnchor="middle">上表面：路程长</text>
        <text x={X(0)} y={Y(bot) + 62} fill={t.cool} fontSize={38} fontWeight={700} textAnchor="middle">下表面：路程短</text>
      </g>
      <g opacity={prog(frame, start + 40, 10)}>
        <circle cx={X(te.x)} cy={Y(te.y)} r={16} fill="none" stroke={t.ink} strokeWidth={3} />
        <text x={X(te.x) + 34} y={Y(te.y) + 12} fill={t.ink} fontSize={38} fontWeight={700}>同时到达？</text>
      </g>
    </g>
  );
};

/** 尺寸标注：弦长 + 迎角。 */
const Dims: React.FC<Map2 & { le: Pt; te: Pt; alpha: number; start: number; frame: number }> = ({ le, te, X, Y, alpha, start, frame }) => {
  const t = useTheme();
  const o = prog(frame, start, 14);
  const r = 150;
  const a = (alpha * Math.PI) / 180;
  const x0 = X(le.x), y0 = Y(le.y);
  return (
    <g opacity={o} stroke={t.ink} fill="none" fontFamily={t.font.num}>
      {/* 弦线 */}
      <line x1={x0} y1={y0} x2={X(te.x)} y2={Y(te.y)} strokeDasharray="18 6 4 6" strokeOpacity={0.8} strokeWidth={1.6} />
      {/* 来流方向基准线 */}
      <line x1={x0} y1={y0} x2={x0 + r + 60} y2={y0} strokeOpacity={0.6} strokeWidth={1.6} />
      <path d={`M ${x0 + r} ${y0} A ${r} ${r} 0 0 0 ${x0 + r * Math.cos(a)} ${y0 - r * Math.sin(a)}`} stroke={t.hot} strokeWidth={3} />
      <text x={x0 - 30} y={y0 + 70} fill={t.hot} stroke="none" fontSize={40} fontWeight={600} textAnchor="end">
        迎角 {alpha.toFixed(alpha % 1 ? 1 : 0)}°
      </text>
    </g>
  );
};

const LiftArrow: React.FC<Map2 & { flow: Flow; start: number; frame: number; label: string }> = ({ flow, X, Y, start, frame, label }) => {
  const t = useTheme();
  const g = prog(frame, start, 18);
  const top = Math.max(...flow.airfoil.filter((q) => Math.abs(q.x) < 0.4).map((q) => q.y));
  const len = Math.max(40, flow.gamma * 62) * g;
  const x = X(0.15), y = Y(top) - 18;
  return (
    <g opacity={g > 0 ? 1 : 0}>
      <line x1={x} y1={y} x2={x} y2={y - len} stroke={t.hot} strokeWidth={9} markerEnd="url(#ah)" />
      <text x={x + 26} y={y - len + 20} fill={t.hot} fontSize={44} fontWeight={800} fontFamily={t.font.display}>{label}</text>
    </g>
  );
};

// ============ 四个力 ============

export const FourForces: React.FC<{ caption?: string }> = ({ caption }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const ox = 300, oy = 150;
  const draw = prog(frame, 0, 36);
  const forces = [
    { label: "升力", dx: 0, dy: -1, len: 230, color: t.hot, at: 0.3 },
    { label: "重力", dx: 0, dy: 1, len: 230, color: t.ink, at: 0.55 },
    { label: "推力", dx: 1, dy: 0, len: 300, color: t.cool, at: 1 },
    { label: "阻力", dx: -1, dy: 0, len: 300, color: t.ink, at: 1.4 },
  ];
  const cgx = ox + 520 * 1.3, cgy = oy + 142 * 1.3;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H}>
        <defs>
          <marker id="ah4" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
        </defs>
        <g transform={`translate(${ox} ${oy}) scale(1.3)`} stroke={t.ink} strokeWidth={2.4} fill="none" strokeLinejoin="round">
          <Draw d="M70 112 L860 112 C930 112 975 128 990 150 C975 166 940 174 900 174 L170 174 C120 174 80 160 42 132 L34 112 Z" progress={draw} length={2200} />
          <Draw d="M150 112 L58 18 L102 18 L236 112" progress={draw} length={600} />
          <Draw d="M40 126 L150 126" progress={draw} length={200} strokeWidth={5} />
          <Draw d="M380 162 L600 162 L660 170 L420 172 Z" progress={draw} length={700} />
          <Draw d="M478 176 L598 176 C612 176 616 196 600 200 L478 200 C466 200 466 176 478 176 Z" progress={draw} length={400} />
          <Draw d="M930 126 L962 126 L972 138 L936 138 Z" progress={draw} length={140} />
          <g opacity={prog(frame, 20, 15)}>
            {Array.from({ length: 26 }, (_, i) => (
              <circle key={i} cx={250 + i * 24} cy={132} r={4} strokeWidth={1.6} />
            ))}
            <rect x={880} y={120} width={20} height={40} strokeWidth={1.6} />
            <rect x={200} y={120} width={20} height={40} strokeWidth={1.6} />
          </g>
        </g>
        <circle cx={cgx} cy={cgy} r={13} fill={t.bg} stroke={t.ink} strokeWidth={3} />
        <path d={`M ${cgx} ${cgy - 13} A 13 13 0 0 1 ${cgx + 13} ${cgy} L ${cgx} ${cgy} Z M ${cgx} ${cgy + 13} A 13 13 0 0 1 ${cgx - 13} ${cgy} L ${cgx} ${cgy} Z`} fill={t.ink} />
        {forces.map((f, i) => {
          const g = prog(frame, beat(f.at), 16);
          const x1 = cgx + f.dx * 26, y1 = cgy + f.dy * 26;
          const x2 = x1 + f.dx * f.len * g, y2 = y1 + f.dy * f.len * g;
          return (
            <g key={i} opacity={g > 0 ? 1 : 0}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={f.color} strokeWidth={8} markerEnd="url(#ah4)" />
              <text x={x2 + (f.dx === 0 ? 24 : f.dx * -10)} y={y2 + (f.dy === 0 ? 62 : f.dy * 8 + 14)} fill={f.color} fontSize={46} fontWeight={800} fontFamily={t.font.display} textAnchor={f.dx < 0 ? "end" : "start"} stroke={t.bg} strokeWidth={10} paintOrder="stroke">
                {f.label}
              </text>
            </g>
          );
        })}
      </svg>
      {caption && (
        <div style={{ position: "absolute", left: 160, bottom: 24 }}>
          <Appear at={1.6}>
            <div style={{ fontFamily: t.font.display, fontWeight: 600, fontSize: 50, color: t.ink }}>
              <Rich text={caption} />
            </div>
          </Appear>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ============ 牛顿第三定律：推空气向下 = 被空气推向上 ============

export const ActionReaction: React.FC<{ left: string; right: string }> = ({ left, right }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const s1 = beat(0.15), s2 = beat(0.55);
  const push = prog(frame, s1, 45);
  const lift = prog(frame, s2, 18);
  const foil = solveFlow(7).airfoil;
  const S = 130, ox = 470, oy = 250;
  const d = foil.map((q, i) => `${i ? "L" : "M"}${(ox + q.x * S).toFixed(1)},${(oy - q.y * S).toFixed(1)}`).join(" ") + " Z";
  // 被推下去的一团空气：6×9 的点阵，越往下越散
  const dots = Array.from({ length: 54 }, (_, i) => {
    const cx = i % 9, cy = Math.floor(i / 9);
    const spread = 1 + push * 0.35;
    return { x: ox - 136 + cx * 34 * spread - push * 40, y: oy + 90 + cy * 30 * spread + push * 200 };
  });
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <marker id="ahN" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
          </marker>
          <pattern id="hatchN" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="14" stroke={t.ink} strokeOpacity={0.55} strokeWidth="2" />
          </pattern>
        </defs>
        {dots.map((q, i) => (
          <circle key={i} cx={q.x} cy={q.y} r={6} fill={t.cool} opacity={0.9 - push * 0.35} />
        ))}
        <path d={d} fill={t.bg} />
        <path d={d} fill="url(#hatchN)" />
        <path d={d} fill="none" stroke={t.ink} strokeWidth={3} />
        <g opacity={push > 0 ? 1 : 0}>
          <line x1={ox + 250} y1={oy + 70} x2={ox + 250} y2={oy + 70 + 300 * push} stroke={t.cool} strokeWidth={9} markerEnd="url(#ahN)" />
        </g>
        <g opacity={lift > 0 ? 1 : 0}>
          <line x1={ox} y1={oy - 60} x2={ox} y2={oy - 60 - 190 * lift} stroke={t.hot} strokeWidth={10} markerEnd="url(#ahN)" />
        </g>
        {/* 作用力与反作用力：大小相等 */}
        <g opacity={prog(frame, s2 + 20, 12)} stroke={t.ink} strokeOpacity={0.6} strokeWidth={1.5} fill="none">
          <line x1={ox + 330} y1={oy - 250} x2={ox + 330} y2={oy + 370} strokeDasharray="6 8" />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 1060, right: 140, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 56 }}>
        <Appear at={0}>
          <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.dim, letterSpacing: 2 }}>牛顿第三定律</div>
        </Appear>
        <Appear at={0.15}>
          <div style={{ fontFamily: t.font.display, fontWeight: 600, fontSize: 56, color: t.ink, lineHeight: 1.35 }}>
            <Rich text={left} color={t.cool} />
          </div>
        </Appear>
        <Appear at={0.55}>
          <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 64, color: t.ink, lineHeight: 1.35 }}>
            <Rich text={right} color={t.hot} />
          </div>
        </Appear>
      </div>
    </AbsoluteFill>
  );
};

// ============ 封面 ============

export const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, height: AREA_H, transform: "translateX(330px) scale(1.0)" }}>
        <Airflow alpha={7} streamlines={0} smoke={0} pressure={0} lift={0} still layout="full" />
      </div>
      <div style={{ position: "absolute", left: 130, top: 120 }}>
        <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 150, lineHeight: 1.08, color: t.ink, textShadow: `0 4px 0 ${t.bg}` }}>
          {timeline.title.split("\n").map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
        {timeline.subtitle && <div style={{ marginTop: 28, fontFamily: t.font.body, fontSize: 52, color: t.dim, fontWeight: 500 }}>{timeline.subtitle}</div>}
      </div>
    </AbsoluteFill>
  );
};

export const SCENES = { Airflow, FourForces, ActionReaction, Cover };
