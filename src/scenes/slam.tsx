import React from "react";
import { AbsoluteFill } from "remotion";
import { Appear, Rich, Slam, type Beat } from "../kit";
import { useTheme } from "../theme";

// slam: { value, unit?, label?, labelAt?, note?, noteAt?, at?, sfx?, hot? } —— 一个关键数字 / 关键词砸在屏幕正中（带重击音效）
export const SlamScene: React.FC<{ value: string; unit?: string; label?: string; labelAt?: Beat; note?: string; noteAt?: Beat; at?: Beat; sfx?: string | null; hot?: boolean; size?: number }> = ({
  value,
  unit,
  label,
  labelAt,
  note,
  noteAt,
  at = 0,
  sfx = "hit",
  hot = true,
  size = 260,
}) => {
  const t = useTheme();
  const col = hot ? t.hot : t.ink;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", display: "flex" }}>
      {label && (
        <Appear at={labelAt ?? at} style={{ marginBottom: 10 }}>
          <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 52, color: t.ink }}>
            <Rich text={label} color={t.hot} />
          </div>
        </Appear>
      )}
      <Slam at={at} sfx={sfx}>
        <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: size, lineHeight: 1, color: col, letterSpacing: -4, whiteSpace: "nowrap" }}>
          {value}
          {unit && <span style={{ fontFamily: t.font.display, fontSize: size * 0.32, marginLeft: 16, letterSpacing: 0 }}>{unit}</span>}
        </div>
      </Slam>
      {note && (
        <Appear at={noteAt ?? at} style={{ marginTop: 34 }}>
          <div style={{ fontFamily: t.font.body, fontSize: 34, color: t.dim, textAlign: "center", maxWidth: 1300 }}>
            <Rich text={note} color={t.hot} />
          </div>
        </Appear>
      )}
    </AbsoluteFill>
  );
};
