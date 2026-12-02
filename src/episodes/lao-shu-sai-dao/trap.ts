// 贫困陷阱的示意模型（Banerjee & Duflo《贫穷的本质》里的 S 形曲线）。
// 明年的家底 = f(今年的家底)，家底归一化到 0~1。
// 曲线和对角线有三个交点：低处和高处是稳定点，中间是不稳定的门槛。

export const f = (x: number) => 0.05 + 0.9 / (1 + Math.exp(-12 * (x - 0.5)));

/** 二分法求 f(x) = x 的根。 */
const root = (a: number, b: number) => {
  let lo = a, hi = b;
  const g = (x: number) => f(x) - x;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (Math.sign(g(m)) === Math.sign(g(lo))) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};

/** [低稳定点, 门槛, 高稳定点] */
export const fixedPoints = (): [number, number, number] => [root(0, 0.3), root(0.3, 0.7), root(0.7, 1)];

/** 蛛网图的折线顶点：(x,x) → (x,f(x)) → (f(x),f(x)) → … */
export const iterate = (x0: number, n: number): [number, number][] => {
  const v: [number, number][] = [[x0, x0]];
  let x = x0;
  for (let i = 0; i < n; i++) {
    const y = f(x);
    v.push([x, y], [y, y]);
    x = y;
  }
  return v;
};
