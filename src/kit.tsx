import React, { createContext, useContext } from "react";
import { Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import type { Cue } from "./types";
import { accentIn, glowT, useTheme } from "./theme";

// ---------- 场景上下文：让画面跟着旁白的句子「卡点」 ----------

type SceneCtx = { cues: Cue[]; dur: number; accent: string; accentName?: string };
export const SceneContext = createContext<SceneCtx>({ cues: [], dur: 150, accent: "#3DE8FF" });
export const useScene = () => useContext(SceneContext);

/** 卡点写法：数字是句序号（可带小数），字符串 "2@五点五米" 是第 3 句念到「五点五米」的时刻。 */
export type Beat = number | string;

/** 去掉标点和空白后的字数，用于按字估算词在句中的时刻。 */
const speakLen = (s: string) => s.replace(/[\s，。！？、；：,.!?;:「」“”"'（）()《》…—\-]/g, "").length;

/**
 * 第 i 句旁白在本场景中开始的帧。
 * - at 是整数：第 at 句（0 起）开始时出现；超出句数时排在最后一句之后。
 * - at 是小数（如 1.5）：第 2 句读到一半时出现。
 * - at 是 "i@词"：第 i 句念到这个词时出现（按字数比例估算，提前约 3 帧）；"@词" 在全部句子里找。
 */
export const useBeat = () => {
  const { cues, dur } = useScene();
  const num = (at: Beat): number => {
    if (typeof at === "number") return at;
    const m = /^(\d*)@(.+)$/.exec(at);
    if (!m) return Number(at) || 0;
    const idxs = m[1] === "" ? cues.map((_, i) => i) : [Number(m[1])];
    for (const i of idxs) {
      const c = cues[i];
      if (!c) continue;
      const pos = c.text.indexOf(m[2]);
      if (pos < 0) continue;
      const before = speakLen(c.text.slice(0, pos));
      const total = Math.max(1, speakLen(c.text));
      return i + Math.max(0, before / total - 3 / Math.max(1, c.dur));
    }
    return idxs[0] ?? 0;
  };
  return (beat: Beat) => {
    const at = num(beat);
    const i = Math.floor(at);
    const frac = at - i;
    if (cues.length === 0) return Math.round((dur * at) / 6);
    if (i >= cues.length) {
      const last = cues[cues.length - 1];
      const end = last.from + last.dur;
      return Math.min(dur - 12, end + (i - cues.length + 1) * 12);
    }
    const c = cues[Math.max(0, i)];
    return Math.round(c.from + c.dur * frac);
  };
};

/** 0→1 的弹性入场进度。 */
export const useEnter = (start: number, damping = 16) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - start, fps, config: { damping, mass: 0.7 } });
};

/** 0→1 进度（带缓动），用于画线、计数。 */
export const useProgress = (start: number, length: number) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [start, start + length], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.33, 0, 0.2, 1),
  });
};

/** 不用 hook 的进度计算（循环里用）。 */
export const prog = (frame: number, start: number, length: number) =>
  interpolate(frame, [start, start + length], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.33, 0, 0.2, 1) });

/**
 * 入场。按主题决定方式：
 * - plot：像绘图仪一样从左往右擦出来（印刷/图纸主题）
 * - rise：模糊上浮（霓虹主题）
 */
export const Appear: React.FC<{
  at?: Beat;
  from?: number;
  dy?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ at, from, dy = 40, style, children }) => {
  const t = useTheme();
  const beat = useBeat();
  const frame = useCurrentFrame();
  const start = from ?? beat(at ?? 0);
  const p = useEnter(start);
  if (t.enter === "lift") {
    return (
      <div style={{ opacity: Math.min(1, p * 1.6), transform: `translateY(${(1 - p) * dy * 0.6}px)`, ...style }}>
        {children}
      </div>
    );
  }
  if (t.enter === "plot") {
    const w = prog(frame, start, 14);
    return (
      <div style={{ clipPath: `inset(-20% ${(1 - w) * 100}% -20% -2%)`, opacity: w > 0 ? 1 : 0, transform: `translateX(${(1 - w) * -12}px)`, ...style }}>
        {children}
      </div>
    );
  }
  return (
    <div
      style={{
        opacity: Math.min(1, p * 1.4),
        transform: `translateY(${(1 - p) * dy}px) scale(${0.94 + 0.06 * p})`,
        filter: `blur(${(1 - Math.min(1, p)) * 10}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** 小标签（图注风格）：一条引线 + 文字。不写全大写英文。 */
export const Kicker: React.FC<{ text: string; color?: string; at?: Beat }> = ({ text, color, at = 0 }) => {
  const t = useTheme();
  const { accent } = useScene();
  const col = color ?? accent;
  return (
    <Appear at={at} dy={20}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 18, fontFamily: t.font.body, fontSize: 30, fontWeight: 500, letterSpacing: 3, color: col, textShadow: glowT(t, col, 0.5) }}>
        <span style={{ width: 56, height: 2, background: col }} />
        {text}
      </div>
    </Appear>
  );
};

/** 把 **重点** 标记渲染成强调色，支持 \n 换行。 */
export const Rich: React.FC<{ text: string; color?: string }> = ({ text, color }) => {
  const t = useTheme();
  const { accent } = useScene();
  const col = color ?? accent;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") ? (
          <span key={i} style={{ color: col, textShadow: glowT(t, col, 0.55) }}>
            {p.slice(2, -2)}
          </span>
        ) : (
          <React.Fragment key={i}>{p.split("\n").map((seg, j) => (j ? [<br key={j} />, seg] : seg))}</React.Fragment>
        ),
      )}
    </>
  );
};

/** 场景 accent 名字 → 当前主题下的颜色。 */
export const useAccent = () => {
  const t = useTheme();
  return (name?: string) => accentIn(t, name);
};

/**
 * 画线：任何 SVG path 像被笔画出来。progress 0→1。
 * 需要 path 长度时传 length（估计值即可，偏大也没关系）。
 */
export const Draw: React.FC<React.SVGProps<SVGPathElement> & { progress: number; length?: number }> = ({ progress, length = 3000, ...rest }) => (
  <path {...rest} strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(1, Math.max(0, progress)))} fill={progress >= 1 ? rest.fill : "none"} />
);

/** 可复现的伪随机。 */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- 音效和「砸字」 ----------

/** 在某个节拍播一个音效（public/sfx/<name>.wav）。 */
export const Sfx: React.FC<{ at: Beat; name: string; volume?: number; offset?: number }> = ({ at, name, volume = 0.5, offset = 0 }) => {
  const beat = useBeat();
  const f = Math.max(0, beat(at) + offset);
  return (
    <Sequence from={f} layout="none">
      <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
    </Sequence>
  );
};

/** 砸字的进度：返回缩放、抖动、闪光等，供自定义画面用。 */
export const useSlam = (start: number) => {
  const frame = useCurrentFrame();
  const f = frame - start;
  const on = f >= 0;
  const p = interpolate(f, [0, 7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.8)) });
  const scale = on ? 2.3 - 1.3 * p : 2.3;
  const opacity = on ? Math.min(1, f / 3) : 0;
  const shakeK = f >= 6 && f < 18 ? (18 - f) / 12 : 0;
  const shake = shakeK * 9 * Math.sin(f * 2.7);
  const flash = on ? interpolate(f, [5, 7, 20], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const blur = on ? Math.max(0, 8 * (1 - f / 6)) : 8;
  return { on, scale, opacity, shake, flash, blur, rot: on ? -5 * (1 - p) : -5 };
};

/**
 * 关键数字 / 关键词「砸」在屏幕上：从 2.3 倍砸下来、回弹、抖几下、背后一圈闪光，同时播重击音效。
 * 全片控制在 6～8 次以内，只给最关键的数字。
 */
export const Slam: React.FC<{ at: Beat; children: React.ReactNode; sfx?: string | null; volume?: number; flash?: string; style?: React.CSSProperties }> = ({ at, children, sfx = "hit", volume = 0.55, flash, style }) => {
  const t = useTheme();
  const beat = useBeat();
  const start = beat(at);
  const s = useSlam(start);
  const col = flash ?? t.hot;
  return (
    <div style={{ position: "relative", display: "inline-block", ...style }}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 700,
          height: 700,
          marginLeft: -350,
          marginTop: -350,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${col}55 0%, ${col}00 60%)`,
          opacity: s.flash,
          transform: `scale(${0.6 + 0.8 * (1 - s.flash)})`,
          pointerEvents: "none",
        }}
      />
      <div style={{ opacity: s.opacity, transform: `translate(${s.shake}px, ${s.shake * 0.4}px) scale(${s.scale}) rotate(${s.rot}deg)`, filter: s.blur > 0.2 ? `blur(${s.blur}px)` : undefined, transformOrigin: "50% 55%" }}>{children}</div>
      {sfx && <Sfx at={at} name={sfx} volume={volume} />}
    </div>
  );
};
