// Joukowski 翼型的势流解析解。
// ζ 平面：绕圆柱（圆心 μ，半径 a）的流动 + 环量 Γ；z = ζ + 1/ζ 映射成翼型。
// 库塔条件：后缘 ζ=1 处速度为零，由此唯一确定 Γ。升力 L = ρUΓ（库塔-茹科夫斯基定理）。
// 输出都在「世界坐标」：来流水平向右，翼型按迎角抬头。

type Cx = [number, number];
const add = (a: Cx, b: Cx): Cx => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Cx, b: Cx): Cx => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: Cx, b: Cx): Cx => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const conj = (a: Cx): Cx => [a[0], -a[1]];
const abs2 = (a: Cx) => a[0] * a[0] + a[1] * a[1];
const cis = (t: number): Cx => [Math.cos(t), Math.sin(t)];
const csqrt = (a: Cx): Cx => {
  const r = Math.sqrt(abs2(a));
  return [Math.sqrt(Math.max(0, (r + a[0]) / 2)), (a[1] < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a[0]) / 2))];
};

export type Pt = { x: number; y: number };
export type Flow = {
  alphaDeg: number;
  gamma: number;
  /** 翼型轮廓（世界坐标） */
  airfoil: Pt[];
  /** 每条流线：等时间间隔采样的位置（世界坐标） */
  lines: { seedY: number; pts: Pt[]; over: boolean }[];
  dt: number;
  /** 世界坐标处的压强系数 Cp（翼型内部返回 null） */
  cp: (x: number, y: number) => number | null;
  /** 世界坐标处的速度 */
  vel: (x: number, y: number) => Pt | null;
};

const cache = new Map<string, Flow>();

export function solveFlow(alphaDeg: number, opts: { camber?: number; thickness?: number; seeds?: number[]; tMax?: number } = {}): Flow {
  const camber = opts.camber ?? 0.09;
  const thickness = opts.thickness ?? 0.09;
  const key = JSON.stringify([alphaDeg.toFixed(2), camber, thickness, opts.seeds, opts.tMax]);
  const hit = cache.get(key);
  if (hit) return hit;

  const alpha = (alphaDeg * Math.PI) / 180;
  const mu: Cx = [-thickness, camber];
  const a = Math.sqrt(abs2(sub([1, 0], mu)));
  const eNeg = cis(-alpha);
  const ePos = cis(alpha);
  // 库塔条件
  const zeta0: Cx = [1, 0];
  const d0 = sub(zeta0, mu);
  const base0 = sub(eNeg, div(mul([a * a, 0], ePos), mul(d0, d0)));
  // iΓ/(2π d0) = -base0 → Γ = -base0 · 2π d0 / i
  const gammaC = div(mul([-2 * Math.PI, 0], mul(base0, d0)), [0, 1]);
  const gamma = gammaC[0];

  const dWdz = (zeta: Cx): Cx => {
    const d = sub(zeta, mu);
    return add(sub(eNeg, div(mul([a * a, 0], ePos), mul(d, d))), div([0, gamma / (2 * Math.PI)], d));
  };
  const dzdzeta = (zeta: Cx): Cx => sub([1, 0], div([1, 0], mul(zeta, zeta)));
  // 机体坐标 ↔ 世界坐标：世界 = 机体 · e^{-iα}
  const toWorld = (z: Cx): Pt => {
    const r = mul(z, eNeg);
    return { x: r[0], y: r[1] };
  };
  const toBody = (p: Pt): Cx => mul([p.x, p.y], ePos);
  const zetaOf = (z: Cx): Cx | null => {
    const s = csqrt(sub(mul(z, z), [4, 0]));
    const r1 = div(add(z, s), [2, 0]);
    const r2 = div(sub(z, s), [2, 0]);
    const pick = abs2(sub(r1, mu)) >= abs2(sub(r2, mu)) ? r1 : r2;
    return abs2(sub(pick, mu)) < a * a * 1.0004 ? null : pick;
  };
  // 物理速度（机体坐标），w = dW/dz = (dW/dζ)/(dz/dζ)，速度 = conj(w)
  const velBody = (zeta: Cx): Cx => conj(div(dWdz(zeta), dzdzeta(zeta)));

  const airfoil: Pt[] = [];
  for (let i = 0; i <= 240; i++) {
    const th = (i / 240) * Math.PI * 2;
    const zeta = add(mu, mul([a, 0], cis(th)));
    airfoil.push(toWorld(add(zeta, div([1, 0], zeta))));
  }

  // 流线：在 ζ 平面积分 dζ/dt = conj(dW/dζ) / |dz/dζ|²
  const seeds = opts.seeds ?? Array.from({ length: 23 }, (_, i) => -1.85 + (3.7 * i) / 22);
  const dt = 0.02;
  const steps = Math.round((opts.tMax ?? 13) / dt);
  const f = (zeta: Cx): Cx => {
    const g = dzdzeta(zeta);
    const v = conj(dWdz(zeta));
    const m = Math.max(1e-6, abs2(g));
    return [v[0] / m, v[1] / m];
  };
  const lines = seeds.map((seedY) => {
    let zeta = zetaOf(toBody({ x: -5.6, y: seedY }))!;
    const pts: Pt[] = [];
    let minAbove = 0;
    for (let s = 0; s < steps; s++) {
      const z = add(zeta, div([1, 0], zeta));
      const w = toWorld(z);
      pts.push(w);
      if (Math.abs(w.x) < 0.3) minAbove = w.y;
      // RK4
      const k1 = f(zeta);
      const k2 = f(add(zeta, [k1[0] * dt / 2, k1[1] * dt / 2]));
      const k3 = f(add(zeta, [k2[0] * dt / 2, k2[1] * dt / 2]));
      const k4 = f(add(zeta, [k3[0] * dt, k3[1] * dt]));
      let step: Cx = [(k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * dt / 6, (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * dt / 6];
      // 保护：极少数贴近驻点的步长异常
      const sl = Math.sqrt(abs2(step));
      if (sl > 0.2) step = [step[0] * 0.2 / sl, step[1] * 0.2 / sl];
      zeta = add(zeta, step);
      if (abs2(sub(zeta, mu)) < a * a) zeta = add(mu, mul(div(sub(zeta, mu), [Math.sqrt(abs2(sub(zeta, mu))), 0]), [a * 1.001, 0]));
    }
    // 在 x≈0 处位于翼型上方还是下方
    const surf = airfoil.filter((p) => Math.abs(p.x) < 0.2).map((p) => p.y);
    const mid = surf.length ? (Math.max(...surf) + Math.min(...surf)) / 2 : 0;
    return { seedY, pts, over: minAbove > mid };
  });

  const flow: Flow = {
    alphaDeg,
    gamma,
    airfoil,
    lines,
    dt,
    cp: (x, y) => {
      const zeta = zetaOf(toBody({ x, y }));
      if (!zeta) return null;
      const v = velBody(zeta);
      return 1 - abs2(v);
    },
    vel: (x, y) => {
      const zeta = zetaOf(toBody({ x, y }));
      if (!zeta) return null;
      const v = mul(velBody(zeta), eNeg);
      return { x: v[0], y: v[1] };
    },
  };
  cache.set(key, flow);
  return flow;
}

/** 在一条流线上按时间 τ 取位置（线性插值）。 */
export const at = (pts: Pt[], dt: number, tau: number): Pt => {
  const i = Math.max(0, Math.min(pts.length - 1.001, tau / dt));
  const i0 = Math.floor(i);
  const f = i - i0;
  const a = pts[i0], b = pts[Math.min(pts.length - 1, i0 + 1)];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
};
