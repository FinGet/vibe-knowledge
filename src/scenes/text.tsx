import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Appear, Kicker, Rich, useBeat, useEnter, useProgress, useScene } from "../kit";
import { accentIn, boxT, glowT, useTheme } from "../theme";

// 横屏安全区：1920 × 765（顶部进度条、底部字幕之间）

const Center: React.FC<{ children: React.ReactNode; gap?: number }> = ({ children, gap = 36 }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap, textAlign: "center", padding: "0 160px" }}>
    {children}
  </div>
);

// title: { kicker?, title, subtitle? } —— 开场/章节大标题，逐字点亮
export const TitleScene: React.FC<{ kicker?: string; title: string; subtitle?: string }> = ({ kicker, title, subtitle }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { accent } = useScene();
  const chars = [...title];
  const size = chars.length <= 8 ? 160 : chars.length <= 13 ? 124 : 96;
  return (
    <Center gap={44}>
      {kicker && <Kicker text={kicker} />}
      <div style={{ fontFamily: t.font.display, fontWeight: t.displayWeight, fontSize: size, lineHeight: 1.15, color: t.ink, maxWidth: 1600, textWrap: "balance" }}>
        {chars.map((ch, i) => {
          const p = interpolate(frame, [4 + i * 2.5, 16 + i * 2.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <span key={i} style={{ opacity: p, display: "inline-block", transform: `translateY(${(1 - p) * 30}px)`, textShadow: glowT(t, accent, 0.35 + 0.5 * (1 - p)) }}>
              {ch}
            </span>
          );
        })}
      </div>
      {subtitle && (
        <Appear from={14 + chars.length * 2.5}>
          <div style={{ fontFamily: t.font.body, fontSize: 48, color: t.dim, maxWidth: 1400, lineHeight: 1.5 }}>
            <Rich text={subtitle} />
          </div>
        </Appear>
      )}
    </Center>
  );
};

// statement: { kicker?, lines: [{ text, at? }] | text, size? } —— 金句/关键结论，**重点** 发光
export const StatementScene: React.FC<{ kicker?: string; text?: string; lines?: { text: string; at?: number }[]; size?: number }> = ({ kicker, text, lines, size = 88 }) => {
  const t = useTheme();
  const rows = lines ?? [{ text: text ?? "", at: 0 }];
  return (
    <Center gap={30}>
      {kicker && <Kicker text={kicker} />}
      {rows.map((r, i) => (
        <Appear key={i} at={r.at ?? i}>
          <div style={{ fontFamily: t.font.display, fontWeight: t.displayWeight, fontSize: size, lineHeight: 1.3, color: t.ink, maxWidth: 1600, textWrap: "balance" }}>
            <Rich text={r.text} />
          </div>
        </Appear>
      ))}
    </Center>
  );
};

// person: { name, en?, years?, role?, quote?, initials? } —— 人物登场卡：左边发光字标，右边信息
export const PersonScene: React.FC<{ name: string; en?: string; years?: string; role?: string; quote?: string; initials?: string }> = ({ name, en, years, role, quote, initials }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { accent } = useScene();
  const p = useEnter(0, 14);
  const mark = initials ?? (en ? en.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() : [...name][0]);
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 110, padding: "0 160px" }}>
      <div style={{ position: "relative", flex: "0 0 460px", height: 460, transform: `scale(${0.6 + 0.4 * p})`, opacity: p }}>
        {[0, 1, 2].map((k) => (
          <div
            key={k}
            style={{
              position: "absolute",
              inset: k * 38,
              borderRadius: "50%",
              border: `${k === 0 ? 3 : 2}px ${k === 1 ? "dashed" : "solid"} ${k === 2 ? t.hot : accent}${k === 0 ? "" : "88"}`,
              transform: `rotate(${(k % 2 ? -1 : 1) * frame * (0.6 + k * 0.4)}deg)`,
              boxShadow: k === 0 ? boxT(t, accent, 0.8) : undefined,
            }}
          />
        ))}
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: t.font.num, fontWeight: 900, fontSize: 160, color: t.ink, textShadow: glowT(t, accent, 0.8) }}>{mark}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22, maxWidth: 900 }}>
        <Appear from={8}>
          <div style={{ fontFamily: t.font.display, fontWeight: t.displayWeight, fontSize: 100, color: t.ink }}>{name}</div>
        </Appear>
        {(en || years) && (
          <Appear from={12}>
            <div style={{ fontFamily: t.font.label, fontSize: 32, letterSpacing: 4, color: accent }}>{[en, years].filter(Boolean).join(" · ")}</div>
          </Appear>
        )}
        {role && (
          <Appear from={16}>
            <div style={{ fontFamily: t.font.body, fontSize: 44, color: t.dim }}>{role}</div>
          </Appear>
        )}
        {quote && (
          <Appear at={1}>
            <div style={{ marginTop: 18, padding: "24px 36px", borderLeft: `6px solid ${accent}`, background: t.panel, fontFamily: t.font.body, fontSize: 46, lineHeight: 1.5, color: t.ink }}>
              <Rich text={quote} />
            </div>
          </Appear>
        )}
      </div>
    </div>
  );
};

// number: { value, from?, decimals?, prefix?, suffix?, label?, note?, at? } —— 大数字滚动
export const NumberScene: React.FC<{ value: number; from?: number; decimals?: number; prefix?: string; suffix?: string; label?: string; note?: string; at?: number }> = ({
  value,
  from = 0,
  decimals = 0,
  prefix = "",
  suffix = "",
  label,
  note,
  at = 0,
}) => {
  const t = useTheme();
  const beat = useBeat();
  const { accent } = useScene();
  const start = beat(at);
  const k = useProgress(start, 40);
  const v = from + (value - from) * k;
  const str = v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const len = (prefix + str + suffix).length;
  return (
    <Center gap={20}>
      {label && (
        <Appear from={Math.min(start, 6)}>
          <div style={{ fontFamily: t.font.body, fontSize: 56, color: t.dim }}>
            <Rich text={label} />
          </div>
        </Appear>
      )}
      <div style={{ fontFamily: t.font.num, fontWeight: 900, fontSize: len > 10 ? 170 : 260, lineHeight: 1.1, color: t.ink, textShadow: glowT(t, accent, 0.9), fontVariantNumeric: "tabular-nums", opacity: k > 0 ? 1 : 0.2 }}>
        {prefix}
        {str}
        <span style={{ fontSize: "0.45em", color: accent }}>{suffix}</span>
      </div>
      {note && (
        <Appear at={at + 0.5}>
          <div style={{ fontFamily: t.font.body, fontSize: 48, color: t.ink, maxWidth: 1400, lineHeight: 1.45 }}>
            <Rich text={note} />
          </div>
        </Appear>
      )}
    </Center>
  );
};

// timeline: { title?, events: [{ year, text, at? }] } —— 横向时间轴
export const TimelineScene: React.FC<{ title?: string; events: { year: string; text: string; at?: number }[] }> = ({ title, events }) => {
  const t = useTheme();
  const beat = useBeat();
  const { accent } = useScene();
  const first = beat(events[0]?.at ?? 0);
  const last = beat(events[events.length - 1]?.at ?? events.length - 1);
  const line = useProgress(first, Math.max(20, last - first + 15));
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 140px", gap: 50 }}>
      {title && <Kicker text={title} />}
      <div style={{ position: "relative", display: "flex" }}>
        <div style={{ position: "absolute", left: 0, top: 112, height: 4, width: `${line * 100}%`, background: `linear-gradient(90deg, ${accent}, ${t.accents.violet})`, boxShadow: glowT(t, accent, 0.5) }} />
        {events.map((e, i) => (
          <Appear key={i} at={e.at ?? i} style={{ flex: 1, padding: "0 20px" }}>
            <div style={{ fontFamily: t.font.num, fontWeight: 900, fontSize: 64, height: 90, color: accent, textShadow: glowT(t, accent, 0.4) }}>{e.year}</div>
            <div style={{ width: 28, height: 28, margin: "6px 0 30px", borderRadius: t.radius / 2, background: t.bg, border: `4px solid ${accent}`, boxShadow: glowT(t, accent, 0.5) }} />
            <div style={{ fontFamily: t.font.body, fontSize: 40, color: t.ink, lineHeight: 1.45 }}>
              <Rich text={e.text} />
            </div>
          </Appear>
        ))}
      </div>
    </div>
  );
};

// outro: { title, text?, cta? } —— 结尾：落回生活 + 关注
export const OutroScene: React.FC<{ title: string; text?: string; cta?: string }> = ({ title, text, cta }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { accent } = useScene();
  const pulse = 0.8 + 0.2 * Math.sin(frame / 8);
  return (
    <Center gap={40}>
      <Appear from={0}>
        <div style={{ fontFamily: t.font.display, fontWeight: t.displayWeight, fontSize: 100, lineHeight: 1.25, color: t.ink, maxWidth: 1600, textWrap: "balance", textShadow: glowT(t, accent, 0.4) }}>
          <Rich text={title} />
        </div>
      </Appear>
      {text && (
        <Appear at={1}>
          <div style={{ fontFamily: t.font.body, fontSize: 50, color: t.dim, maxWidth: 1500, lineHeight: 1.5 }}>
            <Rich text={text} />
          </div>
        </Appear>
      )}
      {cta && (
        <Appear at={2}>
          <div style={{ marginTop: 20, padding: "20px 56px", borderRadius: 999, border: `3px solid ${accent}`, fontFamily: t.font.body, fontWeight: 700, fontSize: 42, color: accent, boxShadow: boxT(t, accent, pulse) }}>
            {cta}
          </div>
        </Appear>
      )}
    </Center>
  );
};
