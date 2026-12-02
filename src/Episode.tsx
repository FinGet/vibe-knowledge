import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Freeze, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Pose, SceneT, Timeline } from "./types";
import { Background, Frame, SourceNote, Subtitles } from "./chrome";
import { computePlans, PERSPECTIVE, projectPoint, sampleCamera, sceneTransform, TRANSITION_FRAMES, worldTransform, type CameraState, type ScenePlan } from "./camera";
import { sampleReactive } from "./reactive";
import { Rich, SceneContext } from "./kit";
import { SCENE_LIBRARY } from "./scenes";
import { EPISODES } from "./episodes";
import { accentIn, getTheme, glowT, H, isLightTheme, SAFE, ThemeContext, useTheme, W } from "./theme";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CustomScenes = Record<string, React.FC<any>>;

// 自定义组件不能放进 props（Remotion 会把 props 序列化成 JSON），按 slug 查表。
const customOf = (slug: string): CustomScenes => EPISODES.find((e) => (e.timeline as Timeline).slug === slug)?.custom ?? {};

const SceneBody: React.FC<{ scene: SceneT; custom: CustomScenes }> = ({ scene, custom }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { type, ...props } = scene.visual;
  const name = type === "custom" ? String(props.component) : type;
  const Comp = type === "custom" ? custom[name] : SCENE_LIBRARY[type];
  const enter = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const exit = interpolate(frame, [scene.dur - 7, scene.dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // 镜头：整段极慢推近，让静止画面也在呼吸
  const push = 1 + 0.025 * (frame / Math.max(1, scene.dur));
  const accent = accentIn(t, scene.accent);
  const style: React.CSSProperties =
    t.enter === "lift"
      ? { opacity: enter * exit, transform: `scale(${push}) translateY(${(1 - enter) * 16}px)` }
      : t.enter === "plot"
      ? { opacity: exit, transform: `scale(${push})` }
      : { opacity: enter * exit, transform: `scale(${(1.04 - 0.04 * enter) * push}) translateY(${(1 - exit) * -30}px)`, filter: `blur(${(1 - enter) * 12}px)` };
  return (
    <SceneContext.Provider value={{ cues: scene.cues, dur: scene.dur, accent, accentName: scene.accent }}>
      <AbsoluteFill style={{ top: SAFE.top, height: SAFE.bottom - SAFE.top, ...style }}>
        {Comp ? (
          <Comp {...(type === "custom" ? ((props.props as object) ?? {}) : props)} />
        ) : (
          <div style={{ color: t.hot, fontFamily: t.font.body, fontSize: 40, padding: 80 }}>未知画面类型：{name}</div>
        )}
      </AbsoluteFill>
    </SceneContext.Provider>
  );
};

/** 3D 空间模式下的单个场景平面：不再做 2D 翻页缩放，由外层摄像机驱动位移与景深。 */
const SpatialSceneBody: React.FC<{ scene: SceneT; custom: CustomScenes; opacity: number; blur: number; frameGlow: number }> = ({
  scene,
  custom,
  opacity,
  blur,
  frameGlow,
}) => {
  const t = useTheme();
  const { type, ...props } = scene.visual;
  const name = type === "custom" ? String(props.component) : type;
  const Comp = type === "custom" ? custom[name] : SCENE_LIBRARY[type];
  const accent = accentIn(t, scene.accent);
  const light = isLightTheme(t);
  return (
    <SceneContext.Provider value={{ cues: scene.cues, dur: scene.dur, accent, accentName: scene.accent }}>
      <AbsoluteFill
        style={{
          opacity,
          filter: blur > 0.25 ? `blur(${blur.toFixed(1)}px)` : undefined,
        }}
      >
        {/* 飞掠期间隐约可见的空间玻璃/纸面底框，落位后自然融进背景 */}
        {frameGlow > 0.02 && (
          <div
            style={{
              position: "absolute",
              left: 72,
              right: 72,
              top: SAFE.top - 12,
              height: SAFE.bottom - SAFE.top + 24,
              borderRadius: Math.max(12, t.radius),
              border: `1.5px solid ${accent}`,
              background: t.panel,
              opacity: frameGlow * (light ? 0.68 : 0.42),
              boxShadow: light ? `0 32px 96px rgba(20,25,35,0.12)` : `0 0 60px ${accent}33, inset 0 0 40px ${accent}18`,
              pointerEvents: "none",
            }}
          />
        )}
        <AbsoluteFill style={{ top: SAFE.top, height: SAFE.bottom - SAFE.top }}>
          {Comp ? (
            <Comp {...(type === "custom" ? ((props.props as object) ?? {}) : props)} />
          ) : (
            <div style={{ color: t.hot, fontFamily: t.font.body, fontSize: 40, padding: 80 }}>未知画面类型：{name}</div>
          )}
        </AbsoluteFill>
      </AbsoluteFill>
    </SceneContext.Provider>
  );
};

/** 远景空间锚点：让观众在当前画面时就能隐约看到悬浮在深空前方的下一幕位置。 */
const SpatialBeacon: React.FC<{ scene: SceneT; index: number; pose: Pose; opacity: number }> = ({ scene, index, pose, opacity }) => {
  const t = useTheme();
  const accent = accentIn(t, scene.accent);
  const light = isLightTheme(t);
  return (
    <AbsoluteFill
      style={{
        transformStyle: "preserve-3d",
        transform: sceneTransform(pose),
        pointerEvents: "none",
        opacity,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          top: SAFE.top + 10,
          height: SAFE.bottom - SAFE.top - 20,
          borderRadius: Math.max(12, t.radius),
          border: `1.5px solid ${accent}${light ? "66" : "88"}`,
          background: light ? t.panel : `radial-gradient(ellipse at 50% 45%, ${accent}1c, ${t.panel} 72%)`,
          boxShadow: light ? `0 24px 70px rgba(20,25,35,0.10)` : `0 0 80px ${accent}2a, inset 0 0 50px ${accent}14`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
        }}
      >
        <div style={{ fontFamily: t.font.label, fontSize: 22, letterSpacing: 6, color: accent, opacity: 0.85 }}>
          NODE {String(index + 1).padStart(2, "0")}
        </div>
        {scene.chapter && (
          <div style={{ fontFamily: t.font.display, fontSize: 42, fontWeight: 700, color: t.ink, opacity: 0.55 }}>{scene.chapter}</div>
        )}
      </div>
    </AbsoluteFill>
  );
};

function sceneSummary(s: SceneT): string {
  const v = s.visual as Record<string, unknown>;
  const raw = v.title ?? v.text ?? v.label ?? v.caption ?? v.kicker ?? s.chapter ?? s.id;
  const clean = String(raw).replace(/\*\*/g, "").replace(/\n/g, " ").trim();
  return clean.length > 16 ? `${clean.slice(0, 15)}…` : clean;
}

/** 知识星图节点：片尾拉远俯瞰时，把走过的每一幕以高可读发光 3D 卡片的形式点亮在原本的 3D 坐标上。 */
const StarMapNode: React.FC<{ scene: SceneT; index: number; pose: Pose; opacity: number }> = ({ scene, index, pose, opacity }) => {
  const t = useTheme();
  const accent = accentIn(t, scene.accent);
  const light = isLightTheme(t);
  const label = sceneSummary(scene);
  return (
    <AbsoluteFill
      style={{
        transformStyle: "preserve-3d",
        transform: sceneTransform(pose),
        pointerEvents: "none",
        opacity,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          top: SAFE.top - 10,
          height: SAFE.bottom - SAFE.top + 20,
          borderRadius: Math.max(16, t.radius * 1.5),
          border: `6px solid ${accent}`,
          background: light ? "rgba(255,255,255,0.92)" : `radial-gradient(ellipse at 50% 42%, ${accent}38, ${t.bg}e6 72%)`,
          boxShadow: light ? `0 40px 120px rgba(20,25,35,0.18)` : `0 0 140px ${accent}55, inset 0 0 80px ${accent}2a`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 32,
          padding: 90,
          textAlign: "center",
        }}
      >
        <div style={{ fontFamily: t.font.label, fontSize: 64, fontWeight: 700, letterSpacing: 12, color: accent, textShadow: glowT(t, accent, 0.8) }}>
          {String(index + 1).padStart(2, "0")} · {scene.chapter ?? "NODE"}
        </div>
        <div style={{ fontFamily: t.font.display, fontSize: 96, fontWeight: 900, color: t.ink, lineHeight: 1.2, textShadow: glowT(t, accent, 0.45) }}>
          {label}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 知识星图连线层：将全部 3D 节点精准投影到 2D SVG，绘制串联整期视频的发光星座航线与流动光点。 */
const StarMapOverlay: React.FC<{ timeline: Timeline; plans: ScenePlan[]; cam: CameraState }> = ({ timeline, plans, cam }) => {
  const t = useTheme();
  const o = cam.overviewProgress;
  if (o <= 0.02 || plans.length < 2) return null;

  const projected = plans.map((pl, i) => ({
    ...projectPoint(pl.pose, cam),
    accent: accentIn(t, timeline.scenes[i]?.accent),
    chapterChanged: i === 0 || timeline.scenes[i]?.chapter !== timeline.scenes[i - 1]?.chapter,
  }));

  const pts = projected.filter((p) => p.visible);
  if (pts.length < 2) return null;

  // 平滑二次贝塞尔星座航线
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const mx = (prev.x + cur.x) / 2;
    const my = (prev.y + cur.y) / 2;
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  // 沿航线从头飞到尾的彗星光点
  const cometPos = Math.min(pts.length - 1.001, o * (pts.length - 1));
  const ci = Math.floor(cometPos);
  const cf = cometPos - ci;
  const cx = pts[ci].x + (pts[ci + 1].x - pts[ci].x) * cf;
  const cy = pts[ci].y + (pts[ci + 1].y - pts[ci].y) * cf;

  const fade = interpolate(o, [0.05, 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const badgeFade = interpolate(o, [0.74, 0.98], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const light = isLightTheme(t);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: fade }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="starmap-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={t.cool} />
            <stop offset="55%" stopColor={light ? t.ink : t.cool} />
            <stop offset="100%" stopColor={t.hot} />
          </linearGradient>
        </defs>
        {/* 柔和宽光晕航线 */}
        <path d={d} fill="none" stroke="url(#starmap-grad)" strokeWidth={9} strokeLinecap="round" strokeOpacity={light ? 0.14 : 0.22} />
        {/* 清晰主航线 */}
        <path d={d} fill="none" stroke="url(#starmap-grad)" strokeWidth={2.5} strokeLinecap="round" strokeDasharray="10 8" strokeOpacity={0.85} />
        {/* 每个知识节点的星标顶点 */}
        {pts.map((p, i) => {
          const r = Math.max(4, Math.min(11, 24 * p.scale)) + (p.chapterChanged ? 2.5 : 0);
          return (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r={r * 2.6} fill={p.accent} opacity={light ? 0.16 : 0.22} />
              <circle cx={p.x} cy={p.y} r={r} fill={p.accent} opacity={0.95} />
              <circle cx={p.x} cy={p.y} r={r * 0.42} fill={light ? t.bg : "#FFFFFF"} opacity={0.95} />
            </g>
          );
        })}
        {/* 贯穿全片的流动亮点 */}
        <circle cx={cx} cy={cy} r={22} fill={t.hot} opacity={light ? 0.22 : 0.32} />
        <circle cx={cx} cy={cy} r={7} fill={light ? t.hot : "#FFFFFF"} opacity={0.98} />
      </svg>

      {/* 星图底部轻盈总览徽标 */}
      {badgeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 132,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            opacity: badgeFade,
            transform: `translateY(${(1 - badgeFade) * 16}px)`,
          }}
        >
          <div style={{ fontFamily: t.font.label, fontSize: 20, letterSpacing: 6, color: t.cool, textShadow: glowT(t, t.cool, 0.5) }}>
            KNOWLEDGE CONSTELLATION · {timeline.scenes.length} NODES
          </div>
          <div style={{ fontFamily: t.font.display, fontSize: 44, fontWeight: 900, color: t.ink, textShadow: glowT(t, t.accents.violet ?? t.cool, 0.4) }}>
            {timeline.title.replace(/\n/g, " ")}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const POST_HOLD = TRANSITION_FRAMES + 8;

export const Episode: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const custom = customOf(timeline.slug);
  const theme = getTheme(timeline.theme, timeline.themeOverrides);
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const idx = Math.max(0, timeline.scenes.findIndex((s) => frame >= s.from && frame < s.from + s.dur));
  const current = timeline.scenes[idx] ?? timeline.scenes[timeline.scenes.length - 1];
  const bgmBase = timeline.bgmVolume ?? 0.12;
  const isSpatial = timeline.camera === "spatial" || theme.id === "space";
  const plans = useMemo(() => (isSpatial ? computePlans(timeline.scenes, timeline.slug) : []), [isSpatial, timeline.scenes, timeline.slug]);
  const cam = isSpatial ? sampleCamera(timeline.scenes, plans, frame) : undefined;
  const reactive = isSpatial ? sampleReactive(timeline, cam, frame) : undefined;

  return (
    <ThemeContext.Provider value={theme}>
      <AbsoluteFill style={{ background: theme.bg }}>
        <Background accent={accentIn(theme, current?.accent)} camera={cam} reactive={reactive} bgEffect={timeline.bgEffect} />
        {isSpatial && cam ? (
          <>
            <AbsoluteFill style={{ perspective: PERSPECTIVE, perspectiveOrigin: "50% 50%", overflow: "hidden" }}>
              <AbsoluteFill style={{ transformStyle: "preserve-3d", transformOrigin: "50% 50%", transform: worldTransform(cam) }}>
                {/* 片尾拉远俯瞰时，把走过的全部历史场景点亮为 3D 知识星图节点 */}
                {cam.overviewProgress > 0.01 &&
                  timeline.scenes.map((s, i) => {
                    if (i === timeline.scenes.length - 1) return null;
                    const nodeOp = interpolate(cam.overviewProgress, [0.02, 0.4], [0, 0.92], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                    return <StarMapNode key={`starmap-${s.id}`} scene={s} index={i} pose={plans[i].pose} opacity={nodeOp} />;
                  })}

                {/* 悬浮在深空前方的未来节点（下一幕 / 下下幕） */}
                {cam.overviewProgress < 0.05 &&
                  [idx + 1, idx + 2].map((j) => {
                    const next = timeline.scenes[j];
                    if (!next) return null;
                    return <SpatialBeacon key={`beacon-${next.id}`} scene={next} index={j} pose={plans[j].pose} opacity={j === idx + 1 ? 0.34 : 0.14} />;
                  })}

                {/* 当前幕 + 刚刚飞掠过去的上一幕 */}
                {timeline.scenes.map((s, i) => {
                  const alive = frame >= s.from && frame < s.from + s.dur + POST_HOLD;
                  if (!alive) return null;
                  const leaving = frame >= s.from + s.dur;
                  const leaveP = leaving
                    ? interpolate(frame, [s.from + s.dur, s.from + s.dur + TRANSITION_FRAMES], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
                    : 0;
                  const enterP = interpolate(frame - s.from, [0, 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                  const opacity = leaving ? 1 - leaveP : enterP;
                  const blur = leaving ? leaveP * 8 : 0;
                  const frameGlow = leaving
                    ? 1 - leaveP * 0.6
                    : i === idx
                    ? Math.max(1 - cam.transitionProgress, cam.overviewProgress)
                    : 0;
                  return (
                    <AbsoluteFill
                      key={s.id}
                      style={{
                        transformStyle: "preserve-3d",
                        transform: sceneTransform(plans[i].pose),
                      }}
                    >
                      <Sequence from={s.from} durationInFrames={s.dur + POST_HOLD} name={`${s.id} · ${s.visual.type === "custom" ? s.visual.component : s.visual.type}`}>
                        <Freeze frame={Math.max(0, s.dur - 1)} active={leaving}>
                          <SpatialSceneBody scene={s} custom={custom} opacity={opacity} blur={blur} frameGlow={frameGlow} />
                        </Freeze>
                      </Sequence>
                    </AbsoluteFill>
                  );
                })}
              </AbsoluteFill>
            </AbsoluteFill>
            {/* 片尾 3D→2D 精准投影的知识星图星座航线 */}
            <StarMapOverlay timeline={timeline} plans={plans} cam={cam} />
            {/* 音频严格按原始时间轴播放，不受视觉冻结/延展影响 */}
            {timeline.scenes.map((s) => (
              <Sequence key={`audio-${s.id}`} from={s.from} durationInFrames={s.dur} layout="none">
                {s.sfx && <Audio src={staticFile(`sfx/${s.sfx}.wav`)} volume={0.3} />}
                {s.cues.map((c, i) => (
                  <Sequence key={i} from={c.from} durationInFrames={c.dur + 2} layout="none">
                    <Audio src={staticFile(c.audio)} />
                  </Sequence>
                ))}
              </Sequence>
            ))}
          </>
        ) : (
          timeline.scenes.map((s) => (
            <Sequence key={s.id} from={s.from} durationInFrames={s.dur} name={`${s.id} · ${s.visual.type === "custom" ? s.visual.component : s.visual.type}`}>
              <SceneBody scene={s} custom={custom} />
              {s.sfx && <Audio src={staticFile(`sfx/${s.sfx}.wav`)} volume={0.3} />}
              {s.cues.map((c, i) => (
                <Sequence key={i} from={c.from} durationInFrames={c.dur + 2} layout="none">
                  <Audio src={staticFile(c.audio)} />
                </Sequence>
              ))}
            </Sequence>
          ))
        )}
        <Frame timeline={timeline} scene={current} index={idx} camera={cam} />
        <SourceNote scene={current} />
        <Subtitles timeline={timeline} />
        {timeline.bgm && (
          <Audio
            src={staticFile(timeline.bgm)}
            loop
            volume={(f) => bgmBase * interpolate(f, [0, 20, durationInFrames - 45, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
          />
        )}
      </AbsoluteFill>
    </ThemeContext.Provider>
  );
};

/** 封面：有自定义 Cover 画面时用它，否则用主题默认封面。 */
export const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const custom = customOf(timeline.slug);
  const theme = getTheme(timeline.theme, timeline.themeOverrides);
  const Custom = custom.Cover;
  return (
    <ThemeContext.Provider value={theme}>
      <SceneContext.Provider value={{ cues: [], dur: 1, accent: accentIn(theme, timeline.scenes[0]?.accent), accentName: timeline.scenes[0]?.accent }}>
        <AbsoluteFill>
          <Background accent={accentIn(theme, timeline.scenes[0]?.accent)} intensity={1.3} />
          {Custom ? <Custom timeline={timeline} /> : <DefaultCover timeline={timeline} />}
        </AbsoluteFill>
      </SceneContext.Provider>
    </ThemeContext.Provider>
  );
};

const DefaultCover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: 140, textAlign: "center", gap: 44, display: "flex", flexDirection: "column" }}>
      <div style={{ fontFamily: t.font.display, fontWeight: t.displayWeight, fontSize: [...timeline.title].length > 12 ? 120 : 156, maxWidth: 1600, lineHeight: 1.15, color: t.ink, textWrap: "balance" }}>
        <Rich text={timeline.title} />
      </div>
      {timeline.subtitle && <div style={{ fontFamily: t.font.body, fontSize: 54, color: t.dim, lineHeight: 1.4 }}>{timeline.subtitle}</div>}
    </AbsoluteFill>
  );
};
