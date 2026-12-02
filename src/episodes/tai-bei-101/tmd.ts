// 调谐质量阻尼器（TMD）的两自由度模型：大楼一阶振型 + 吊在楼顶附近的质量摆。
// 大楼：模态质量取 1，固有周期 6.7 秒（实测基频约 0.15 Hz），结构阻尼比 1%。
// 阻尼器：质量比 mu，频率和阻尼按 Den Hartog 最优调谐：f = 1/(1+mu)，zeta = sqrt(3mu / 8(1+mu)^3)。
// 风：先一段和大楼同频的阵风（共振最坏的情况），然后风停，看自由衰减。
// 结果只用于示意「同一阵风下，有球和没球的差别」，不是台北 101 的实测数据。

export type TmdOpts = { mu?: number; period?: number; zetaS?: number; gustEnd?: number; tMax?: number; dt?: number };
export type TmdResult = {
  dt: number;
  t: number[];
  /** 没有阻尼器的楼顶位移 */
  bare: number[];
  /** 有阻尼器的楼顶位移 */
  tower: number[];
  /** 阻尼器（球）相对楼的位移 */
  ball: number[];
  /** 风力 0~1 */
  wind: number[];
  /** 阻尼器在每一时刻累计吃掉的能量占比（相对没球时结构阻尼耗散，0~1） */
  peakBare: number;
  peakTower: number;
};

const cache = new Map<string, TmdResult>();

export const solveTmd = (o: TmdOpts = {}): TmdResult => {
  const { mu = 0.02, period = 6.7, zetaS = 0.01, gustEnd = 34, tMax = 80, dt = 0.01 } = o;
  const key = JSON.stringify([mu, period, zetaS, gustEnd, tMax, dt]);
  if (cache.has(key)) return cache.get(key)!;
  const w = (2 * Math.PI) / period;
  const K = w * w, C = 2 * zetaS * w;
  const m = mu, wd = w / (1 + mu), zd = Math.sqrt((3 * mu) / (8 * Math.pow(1 + mu, 3)));
  const k = m * wd * wd, c = 2 * m * zd * wd;
  // 风：0~gustEnd 秒内与大楼同频的脉动，首尾各 3 秒渐入渐出
  const F = (t: number) => {
    const env = Math.min(1, t / 3, Math.max(0, (gustEnd - t) / 3));
    return env * Math.sin(w * t);
  };
  // 状态：[x, v]（无阻尼器）、[X, V, Y, U]（有阻尼器，Y 为球的绝对位移）
  const d1 = (t: number, s: number[]) => [s[1], F(t) - K * s[0] - C * s[1]];
  const d2 = (t: number, s: number[]) => {
    const [X, V, Y, U] = s;
    const f = k * (Y - X) + c * (U - V);
    return [V, F(t) - K * X - C * V + f, U, -f / m];
  };
  const rk4 = (f: (t: number, s: number[]) => number[], t: number, s: number[]) => {
    const a = f(t, s);
    const b = f(t + dt / 2, s.map((x, i) => x + (dt / 2) * a[i]));
    const cc = f(t + dt / 2, s.map((x, i) => x + (dt / 2) * b[i]));
    const d = f(t + dt, s.map((x, i) => x + dt * cc[i]));
    return s.map((x, i) => x + (dt / 6) * (a[i] + 2 * b[i] + 2 * cc[i] + d[i]));
  };
  let s1 = [0, 0], s2 = [0, 0, 0, 0];
  const r: TmdResult = { dt, t: [], bare: [], tower: [], ball: [], wind: [], peakBare: 0, peakTower: 0 };
  for (let i = 0, t = 0; t <= tMax + 1e-9; i++, t = i * dt) {
    r.t.push(t); r.bare.push(s1[0]); r.tower.push(s2[0]); r.ball.push(s2[2] - s2[0]);
    r.wind.push(Math.min(1, t / 3, Math.max(0, (gustEnd - t) / 3)));
    r.peakBare = Math.max(r.peakBare, Math.abs(s1[0]));
    r.peakTower = Math.max(r.peakTower, Math.abs(s2[0]));
    s1 = rk4(d1, t, s1); s2 = rk4(d2, t, s2);
  }
  cache.set(key, r);
  return r;
};

/** 按秒取样（线性插值）。 */
export const sample = (arr: number[], dt: number, tau: number) => {
  const x = Math.max(0, Math.min(arr.length - 1.001, tau / dt));
  const i = Math.floor(x), f = x - i;
  return arr[i] * (1 - f) + arr[i + 1] * f;
};
