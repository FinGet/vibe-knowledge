import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { Appear, Kicker, Rich, rand, useBeat, useEnter, useProgress, useScene } from "../kit";
import { accentIn, boxT, glowT, useTheme } from "../theme";

// 横屏舞台：图形在左，说明（side / caption）在右；都没有时图形居中
const Stage: React.FC<{ title?: string; caption?: string; captionAt?: number; side?: React.ReactNode; children: React.ReactNode }> = ({ title, caption, captionAt = 1, side, children }) => {
  const t = useTheme();
  const hasSide = Boolean(caption || side);
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 160px", gap: 24 }}>
      {title && <Kicker text={title} />}
      <div style={{ display: "flex", alignItems: "center", justifyContent: hasSide ? "space-between" : "center", gap: 80 }}>
        <div style={{ flex: "0 0 auto" }}>{children}</div>
        {hasSide && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 36 }}>
            {side}
            {caption && (
              <Appear at={captionAt}>
                <div style={{ fontFamily: t.font.body, fontSize: 52, fontWeight: 700, color: t.ink, lineHeight: 1.5 }}>
                  <Rich text={caption} />
                </div>
              </Appear>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// network: { title?, nodes?, caption?, captionAt?, connectAt? } —— 节点逐渐连成网（神经网络、涌现、社交网络）
export const NetworkScene: React.FC<{ title?: string; nodes?: number; caption?: string; captionAt?: number; connectAt?: number }> = ({ title, nodes = 36, caption, captionAt, connectAt = 0.5 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const { accent } = useScene();
  const S = 640;
  const pts = Array.from({ length: nodes }, (_, i) => ({
    x: S / 2 + Math.cos(i * 2.399) * Math.sqrt(i / nodes) * (S / 2 - 30) + Math.sin(frame / 30 + i) * 8,
    y: S / 2 + Math.sin(i * 2.399) * Math.sqrt(i / nodes) * (S / 2 - 30) + Math.cos(frame / 34 + i) * 8,
    born: i * 1.2,
  }));
  const linkStart = beat(connectAt);
  const edges: [number, number, number][] = [];
  pts.forEach((a, i) => pts.forEach((b, j) => {
    if (j <= i) return;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < 150) edges.push([i, j, rand(i * 97 + j)]);
  }));
  return (
    <Stage title={title} caption={caption} captionAt={captionAt}>
      <svg width={S} height={S}>
        {edges.map(([i, j, r], k) => {
          const p = Math.min(1, Math.max(0, (frame - linkStart - r * 40) / 14));
          if (p <= 0) return null;
          const a = pts[i], b = pts[j];
          return <line key={k} x1={a.x} y1={a.y} x2={a.x + (b.x - a.x) * p} y2={a.y + (b.y - a.y) * p} stroke={r > 0.8 ? t.hot : accent} strokeWidth={2.5} opacity={0.65} />;
        })}
        {pts.map((p, i) => {
          const s = Math.min(1, Math.max(0, (frame - p.born) / 8));
          const pulse = 1 + 0.25 * Math.sin(frame / 6 + i);
          return <circle key={i} cx={p.x} cy={p.y} r={9 * s * pulse} fill={i % 7 === 0 ? t.hot : t.ink} style={{ filter: `drop-shadow(0 0 10px ${accent})` }} />;
        })}
      </svg>
    </Stage>
  );
};

// dots: { title?, total?, cols?, highlight, color?, highlightAt?, caption?, captionAt? } —— 点阵/概率（100 人里有几个……）
export const DotsScene: React.FC<{ title?: string; total?: number; cols?: number; highlight: number; color?: string; highlightAt?: number; caption?: string; captionAt?: number; label?: string }> = ({
  title,
  total = 100,
  cols = 10,
  highlight,
  color = "magenta",
  highlightAt = 1,
  caption,
  captionAt,
  label,
}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const { accent } = useScene();
  const hcol = accentIn(t, color);
  const size = Math.min(70, Math.floor(660 / Math.ceil(total / cols)), Math.floor(1000 / cols));
  const hlStart = beat(highlightAt);
  const order = Array.from({ length: total }, (_, i) => i).sort((a, b) => rand(a + 7) - rand(b + 7));
  const hl = new Set(order.slice(0, highlight));
  const count = Math.round(Math.min(1, Math.max(0, (frame - hlStart) / 30)) * highlight);
  return (
    <Stage
      title={title}
      caption={caption}
      captionAt={captionAt}
      side={
        label ? (
          <div style={{ fontFamily: t.font.num, fontWeight: 900, fontSize: 120, lineHeight: 1.1, color: hcol, textShadow: glowT(t, hcol, 0.6), opacity: frame >= hlStart ? 1 : 0.15 }}>
            {count}
            <span style={{ fontSize: 56, color: t.dim }}> / {total}</span>
            <div style={{ fontFamily: t.font.body, fontSize: 52, color: t.ink, textShadow: "none" }}>{label}</div>
          </div>
        ) : undefined
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap: 0 }}>
        {Array.from({ length: total }, (_, i) => {
          const born = Math.min(1, Math.max(0, (frame - i * 0.35) / 8));
          const on = hl.has(i) && frame >= hlStart + order.indexOf(i) * (30 / Math.max(1, highlight));
          return (
            <div key={i} style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: size * 0.62, height: size * 0.62, borderRadius: "50%", transform: `scale(${born * (on ? 1.15 : 1)})`, background: on ? hcol : `${accent}33`, border: on ? "none" : `2px solid ${accent}88`, boxShadow: on ? glowT(t, hcol, 0.7) : undefined }} />
            </div>
          );
        })}
      </div>
    </Stage>
  );
};

// wave: { title?, waves: [{ freq, amp?, color?, label?, at? }], sum?, sumAt?, caption? } —— 波形叠加（信号、噪声、共振）
export const WaveScene: React.FC<{ title?: string; waves: { freq: number; amp?: number; color?: string; label?: string; at?: number }[]; sum?: boolean; sumAt?: number; caption?: string; captionAt?: number }> = ({
  title,
  waves,
  sum = false,
  sumAt,
  caption,
  captionAt,
}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const rows = waves.length + (sum ? 1 : 0);
  const Wd = caption ? 1000 : 1500, rowH = Math.min(190, Math.floor(640 / rows));
  const k0 = rowH / 190;
  const path = (f: (x: number) => number, reveal: number) => {
    const n = Math.max(2, Math.round(200 * reveal));
    return Array.from({ length: n }, (_, i) => { const x = (i / 200) * Wd; return `${i ? "L" : "M"}${x.toFixed(1)},${(rowH / 2 - f(x)).toFixed(1)}`; }).join(" ");
  };
  return (
    <Stage title={title} caption={caption} captionAt={captionAt}>
      <svg width={Wd} height={rows * rowH} style={{ overflow: "visible" }}>
        {waves.map((w, k) => {
          const col = accentIn(t, w.color ?? ["cyan", "magenta", "amber"][k % 3]);
          const r = revealFrac(frame, beat(w.at ?? k));
          const f = (x: number) => k0 * (w.amp ?? 60) * Math.sin((x / Wd) * Math.PI * 2 * w.freq - frame / 6);
          return (
            <g key={k} transform={`translate(0 ${k * rowH})`} opacity={r > 0 ? 1 : 0}>
              <path d={path(f, r)} stroke={col} strokeWidth={6} fill="none" style={{ filter: t.glowK > 0.05 ? `drop-shadow(0 0 ${10 * t.glowK}px ${col})` : undefined }} />
              {w.label && <text x={0} y={30} fill={col} fontSize={32} fontFamily={t.font.body}>{w.label}</text>}
            </g>
          );
        })}
        {sum && (() => {
          const r = revealFrac(frame, beat(sumAt ?? waves.length));
          const f = (x: number) => waves.reduce((acc, w) => acc + k0 * (w.amp ?? 60) * Math.sin((x / Wd) * Math.PI * 2 * w.freq - frame / 6), 0) / Math.sqrt(waves.length);
          return (
            <g transform={`translate(0 ${waves.length * rowH})`} opacity={r > 0 ? 1 : 0}>
              <path d={path(f, r)} stroke={t.ink} strokeWidth={7} fill="none" style={{ filter: t.glowK > 0.05 ? `drop-shadow(0 0 ${12 * t.glowK}px ${t.accents.green})` : undefined }} />
              <text x={0} y={30} fill={t.accents.green} fontSize={32} fontFamily={t.font.body}>叠加</text>
            </g>
          );
        })()}
      </svg>
    </Stage>
  );
};
const revealFrac = (frame: number, start: number) => Math.min(1, Math.max(0, (frame - start) / 30));

// image: { src, caption?, captionAt? } —— 用户提供的图片（放在 public/episodes/<slug>/img/）
export const ImageScene: React.FC<{ src: string; caption?: string; captionAt?: number; title?: string }> = ({ src, caption, captionAt = 0.5, title }) => {
  const t = useTheme();
  const { accent } = useScene();
  const p = useEnter(0, 18);
  const z = useProgress(0, 240);
  return (
    <Stage title={title} caption={caption} captionAt={captionAt}>
      <div style={{ width: caption ? 1000 : 1400, height: 640, borderRadius: t.radius, overflow: "hidden", border: `2px solid ${accent}88`, boxShadow: boxT(t, accent, 0.7), opacity: p }}>
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transform: `scale(${1.04 + 0.06 * z})` }} />
      </div>
    </Stage>
  );
};
