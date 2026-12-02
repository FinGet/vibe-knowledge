import React from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { useCurrentFrame } from "remotion";
import { Appear, Kicker, Rich, useBeat, useEnter, useProgress, useScene } from "../kit";
import { accentIn, boxT, glowT, useTheme } from "../theme";

const Column: React.FC<{ children: React.ReactNode; gap?: number }> = ({ children, gap = 40 }) => (
  <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 160px", gap }}>{children}</div>
);

// steps: { title?, items: [{ title, desc?, at? }] } —— 横向流程/因果链，节点按句点亮（建议 2~4 项）
export const StepsScene: React.FC<{ title?: string; items: { title: string; desc?: string; at?: number }[] }> = ({ title, items }) => {
  const t = useTheme();
  const beat = useBeat();
  const { accent } = useScene();
  const big = items.length <= 3;
  return (
    <Column gap={50}>
      {title && <Kicker text={title} />}
      <div style={{ display: "flex", alignItems: "stretch" }}>
        {items.map((it, i) => {
          const at = it.at ?? i;
          return (
            <React.Fragment key={i}>
              {i > 0 && <Connector start={beat(at) - 8} color={accent} />}
              <Appear at={at} style={{ flex: 1, display: "flex" }}>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22, padding: "40px 36px", borderRadius: t.radius, border: `2px solid ${accent}66`, background: t.panel, boxShadow: boxT(t, accent, 0.5) }}>
                  <div style={{ width: 84, height: 84, borderRadius: 42, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: t.font.num, fontWeight: 900, fontSize: 44, color: t.bg, background: accent, boxShadow: glowT(t, accent, 0.5) }}>
                    {i + 1}
                  </div>
                  <div style={{ fontFamily: t.font.body, fontWeight: 800, fontSize: big ? 50 : 42, lineHeight: 1.3, color: t.ink, textWrap: "balance" }}>
                    <Rich text={it.title} />
                  </div>
                  {it.desc && (
                    <div style={{ fontFamily: t.font.body, fontSize: big ? 36 : 32, color: t.dim, lineHeight: 1.45 }}>
                      <Rich text={it.desc} />
                    </div>
                  )}
                </div>
              </Appear>
            </React.Fragment>
          );
        })}
      </div>
    </Column>
  );
};

const Connector: React.FC<{ start: number; color: string }> = ({ start, color }) => {
  const t = useTheme();
  const p = useProgress(start, 10);
  return (
    <div style={{ flex: "0 0 70px", display: "flex", alignItems: "center" }}>
      <div style={{ height: 4, width: `${p * 100}%`, background: color, boxShadow: glowT(t, color, 0.5) }} />
    </div>
  );
};

// compare: { title?, left: { title, items[], color? }, right: {...}, vs? } —— 左右对比
type Side = { title: string; items: string[]; color?: string; at?: number };
export const CompareScene: React.FC<{ title?: string; left: Side; right: Side; vs?: string }> = ({ title, left, right, vs = "VS" }) => {
  const t = useTheme();
  const beat = useBeat();
  const sides: [Side, string, number][] = [
    [left, accentIn(t, left.color ?? "cyan"), left.at ?? 0],
    [right, accentIn(t, right.color ?? "magenta"), right.at ?? 1],
  ];
  const vsIn = useEnter(beat(right.at ?? 1) - 6);
  return (
    <Column gap={40}>
      {title && <Kicker text={title} />}
      <div style={{ display: "flex", gap: 80, position: "relative", alignItems: "stretch" }}>
        {sides.map(([s, col, at], k) => (
          <Appear key={k} at={at} style={{ flex: 1, display: "flex" }}>
            <div style={{ flex: 1, padding: "44px 48px", borderRadius: t.radius, border: `3px solid ${col}`, background: `${col}12`, boxShadow: boxT(t, col, 0.6) }}>
              <div style={{ fontFamily: t.font.display, fontWeight: t.displayWeight, fontSize: 64, color: col, textShadow: glowT(t, col, 0.4), marginBottom: 20 }}>{s.title}</div>
              {s.items.map((item, i) => (
                <Appear key={i} at={at + 0.3 + i * 0.25} dy={16}>
                  <div style={{ fontFamily: t.font.body, fontSize: 46, color: t.ink, lineHeight: 1.45, marginTop: 16 }}>
                    · <Rich text={item} color={col} />
                  </div>
                </Appear>
              ))}
            </div>
          </Appear>
        ))}
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(-50%,-50%) scale(${vsIn})`, width: 110, height: 110, borderRadius: 55, background: t.bg, border: `3px solid ${t.ink}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: t.font.num, fontWeight: 900, fontSize: 40, color: t.ink, boxShadow: glowT(t, t.ink, 0.4) }}>
          {vs}
        </div>
      </div>
    </Column>
  );
};

// bars: { title?, unit?, items: [{ label, value, color?, at? }], max? } —— 横向柱状对比
export const BarsScene: React.FC<{ title?: string; unit?: string; max?: number; items: { label: string; value: number; color?: string; at?: number }[] }> = ({ title, unit = "", max, items }) => {
  const t = useTheme();
  const beat = useBeat();
  const top = max ?? Math.max(...items.map((i) => i.value));
  return (
    <Column gap={50}>
      {title && <Kicker text={title} />}
      {items.map((it, i) => (
        <Bar key={i} label={it.label} value={it.value} unit={unit} ratio={it.value / top} color={accentIn(t, it.color ?? ["cyan", "magenta", "amber", "green", "violet"][i % 5])} start={beat(it.at ?? i)} />
      ))}
    </Column>
  );
};

const Bar: React.FC<{ label: string; value: number; unit: string; ratio: number; color: string; start: number }> = ({ label, value, unit, ratio, color, start }) => {
  const t = useTheme();
  const p = useProgress(start, 30);
  const decimals = Number.isInteger(value) ? 0 : 1;
  return (
    <div style={{ opacity: p > 0 ? 1 : 0.25 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: t.font.body, fontSize: 42, color: t.ink, marginBottom: 14 }}>
        <span><Rich text={label} color={color} /></span>
        <span style={{ fontFamily: t.font.num, fontWeight: 800, color, textShadow: glowT(t, color, 0.4) }}>
          {(value * p).toFixed(decimals)}
          {unit}
        </span>
      </div>
      <div style={{ height: 56, borderRadius: t.radius / 2, background: t.faint, overflow: "hidden" }}>
        <div style={{ width: `${Math.max(0.02, ratio * p) * 100}%`, height: "100%", borderRadius: t.radius / 2, background: `linear-gradient(90deg, ${color}55, ${color})`, boxShadow: glowT(t, color, 0.6) }} />
      </div>
    </div>
  );
};

// plot: { title?, curves: [{ expr, color?, label?, at? }], domain, range?, xLabel?, yLabel?, marks?: [{ x, label, at? }] }
// expr 是关于 x 的 JS 表达式，例如 "Math.log2(x)"、"1/(1+Math.exp(-x))"。
type Curve = { expr: string; color?: string; label?: string; at?: number };
export const PlotScene: React.FC<{
  title?: string;
  curves?: Curve[];
  expr?: string;
  domain: [number, number];
  range?: [number, number];
  xLabel?: string;
  yLabel?: string;
  marks?: { x: number; label: string; at?: number; curve?: number }[];
  area?: boolean;
  /** 右侧说明文字（可选），有它时图表靠左 */
  caption?: string;
  captionAt?: number;
}> = ({ title, curves: cs, expr, domain, range, xLabel, yLabel, marks = [], area = false, caption, captionAt = 0.5 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const curves: Curve[] = cs ?? [{ expr: expr ?? "x", at: 0 }];
  const fns = curves.map((c) => new Function("x", `return (${c.expr});`) as (x: number) => number);
  const Wp = caption ? 1000 : 1300, Hp = 620, pad = 60, N = 160;
  const samples = fns.map((f) => Array.from({ length: N + 1 }, (_, i) => { const x = domain[0] + ((domain[1] - domain[0]) * i) / N; return [x, f(x)] as const; }));
  const ys = samples.flat().map((s) => s[1]).filter(Number.isFinite);
  const [y0, y1] = range ?? [Math.min(0, ...ys), Math.max(...ys) * 1.08];
  const sx = (x: number) => pad + ((x - domain[0]) / (domain[1] - domain[0])) * (Wp - 2 * pad);
  const sy = (y: number) => Hp - pad - ((Math.min(Math.max(y, y0), y1) - y0) / (y1 - y0)) * (Hp - 2 * pad);
  const axisIn = useProgress(0, 15);
  // 0 在范围内时，坐标轴画在 0 处
  const ax = y0 < 0 && y1 > 0 ? sy(0) : Hp - pad;
  const ay = domain[0] < 0 && domain[1] > 0 ? sx(0) : pad;
  return (
    <Column gap={30}>
      {title && <Kicker text={title} />}
      <div style={{ display: "flex", alignItems: "center", justifyContent: caption ? "space-between" : "center", gap: 60 }}>
      <svg width={Wp} height={Hp} style={{ overflow: "visible", flex: "0 0 auto" }}>
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={pad} x2={Wp - pad} y1={pad + (Hp - 2 * pad) * g} y2={pad + (Hp - 2 * pad) * g} stroke={t.faint} strokeDasharray="6 10" opacity={axisIn} />
        ))}
        <line x1={pad} y1={ax} x2={pad + (Wp - 2 * pad) * axisIn} y2={ax} stroke={t.dim} strokeWidth={3} />
        <line x1={ay} y1={Hp - pad} x2={ay} y2={Hp - pad - (Hp - 2 * pad) * axisIn} stroke={t.dim} strokeWidth={3} />
        {xLabel && <text x={Wp - pad} y={Hp - 10} fill={t.dim} fontSize={34} textAnchor="end" fontFamily={t.font.body}>{xLabel}</text>}
        {yLabel && <text x={ay + 14} y={pad - 18} fill={t.dim} fontSize={34} fontFamily={t.font.body}>{yLabel}</text>}
        {samples.map((pts, k) => {
          const col = accentIn(t, curves[k].color ?? ["cyan", "magenta", "amber", "green"][k % 4]);
          const start = beat(curves[k].at ?? k);
          const p = Math.min(1, Math.max(0, (frame - start) / 40));
          const eased = 1 - Math.pow(1 - p, 3);
          const shown = pts.filter((s) => Number.isFinite(s[1])).slice(0, Math.max(1, Math.round(eased * N)));
          const d = shown.map((s, i) => `${i ? "L" : "M"}${sx(s[0]).toFixed(1)},${sy(s[1]).toFixed(1)}`).join(" ");
          const tip = shown[shown.length - 1];
          return (
            <g key={k} opacity={p > 0 ? 1 : 0}>
              {area && <path d={`${d} L${sx(tip[0])},${Hp - pad} L${sx(shown[0][0])},${Hp - pad} Z`} fill={`${col}22`} />}
              <path d={d} stroke={col} strokeWidth={7} fill="none" filter="url(#glow)" strokeLinecap="round" />
              <circle cx={sx(tip[0])} cy={sy(tip[1])} r={12} fill={t.ink} filter="url(#glow)" />
              {curves[k].label && p >= 1 && (
                <text x={sx(tip[0]) - 10} y={sy(tip[1]) - 30} fill={col} fontSize={38} fontWeight={800} textAnchor="end" fontFamily={t.font.body}>{curves[k].label}</text>
              )}
            </g>
          );
        })}
        {marks.map((m, i) => {
          const s = beat(m.at ?? i + 1);
          const p = Math.min(1, Math.max(0, (frame - s) / 12));
          const y = fns[m.curve ?? 0](m.x);
          return (
            <g key={i} opacity={p}>
              <line x1={sx(m.x)} x2={sx(m.x)} y1={ax} y2={sy(y)} stroke={t.accents.amber} strokeWidth={3} strokeDasharray="8 8" />
              <circle cx={sx(m.x)} cy={sy(y)} r={14 * p} fill={t.accents.amber} filter="url(#glow)" />
              <text x={sx(m.x) + (m.x < 0 ? 22 : -22)} y={sy(y) + (y < 0 ? 60 : -30)} textAnchor={m.x < 0 ? "start" : "end"} fill={t.accents.amber} fontSize={40} fontWeight={800} fontFamily={t.font.body}>{m.label}</text>
            </g>
          );
        })}
      </svg>
      {caption && (
        <Appear at={captionAt} style={{ flex: 1 }}>
          <div style={{ fontFamily: t.font.body, fontSize: 50, fontWeight: 700, lineHeight: 1.5, color: t.ink }}>
            <Rich text={caption} />
          </div>
        </Appear>
      )}
      </div>
    </Column>
  );
};

// formula: { title?, tex, notes?: [{ text, at? }], at? } —— KaTeX 公式 + 逐条注解
export const FormulaScene: React.FC<{ title?: string; tex: string; notes?: { text: string; at?: number }[]; at?: number; size?: number }> = ({ title, tex, notes = [], at = 0, size }) => {
  const t = useTheme();
  // 粗估公式可见宽度，自动缩小避免出框
  const visible = tex.replace(/\\[a-zA-Z]+/g, "x").replace(/[{}_^\\ ]/g, "").length;
  const fontSize = size ?? Math.max(60, Math.min(116, Math.floor(1800 / Math.max(1, visible))));
  const { accent } = useScene();
  const beat = useBeat();
  const p = useEnter(beat(at), 18);
  const frame = useCurrentFrame();
  const html = katex.renderToString(tex, { displayMode: true, throwOnError: false, output: "html" });
  const sweep = ((frame - beat(at)) * 24) % 2200 - 200;
  return (
    <Column gap={40}>
      {title && <Kicker text={title} />}
      <div style={{ position: "relative", padding: "36px 40px", borderRadius: t.radius, border: `2px solid ${accent}55`, background: t.panel, boxShadow: boxT(t, accent, 0.6), overflow: "hidden", opacity: p, transform: `scale(${0.9 + 0.1 * p})` }}>
        <div style={{ fontSize, color: t.ink, textShadow: glowT(t, accent, 0.45) }} dangerouslySetInnerHTML={{ __html: html }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, left: sweep, width: 120, background: `linear-gradient(90deg, transparent, ${accent}30, transparent)`, transform: "skewX(-20deg)" }} />
      </div>
      {notes.map((n, i) => (
        <Appear key={i} at={n.at ?? at + 1 + i}>
          <div style={{ display: "flex", gap: 22, alignItems: "baseline", fontFamily: t.font.body, fontSize: 48, color: t.ink, lineHeight: 1.45 }}>
            <span style={{ color: accent, fontFamily: t.font.label }}>→</span>
            <span><Rich text={n.text} /></span>
          </div>
        </Appear>
      ))}
    </Column>
  );
};
