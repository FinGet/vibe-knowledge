import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Appear, Rich, prog, useBeat, type Beat } from "../kit";
import { useTheme } from "../theme";

// choice: { question, a, b, aAt?, bAt?, qAt? } —— 让观众先猜：一个问题 + 两个选项卡（开场钩子用，配 hold 留 1 秒）
export const ChoiceScene: React.FC<{ question: string; a: string; b: string; aAt?: Beat; bAt?: Beat; qAt?: Beat }> = ({ question, a, b, aAt = 0, bAt = 0.5, qAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const card = (label: string, text: string, at: Beat, x: number) => {
    const k = prog(frame, beat(at), 14);
    const d = 18; // 卡片厚度（等轴方向）
    const w = 560, h = 230, c = 0.866;
    return (
      <g opacity={k} transform={`translate(${x} ${340 - (1 - k) * 40})`}>
        <path d={`M ${w} 0 l ${d * c} ${d / 2} v ${h} l ${-d * c} ${-d / 2} z`} fill={t.dim} fillOpacity={0.45} stroke={t.ink} strokeWidth={1.5} />
        <path d={`M 0 ${h} l ${d * c} ${d / 2} h ${w} l ${-d * c} ${-d / 2} z`} fill={t.dim} fillOpacity={0.3} stroke={t.ink} strokeWidth={1.5} />
        <rect width={w} height={h} fill={t.bg} stroke={t.ink} strokeWidth={2} />
        <rect width={w} height={h} fill="#FFFFFF" fillOpacity={0.55} />
        <text x={44} y={h / 2 + 24} fontFamily={t.font.num} fontWeight={800} fontSize={72} fill={t.dim}>
          {label}
        </text>
        <text x={140} y={h / 2 + 26} fontFamily={t.font.display} fontWeight={900} fontSize={text.length > 4 ? 64 : 76} fill={t.ink}>
          {text}
        </text>
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 90, width: "100%", textAlign: "center" }}>
        <Appear at={qAt}>
          <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 80, color: t.ink }}>
            <Rich text={question} color={t.hot} />
          </div>
        </Appear>
      </div>
      <svg width={1920} height={765} style={{ position: "absolute", inset: 0 }}>
        {card("A", a, aAt, 300)}
        {card("B", b, bAt, 1040)}
      </svg>
    </AbsoluteFill>
  );
};
