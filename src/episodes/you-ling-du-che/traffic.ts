/**
 * 2008 年日本名古屋大学杉山雄规（Sugiyama）环形跑道实验的真实跟驰动力学模型：
 * Bando 最优速度模型（Optimal Velocity Model, OVM）+ 智能缓冲车（Stern et al. 2018）。
 *
 * 参数对应真实实验：
 * - 跑道周长 L = 230 m
 * - 车辆总数 N = 22 辆（初始等距 10.45 m）
 * - 人类驾驶反应敏感度 a 偏低（延迟响应），临界车距 hc = 10.5 m，从而自发失稳产生逆向传播的「幽灵堵车波」。
 */

export const RING_LENGTH = 230; // 米
export const CAR_COUNT = 22;

export type CarSnapshot = {
  /** 沿环形跑道的位置 0..RING_LENGTH（米） */
  x: number;
  /** 瞬时速度（km/h） */
  vKmh: number;
  /** 是否为缓冲减震车 */
  isDampener: boolean;
};

export type TrafficFrame = {
  t: number;
  cars: CarSnapshot[];
  /** 车队平均速度（km/h） */
  avgKmh: number;
  /** 最慢车辆速度（km/h） */
  minKmh: number;
  /** 堵车波心位置（米，取最慢车群加权角中心） */
  jamPos: number;
  /** 处于拥堵状态（< 12 km/h）的车辆数 */
  jammedCount: number;
};

/** Bando 最优速度函数 V(h)（单位 m/s）：车长 4.5m，临界车距 10.45m（均衡速度 ~28 km/h）。 */
function optimalVelocity(h: number): number {
  const carLen = 4.5;
  if (h <= carLen) return 0;
  const vMax = 14.5; // 最大约 52 km/h
  const hc = 10.5;
  const width = 3.2;
  const raw = Math.tanh((h - hc) / width) + Math.tanh((hc - carLen) / width);
  const norm = 1 + Math.tanh((hc - carLen) / width);
  return vMax * Math.max(0, raw / norm);
}

/**
 * 预计算整段环形跑道仿真序列（完全确定性，供 Remotion 按帧查表）。
 * @param seconds 仿真总秒数
 * @param sampleHz 采样频率（默认 15Hz，动画足够丝滑且内存极小）
 * @param dampenerCount 缓冲减震车数量（0 = 全人类驾驶；1 = 5% 缓冲车实验）
 */
export function simulateRing(seconds = 48, sampleHz = 15, dampenerCount = 0): TrafficFrame[] {
  const N = CAR_COUNT;
  const L = RING_LENGTH;
  const spacing = L / N;
  const vEq = optimalVelocity(spacing);

  const x = new Float64Array(N);
  const v = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    x[i] = i * spacing;
    v[i] = vEq;
  }

  // 初始微小扰动：仅 0 号车轻轻踩了 0.5 秒刹车（速度只降 1.8 m/s，约 6.5 km/h）
  v[0] = Math.max(0, vEq - 1.8);

  const dt = 0.04; // 25Hz 积分步长
  const stepsPerSample = Math.max(1, Math.round(1 / (dt * sampleHz)));
  const totalSamples = Math.ceil(seconds * sampleHz) + 1;
  const out: TrafficFrame[] = [];

  // 缓冲车放在 19 号位（紧接初始扰动上游 3 辆处，第一时间拦截并吞掉刹车波）
  const isDamp = new Uint8Array(N);
  for (let d = 0; d < dampenerCount; d++) {
    const idx = (N - 3 + Math.floor((d * N) / dampenerCount)) % N;
    isDamp[idx] = 1;
  }

  const aHuman = 1.55; // 人类反应滞后 → 处于 Bando 临界失稳区，全人类时自发放大成持续堵车波，但 1 辆缓冲车即可消波
  const vTarget = vEq; // 缓冲车巡航目标速度

  for (let s = 0; s < totalSamples; s++) {
    let sumV = 0;
    let minV = Infinity;
    let jammed = 0;
    let sinSum = 0;
    let cosSum = 0;
    const cars: CarSnapshot[] = new Array(N);

    for (let i = 0; i < N; i++) {
      const kmh = v[i] * 3.6;
      sumV += kmh;
      if (kmh < minV) minV = kmh;
      if (kmh < 14) jammed++;
      // 用低速权重求堵车波心在环上的圆周均值位置
      const w = Math.pow(Math.max(0, 1 - kmh / 38), 3);
      const ang = (x[i] / L) * Math.PI * 2;
      sinSum += Math.sin(ang) * w;
      cosSum += Math.cos(ang) * w;
      cars[i] = { x: x[i], vKmh: kmh, isDampener: isDamp[i] === 1 };
    }

    let jamAng = Math.atan2(sinSum, cosSum);
    if (jamAng < 0) jamAng += Math.PI * 2;
    out.push({
      t: s / sampleHz,
      cars,
      avgKmh: sumV / N,
      minKmh: minV,
      jamPos: (jamAng / (Math.PI * 2)) * L,
      jammedCount: jammed,
    });

    // 积分推进到下一个采样点
    for (let k = 0; k < stepsPerSample; k++) {
      const acc = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        const lead = (i + 1) % N;
        let h = x[lead] - x[i];
        if (h < 0) h += L;
        const dv = v[lead] - v[i];

        if (isDamp[i]) {
          // FollowerStopper 缓冲车（Stern et al. 2018）：主动留出缓冲车距、以均衡速度平稳巡航，把后方追尾波彻底吃掉
          const vCruise = vTarget * 0.96;
          const safeV = h < 5.0 ? 0 : h < 8.5 ? vCruise * ((h - 5.0) / 3.5) : vCruise;
          acc[i] = 3.2 * (safeV - v[i]) + 0.6 * Math.min(0, dv);
        } else {
          // 人类驾驶：只盯前车间距，反应滞后，容易急刹急加
          const desired = optimalVelocity(h);
          acc[i] = aHuman * (desired - v[i]) + 0.25 * dv;
        }
        // 物理加减速度上限（防止穿透）
        acc[i] = Math.max(-6.5, Math.min(2.4, acc[i]));
      }
      for (let i = 0; i < N; i++) {
        const lead = (i + 1) % N;
        let h = x[lead] - x[i];
        if (h < 0) h += L;
        v[i] = Math.max(0, v[i] + acc[i] * dt);
        const step = Math.min(v[i] * dt, Math.max(0, h - 4.6));
        x[i] = (x[i] + step) % L;
      }
    }
  }

  return out;
}

/** 缓存仿真结果，避免每帧重复计算。 */
let humanCache: TrafficFrame[] | null = null;
let dampCache: TrafficFrame[] | null = null;

export const getHumanSim = () => (humanCache ??= simulateRing(50, 15, 0));
export const getDampSim = () => (dampCache ??= simulateRing(50, 15, 1));

export function sampleSim(sim: TrafficFrame[], sec: number): TrafficFrame {
  const idx = Math.max(0, Math.min(sim.length - 1, Math.round(sec * 15)));
  return sim[idx];
}
