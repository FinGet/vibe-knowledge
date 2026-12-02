// 同一个木框架、同一场地震：「钉死」和「榫卯」两种接头的单自由度模型。
// 钉死：线弹性，刚度 k，阻尼比 5%（木结构常用取值），力没有上限。
// 榫卯：接触时刚度同为 k，但力超过 Fy 就打滑（摩擦），每打滑一次，榫头被拔出一点，
//       正反两侧之间留下间隙；在间隙里只剩很小的摩擦力。于是滞回曲线呈 Z 形、中间「捏拢」，
//       这正是古建筑榫卯节点试验里测到的形状。打滑时摩擦做的功就是被吃掉的地震能量。
// 单位已归一化（质量 1），只用于示意两种接头的差别，不是某座建筑的实测数据。

export type JointResult = {
  dt: number;
  ground: number[]; // 地面位移（示意）
  rigid: { x: number[]; f: number[] };
  joint: { x: number[]; f: number[] };
  peakF: { rigid: number; joint: number };
  peakX: { rigid: number; joint: number };
  /** 震动结束后 3 秒内的最大位移 */
  tail: { rigid: number; joint: number };
  /** 摩擦累计耗能占输入能量的比例 */
  dissipated: number;
  shakeEnd: number;
};

const cache = new Map<string, JointResult>();

export const solveJoint = (o: { period?: number; shake?: number; tMax?: number; dt?: number; fy?: number } = {}): JointResult => {
  const { period = 0.8, shake = 6, tMax = 12, dt = 0.001, fy = 0.4 } = o;
  const key = JSON.stringify([period, shake, tMax, dt, fy]);
  if (cache.has(key)) return cache.get(key)!;
  const w = (2 * Math.PI) / period, k = w * w, c = 2 * 0.05 * w;
  const Tg = period * 1.05;
  const env = (t: number) => Math.min(1, t / 1, Math.max(0, (shake - t) / 1));
  const ag = (t: number) => env(t) * 1.0 * Math.sin((2 * Math.PI * t) / Tg);
  const Fy = fy, Ff = 0.12 * fy;
  // 钉死
  let x1 = 0, v1 = 0;
  // 榫卯：cp / cn 为正反两侧接触点，初始无间隙
  let x2 = 0, v2 = 0, cp = 0, cn = 0;
  const R2 = (x: number, v: number) => {
    if (x > cp) {
      let f = k * (x - cp);
      if (f > Fy) { cp = x - Fy / k; f = Fy; }
      return f;
    }
    if (x < cn) {
      let f = k * (x - cn);
      if (f < -Fy) { cn = x + Fy / k; f = -Fy; }
      return f;
    }
    return Ff * Math.tanh(v / 0.02);
  };
  const r: JointResult = { dt, ground: [], rigid: { x: [], f: [] }, joint: { x: [], f: [] }, peakF: { rigid: 0, joint: 0 }, peakX: { rigid: 0, joint: 0 }, tail: { rigid: 0, joint: 0 }, dissipated: 0, shakeEnd: shake };
  let ug = 0, ein = 0, edis = 0;
  for (let i = 0, t = 0; t <= tMax + 1e-9; i++, t = i * dt) {
    const a = ag(t);
    const f1 = k * x1;
    const f2 = R2(x2, v2);
    r.ground.push(ug); r.rigid.x.push(x1); r.rigid.f.push(f1); r.joint.x.push(x2); r.joint.f.push(f2);
    r.peakF.rigid = Math.max(r.peakF.rigid, Math.abs(f1)); r.peakF.joint = Math.max(r.peakF.joint, Math.abs(f2));
    r.peakX.rigid = Math.max(r.peakX.rigid, Math.abs(x1)); r.peakX.joint = Math.max(r.peakX.joint, Math.abs(x2));
    if (t > shake && t < shake + 3) { r.tail.rigid = Math.max(r.tail.rigid, Math.abs(x1)); r.tail.joint = Math.max(r.tail.joint, Math.abs(x2)); }
    // 半隐式欧拉（dt 很小）
    const a1 = -a - c * v1 - f1; v1 += a1 * dt; x1 += v1 * dt;
    const a2 = -a - c * v2 - f2; ein += -a * v2 * dt;
    const xs = x2; v2 += a2 * dt; x2 += v2 * dt;
    edis += f2 * (x2 - xs) - 0; // 恢复力做功（含弹性部分，循环后弹性部分抵消）
    ug = -env(t) * Math.sin((2 * Math.PI * t) / Tg) * Math.pow(Tg / (2 * Math.PI), 2);
  }
  r.dissipated = edis / Math.max(1e-9, ein);
  cache.set(key, r);
  return r;
};

export const sampleAt = (arr: number[], dt: number, tau: number) => {
  const x = Math.max(0, Math.min(arr.length - 1.001, tau / dt));
  const i = Math.floor(x), f = x - i;
  return arr[i] * (1 - f) + arr[i + 1] * f;
};
