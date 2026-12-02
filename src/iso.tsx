import React from "react";

// ============ 等轴测小引擎 ============
// 右手坐标：x 朝屏幕右下，y 朝屏幕左下，z 朝上。单位随意（通常用米），s 是每单位多少像素。
// 这是真正的正交投影：三个轴的单位长度在屏幕上一样长，球投影成半径 r·s 的圆。
// 观察方向来自 +x +y +z，所以能看见物体的 +x 面（屏幕右侧）、+y 面（屏幕左侧）和顶面。

export const C30 = Math.cos(Math.PI / 6);
export type V3 = [number, number, number];
export type P2 = [number, number];

export const proj = (p: V3, s = 1, o: P2 = [0, 0]): P2 => [o[0] + (p[0] - p[1]) * C30 * s, o[1] + (p[0] + p[1]) * 0.5 * s - p[2] * s];

export const poly = (pts: P2[]) => `M ${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ")} Z`;
export const line = (pts: P2[]) => `M ${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ")}`;

/** 沿屏幕水平方向平移 d 个单位（等轴图里「左右晃」最自然的方向）。 */
export const screenShift = (p: V3, d: number): V3 => [p[0] + d / (2 * C30), p[1] - d / (2 * C30), p[2]];

const hex = (c: string) => {
  const m = c.replace("#", "");
  const n = parseInt(m.length === 3 ? m.split("").map((x) => x + x).join("") : m, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** 调亮（k>0，混白）或调暗（k<0，混黑）。 */
export const shade = (c: string, k: number) => {
  const [r, g, b] = hex(c);
  const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};

export type Warp = (p: V3) => V3;
const id: Warp = (p) => p;

export type BlockProps = {
  /** 中心 [x, y] */
  c: P2;
  z0: number;
  z1: number;
  /** 底面半宽 [hx, hy] */
  b0: P2;
  /** 顶面半宽，默认同底面（长方体），不同就是棱台 */
  b1?: P2;
  color: string;
  s: number;
  o?: P2;
  warp?: Warp;
  stroke?: string;
  strokeWidth?: number;
  /** 侧面画几条楼层线 */
  floors?: number;
  floorOpacity?: number;
  /** 不画顶面 */
  noTop?: boolean;
  opacity?: number;
};

/** 长方体 / 棱台：画 +y 面（左，亮）、+x 面（右，暗）和顶面。 */
export const Block: React.FC<BlockProps> = ({ c, z0, z1, b0, b1 = b0, color, s, o = [0, 0], warp = id, stroke = "#1F2633", strokeWidth = 1.4, floors = 0, floorOpacity = 0.28, noTop, opacity = 1 }) => {
  const P = (x: number, y: number, z: number) => proj(warp([x, y, z]), s, o);
  const [x, y] = c;
  const L = [P(x - b0[0], y + b0[1], z0), P(x + b0[0], y + b0[1], z0), P(x + b1[0], y + b1[1], z1), P(x - b1[0], y + b1[1], z1)];
  const R = [P(x + b0[0], y + b0[1], z0), P(x + b0[0], y - b0[1], z0), P(x + b1[0], y - b1[1], z1), P(x + b1[0], y + b1[1], z1)];
  const T = [P(x - b1[0], y - b1[1], z1), P(x + b1[0], y - b1[1], z1), P(x + b1[0], y + b1[1], z1), P(x - b1[0], y + b1[1], z1)];
  const lines: string[] = [];
  for (let k = 1; k < floors; k++) {
    const f = k / floors;
    const z = z0 + (z1 - z0) * f;
    const hx = b0[0] + (b1[0] - b0[0]) * f, hy = b0[1] + (b1[1] - b0[1]) * f;
    lines.push(line([P(x - hx, y + hy, z), P(x + hx, y + hy, z), P(x + hx, y - hy, z)]));
  }
  return (
    <g opacity={opacity} strokeLinejoin="round">
      <path d={poly(L)} fill={shade(color, 0.12)} stroke={stroke} strokeWidth={strokeWidth} />
      <path d={poly(R)} fill={shade(color, -0.16)} stroke={stroke} strokeWidth={strokeWidth} />
      {lines.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={stroke} strokeOpacity={floorOpacity} strokeWidth={1} />
      ))}
      {!noTop && <path d={poly(T)} fill={shade(color, 0.38)} stroke={stroke} strokeWidth={strokeWidth} />}
    </g>
  );
};

/** 地面菱形网格。 */
export const Ground: React.FC<{ s: number; o?: P2; half: number; step: number; color: string; opacity?: number }> = ({ s, o = [0, 0], half, step, color, opacity = 0.18 }) => {
  const ls: string[] = [];
  for (let v = -half; v <= half + 1e-6; v += step) {
    ls.push(line([proj([v, -half, 0], s, o), proj([v, half, 0], s, o)]));
    ls.push(line([proj([-half, v, 0], s, o), proj([half, v, 0], s, o)]));
  }
  const edge = poly([proj([-half, -half, 0], s, o), proj([half, -half, 0], s, o), proj([half, half, 0], s, o), proj([-half, half, 0], s, o)]);
  return (
    <g>
      <path d={edge} fill={color} fillOpacity={0.05} stroke="none" />
      {ls.map((d, i) => (
        <path key={i} d={d} stroke={color} strokeOpacity={opacity} strokeWidth={1} fill="none" />
      ))}
    </g>
  );
};

/** 金属球：径向渐变 + 可选的叠层钢板线。 */
export const Ball: React.FC<{ cx: number; cy: number; r: number; id: string; plates?: number; stroke?: string; glow?: number; colors?: [string, string, string] }> = ({
  cx,
  cy,
  r,
  id: gid,
  plates = 0,
  stroke = "#1F2633",
  glow = 0,
  colors = ["#FFE6A8", "#EFA53A", "#A9520C"],
}) => (
  <g>
    <defs>
      <radialGradient id={`ball-${gid}`} cx="0.36" cy="0.3" r="0.8">
        <stop offset="0" stopColor={colors[0]} />
        <stop offset="0.5" stopColor={colors[1]} />
        <stop offset="1" stopColor={colors[2]} />
      </radialGradient>
      <clipPath id={`ballclip-${gid}`}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
    </defs>
    {glow > 0 && <circle cx={cx} cy={cy} r={r * (1.6 + glow)} fill={colors[1]} opacity={0.18 * glow} />}
    <circle cx={cx} cy={cy} r={r} fill={`url(#ball-${gid})`} stroke={stroke} strokeWidth={1.6} />
    {plates > 0 && (
      <g clipPath={`url(#ballclip-${gid})`} stroke={stroke} strokeOpacity={0.22} strokeWidth={1}>
        {Array.from({ length: plates - 1 }, (_, i) => {
          const y = cy - r + ((i + 1) * 2 * r) / plates;
          return <line key={i} x1={cx - r} x2={cx + r} y1={y} y2={y} />;
        })}
      </g>
    )}
  </g>
);

// ---------- 通用多边形柱体 / 棱台 ----------
// plan：俯视多边形（逆时针，x/y），从 z0 拉伸到 z1；topScale < 1 就是棱台（屋顶、斗）。
// 背面剔除按屏幕投影方向判断，所以凸形体不用排序；光照按面法线算明暗。

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const LIGHT: V3 = (() => {
  const v: V3 = [-0.35, 0.75, 1.1];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

export type SolidProps = {
  plan: P2[];
  z0: number;
  z1: number;
  /** 顶面相对底面的缩放（围绕 c） */
  topScale?: number;
  c?: P2;
  color: string;
  s: number;
  o?: P2;
  warp?: Warp;
  /** 额外平移 */
  at?: V3;
  stroke?: string;
  strokeWidth?: number;
  /** 侧面竖向分格线（柱子、门窗） */
  bays?: number;
  noTop?: boolean;
  opacity?: number;
};

export const Solid: React.FC<SolidProps> = ({ plan, z0, z1, topScale = 1, c = [0, 0], color, s, o = [0, 0], warp = (p) => p, at = [0, 0, 0], stroke = "#2A2522", strokeWidth = 1.3, bays = 0, noTop, opacity = 1 }) => {
  const n = plan.length;
  const B: V3[] = plan.map(([x, y]) => [x + at[0], y + at[1], z0 + at[2]]);
  const T: V3[] = plan.map(([x, y]) => [c[0] + (x - c[0]) * topScale + at[0], c[1] + (y - c[1]) * topScale + at[1], z1 + at[2]]);
  const P = (p: V3) => proj(warp(p), s, o);
  const faces: { pts: V3[]; kind: "side" | "top" | "bot" }[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push({ pts: [B[i], B[j], T[j], T[i]], kind: "side" });
  }
  if (!noTop) faces.push({ pts: [...T], kind: "top" });
  faces.push({ pts: [...B].reverse(), kind: "bot" });
  const out: React.ReactNode[] = [];
  faces.forEach((f, k) => {
    const nrm = cross(sub(f.pts[1], f.pts[0]), sub(f.pts[f.pts.length - 1], f.pts[0]));
    // 观察方向（指向观察者）是 (1,1,1)
    if (nrm[0] + nrm[1] + nrm[2] <= 1e-9) return;
    const len = Math.hypot(...nrm) || 1;
    const lit = (nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2]) / len;
    const fill = shade(color, Math.max(-0.4, Math.min(0.42, (lit - 0.35) * 0.75)));
    const pts2 = f.pts.map(P);
    out.push(<path key={k} d={poly(pts2)} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />);
    if (f.kind === "side" && bays > 1) {
      for (let b = 1; b < bays; b++) {
        const u = b / bays;
        const a3: V3 = [f.pts[0][0] + (f.pts[1][0] - f.pts[0][0]) * u, f.pts[0][1] + (f.pts[1][1] - f.pts[0][1]) * u, f.pts[0][2]];
        const b3: V3 = [f.pts[3][0] + (f.pts[2][0] - f.pts[3][0]) * u, f.pts[3][1] + (f.pts[2][1] - f.pts[3][1]) * u, f.pts[3][2]];
        out.push(<path key={`${k}b${b}`} d={line([P(a3), P(b3)])} stroke={stroke} strokeOpacity={0.35} strokeWidth={1} />);
      }
    }
  });
  return <g opacity={opacity}>{out}</g>;
};

/** 正多边形 / 圆（n 足够大）。 */
export const ngon = (r: number, n: number, rot = 0, c: P2 = [0, 0]): P2[] => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(rot + (i * 2 * Math.PI) / n), c[1] + r * Math.sin(rot + (i * 2 * Math.PI) / n)]);
/** 轴对齐矩形（中心 c，半宽 hx/hy）。 */
export const rect = (hx: number, hy: number, c: P2 = [0, 0]): P2[] => [
  [c[0] - hx, c[1] - hy],
  [c[0] + hx, c[1] - hy],
  [c[0] + hx, c[1] + hy],
  [c[0] - hx, c[1] + hy],
];
