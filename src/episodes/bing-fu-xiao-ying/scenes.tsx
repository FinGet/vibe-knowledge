import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { CustomScenes } from "../../Episode";
import { ArrowLeftRight, KeyRound, Package, Smartphone, Sparkles, Tag } from "lucide-react";
import { PERSPECTIVE, sceneTransform, worldTransform, type CameraState, type ScenePlan } from "../../camera";
import { Rich } from "../../kit";
import { useTheme } from "../../theme";
import type { Pose, SceneT, Timeline } from "../../types";

/* ==================== 缓动与时间工具 ==================== */
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const pRange = (frame: number, a: number, b: number) =>
  smooth(interpolate(frame, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

const sceneBeat = (s: SceneT | undefined, cueIdx: number) => {
  if (!s) return 0;
  return s.from + (s.cues[cueIdx]?.from ?? 0);
};

/* ==================== 高工艺唯一主角：康奈尔陶瓷马克杯 ==================== */
const CeramicMug: React.FC<{
  frame: number;
  tagText: string;
  tagAccent: string;
  owned: number;       // 0 -> 1: 红丝带 + 「我的」徽章 + 暖光环
  giftWrap: number;    // 0 -> 1: 透明礼盒 + 「免费试用」丝带
  clutter: number;     // 0 -> 1: 附着闲置旧物 + 细微岁月划痕
  rational: number;    // 0 -> 1: 冷静理性透视感
  swingDeg: number;    // 镜头运动引起的价签惯性摆动
}> = ({ frame, tagText, tagAccent, owned, giftWrap, clutter, rational, swingDeg }) => {
  const t = useTheme();
  const steamPhase = (frame * 0.045) % (Math.PI * 2);
  const auraPulse = 0.5 + 0.5 * Math.sin(frame * 0.09);

  return (
    <div className="relative" style={{ width: 380, height: 420 }}>
      {/* 拥有感暖光环（owned > 0 时激活，rational 时褪去） */}
      {owned * (1 - rational) > 0.02 && (
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            left: "50%",
            top: "52%",
            width: 340 + auraPulse * 26,
            height: 340 + auraPulse * 26,
            transform: "translate(-50%, -50%)",
            background: `radial-gradient(circle, ${t.hot}26 0%, ${t.hot}0a 52%, transparent 72%)`,
            opacity: owned * (1 - rational),
          }}
        />
      )}

      {/* 理性冷静蓝环（第 7 幕回访破局时显现） */}
      {rational > 0.02 && (
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            left: "50%",
            top: "52%",
            width: 330,
            height: 330,
            transform: "translate(-50%, -50%)",
            border: `2px dashed ${t.cool}55`,
            background: `radial-gradient(circle, ${t.cool}12 0%, transparent 70%)`,
            opacity: rational,
          }}
        />
      )}

      {/* 闲置旧物卫星（第 6 幕：吃灰耳机 + 旧衣标签吸附在杯子四周） */}
      {clutter > 0.02 && (
        <>
          <div
            className="absolute flex items-center gap-2 px-3.5 py-2 rounded-2xl"
            style={{
              left: -34,
              top: 52,
              background: "rgba(255,253,249,0.94)",
              border: `1.5px solid ${t.faint}`,
              boxShadow: "0 12px 28px rgba(24,26,32,0.10)",
              opacity: clutter,
              transform: `translateY(${Math.sin(frame * 0.06) * 5}px) rotate(-6deg) scale(${0.86 + clutter * 0.14})`,
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M4 13a8 8 0 0 1 16 0" stroke={t.dim} strokeWidth="2.2" strokeLinecap="round" />
              <rect x="3" y="13" width="4" height="7" rx="2" fill={t.ink} opacity="0.8" />
              <rect x="17" y="13" width="4" height="7" rx="2" fill={t.ink} opacity="0.8" />
            </svg>
            <span style={{ fontFamily: t.font.body, fontSize: 15, fontWeight: 700, color: t.dim }}>吃灰耳机</span>
          </div>

          <div
            className="absolute flex items-center gap-2 px-3.5 py-2 rounded-2xl"
            style={{
              right: -24,
              bottom: 36,
              background: "rgba(255,253,249,0.94)",
              border: `1.5px solid ${t.faint}`,
              boxShadow: "0 12px 28px rgba(24,26,32,0.10)",
              opacity: clutter,
              transform: `translateY(${Math.cos(frame * 0.065) * 5}px) rotate(5deg) scale(${0.86 + clutter * 0.14})`,
            }}
          >
            <Tag size={17} color={t.hot} />
            <span style={{ fontFamily: t.font.body, fontSize: 15, fontWeight: 700, color: t.dim }}>未剪吊牌旧衣</span>
          </div>
        </>
      )}

      {/* 核心高工艺 SVG 陶瓷马克杯 */}
      <svg width="380" height="420" viewBox="0 0 380 420" style={{ overflow: "visible" }}>
        <defs>
          {/* 陶瓷杯身立体釉面渐变 */}
          <linearGradient id="mugBodyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#DDD5C7" />
            <stop offset="16%" stopColor="#FFFDF9" />
            <stop offset="42%" stopColor="#F8F3E8" />
            <stop offset="78%" stopColor="#E6DEC9" />
            <stop offset="100%" stopColor="#C8BEA9" />
          </linearGradient>
          {/* 杯身正面高光带 */}
          <linearGradient id="mugSpec" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          {/* 杯内阴影 */}
          <linearGradient id="mugInner" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#BEB4A1" />
            <stop offset="100%" stopColor="#ECE6D8" />
          </linearGradient>
          {/* 红丝带渐变 */}
          <linearGradient id="ribbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9E3318" />
            <stop offset="35%" stopColor="#E05A36" />
            <stop offset="70%" stopColor="#C94A29" />
            <stop offset="100%" stopColor="#8A2B14" />
          </linearGradient>
          {/* 地面接触软阴影 */}
          <radialGradient id="mugShadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#181A20" stopOpacity="0.24" />
            <stop offset="62%" stopColor="#181A20" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#181A20" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 桌面接触投影 */}
        <ellipse cx="182" cy="366" rx="116" ry="22" fill="url(#mugShadow)" />

        {/* 袅袅热气（细腻曲线，非理性模式时可见） */}
        <g opacity={(1 - rational * 0.7) * 0.45}>
          {[0, 1, 2].map((i) => {
            const xOff = 148 + i * 32;
            const wave = Math.sin(steamPhase + i * 1.9) * 8;
            return (
              <path
                key={i}
                d={`M ${xOff} 102 Q ${xOff + wave} 76 ${xOff - wave * 0.6} 50 T ${xOff + wave * 0.5} 18`}
                fill="none"
                stroke="#B5AA96"
                strokeWidth="3.2"
                strokeLinecap="round"
                opacity={0.55 - i * 0.08}
              />
            );
          })}
        </g>

        {/* 立体 C 形杯柄（右侧） */}
        <path
          d="M 274 164 C 338 164, 344 278, 272 282"
          fill="none"
          stroke="#C9BFA9"
          strokeWidth="26"
          strokeLinecap="round"
        />
        <path
          d="M 274 164 C 335 164, 340 274, 272 280"
          fill="none"
          stroke="#F7F2E7"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M 284 172 C 324 176, 328 242, 290 268"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.72"
        />

        {/* 杯身主体（圆润底角 + 立体圆柱釉面） */}
        <path
          d="M 88 126 L 88 318 C 88 346, 130 362, 182 362 C 234 362, 276 346, 276 318 L 276 126 Z"
          fill="url(#mugBodyGrad)"
          stroke="#CFC5B2"
          strokeWidth="1.5"
        />

        {/* 左侧瓷釉竖向高光 */}
        <rect x="108" y="136" width="24" height="208" rx="12" fill="url(#mugSpec)" />

        {/* 康奈尔校徽浮雕圆章 */}
        <g transform="translate(182, 240)" opacity={0.86 - rational * 0.35}>
          <circle cx="0" cy="0" r="46" fill="none" stroke={rational > 0.5 ? t.cool : "#8B3A2B"} strokeWidth="2.2" opacity="0.55" />
          <circle cx="0" cy="0" r="39" fill="none" stroke={rational > 0.5 ? t.cool : "#8B3A2B"} strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
          <text
            x="0"
            y="-6"
            textAnchor="middle"
            style={{ fontFamily: t.font.label, fontSize: 13, fontWeight: 800, letterSpacing: 2.5, fill: rational > 0.5 ? t.cool : "#7D3325" }}
          >
            CORNELL
          </text>
          <text
            x="0"
            y="14"
            textAnchor="middle"
            style={{ fontFamily: t.font.num, fontSize: 15, fontWeight: 800, letterSpacing: 1.5, fill: rational > 0.5 ? t.cool : "#7D3325" }}
          >
            EST. 1990
          </text>
        </g>

        {/* 岁月细微划痕（仅第 6 幕显现） */}
        {clutter > 0.05 && (
          <g opacity={clutter * 0.45} stroke="#9A9080" strokeWidth="1.5" strokeLinecap="round">
            <path d="M 122 288 L 142 302" />
            <path d="M 228 198 L 244 210" />
            <path d="M 118 206 L 128 214" />
          </g>
        )}

        {/* 「属于我」红丝带领结（owned > 0 时系在杯腰上方，rational 时自动解开消失） */}
        {owned * (1 - rational) > 0.02 && (
          <g opacity={owned * (1 - rational)}>
            <path
              d="M 87 170 Q 182 190 277 170 L 277 186 Q 182 206 87 186 Z"
              fill="url(#ribbonGrad)"
            />
            {/* 中央黄铜「我的」徽章 */}
            <g transform={`translate(182, 186) scale(${0.7 + owned * 0.3})`}>
              <circle cx="0" cy="0" r="22" fill="#C94A29" stroke="#FFFDF9" strokeWidth="2.5" />
              <text
                x="0"
                y="6"
                textAnchor="middle"
                style={{ fontFamily: t.font.body, fontSize: 15, fontWeight: 900, fill: "#FFFFFF" }}
              >
                我的
              </text>
            </g>
          </g>
        )}

        {/* 杯口椭圆与内部咖啡液面 */}
        <ellipse cx="182" cy="126" rx="94" ry="22" fill="#FAF6EE" stroke="#D5CCB9" strokeWidth="2" />
        <ellipse cx="182" cy="127" rx="84" ry="16" fill="url(#mugInner)" />
        <ellipse cx="182" cy="133" rx="74" ry="11" fill="#5A3925" opacity="0.88" />
        <ellipse cx="164" cy="131" rx="22" ry="3.5" fill="#FFFFFF" opacity="0.18" />

        {/* 挂在杯柄上的可摆动实体价签（随镜头加速度物理摆动！） */}
        <g transform={`translate(312, 224) rotate(${swingDeg})`}>
          {/* 棉绳 */}
          <path d="M 0 0 C 12 16, 16 32, 14 48" fill="none" stroke="#8C7B65" strokeWidth="2.2" strokeLinecap="round" />
          {/* 牛皮纸/黄铜价签卡片 */}
          <g transform="translate(-26, 44)">
            <rect
              x="0"
              y="0"
              width="86"
              height="48"
              rx="10"
              fill="#FFFDF9"
              stroke={tagAccent}
              strokeWidth="2.5"
              filter="drop-shadow(0 8px 14px rgba(24,26,32,0.14))"
            />
            <circle cx="40" cy="8" r="3.5" fill={tagAccent} />
            <text
              x="43"
              y="34"
              textAnchor="middle"
              style={{ fontFamily: t.font.num, fontSize: 22, fontWeight: 900, fill: tagAccent }}
            >
              {tagText}
            </text>
          </g>
        </g>
      </svg>

      {/* 第 5 幕变装：透明亚克力「免费试用」礼盒罩在杯子外面 */}
      {giftWrap > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{
            opacity: giftWrap,
            transform: `translateY(${(1 - giftWrap) * -42}px) scale(${0.94 + giftWrap * 0.06})`,
          }}
        >
          <div
            className="relative rounded-3xl"
            style={{
              width: 318,
              height: 332,
              marginTop: 46,
              marginLeft: 12,
              border: `2.5px solid ${t.hot}88`,
              background: "linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 55%, rgba(201,74,41,0.08) 100%)",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.6), 0 24px 48px rgba(201,74,41,0.14)",
            }}
          >
            {/* 顶部「免费试用」封口缎带 */}
            <div
              className="absolute left-1/2 -top-5 px-5 py-1.5 rounded-full flex items-center gap-2 whitespace-nowrap"
              style={{
                transform: "translateX(-50%)",
                background: t.hot,
                color: "#FFFFFF",
                fontFamily: t.font.body,
                fontSize: 16,
                fontWeight: 800,
                boxShadow: "0 8px 20px rgba(201,74,41,0.32)",
              }}
            >
              <Sparkles size={15} />
              <span>免费先带回家</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==================== 唯一全局 Cinema Rig 3D 舞台 ==================== */
export const Stage: React.FC<{ timeline: Timeline; camera?: CameraState; plans?: ScenePlan[] }> = ({
  timeline,
  camera,
  plans = [],
}) => {
  const t = useTheme();
  const frame = useCurrentFrame();

  const byId = (id: string) => timeline.scenes.find((s) => s.id === id);
  const poseOf = (id: string): Pose => {
    const idx = timeline.scenes.findIndex((s) => s.id === id);
    return plans[idx]?.pose ?? { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  };

  const s1 = byId("s01-mug")!;
  const s2 = byId("s02-cornell")!;
  const s3 = byId("s03-brain")!;
  const s4 = byId("s04-ownership")!;
  const s5 = byId("s05-traps")!;
  const s6 = byId("s06-sunk")!;
  const s7 = byId("s07-return")!;
  const s8 = byId("s08-outro")!;

  /* ---------- 各幕切换权重 ---------- */
  const toCornell = pRange(frame, s2.from, s2.from + 22);
  const toBrain = pRange(frame, s3.from, s3.from + 22);
  const toOwn = pRange(frame, s4.from, s4.from + 22);
  const toTraps = pRange(frame, s5.from, s5.from + 22);
  const toSunk = pRange(frame, s6.from, s6.from + 22);
  const toReturn = pRange(frame, s7.from, s7.from + 24);
  const toOutro = pRange(frame, s8.from, s8.from + 24);

  /* ---------- 镜头耦合主角（马克杯）的 3D 惯性倾角与走位 ---------- */
  const camVx = camera?.vx ?? 0;
  const camVy = camera?.vy ?? 0;
  const camRz = camera?.rz ?? 0;
  const heroRy = Math.max(-24, Math.min(24, camVx * 0.22));
  const heroRx = Math.max(-15, Math.min(15, -camVy * 0.18));
  const heroRz = Math.max(-9, Math.min(9, -camRz * 0.85 - camVx * 0.04));
  const heroLagX = Math.max(-52, Math.min(52, -camVx * 0.36));
  const heroLagY = Math.max(-34, Math.min(34, -camVy * 0.28));

  // 杯子位置：第 1 幕居中略偏下 -> 第 2~7 幕稳驻左侧 -> 第 8 幕轻升到上方作视觉徽章
  const mugX =
    0 * (1 - toCornell) +
    -420 * toCornell * (1 - toOutro) +
    0 * toOutro;
  const mugY =
    48 * (1 - toCornell) +
    -10 * toCornell * (1 - toOutro) +
    -250 * toOutro;
  const mugScale =
    1.04 * (1 - toCornell) +
    0.92 * toCornell * (1 - toOutro) +
    0.58 * toOutro;

  // 杯子状态（变装与道具）
  const mugOwned = pRange(frame, sceneBeat(s1, 1), sceneBeat(s1, 1) + 20) * (1 - toReturn);
  const mugGiftWrap = toTraps * (1 - toSunk);
  const mugClutter = toSunk * (1 - toReturn);
  const mugRational = toReturn * (1 - toOutro);

  // 动态价签文案与颜色
  let tagText = "¥30";
  let tagAccent = t.cool;
  if (frame >= sceneBeat(s1, 1) + 12 && frame < s2.from) {
    tagText = "¥60↑";
    tagAccent = t.hot;
  } else if (frame >= s2.from && frame < s3.from) {
    const sellerUp = pRange(frame, sceneBeat(s2, 1), sceneBeat(s2, 1) + 24);
    tagText = sellerUp > 0.35 ? "$7.12" : "$2.87";
    tagAccent = sellerUp > 0.35 ? t.hot : t.cool;
  } else if (frame >= s3.from && frame < s4.from) {
    tagText = "2.25×";
    tagAccent = t.hot;
  } else if (frame >= s4.from && frame < s5.from) {
    const secs = Math.round(pRange(frame, s4.from + 12, sceneBeat(s4, 1) + 32) * 30);
    tagText = `${secs}s`;
    tagAccent = "#C48A1E";
  } else if (frame >= s5.from && frame < s6.from) {
    tagText = "免费试";
    tagAccent = t.hot;
  } else if (frame >= s6.from && frame < s7.from) {
    tagText = "¥650";
    tagAccent = t.hot;
  } else if (frame >= s7.from && frame < s8.from) {
    tagText = "¥70?";
    tagAccent = t.cool;
  } else if (frame >= s8.from) {
    tagText = "我的";
    tagAccent = t.hot;
  }

  // 价签物理摆角（基础微风 + 镜头甩动惯性）
  const tagSwing = Math.sin(frame * 0.08) * 3.5 + Math.max(-22, Math.min(22, -camVx * 0.25));

  /* ---------- 各 3D 世界布景局部动画参数 ---------- */
  // 第 2 幕：康奈尔天平
  const sellerProg = pRange(frame, sceneBeat(s2, 1), sceneBeat(s2, 1) + 26);
  const buyerProg = pRange(frame, sceneBeat(s2, 2), sceneBeat(s2, 2) + 26);
  const ratioProg = pRange(frame, sceneBeat(s2, 3), sceneBeat(s2, 3) + 22);
  const beamTilt = -14 * sellerProg + 4 * buyerProg; // 卖方更重，天平向卖方倾斜

  // 第 3 幕：前景理论价值函数曲线（实时描边）
  const curveGain = pRange(frame, sceneBeat(s3, 1), sceneBeat(s3, 1) + 32);
  const curveLoss = pRange(frame, sceneBeat(s3, 1) + 18, sceneBeat(s3, 2) + 28);
  const ratioBadge3 = pRange(frame, sceneBeat(s3, 2), sceneBeat(s3, 2) + 20);

  // 第 4 幕：心理所有权 30 秒接触仪
  const touchProg = pRange(frame, s4.from + 10, sceneBeat(s4, 1) + 36);
  const touchSeconds = Math.round(touchProg * 30);
  const touchValuation = (2.8 + touchProg * 4.3).toFixed(2);

  // 第 5 幕：3 张商家温柔陷阱牌
  const trap1 = pRange(frame, sceneBeat(s5, 0) + 10, sceneBeat(s5, 0) + 28);
  const trap2 = pRange(frame, sceneBeat(s5, 0) + 36, sceneBeat(s5, 0) + 54);
  const trap3 = pRange(frame, sceneBeat(s5, 0) + 64, sceneBeat(s5, 0) + 82);

  // 第 6 幕：二手平台估值落差仪
  const resaleProg = pRange(frame, s6.from + 14, s6.from + 52);
  const gapCallout = pRange(frame, sceneBeat(s6, 1), sceneBeat(s6, 1) + 24);

  // 第 7 幕：现金置换卡
  const cashProg = pRange(frame, sceneBeat(s7, 0) + 18, sceneBeat(s7, 0) + 42);
  const answerProg = pRange(frame, sceneBeat(s7, 1), sceneBeat(s7, 1) + 22);

  // 生成前景理论 S 型曲线路径点（中心在 (270, 165)）
  const gainPts: string[] = [];
  const lossPts: string[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    // Gain: x in [0, 190], y = -72 * u^0.82
    const gx = 270 + u * 190 * curveGain;
    const gy = 165 - Math.pow(u * curveGain, 0.82) * 76;
    gainPts.push(`${i === 0 ? "M" : "L"} ${gx.toFixed(1)} ${gy.toFixed(1)}`);
    // Loss: x in [0, -190], y = +170 * u^0.82 (2.25x steeper!)
    const lx = 270 - u * 190 * curveLoss;
    const ly = 165 + Math.pow(u * curveLoss, 0.82) * 168;
    lossPts.push(`${i === 0 ? "M" : "L"} ${lx.toFixed(1)} ${ly.toFixed(1)}`);
  }

  return (
    <AbsoluteFill>
      {/* ==================== 层 1：真实 3D 世界布景层（随摄像机大幅 3D 运镜切换！） ==================== */}
      {camera && (
        <AbsoluteFill style={{ perspective: camera.perspective ?? PERSPECTIVE, perspectiveOrigin: "50% 50%", overflow: "hidden" }}>
          <AbsoluteFill style={{ transformStyle: "preserve-3d", transformOrigin: "50% 50%", transform: worldTransform(camera) }}>
            {/* 3D 布景 01：开场标题（位于 s01-mug 的 3D 坐标） */}
            {frame < s2.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s01-mug")),
                  opacity: 1 - toCornell,
                  alignItems: "center",
                  paddingTop: 118,
                }}
              >
                <div style={{ textAlign: "center" }}>
                  <div
                    style={{
                      fontFamily: t.font.label,
                      fontSize: 18,
                      fontWeight: 700,
                      letterSpacing: 6,
                      color: t.hot,
                      marginBottom: 10,
                    }}
                  >
                    ENDOWMENT EFFECT · 行为经济学
                  </div>
                  <div style={{ fontFamily: t.font.display, fontSize: 56, fontWeight: 900, color: t.ink, lineHeight: 1.18 }}>
                    为什么一到你手里，东西就突然变贵了？
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 02：康奈尔估值天平（位于 s02-cornell，orbit-arc 旋入！） */}
            {frame >= s2.from - 6 && frame < s3.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s02-cornell")),
                  opacity: toCornell * (1 - toBrain),
                }}
              >
                <div
                  className="absolute rounded-3xl p-9 flex flex-col justify-between"
                  style={{
                    left: 840,
                    top: 190,
                    width: 820,
                    height: 620,
                    background: t.panel,
                    border: `1.5px solid ${t.faint}`,
                    boxShadow: "0 32px 84px rgba(24,26,32,0.10)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div style={{ fontFamily: t.font.label, fontSize: 16, letterSpacing: 4, color: t.hot, fontWeight: 700 }}>
                        CORNELL EXPERIMENT · 1990
                      </div>
                      <div style={{ fontFamily: t.font.display, fontSize: 34, fontWeight: 900, color: t.ink, marginTop: 4 }}>
                        同一只杯子的两种报价
                      </div>
                    </div>
                    <div
                      className="px-5 py-2 rounded-full"
                      style={{
                        background: `${t.hot}16`,
                        border: `1.5px solid ${t.hot}44`,
                        fontFamily: t.font.num,
                        fontSize: 28,
                        fontWeight: 900,
                        color: t.hot,
                        opacity: ratioProg,
                        transform: `scale(${0.8 + ratioProg * 0.2})`,
                      }}
                    >
                      2.5× 溢价
                    </div>
                  </div>

                  {/* 物理倾斜天平 SVG */}
                  <div className="flex items-center justify-center my-2">
                    <svg width="720" height="230" viewBox="0 0 720 230">
                      {/* 底座与立柱 */}
                      <path d="M 310 214 L 410 214 L 386 196 L 334 196 Z" fill="#2A2D35" />
                      <rect x="354" y="64" width="12" height="134" rx="6" fill="#464A54" />
                      <circle cx="360" cy="64" r="11" fill="#C48A1E" />

                      {/* 倾斜横梁 */}
                      <g transform={`translate(360, 64) rotate(${beamTilt})`}>
                        <rect x="-235" y="-5" width="470" height="10" rx="5" fill="#C48A1E" />
                        {/* 左侧托盘：卖方 $7.12 */}
                        <g transform={`translate(-210, 0) rotate(${-beamTilt})`}>
                          <line x1="0" y1="0" x2="-36" y2="74" stroke="#9C8D74" strokeWidth="2" />
                          <line x1="0" y1="0" x2="36" y2="74" stroke="#9C8D74" strokeWidth="2" />
                          <path d="M -56 74 Q 0 92 56 74 Z" fill={t.hot} />
                          <text x="0" y="62" textAnchor="middle" style={{ fontFamily: t.font.num, fontSize: 42, fontWeight: 900, fill: t.hot }}>
                            ${(sellerProg * 7.12).toFixed(2)}
                          </text>
                        </g>
                        {/* 右侧托盘：买方 $2.87 */}
                        <g transform={`translate(210, 0) rotate(${-beamTilt})`}>
                          <line x1="0" y1="0" x2="-36" y2="74" stroke="#9C8D74" strokeWidth="2" />
                          <line x1="0" y1="0" x2="36" y2="74" stroke="#9C8D74" strokeWidth="2" />
                          <path d="M -56 74 Q 0 92 56 74 Z" fill={t.cool} />
                          <text x="0" y="62" textAnchor="middle" style={{ fontFamily: t.font.num, fontSize: 42, fontWeight: 900, fill: t.cool }}>
                            ${(buyerProg * 2.87).toFixed(2)}
                          </text>
                        </g>
                      </g>
                    </svg>
                  </div>

                  {/* 底部双栏对照条 */}
                  <div className="grid grid-cols-2 gap-5">
                    <div className="rounded-2xl p-5" style={{ background: `${t.hot}0d`, border: `1.5px solid ${t.hot}33` }}>
                      <div style={{ fontFamily: t.font.body, fontSize: 20, fontWeight: 800, color: t.hot }}>卖方 · 领到杯子的学生</div>
                      <div style={{ fontFamily: t.font.body, fontSize: 16, color: t.dim, marginTop: 4 }}>「已经是我的了，少于 $7.12 不卖」</div>
                    </div>
                    <div className="rounded-2xl p-5" style={{ background: `${t.cool}0d`, border: `1.5px solid ${t.cool}33` }}>
                      <div style={{ fontFamily: t.font.body, fontSize: 20, fontWeight: 800, color: t.cool }}>买方 · 没领到杯子的学生</div>
                      <div style={{ fontFamily: t.font.body, fontSize: 16, color: t.dim, marginTop: 4 }}>「普通马克杯，最多只愿出 $2.87」</div>
                    </div>
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 03：前景理论价值函数曲线（位于 s03-brain，bank-turn 压弯切入！） */}
            {frame >= s3.from - 6 && frame < s4.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s03-brain")),
                  opacity: toBrain * (1 - toOwn),
                }}
              >
                <div
                  className="absolute rounded-3xl p-9 flex flex-col justify-between"
                  style={{
                    left: 840,
                    top: 190,
                    width: 820,
                    height: 620,
                    background: t.panel,
                    border: `1.5px solid ${t.faint}`,
                    boxShadow: "0 32px 84px rgba(24,26,32,0.10)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div style={{ fontFamily: t.font.label, fontSize: 16, letterSpacing: 4, color: t.hot, fontWeight: 700 }}>
                        PROSPECT THEORY · 损失厌恶
                      </div>
                      <div style={{ fontFamily: t.font.display, fontSize: 34, fontWeight: 900, color: t.ink, marginTop: 4 }}>
                        大脑情绪账本的不对称曲线
                      </div>
                    </div>
                    <div
                      className="px-5 py-2 rounded-full"
                      style={{
                        background: t.hot,
                        color: "#FFFFFF",
                        fontFamily: t.font.num,
                        fontSize: 26,
                        fontWeight: 900,
                        opacity: ratioBadge3,
                      }}
                    >
                      痛感 ≈ 2.25× 快感
                    </div>
                  </div>

                  {/* 前景理论价值函数 SVG */}
                  <div className="flex items-center justify-center">
                    <svg width="560" height="390" viewBox="0 0 540 380">
                      {/* 坐标轴 */}
                      <line x1="40" y1="165" x2="500" y2="165" stroke="#B8B0A0" strokeWidth="2" />
                      <line x1="270" y1="24" x2="270" y2="356" stroke="#B8B0A0" strokeWidth="2" />
                      <text x="488" y="152" textAnchor="end" style={{ fontFamily: t.font.body, fontSize: 16, fontWeight: 700, fill: t.cool }}>
                        得到 +100
                      </text>
                      <text x="52" y="152" textAnchor="start" style={{ fontFamily: t.font.body, fontSize: 16, fontWeight: 700, fill: t.hot }}>
                        失去 -100
                      </text>
                      <text x="282" y="38" style={{ fontFamily: t.font.body, fontSize: 15, fill: t.dim }}>快感 ↑</text>
                      <text x="282" y="352" style={{ fontFamily: t.font.body, fontSize: 15, fill: t.dim }}>痛感 ↓</text>

                      {/* 辅助对比虚线 */}
                      {curveGain > 0.8 && (
                        <>
                          <line x1="460" y1="165" x2="460" y2="89" stroke={t.cool} strokeWidth="2" strokeDasharray="5 5" opacity="0.65" />
                          <text x="470" y="128" style={{ fontFamily: t.font.num, fontSize: 18, fontWeight: 800, fill: t.cool }}>+1.0</text>
                        </>
                      )}
                      {curveLoss > 0.8 && (
                        <>
                          <line x1="80" y1="165" x2="80" y2="333" stroke={t.hot} strokeWidth="2.5" strokeDasharray="5 5" opacity="0.8" />
                          <text x="92" y="264" style={{ fontFamily: t.font.num, fontSize: 22, fontWeight: 900, fill: t.hot }}>-2.25</text>
                        </>
                      )}

                      {/* 实时描边曲线 */}
                      <path d={gainPts.join(" ")} fill="none" stroke={t.cool} strokeWidth="5.5" strokeLinecap="round" />
                      <path d={lossPts.join(" ")} fill="none" stroke={t.hot} strokeWidth="6.5" strokeLinecap="round" />
                      <circle cx="270" cy="165" r="6" fill={t.ink} />
                    </svg>
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 04：心理所有权 30 秒接触仪（位于 s04-ownership，spiral-dive 螺旋切入！） */}
            {frame >= s4.from - 6 && frame < s5.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s04-ownership")),
                  opacity: toOwn * (1 - toTraps),
                }}
              >
                <div
                  className="absolute rounded-3xl p-9 flex flex-col justify-between"
                  style={{
                    left: 840,
                    top: 190,
                    width: 820,
                    height: 620,
                    background: t.panel,
                    border: `1.5px solid ${t.faint}`,
                    boxShadow: "0 32px 84px rgba(24,26,32,0.10)",
                  }}
                >
                  <div>
                    <div style={{ fontFamily: t.font.label, fontSize: 16, letterSpacing: 4, color: "#C48A1E", fontWeight: 700 }}>
                      PSYCHOLOGICAL OWNERSHIP · 心理所有权
                    </div>
                    <div style={{ fontFamily: t.font.display, fontSize: 34, fontWeight: 900, color: t.ink, marginTop: 4 }}>
                      甚至不用买单，捧在手里 30 秒就上头
                    </div>
                  </div>

                  {/* 环形计时器 + 实时估值仪表 */}
                  <div className="flex items-center justify-around my-4">
                    <div className="relative flex items-center justify-center" style={{ width: 250, height: 250 }}>
                      <svg width="250" height="250" viewBox="0 0 250 250">
                        <circle cx="125" cy="125" r="102" fill="none" stroke="#E5DEC9" strokeWidth="16" />
                        <circle
                          cx="125"
                          cy="125"
                          r="102"
                          fill="none"
                          stroke="#C48A1E"
                          strokeWidth="16"
                          strokeLinecap="round"
                          strokeDasharray={`${2 * Math.PI * 102}`}
                          strokeDashoffset={`${2 * Math.PI * 102 * (1 - touchProg)}`}
                          transform="rotate(-90 125 125)"
                        />
                      </svg>
                      <div className="absolute text-center">
                        <div style={{ fontFamily: t.font.num, fontSize: 64, fontWeight: 900, color: t.ink, lineHeight: 1 }}>
                          {touchSeconds}s
                        </div>
                        <div style={{ fontFamily: t.font.body, fontSize: 18, color: t.dim, marginTop: 6 }}>手握接触时长</div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-4" style={{ width: 340 }}>
                      {[
                        { label: "01 · 货架上看一眼", active: touchProg > 0.05, val: "$2.80" },
                        { label: "02 · 伸手摸一下质感", active: touchProg > 0.4, val: "$4.60" },
                        { label: "03 · 捧在手里 30 秒", active: touchProg > 0.78, val: `$${touchValuation}` },
                      ].map((st, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl px-5 py-4 flex items-center justify-between"
                          style={{
                            background: st.active ? "rgba(196,138,30,0.12)" : "rgba(24,26,32,0.03)",
                            border: `1.5px solid ${st.active ? "#C48A1E" : t.faint}`,
                            opacity: st.active ? 1 : 0.45,
                          }}
                        >
                          <span style={{ fontFamily: t.font.body, fontSize: 20, fontWeight: 700, color: t.ink }}>{st.label}</span>
                          <span style={{ fontFamily: t.font.num, fontSize: 24, fontWeight: 900, color: st.active ? t.hot : t.dim }}>
                            {st.val}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 05：商家温柔陷阱 3 张高工艺实体牌（位于 s05-traps，pull-reveal 拉开！） */}
            {frame >= s5.from - 6 && frame < s6.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s05-traps")),
                  opacity: toTraps * (1 - toSunk),
                }}
              >
                <div className="absolute flex flex-col gap-6" style={{ left: 840, top: 205, width: 820 }}>
                  <div style={{ fontFamily: t.font.label, fontSize: 16, letterSpacing: 4, color: t.hot, fontWeight: 700 }}>
                    COMMERCIAL DESIGN · 只要先住进你家，退货就成了割肉
                  </div>

                  {[
                    { icon: Smartphone, title: "App 7 天免费试用", sub: "先享受完整特权，到期取消像被剥夺", prog: trap1, color: t.cool },
                    { icon: KeyRound, title: "新车免费开回家试驾", sub: "停进自家车位那一晚，你已经当它是你的了", prog: trap2, color: "#C48A1E" },
                    { icon: Package, title: "7 天无理由退货", sub: "降低下单门槛，让商品先完成心理占领", prog: trap3, color: t.hot },
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={idx}
                        className="rounded-3xl px-8 py-6 flex items-center gap-6"
                        style={{
                          background: t.panel,
                          border: `1.5px solid ${item.prog > 0.5 ? `${item.color}55` : t.faint}`,
                          boxShadow: "0 20px 50px rgba(24,26,32,0.08)",
                          opacity: item.prog,
                          transform: `translateX(${(1 - item.prog) * 70}px)`,
                        }}
                      >
                        <div
                          className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
                          style={{ background: `${item.color}16`, color: item.color }}
                        >
                          <Icon size={32} strokeWidth={2.2} />
                        </div>
                        <div>
                          <div style={{ fontFamily: t.font.display, fontSize: 28, fontWeight: 900, color: t.ink }}>{item.title}</div>
                          <div style={{ fontFamily: t.font.body, fontSize: 19, color: t.dim, marginTop: 4 }}>{item.sub}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 06：二手平台报价落差仪（位于 s06-sunk，orbit-arc 环绕切入！） */}
            {frame >= s6.from - 6 && frame < s7.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s06-sunk")),
                  opacity: toSunk * (1 - toReturn),
                }}
              >
                <div
                  className="absolute rounded-3xl p-9 flex flex-col justify-between"
                  style={{
                    left: 840,
                    top: 190,
                    width: 820,
                    height: 620,
                    background: t.panel,
                    border: `1.5px solid ${t.faint}`,
                    boxShadow: "0 32px 84px rgba(24,26,32,0.10)",
                  }}
                >
                  <div>
                    <div style={{ fontFamily: t.font.label, fontSize: 16, letterSpacing: 4, color: t.cool, fontWeight: 700 }}>
                      RESALE PARADOX · 二手交易落差
                    </div>
                    <div style={{ fontFamily: t.font.display, fontSize: 34, fontWeight: 900, color: t.ink, marginTop: 4 }}>
                      为什么闲置宁可吃灰，也不肯低价卖？
                    </div>
                  </div>

                  {/* 三条水平对比柱 */}
                  <div className="flex flex-col gap-7 my-4">
                    {[
                      { label: "当年购入原价", price: "¥899", pct: 100, color: "#9E9789" },
                      { label: "你的心理底价（禀赋溢价）", price: "¥650", pct: 74, color: t.hot },
                      { label: "二手市场真实出价", price: "¥260", pct: 32, color: t.cool },
                    ].map((bar, idx) => (
                      <div key={idx}>
                        <div className="flex justify-between mb-2">
                          <span style={{ fontFamily: t.font.body, fontSize: 20, fontWeight: 700, color: t.ink }}>{bar.label}</span>
                          <span style={{ fontFamily: t.font.num, fontSize: 24, fontWeight: 900, color: bar.color }}>{bar.price}</span>
                        </div>
                        <div className="w-full h-6 rounded-full overflow-hidden" style={{ background: "rgba(24,26,32,0.06)" }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${bar.pct * resaleProg}%`,
                              background: bar.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div
                    className="rounded-2xl px-6 py-4 flex items-center justify-between"
                    style={{
                      background: `${t.hot}12`,
                      border: `1.5px solid ${t.hot}38`,
                      opacity: gapCallout,
                    }}
                  >
                    <span style={{ fontFamily: t.font.body, fontSize: 21, fontWeight: 800, color: t.hot }}>
                      心理落差 ¥390 → 卖掉像割肉，只好继续囤着
                    </span>
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 07：倒飞回第 1 幕原坐标 · 反直觉现金置换测试（returnTo: s01-mug） */}
            {frame >= s7.from - 6 && frame < s8.from + 24 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s07-return")),
                  opacity: toReturn * (1 - toOutro),
                }}
              >
                <div
                  className="absolute rounded-3xl p-10 flex flex-col justify-between"
                  style={{
                    left: 840,
                    top: 195,
                    width: 820,
                    height: 600,
                    background: t.panel,
                    border: `2px solid ${t.cool}44`,
                    boxShadow: "0 32px 84px rgba(31,91,120,0.12)",
                  }}
                >
                  <div>
                    <div style={{ fontFamily: t.font.label, fontSize: 16, letterSpacing: 4, color: t.cool, fontWeight: 700 }}>
                      DE-BIASING · 破局一问（回到最初视角）
                    </div>
                    <div style={{ fontFamily: t.font.display, fontSize: 38, fontWeight: 900, color: t.ink, marginTop: 6, lineHeight: 1.25 }}>
                      把「手里的物品」瞬间换成「等价现金」
                    </div>
                  </div>

                  {/* 实体钞票置换卡 */}
                  <div
                    className="rounded-3xl p-8 flex items-center justify-between"
                    style={{
                      background: "linear-gradient(135deg, #1F5B78 0%, #164156 100%)",
                      color: "#FFFFFF",
                      boxShadow: "0 20px 48px rgba(31,91,120,0.28)",
                      opacity: cashProg,
                      transform: `translateY(${(1 - cashProg) * 28}px)`,
                    }}
                  >
                    <div>
                      <div style={{ fontFamily: t.font.label, fontSize: 15, letterSpacing: 4, opacity: 0.72 }}>CASH EQUIVALENT</div>
                      <div style={{ fontFamily: t.font.num, fontSize: 64, fontWeight: 900, lineHeight: 1.1, marginTop: 4 }}>¥70 现金</div>
                    </div>
                    <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.16)" }}>
                      <ArrowLeftRight size={32} />
                    </div>
                  </div>

                  <div
                    className="rounded-2xl px-6 py-5"
                    style={{
                      background: `${t.cool}10`,
                      border: `1.5px solid ${t.cool}33`,
                      opacity: answerProg,
                    }}
                  >
                    <div style={{ fontFamily: t.font.body, fontSize: 24, fontWeight: 800, color: t.ink }}>
                      「如果现在手里只有这 ¥70，我还会花钱买回这只杯子吗？」
                    </div>
                    <div style={{ fontFamily: t.font.body, fontSize: 19, color: t.cool, fontWeight: 700, marginTop: 6 }}>
                      答案是否定 → 果断放手，别被所有权滤镜绑架。
                    </div>
                  </div>
                </div>
              </AbsoluteFill>
            )}

            {/* 3D 布景 08：干净收束的结尾金句（无全局拉远，稳稳定格） */}
            {toOutro > 0.01 && (
              <AbsoluteFill
                style={{
                  transformStyle: "preserve-3d",
                  transform: sceneTransform(poseOf("s08-outro")),
                  opacity: toOutro,
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "column",
                  gap: 30,
                  paddingTop: 210,
                  textAlign: "center",
                }}
              >
                <div style={{ fontFamily: t.font.display, fontSize: 68, fontWeight: 900, lineHeight: 1.24, color: t.ink }}>
                  <Rich text={"值钱的往往不是物品本身\n而是那张**「属于我」的标签**"} color={t.hot} />
                </div>
                <div
                  style={{
                    fontFamily: t.font.body,
                    fontSize: 34,
                    color: t.dim,
                    opacity: pRange(frame, sceneBeat(s8, 1), sceneBeat(s8, 1) + 18),
                  }}
                >
                  下次舍不得放手前，先问一句：给我现金，我还会买它吗？
                </div>
                <div
                  style={{
                    marginTop: 6,
                    padding: "14px 44px",
                    borderRadius: 999,
                    border: `2px solid ${t.hot}`,
                    color: t.hot,
                    fontFamily: t.font.body,
                    fontSize: 28,
                    fontWeight: 800,
                    opacity: pRange(frame, sceneBeat(s8, 2), sceneBeat(s8, 2) + 16),
                  }}
                >
                  关注我，下期见
                </div>
              </AbsoluteFill>
            )}
          </AbsoluteFill>
        </AbsoluteFill>
      )}

      {/* ==================== 层 2：镜头耦合的唯一主角（同一只陶瓷马克杯，带真实 3D 惯性压弯！） ==================== */}
      <AbsoluteFill style={{ perspective: PERSPECTIVE, perspectiveOrigin: "50% 50%", pointerEvents: "none" }}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              transform: `translate3d(${mugX + heroLagX}px, ${mugY + heroLagY}px, 0px) rotateY(${heroRy}deg) rotateX(${heroRx}deg) rotateZ(${heroRz}deg) scale(${mugScale})`,
            }}
          >
            <CeramicMug
              frame={frame}
              tagText={tagText}
              tagAccent={tagAccent}
              owned={mugOwned}
              giftWrap={mugGiftWrap}
              clutter={mugClutter}
              rational={mugRational}
              swingDeg={tagSwing}
            />
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// 导出 SCENES 供 Episode.tsx 自动识别唯一 Stage
export const SCENES: CustomScenes = {
  Stage,
  MugEntry: () => null,
  CornellScale: () => null,
  LossAversionCurve: () => null,
  TouchMeter: () => null,
  RetailTraps: () => null,
  ResaleGap: () => null,
  CashSwapTest: () => null,
};
