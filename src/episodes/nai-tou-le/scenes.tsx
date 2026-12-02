import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BatteryFull, BellOff, BookOpen, Flame, Heart, MessageCircle, Play, RefreshCw, Share2, Wifi } from "lucide-react";
import { springBouncy, springSnappy } from "@/remotion/lib/springs";
import { PERSPECTIVE, projectPoint, sceneTransform, worldTransform, type CameraState, type ScenePlan } from "../../camera";
import { Rich } from "../../kit";
import { accentIn, useTheme } from "../../theme";
import type { SceneT, Timeline } from "../../types";

const ease = Easing.bezier(0.32, 0, 0.15, 1);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const pRange = (frame: number, a: number, b: number) =>
  interpolate(frame, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 在指定 scene 内按词或句序号计算全局绝对帧号。 */
function sceneBeat(s: SceneT | undefined, at: number | string): number {
  if (!s) return 0;
  if (typeof at === "number") {
    const i = Math.floor(at);
    const frac = at - i;
    const c = s.cues[Math.min(s.cues.length - 1, Math.max(0, i))];
    return s.from + (c ? Math.round(c.from + c.dur * frac) : 0);
  }
  const m = /^(\d*)@(.+)$/.exec(at);
  if (!m) return s.from;
  const idxs = m[1] === "" ? s.cues.map((_, i) => i) : [Number(m[1])];
  const speakLen = (str: string) => str.replace(/[\s，。！？、；：,.!?;:「」“”"'（）()《》…—\-]/g, "").length;
  for (const i of idxs) {
    const c = s.cues[i];
    if (!c) continue;
    const pos = c.text.indexOf(m[2]);
    if (pos < 0) continue;
    const before = speakLen(c.text.slice(0, pos));
    const total = Math.max(1, speakLen(c.text));
    return s.from + Math.round(c.from + c.dur * Math.max(0, before / total - 3 / Math.max(1, c.dur)));
  }
  return s.from;
}

/** 唯一贯穿全片的钛金属 iPhone 主角组件（绝不重复创建第二个实例）。 */
const IPhoneFrame: React.FC<{
  timeLabel?: string;
  width?: number;
  height?: number;
  badgeCount?: number;
  badgeOpacity?: number;
  children: React.ReactNode;
}> = ({ timeLabel = "23:55", width = 310, height = 600, badgeCount, badgeOpacity = 1, children }) => {
  const t = useTheme();
  return (
    <div
      className="relative select-none"
      style={{
        width,
        height,
        borderRadius: 48,
        padding: 10,
        background: "linear-gradient(145deg, #3C404E 0%, #171921 48%, #2C303D 100%)",
        boxShadow:
          "0 36px 74px rgba(18,20,28,0.26), 0 8px 22px rgba(18,20,28,0.14), inset 0 1px 1px rgba(255,255,255,0.36), inset 0 -1px 2px rgba(0,0,0,0.65)",
      }}
    >
      <div style={{ position: "absolute", left: -3, top: 112, width: 3, height: 34, borderRadius: "2px 0 0 2px", background: "#3C404E" }} />
      <div style={{ position: "absolute", left: -3, top: 162, width: 3, height: 54, borderRadius: "2px 0 0 2px", background: "#3C404E" }} />
      <div style={{ position: "absolute", right: -3, top: 148, width: 3, height: 68, borderRadius: "0 2px 2px 0", background: "#3C404E" }} />

      {badgeCount !== undefined && badgeOpacity > 0.02 && (
        <div
          className="absolute -top-3.5 -right-3.5 z-40 flex items-center justify-center font-black text-white"
          style={{
            width: 52,
            height: 52,
            borderRadius: 99,
            background: `radial-gradient(circle at 32% 30%, #FF7A70, ${t.hot} 72%)`,
            fontSize: 24,
            fontFamily: t.font.num,
            opacity: badgeOpacity,
            transform: `scale(${0.6 + badgeOpacity * 0.4})`,
            boxShadow: `0 10px 26px ${t.hot}77, inset 0 2px 3px rgba(255,255,255,0.45)`,
          }}
        >
          {badgeCount}
        </div>
      )}

      <div
        className="relative w-full h-full overflow-hidden flex flex-col"
        style={{
          borderRadius: 38,
          background: "linear-gradient(180deg, #11131B 0%, #1A1D29 100%)",
          boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.08)",
        }}
      >
        <div className="relative z-20 flex items-center justify-between px-6 pt-3.5 pb-2 text-white/90" style={{ fontSize: 13, fontWeight: 700 }}>
          <span>{timeLabel}</span>
          <div
            style={{
              width: 82,
              height: 22,
              borderRadius: 999,
              background: "#050608",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              paddingRight: 7,
            }}
          >
            <div style={{ width: 8, height: 8, borderRadius: 99, background: "radial-gradient(circle at 35% 35%, #2D4A7A, #090C14)" }} />
          </div>
          <div className="flex items-center gap-1.5">
            <Wifi size={13} strokeWidth={2.4} />
            <BatteryFull size={15} strokeWidth={2.2} />
          </div>
        </div>

        <div className="relative flex-1 overflow-hidden">{children}</div>

        <div className="relative z-20 flex justify-center py-2.5">
          <div style={{ width: 96, height: 4, borderRadius: 99, background: "rgba(255,255,255,0.35)" }} />
        </div>

        <div
          className="pointer-events-none absolute inset-0 z-30"
          style={{ background: "linear-gradient(125deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.02) 32%, transparent 48%)" }}
        />
      </div>
    </div>
  );
};

/**
 * 电影级双层 3D 连续长镜头舞台（Cinema Rig）：
 * 1. 【3D 世界层（worldTransform(cam)）】：斯金纳箱、示波器、计量表、实体开关、片尾金句与 8 节点知识星图全部真实摆放在 3D 空间坐标里，随摄像机大幅度环绕/俯冲/压弯/倒飞；
 * 2. 【镜头耦合主角层（带 3D 惯性倾角）】：唯一一部 iPhone 和唯一一批 100 人始终锚定在镜头前（绝不卸载重画、零重影），随镜头高速运镜产生真实的 3D 侧倾与微滞后惯性，并在原地“变装/添道具”！
 */
const Stage: React.FC<{ timeline: Timeline; camera?: CameraState; plans?: ScenePlan[] }> = ({ timeline, camera, plans = [] }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const byId = (id: string) => timeline.scenes.find((s) => s.id === id);
  const idxOf = (id: string) => timeline.scenes.findIndex((s) => s.id === id);
  const s1 = byId("s01-dot")!;
  const s2 = byId("s02-loop")!;
  const s3 = byId("s03-peak")!;
  const s4 = byId("s04-zoomout")!;
  const s5 = byId("s05-pacify")!;
  const s6 = byId("s06-mine")!;
  const s7 = byId("s07-return")!;
  const s8 = byId("s08-outro")!;

  const poseOf = (id: string) => plans[idxOf(id)]?.pose ?? { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };

  // 镜头高速运镜时，锚定主角的 3D 惯性侧倾与微滞后（像手持电影机绕主角急甩时的真实透视感）
  const heroRy = camera ? clamp(camera.vx * 0.055, -20, 20) : 0;
  const heroRx = camera ? clamp(-camera.vy * 0.045, -14, 14) : 0;
  const heroRz = camera ? clamp(camera.rz * 0.7, -9, 9) : 0;
  const heroLagX = camera ? clamp(-camera.vx * 0.24, -80, 80) : 0;
  const heroLagY = camera ? clamp(-camera.vy * 0.2, -60, 60) : 0;
  const overview = camera?.overviewProgress ?? 0;

  // ========== 关键时间轴过渡进度 ==========
  const tapAt = sceneBeat(s1, "1@点了上去");
  const tapped = pRange(frame, tapAt, tapAt + 18);

  const toLoop = pRange(frame, s2.from, s2.from + 22);
  const toPeak = pRange(frame, s3.from, s3.from + 22);
  const toCrowd = pRange(frame, s4.from, s4.from + 24);
  const splitP = pRange(frame, sceneBeat(s4, "1@百分之二十"), sceneBeat(s4, "1@百分之二十") + 26);
  const restP = pRange(frame, sceneBeat(s4, "2@百分之八十"), sceneBeat(s4, "2@百分之八十") + 20);

  const toPacify = pRange(frame, s5.from, s5.from + 22);
  const calmP = pRange(frame, sceneBeat(s5, "1@麻醉"), sceneBeat(s5, "1@麻醉") + 32);

  const toMine = pRange(frame, s6.from, s6.from + 24);
  const meterP = pRange(frame, sceneBeat(s6, "1@两个半小时"), sceneBeat(s6, "1@两个半小时") + 36);

  const toReturn = pRange(frame, s7.from, s7.from + 24);
  const sw1 = pRange(frame, sceneBeat(s7, "1@红点推送"), sceneBeat(s7, "1@红点推送") + 16);
  const sw2 = pRange(frame, sceneBeat(s7, "1@移出首屏"), sceneBeat(s7, "1@移出首屏") + 16);
  const sw3 = pRange(frame, sceneBeat(s7, "1@伸手就能够到"), sceneBeat(s7, "1@伸手就能够到") + 16);

  const toOutro = pRange(frame, s8.from, s8.from + 22);

  // ========== 主角 A：唯一 iPhone（在镜头前保持锚定，只做小幅让位与 3D 惯性压弯） ==========
  let phoneX = lerp(0, -400, toLoop);
  let phoneScale = lerp(1, 0.92, toLoop);
  let phoneOp = 1;
  if (frame >= s3.from && frame < s7.from) {
    phoneX = lerp(-400, -1100, toPeak);
    phoneOp = 1 - toPeak;
  } else if (frame >= s7.from) {
    phoneX = lerp(-800, -330, toReturn);
    phoneX = lerp(phoneX, 0, toOutro);
    phoneScale = lerp(0.95, 0.98, toReturn);
    phoneScale = lerp(phoneScale, 0.82, toOutro);
    phoneOp = toReturn * lerp(1, 0.1, toOutro) * (1 - overview);
  }

  const pressIdx = Math.floor(frame / 32) % 3;
  const subFrame = frame % 32;
  const pressDown =
    subFrame < 11 ? spring({ frame: subFrame, fps, config: springSnappy }) * (1 - Math.max(0, (subFrame - 5) / 6)) : 0;
  const isJackpot = pressIdx === 2 && subFrame >= 6;
  const jackpotPop = isJackpot ? spring({ frame: subFrame - 6, fps, config: springBouncy }) : 0;
  const pelletY = isJackpot ? interpolate(subFrame, [6, 22], [185, 360], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 185;

  const badgeOp = frame < s7.from ? (1 - tapped * 0.85) * (1 - toLoop) : (1 - sw1) * (1 - toOutro);
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.22);

  // ========== 主角 B：唯一 100 人矩阵（s4 → s5 → s6 全程锚定不卸载，带 3D 惯性压弯） ==========
  const crowdOp = toCrowd * (1 - toReturn);
  const crowdTranslateX = lerp(0, -340, toMine);
  const crowdScale = lerp(1, 0.72, toMine);

  // ========== 3D 世界中各场景布景的显现窗口 ==========
  const skinnerOp = toLoop * (1 - pRange(frame, s3.from + 14, s3.from + 26));
  const waveOp = pRange(frame, s3.from, s3.from + 10) * (1 - pRange(frame, s4.from + 12, s4.from + 24));
  const peakAt = sceneBeat(s3, "1@期待下一条");
  const waveSweep = pRange(frame, s3.from + 6, Math.max(s3.from + 48, peakAt + 24));
  const waveFn = (u: number) => (u < 0.42 ? 0.14 + Math.pow(u / 0.42, 2.3) * 0.82 : 0.14 + 0.82 * Math.exp(-(u - 0.42) * 5.2));
  const showPeakTag = pRange(frame, peakAt - 4, peakAt + 12);
  const mineOp = pRange(frame, s6.from, s6.from + 12) * (1 - pRange(frame, s7.from + 12, s7.from + 24));
  const swPanelOp = pRange(frame, s7.from, s7.from + 12) * (1 - pRange(frame, s8.from + 10, s8.from + 22));

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* ==================== 层 1：真实 3D 世界空间（随摄像机大幅度环绕/俯冲/倒飞/拉远星图） ==================== */}
      {camera && (
        <AbsoluteFill style={{ perspective: PERSPECTIVE, perspectiveOrigin: "50% 50%", overflow: "hidden" }}>
          <AbsoluteFill style={{ transformStyle: "preserve-3d", transformOrigin: "50% 50%", transform: worldTransform(camera) }}>
            {/* 3D 场景布景 A：斯金纳箱（真实固定在 s02-loop 的 3D 坐标上！） */}
            {skinnerOp > 0.01 && (
              <AbsoluteFill style={{ transformStyle: "preserve-3d", transform: sceneTransform(poseOf("s02-loop")), opacity: skinnerOp, alignItems: "center", justifyContent: "center" }}>
                <div style={{ transform: "translateX(275px)" }}>
                  <div
                    className="relative overflow-hidden"
                    style={{
                      width: 520,
                      height: 470,
                      borderRadius: 24,
                      background: "linear-gradient(155deg, #FBF9F4 0%, #E7E1D2 55%, #D9D1BE 100%)",
                      border: "1.5px solid rgba(25,25,30,0.18)",
                      boxShadow: "0 30px 64px rgba(25,25,30,0.16), inset 0 2px 2px rgba(255,255,255,0.9)",
                    }}
                  >
                    {[
                      { left: 18, top: 18 },
                      { right: 18, top: 18 },
                      { left: 18, bottom: 18 },
                      { right: 18, bottom: 18 },
                    ].map((pos, i) => (
                      <div key={i} style={{ position: "absolute", ...pos, width: 14, height: 14, borderRadius: 99, background: "radial-gradient(circle at 35% 35%, #FFFFFF, #A59F92)" }} />
                    ))}
                    <div
                      className="absolute left-12 top-6 px-3.5 py-1 rounded-md flex items-center gap-2"
                      style={{ background: "linear-gradient(180deg, #252730, #181A20)", color: "#E8E4DA", fontFamily: t.font.label, fontSize: 13, letterSpacing: 2 }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: isJackpot ? t.hot : t.cool }} />
                      HARVARD LAB · SKINNER VR-3
                    </div>

                    <div className="absolute left-12 top-22 flex items-center gap-6">
                      {[0, 1, 2].map((k) => {
                        const active = k === pressIdx;
                        const win = k === 2 && isJackpot;
                        const bg = win
                          ? `radial-gradient(circle at 35% 30%, #FF8A80, ${t.hot} 70%)`
                          : active
                          ? `radial-gradient(circle at 35% 30%, #6FA3F7, ${t.cool} 70%)`
                          : "radial-gradient(circle at 35% 30%, #F4F1EA, #CEC8BA)";
                        return (
                          <div key={k} style={{ padding: 5, borderRadius: 99, background: "linear-gradient(145deg, #BDB7A8, #F5F2EA)" }}>
                            <div
                              className="flex items-center justify-center font-extrabold"
                              style={{
                                width: 48,
                                height: 48,
                                borderRadius: 99,
                                background: bg,
                                color: active || win ? "#FFFFFF" : t.dim,
                                fontSize: 18,
                                fontFamily: t.font.body,
                                boxShadow: win ? `0 0 24px ${t.hot}aa` : active ? `0 0 16px ${t.cool}88` : "none",
                              }}
                            >
                              {k === 2 ? "奖" : "空"}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="absolute left-12 top-64">
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: "linear-gradient(145deg, #3A3D4A, #1B1D24)" }} />
                      <div
                        style={{
                          position: "absolute",
                          left: 22,
                          top: 16,
                          width: 158,
                          height: 12,
                          borderRadius: 99,
                          transformOrigin: "0% 50%",
                          transform: `rotate(${pressDown * 18}deg)`,
                          background: "linear-gradient(180deg, #6B7280 0%, #1F2430 100%)",
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            right: -18,
                            top: -14,
                            width: 40,
                            height: 40,
                            borderRadius: 99,
                            background: `radial-gradient(circle at 32% 30%, #FF8E85, ${t.hot} 65%, #991B1B 100%)`,
                            boxShadow: `0 8px 18px ${t.hot}55`,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className="absolute right-12 top-16 overflow-hidden flex flex-col items-center justify-end pb-3 gap-2"
                      style={{ width: 78, height: 175, borderRadius: 14, background: "linear-gradient(135deg, rgba(255,255,255,0.72), rgba(220,215,204,0.45))", border: "1.5px solid rgba(25,25,30,0.16)" }}
                    >
                      {[0, 1, 2].map((p) => (
                        <div key={p} style={{ width: 32, height: 32, borderRadius: 99, background: `radial-gradient(circle at 32% 30%, #FF968E, ${t.hot} 70%)` }} />
                      ))}
                    </div>

                    {isJackpot && (
                      <div
                        style={{
                          position: "absolute",
                          right: 71,
                          top: pelletY,
                          width: 32,
                          height: 32,
                          borderRadius: 99,
                          background: `radial-gradient(circle at 32% 30%, #FF968E, ${t.hot} 70%)`,
                          boxShadow: `0 0 28px ${t.hot}aa`,
                        }}
                      />
                    )}

                    <div style={{ position: "absolute", right: 32, bottom: 34, width: 112, height: 30, borderRadius: "4px 4px 16px 16px", background: "linear-gradient(180deg, #4B5162 0%, #1F222C 100%)" }} />
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 场景布景 B：多巴胺示波器（真实固定在 s03-peak 的 3D 坐标上！） */}
            {waveOp > 0.01 && (
              <AbsoluteFill style={{ transformStyle: "preserve-3d", transform: sceneTransform(poseOf("s03-peak")), opacity: waveOp, alignItems: "center", justifyContent: "center" }}>
                <div
                  style={{
                    width: 1620,
                    height: 600,
                    borderRadius: 28,
                    background: t.panel,
                    border: `1.5px solid ${t.faint}`,
                    boxShadow: "0 30px 70px rgba(25,25,30,0.10)",
                  }}
                >
                  {(() => {
                    const x0 = 140,
                      x1 = 1480,
                      yBase = 465,
                      h = 325;
                    const maxU = Math.max(0.02, waveSweep);
                    let d = `M ${x0} ${(yBase - waveFn(0) * h).toFixed(1)}`;
                    for (let i = 1; i <= 120; i++) {
                      const u = (i / 120) * maxU;
                      d += ` L ${(x0 + u * (x1 - x0)).toFixed(1)} ${(yBase - waveFn(u) * h).toFixed(1)}`;
                    }
                    const curX = x0 + maxU * (x1 - x0);
                    const curY = yBase - waveFn(maxU) * h;
                    const peakX = x0 + 0.42 * (x1 - x0);
                    const peakY = yBase - waveFn(0.42) * h;
                    return (
                      <svg width={1620} height={600} viewBox="0 0 1620 600">
                        {[150, 255, 360, 465].map((y) => (
                          <line key={y} x1={120} y1={y} x2={1500} y2={y} stroke={t.faint} strokeWidth={1.5} />
                        ))}
                        {[
                          { u: 0.14, label: "手指刚划出" },
                          { u: 0.42, label: "等待揭晓（0.5s）", hot: true },
                          { u: 0.78, label: "看完划走" },
                        ].map((m) => (
                          <text key={m.label} x={x0 + m.u * (x1 - x0)} y={525} textAnchor="middle" fill={m.hot ? t.hot : t.dim} fontSize={24} fontWeight={m.hot ? 800 : 600} fontFamily={t.font.body}>
                            {m.label}
                          </text>
                        ))}
                        <path d={`${d} L ${curX.toFixed(1)} ${yBase} L ${x0} ${yBase} Z`} fill={t.hot} opacity={0.11} />
                        <path d={d} fill="none" stroke={t.hot} strokeWidth={5.5} strokeLinecap="round" />
                        <circle cx={curX} cy={curY} r={18} fill={t.hot} opacity={0.22} />
                        <circle cx={curX} cy={curY} r={7} fill={t.hot} />
                        <g opacity={showPeakTag}>
                          <line x1={peakX} y1={peakY} x2={peakX} y2={yBase} stroke={t.hot} strokeWidth={2} strokeDasharray="6 6" />
                          <circle cx={peakX} cy={peakY} r={11} fill="#FFFFFF" stroke={t.hot} strokeWidth={4} />
                          <text x={peakX + 26} y={peakY + 8} fill={t.hot} fontSize={36} fontWeight={900} fontFamily={t.font.display}>
                            多巴胺顶峰：期待下一条的瞬间
                          </text>
                        </g>
                      </svg>
                    );
                  })()}
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 场景布景 C：注意力矿产计量表（真实固定在 s06-mine 的 3D 坐标上，随镜头环绕飞入！） */}
            {mineOp > 0.01 && (
              <AbsoluteFill style={{ transformStyle: "preserve-3d", transform: sceneTransform(poseOf("s06-mine")), opacity: mineOp, alignItems: "center", justifyContent: "center" }}>
                <div
                  className="flex flex-col justify-between p-10"
                  style={{
                    transform: "translateX(390px)",
                    width: 640,
                    height: 460,
                    borderRadius: 28,
                    background: "linear-gradient(155deg, #FBF9F4 0%, #EAE4D6 100%)",
                    border: "1.5px solid rgba(25,25,30,0.16)",
                    boxShadow: "0 30px 64px rgba(25,25,30,0.14), inset 0 2px 2px rgba(255,255,255,0.9)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span style={{ fontFamily: t.font.label, fontSize: 18, letterSpacing: 3, color: t.dim }}>ATTENTION HARVEST</span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold text-white" style={{ background: t.hot }}>
                      LIVE
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span style={{ fontFamily: t.font.num, fontSize: 132, fontWeight: 900, color: t.hot, lineHeight: 1 }}>{(2.5 * meterP).toFixed(1)}</span>
                    <span style={{ fontFamily: t.font.body, fontSize: 34, fontWeight: 700, color: t.ink }}>小时 / 天</span>
                  </div>
                  <div>
                    <div className="w-full h-3.5 rounded-full overflow-hidden" style={{ background: "rgba(25,25,30,0.09)" }}>
                      <div className="h-full rounded-full" style={{ width: `${meterP * 100}%`, background: `linear-gradient(90deg, ${t.cool}, ${t.hot})` }} />
                    </div>
                    <div className="mt-4" style={{ fontFamily: t.font.body, fontSize: 26, color: t.dim }}>
                      免费的产品里，<span style={{ color: t.ink, fontWeight: 800 }}>你的时间就是商品</span>
                    </div>
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 场景布景 D：第 7 幕 3 枚实体摩擦开关（位于回访原点 s07-return 的 3D 坐标上！） */}
            {swPanelOp > 0.01 && (
              <AbsoluteFill style={{ transformStyle: "preserve-3d", transform: sceneTransform(poseOf("s07-return")), opacity: swPanelOp, alignItems: "center", justifyContent: "center" }}>
                <div className="flex flex-col gap-6" style={{ width: 530, transform: "translateX(300px)" }}>
                  <div style={{ fontFamily: t.font.display, fontSize: 38, fontWeight: 900, color: t.ink, whiteSpace: "nowrap" }}>
                    回到手机，改掉<span style={{ color: t.cool }}>摩擦系数</span>
                  </div>
                  {[
                    { label: "关闭小红点推送", sub: "切断被动触发", on: sw1 },
                    { label: "短视频移出首屏", sub: "增加 3 秒打开摩擦", on: sw2 },
                    { label: "把书放到手边", sub: "给长内容零摩擦入口", on: sw3 },
                  ].map((sw) => (
                    <div
                      key={sw.label}
                      className="flex items-center justify-between px-7 py-5 rounded-2xl"
                      style={{
                        background: t.panel,
                        border: `1.5px solid ${sw.on > 0.5 ? t.cool : t.faint}`,
                        boxShadow: sw.on > 0.5 ? "0 14px 32px rgba(35,86,168,0.12)" : "0 6px 16px rgba(25,25,30,0.05)",
                      }}
                    >
                      <div>
                        <div style={{ fontFamily: t.font.body, fontSize: 28, fontWeight: 800, color: t.ink }}>{sw.label}</div>
                        <div style={{ fontFamily: t.font.body, fontSize: 20, color: t.dim, marginTop: 4 }}>{sw.sub}</div>
                      </div>
                      <div className="relative" style={{ width: 72, height: 40, borderRadius: 999, background: sw.on > 0.5 ? t.cool : "#D6D1C4", padding: 4 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 99, background: "#FFFFFF", transform: `translateX(${sw.on * 32}px)`, boxShadow: "0 3px 8px rgba(0,0,0,0.2)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 场景布景 E：第 8 幕结尾金句（位于 s08-outro 的 3D 坐标上，拉远进星图时平滑淡出不遮挡卡片） */}
            {toOutro > 0.01 && overview < 0.32 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s08-outro")),
                  opacity: toOutro * (1 - interpolate(overview, [0.02, 0.28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })),
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "column",
                  gap: 34,
                  textAlign: "center",
                }}
              >
                <div style={{ fontFamily: t.font.display, fontSize: 78, fontWeight: 900, lineHeight: 1.22, color: t.ink }}>
                  <Rich text={"它没有强迫你\n只是让你**心甘情愿交出时间**"} color={t.hot} />
                </div>
                <div style={{ fontFamily: t.font.body, fontSize: 38, color: t.dim, opacity: pRange(frame, sceneBeat(s8, 1), sceneBeat(s8, 1) + 16) }}>
                  今晚，你是被算法喂饱，还是自己挑食？
                </div>
                <div
                  style={{
                    marginTop: 10,
                    padding: "14px 44px",
                    borderRadius: 999,
                    border: `2px solid ${t.hot}`,
                    color: t.hot,
                    fontFamily: t.font.body,
                    fontSize: 30,
                    fontWeight: 700,
                    opacity: pRange(frame, sceneBeat(s8, 2), sceneBeat(s8, 2) + 16),
                  }}
                >
                  关注我，下期见
                </div>
              </AbsoluteFill>
            )}

            {/* 片尾 3D 知识星图节点（仅在 overviewProgress > 0 时按深度排序淡入，跳过 returnTo 同坐标重叠卡） */}
            {overview > 0.01 &&
              timeline.scenes
                .map((s, i) => ({ s, i, proj: projectPoint(plans[i]?.pose ?? { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, camera) }))
                .filter(({ s, i, proj }) => i !== timeline.scenes.length - 1 && !s.returnTo && proj.visible && proj.z < -350)
                .sort((a, b) => a.proj.z - b.proj.z)
                .map(({ s, i, proj }) => {
                  const depthFade = interpolate(-proj.z, [350, 1400], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                  const nodeOp = depthFade * interpolate(overview, [0.04, 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                  if (nodeOp <= 0.01) return null;
                  const acc = accentIn(t, s.accent);
                  return (
                    <AbsoluteFill key={`node-${s.id}`} style={{ transformStyle: "preserve-3d", transform: sceneTransform(plans[i].pose), opacity: nodeOp, backfaceVisibility: "hidden" }}>
                      <div
                        style={{
                          position: "absolute",
                          left: 380,
                          right: 380,
                          top: 230,
                          height: 520,
                          borderRadius: 28,
                          border: `5px solid ${acc}`,
                          background: "rgba(255,253,248,0.94)",
                          boxShadow: "0 32px 90px rgba(20,25,35,0.14)",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 24,
                        }}
                      >
                        <div style={{ fontFamily: t.font.label, fontSize: 54, fontWeight: 700, letterSpacing: 10, color: acc }}>
                          {String(i + 1).padStart(2, "0")}
                        </div>
                        <div style={{ fontFamily: t.font.display, fontSize: 84, fontWeight: 900, color: t.ink }}>{s.chapter ?? s.id}</div>
                      </div>
                    </AbsoluteFill>
                  );
                })}
          </AbsoluteFill>
        </AbsoluteFill>
      )}

      {/* ==================== 层 2：镜头耦合的唯一主角（带真实 3D 惯性倾角，绝不重影！） ==================== */}
      <AbsoluteFill style={{ perspective: PERSPECTIVE, perspectiveOrigin: "50% 50%", pointerEvents: "none" }}>
        {/* 主角 A：唯一 iPhone（镜头高速环绕时原地做 3D 惯性压弯，周边世界飞掠切换！） */}
        {phoneOp > 0.01 && (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            {frame < s2.from && (
              <div
                className="absolute"
                style={{
                  left: "50%",
                  top: "50%",
                  marginLeft: 105 + phoneX + heroLagX,
                  marginTop: -328 + heroLagY,
                  width: 90 + pulse * 55,
                  height: 90 + pulse * 55,
                  transform: "translate(-50%, -50%)",
                  borderRadius: 999,
                  border: `2px solid ${t.hot}`,
                  opacity: (1 - pulse) * (1 - tapped) * 0.55,
                }}
              />
            )}

            <div
              style={{
                transform: `translate3d(${phoneX + heroLagX}px, ${heroLagY}px, 0px) rotateY(${heroRy}deg) rotateX(${heroRx}deg) rotateZ(${heroRz}deg) scale(${phoneScale})`,
                opacity: phoneOp,
              }}
            >
              <IPhoneFrame
                timeLabel={frame >= s7.from ? "23:10" : toLoop > 0.5 ? "00:24" : tapped > 0.5 ? "00:08" : "23:55"}
                width={310}
                height={590}
                badgeCount={1}
                badgeOpacity={badgeOp}
              >
                {frame < s2.from + 20 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3" style={{ opacity: (1 - tapped) * (1 - toLoop) }}>
                    <div style={{ fontFamily: t.font.num, fontSize: 64, fontWeight: 900, color: "#FFFFFF" }}>23:55</div>
                    <div className="px-4 py-2 rounded-2xl flex items-center gap-2.5" style={{ background: "rgba(255,255,255,0.09)", border: "1px solid rgba(255,255,255,0.12)" }}>
                      <span style={{ width: 9, height: 9, borderRadius: 99, background: t.hot }} />
                      <span className="text-xs font-semibold text-white/90">你关注的更新了 1 条热门视频</span>
                    </div>
                  </div>
                )}

                {frame >= tapAt && frame < s4.from && (
                  <div className="absolute inset-0 px-3.5 pt-2 flex flex-col items-center" style={{ opacity: tapped }}>
                    <div className="mb-3" style={{ transform: `translateY(${pressDown * 18}px) rotate(${frame * 11}deg)`, color: isJackpot ? t.hot : t.cool }}>
                      <RefreshCw size={22} strokeWidth={2.5} />
                    </div>
                    <div
                      className="w-full rounded-2xl p-5 flex flex-col justify-between"
                      style={{
                        height: 365,
                        transform: `translateY(${pressDown * 26}px) scale(${isJackpot ? 0.94 + jackpotPop * 0.08 : 1})`,
                        background: isJackpot ? `linear-gradient(155deg, ${t.hot} 0%, #A91F24 100%)` : "linear-gradient(155deg, #242836 0%, #191C26 100%)",
                        border: `1px solid ${isJackpot ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.08)"}`,
                        boxShadow: isJackpot ? `0 18px 40px ${t.hot}55` : "0 8px 20px rgba(0,0,0,0.25)",
                      }}
                    >
                      <div className="flex items-center justify-between text-white/80 text-xs font-semibold">
                        <span>{isJackpot ? "热门推荐" : "为你推荐"}</span>
                        {isJackpot && <Flame size={18} fill="#FFE082" color="#FFE082" />}
                      </div>
                      <div className="flex flex-col items-center gap-2 text-center">
                        <div style={{ fontFamily: t.font.display, fontSize: isJackpot ? 46 : 28, fontWeight: 900, color: "#FFFFFF" }}>
                          {isJackpot ? "爆款！" : "无聊…"}
                        </div>
                        <div style={{ fontSize: 14, color: "rgba(255,255,255,0.75)", fontFamily: t.font.body }}>
                          {isJackpot ? "随机大奖命中" : "再划一次试试"}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-white/85 pt-3 border-t border-white/15 text-xs font-bold">
                        <div className="flex items-center gap-1.5">
                          <Heart size={16} fill={isJackpot ? "#FFFFFF" : "none"} />
                          <span>{isJackpot ? "99.4w" : "128"}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MessageCircle size={15} />
                          <span>{isJackpot ? "4.8w" : "12"}</span>
                        </div>
                        <Share2 size={15} />
                      </div>
                    </div>
                  </div>
                )}

                {frame >= s7.from && (
                  <div className="absolute inset-0 px-5 pt-4 flex flex-col gap-5">
                    <div className="flex items-center justify-between">
                      <span className="text-white/60 text-xs font-semibold tracking-wider">主屏幕</span>
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1"
                        style={{ background: sw1 > 0.5 ? `${t.cool}33` : `${t.hot}33`, color: sw1 > 0.5 ? "#9CC2FF" : "#FF8A80" }}
                      >
                        {sw1 > 0.5 && <BellOff size={11} />}
                        {sw1 > 0.5 ? "免打扰已开" : "红点推送中"}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 pt-2">
                      <div
                        className="relative flex flex-col items-center gap-1.5"
                        style={{ opacity: 1 - sw2 * 0.85, transform: `translate(${sw2 * 76}px, ${sw2 * 18}px) scale(${1 - sw2 * 0.22})` }}
                      >
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: `linear-gradient(145deg, ${t.hot}, #9E1E24)` }}>
                          <Play size={22} fill="#FFFFFF" color="#FFFFFF" />
                        </div>
                        <span className="text-[11px] text-white/75">短视频</span>
                      </div>

                      <div className="flex flex-col items-center gap-1.5" style={{ transform: `scale(${0.92 + sw3 * 0.14})` }}>
                        <div
                          className="w-14 h-14 rounded-2xl flex items-center justify-center text-white"
                          style={{ background: `linear-gradient(145deg, ${t.cool}, #163A75)`, boxShadow: sw3 > 0.4 ? `0 0 24px ${t.cool}aa` : "none" }}
                        >
                          <BookOpen size={24} />
                        </div>
                        <span className="text-[11px] text-white/95 font-semibold">深度阅读</span>
                      </div>

                      <div className="flex flex-col items-center gap-1.5 opacity-55">
                        <div className="w-14 h-14 rounded-2xl bg-white/10" />
                        <span className="text-[11px] text-white/50">日程</span>
                      </div>
                    </div>

                    <div
                      className="mt-auto mb-2 rounded-2xl p-4 flex flex-col gap-2"
                      style={{
                        background: "linear-gradient(145deg, rgba(35,86,168,0.38), rgba(18,28,48,0.88))",
                        border: `1px solid ${t.cool}66`,
                        opacity: 0.25 + 0.75 * sw3,
                        transform: `translateY(${(1 - sw3) * 18}px)`,
                      }}
                    >
                      <div className="text-xs font-bold" style={{ color: "#9CC2FF" }}>
                        继续阅读 · 零摩擦入口
                      </div>
                      <div className="text-sm font-extrabold text-white">《娱乐至死》 第 4 章</div>
                      <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mt-1">
                        <div className="h-full rounded-full" style={{ width: `${35 + sw3 * 30}%`, background: t.cool }} />
                      </div>
                    </div>
                  </div>
                )}
              </IPhoneFrame>
            </div>
          </AbsoluteFill>
        )}

        {/* 主角 B：唯一 100 人矩阵（s4→s5→s6 原地变装+3D 惯性压弯，右侧世界飞入计量表！） */}
        {crowdOp > 0.01 && (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: crowdOp }}>
            <div
              style={{
                transform: `translate3d(${crowdTranslateX + heroLagX * 0.6}px, ${heroLagY * 0.6}px, 0px) rotateY(${heroRy * 0.65}deg) rotateX(${heroRx * 0.65}deg) rotateZ(${heroRz * 0.5}deg) scale(${crowdScale})`,
              }}
            >
              <svg width={1720} height={740} viewBox="0 0 1720 740">
                {toPacify > 0.02 && toMine < 0.98 && (
                  <text x={860} y={76} textAnchor="middle" fill={t.ink} fontSize={44} fontWeight={900} fontFamily={t.font.display} opacity={toPacify * (1 - toMine)}>
                    感官安抚 ＋ 廉价娱乐 ＝ <tspan fill={t.hot}>Tittytainment（奶头乐）</tspan>
                  </text>
                )}

                <line x1={90} y1={235} x2={90 + 1280 * splitP} y2={235} stroke={t.cool} strokeWidth={3} strokeDasharray="10 8" opacity={clamp01((1 - toPacify * 0.85) * (1 - toMine))} />

                {Array.from({ length: 100 }, (_, idx) => {
                  const r = Math.floor(idx / 20);
                  const c = idx % 20;
                  const isTop = r === 0;
                  const x = lerp(860, 115 + c * 64, toCrowd);
                  const y = lerp(370, 175 + r * 92, toCrowd);
                  const lift = isTop ? -36 * splitP : lerp(46, 68, toPacify) * splitP;

                  const franticX = !isTop && restP > 0 ? Math.sin(frame * 0.55 + idx * 1.7) * 5.5 * restP * (1 - calmP) : 0;
                  const franticY = !isTop && restP > 0 ? Math.cos(frame * 0.65 + idx * 2.3) * 4.5 * restP * (1 - calmP) : 0;
                  const swayX = !isTop && calmP > 0 ? Math.sin(frame * 0.09 + c * 0.25) * 6 * calmP : 0;

                  const col = isTop ? t.cool : calmP > 0.55 ? "#5D6B82" : restP > 0.2 ? t.hot : t.ink;
                  const op = isTop ? clamp01((1 - toPacify * 0.88) * (1 - toMine)) : 0.35 + restP * 0.55;

                  return (
                    <g key={idx} transform={`translate(${x + franticX + swayX} ${y + lift + franticY})`} opacity={op}>
                      <circle cx={0} cy={-12} r={8.5} fill={col} />
                      <path d="M -13 14 C -13 2 -7 -2 0 -2 C 7 -2 13 2 13 14 Z" fill={col} />
                    </g>
                  );
                })}

                {toPacify > 0.05 && toMine < 0.95 &&
                  Array.from({ length: 12 }, (_, i) => {
                    const startF = Math.max(s5.from, sceneBeat(s5, "1@娱乐") - 8 + (i % 4) * 5);
                    const p = spring({ frame: Math.max(0, frame - startF), fps, config: springSnappy });
                    const y = interpolate(p, [0, 1], [-40, 232 + (i % 2) * 30]);
                    const x = 160 + i * 116;
                    return (
                      <g key={i} transform={`translate(${x} ${y})`} opacity={p * (1 - toMine) * 0.95}>
                        <circle cx={0} cy={0} r={24} fill="#FFFFFF" stroke={t.hot} strokeWidth={2.8} />
                        {i % 2 === 0 ? (
                          <polygon points="-5,-9 -5,9 10,0" fill={t.hot} />
                        ) : (
                          <path d="M 0 8 C -11 -1 -13 -10 -5.5 -12 C -2 -13 0 -8.5 0 -7.5 C 0 -8.5 2 -13 5.5 -12 C 13 -10 11 -1 0 8 Z" fill={t.hot} />
                        )}
                      </g>
                    );
                  })}

                {toMine > 0.05 &&
                  [335, 427, 519, 611].map((y, i) => {
                    const dotT = (frame * 0.028 + i * 0.23) % 1;
                    const dx = lerp(1380, 1700, dotT);
                    const dy = lerp(y, 440, dotT);
                    return (
                      <g key={y} opacity={toMine}>
                        <path d={`M 1365 ${y} C 1510 ${y} 1560 440 1710 440`} fill="none" stroke={t.hot} strokeWidth={4} strokeOpacity={0.4} />
                        <circle cx={dx} cy={dy} r={8.5} fill={t.hot} />
                      </g>
                    );
                  })}

                <g opacity={splitP * (1 - toPacify)}>
                  <text x={1615} y={145} textAnchor="end" fill={t.cool} fontSize={54} fontWeight={900} fontFamily={t.font.num}>
                    20%
                  </text>
                  <text x={1615} y={180} textAnchor="end" fill={t.dim} fontSize={22} fontFamily={t.font.body}>
                    维持运转
                  </text>
                </g>
                <g opacity={restP * (1 - toMine)}>
                  <text x={1615} y={425} textAnchor="end" fill={calmP > 0.5 ? t.cool : t.hot} fontSize={68} fontWeight={900} fontFamily={t.font.num}>
                    80%
                  </text>
                  <text x={1615} y={466} textAnchor="end" fill={calmP > 0.5 ? t.cool : t.dim} fontSize={24} fontWeight={700} fontFamily={t.font.body}>
                    {calmP > 0.5 ? "已被温和麻醉" : toPacify > 0.3 ? "正在降下奶嘴" : "焦躁 · 被边缘化"}
                  </text>
                </g>
              </svg>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 封面：高质感 iPhone + 刺眼红色通知徽章「1」。 */
const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 115px", gap: 90 }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 30 }}>
        <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.hot, letterSpacing: 4 }}>注意力经济学</div>
        <div style={{ fontFamily: t.font.display, fontSize: 104, fontWeight: 900, lineHeight: 1.15, color: t.ink }}>
          <Rich text={timeline.title} />
        </div>
        <div style={{ fontFamily: t.font.body, fontSize: 38, color: t.dim, lineHeight: 1.4 }}>{timeline.subtitle}</div>
      </div>
      <div style={{ flex: "0 0 340px" }}>
        <IPhoneFrame timeLabel="02:07" width={310} height={600} badgeCount={1} badgeOpacity={1}>
          <div className="w-full h-full flex flex-col items-center justify-center gap-4">
            <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: t.hot, boxShadow: `0 0 36px ${t.hot}88` }}>
              <Play size={34} fill="#FFFFFF" color="#FFFFFF" />
            </div>
            <div style={{ fontFamily: t.font.num, fontSize: 44, fontWeight: 900, color: "#FFFFFF" }}>02:07</div>
          </div>
        </IPhoneFrame>
      </div>
    </AbsoluteFill>
  );
};

export const SCENES = { Stage, Cover };
