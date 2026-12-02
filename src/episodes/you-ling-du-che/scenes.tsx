import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { prog, Rich, useBeat, useScene } from "../../kit";
import { glowT, useTheme } from "../../theme";
import type { Timeline } from "../../types";
import { getDampSim, getHumanSim, RING_LENGTH, sampleSim, type TrafficFrame } from "./traffic";

/** 把速度映射为车身状态色（刹车红 / 减速琥珀 / 畅通青绿）。 */
function speedColor(kmh: number, hot: string, cool: string): string {
  if (kmh < 12) return hot;
  if (kmh < 21) return "#FF9F2E";
  return cool;
}

/**
 * 俯视写实化汽车图元（带车头锥形大灯、前/后挡风玻璃、后视镜、刹车尾灯光晕）。
 * 默认车头朝向 +Y（向下）或可传 angle 旋转（0° = 朝右 +X）。
 */
const CarSprite: React.FC<{
  x: number;
  y: number;
  angleDeg?: number;
  scale?: number;
  braking?: boolean;
  brakeIntensity?: number;
  isDampener?: boolean;
  bodyColor?: string;
  showHeadlights?: boolean;
  showCushion?: number;
}> = ({
  x,
  y,
  angleDeg = 0,
  scale = 1,
  braking = false,
  brakeIntensity = 1,
  isDampener = false,
  bodyColor,
  showHeadlights = true,
  showCushion = 0,
}) => {
  const t = useTheme();
  const body = bodyColor ?? (isDampener ? "#F4F8FB" : braking ? "#2B191E" : "#1C2736");
  const rim = isDampener ? t.cool : braking ? t.hot : t.cool;
  const bi = braking ? Math.max(0.25, Math.min(1, brakeIntensity)) : 0;

  return (
    <g transform={`translate(${x} ${y}) rotate(${angleDeg}) scale(${scale})`}>
      {/* 缓冲车前方柔和的青色雷达缓冲弧 */}
      {showCushion > 0 && (
        <path
          d={`M 36 -18 Q ${36 + showCushion * 0.45} 0 36 18`}
          fill="none"
          stroke={t.cool}
          strokeWidth={3}
          strokeDasharray="6 5"
          opacity={0.75}
        />
      )}

      {/* 车头锥形大灯光束（朝 +X） */}
      {showHeadlights && (
        <path
          d="M 24 -8 L 88 -26 L 88 26 L 24 8 Z"
          fill={isDampener ? t.cool : "#DDEEFF"}
          opacity={isDampener ? 0.22 : 0.11}
        />
      )}

      {/* 刹车尾灯红晕（朝 -X） */}
      {bi > 0 && (
        <>
          <ellipse cx={-34} cy={0} rx={26 * bi} ry={20 * bi} fill={t.hot} opacity={0.34 * bi} />
          <ellipse cx={-26} cy={-8} rx={12 * bi} ry={8 * bi} fill={t.hot} opacity={0.55 * bi} />
          <ellipse cx={-26} cy={8} rx={12 * bi} ry={8 * bi} fill={t.hot} opacity={0.55 * bi} />
        </>
      )}

      {/* 缓冲车光环标识 */}
      {isDampener && <ellipse cx={0} cy={0} rx={36} ry={22} fill={t.cool} opacity={0.18} />}

      {/* 车身底影 */}
      <rect x={-26} y={-14} width={52} height={28} rx={10} fill="rgba(0,0,0,0.45)" transform="translate(2 3)" />

      {/* 车身主体（长 50, 宽 26，车头在 +X） */}
      <rect x={-25} y={-13} width={50} height={26} rx={9} fill={body} stroke={rim} strokeWidth={isDampener ? 2.4 : 1.5} />

      {/* 左右后视镜 */}
      <rect x={4} y={-15.5} width={5} height={3} rx={1} fill={rim} opacity={0.7} />
      <rect x={4} y={12.5} width={5} height={3} rx={1} fill={rim} opacity={0.7} />

      {/* 前挡风玻璃（+X 侧）与后挡风玻璃（-X 侧） */}
      <path d="M 6 -9.5 L 15 -8 L 15 8 L 6 9.5 Z" fill="#0A1018" opacity={0.85} />
      <path d="M -14 -8 L -8 -9 L -8 9 L -14 8 Z" fill="#0A1018" opacity={0.8} />

      {/* 车顶高光 */}
      <rect x={-7} y={-8} width={12} height={16} rx={3} fill={isDampener ? "#FFFFFF" : rim} opacity={isDampener ? 0.45 : 0.14} />

      {/* 前大灯 */}
      <rect x={22} y={-10} width={3.5} height={5.5} rx={1.5} fill="#F4FAFF" opacity={0.95} />
      <rect x={22} y={4.5} width={3.5} height={5.5} rx={1.5} fill="#F4FAFF" opacity={0.95} />

      {/* 后尾灯（刹车时炽亮） */}
      <rect x={-25.5} y={-10.5} width={3.5} height={6} rx={1.5} fill={t.hot} opacity={bi > 0 ? 1 : 0.32} />
      <rect x={-25.5} y={4.5} width={3.5} height={6} rx={1.5} fill={t.hot} opacity={bi > 0 ? 1 : 0.32} />
    </g>
  );
};

/**
 * 场景 1（Hook）：深夜三车道高速航拍。
 * 前半段：满屏密密麻麻的刹车红尾灯龟速蠕动；
 * 念到「什么都没有」：镜头掠过头车，前方三车道赫然空无一物，只有空荡荡的虚线伸向远方！
 */
const HighwayHook: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const revealAt = beat("1@路突然空了");
  const revealP = prog(frame, revealAt - 8, 36);

  // 镜头水平向右推过车尾 → 越过车头 → 露出大片空路
  const panX = interpolate(revealP, [0, 1], [0, -1080], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const crawl = frame * 0.55; // 龟速蠕动

  const lanes = [215, 365, 515];
  // 在 x = -100 .. 1150 之间排满龟速拥堵车队；1150 之后彻底空无一车！
  const cars: { x: number; y: number; braking: boolean }[] = [];
  lanes.forEach((ly, li) => {
    const count = li === 1 ? 10 : 9;
    for (let i = 0; i < count; i++) {
      const baseX = 1040 - i * 118 - (li % 2) * 32;
      const creep = Math.sin(frame / 18 + i * 0.9 + li) * 6;
      const isLead = i === 0;
      cars.push({
        x: baseX + crawl + (isLead ? revealP * 140 : creep),
        y: ly,
        braking: !isLead || revealP < 0.35,
      });
    }
  });

  const emptyLabelP = prog(frame, beat("1@什么都没有"), 16);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg width={1920} height={765} viewBox="0 0 1920 765">
        {/* 高速沥青路面 */}
        <rect x={0} y={120} width={1920} height={490} fill="#111822" />
        <line x1={0} y1={130} x2={1920} y2={130} stroke={t.dim} strokeOpacity={0.4} strokeWidth={3} />
        <line x1={0} y1={600} x2={1920} y2={600} stroke={t.dim} strokeOpacity={0.4} strokeWidth={3} />

        {/* 随镜头移动的车道虚线 + 车队 */}
        <g transform={`translate(${panX} 0)`}>
          {[290, 440].map((y) => (
            <line key={y} x1={-400} y1={y} x2={3400} y2={y} stroke="#E8EEF6" strokeOpacity={0.26} strokeWidth={3} strokeDasharray="36 28" />
          ))}

          {/* 满屏刹车红尾灯的拥堵车队 */}
          {cars.map((c, idx) => (
            <CarSprite key={idx} x={c.x} y={c.y} scale={1.38} braking={c.braking} brakeIntensity={c.braking ? 0.95 : 0} />
          ))}

          {/* 尽头空荡荡的高速路面上的极简标注（无事故、无障碍） */}
          <g opacity={emptyLabelP}>
            <line x1={1650} y1={160} x2={1650} y2={570} stroke={t.cool} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="8 8" />
            <text x={2280} y={352} textAnchor="middle" fill={t.ink} fontSize={62} fontWeight={900} fontFamily={t.font.display} letterSpacing={4}>
              空无一物
            </text>
            <text x={2280} y={408} textAnchor="middle" fill={t.dim} fontSize={28} fontFamily={t.font.body} letterSpacing={2}>
              没有事故 · 没有施工 · 甚至没有慢车
            </text>
          </g>
        </g>

        {/* 左上极简速度角标：龟速 8 km/h → 畅通 */}
        <g transform="translate(86 58)">
          <text x={0} y={0} fill={revealP > 0.65 ? t.cool : t.hot} fontSize={44} fontWeight={900} fontFamily={t.font.num}>
            {Math.round(interpolate(revealP, [0, 0.7, 1], [7, 14, 92]))}
            <tspan fontSize={22} fill={t.dim}>
              {" "}
              km/h
            </tspan>
          </text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/** 绘制 230m 环形沥青跑道 + 22 辆写实俯视汽车（含大灯与刹车尾灯红晕）。 */
const RingTrack: React.FC<{
  snap: TrafficFrame;
  cx: number;
  cy: number;
  radius: number;
  showWaveArrow?: boolean;
  carScale?: number;
  label?: string;
  sublabel?: string;
}> = ({ snap, cx, cy, radius, showWaveArrow = false, carScale = 0.72, label, sublabel }) => {
  const t = useTheme();
  const jamAng = (snap.jamPos / RING_LENGTH) * Math.PI * 2 - Math.PI / 2;
  const hasJam = snap.jammedCount >= 3;

  const arcR = radius + 34;
  const a0 = jamAng - 0.65;
  const a1 = jamAng + 0.65;
  const ax0 = cx + Math.cos(a0) * arcR;
  const ay0 = cy + Math.sin(a0) * arcR;
  const ax1 = cx + Math.cos(a1) * arcR;
  const ay1 = cy + Math.sin(a1) * arcR;

  const waveTipAng = jamAng - 0.88;
  const wx = cx + Math.cos(waveTipAng) * (radius + 54);
  const wy = cy + Math.sin(waveTipAng) * (radius + 54);

  return (
    <g>
      {/* 沥青跑道 */}
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#131B26" strokeWidth={52} />
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke="rgba(242,244,248,0.24)" strokeWidth={2} strokeDasharray="14 14" />
      <circle cx={cx} cy={cy} r={radius - 26} fill="none" stroke="rgba(242,244,248,0.2)" strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={radius + 26} fill="none" stroke="rgba(242,244,248,0.2)" strokeWidth={1.5} />

      <text x={cx} y={cy - radius - 42} textAnchor="middle" fill={t.dim} fontSize={20} fontFamily={t.font.body} letterSpacing={2}>
        车流顺行 ↻
      </text>

      {/* 堵车波红弧 */}
      {hasJam && (
        <path
          d={`M ${ax0} ${ay0} A ${arcR} ${arcR} 0 0 1 ${ax1} ${ay1}`}
          fill="none"
          stroke={t.hot}
          strokeWidth={5}
          strokeLinecap="round"
          opacity={showWaveArrow ? 0.95 : 0.65}
        />
      )}

      {showWaveArrow && hasJam && (
        <g>
          <circle cx={wx} cy={wy} r={8} fill={t.hot} />
          <text
            x={cx + Math.cos(waveTipAng) * (radius + 94)}
            y={cy + Math.sin(waveTipAng) * (radius + 94)}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={t.hot}
            fontSize={24}
            fontWeight={800}
            fontFamily={t.font.body}
          >
            红波逆行 ↺
          </text>
        </g>
      )}

      {/* 22 辆真实汽车图元 */}
      {snap.cars.map((car, i) => {
        const ang = (car.x / RING_LENGTH) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(ang) * radius;
        const y = cy + Math.sin(ang) * radius;
        const deg = (ang * 180) / Math.PI + 90;
        const braking = !car.isDampener && car.vKmh < 15;
        const bi = braking ? Math.max(0.35, 1 - car.vKmh / 16) : 0;
        return (
          <CarSprite
            key={i}
            x={x}
            y={y}
            angleDeg={deg}
            scale={carScale}
            braking={braking}
            brakeIntensity={bi}
            isDampener={car.isDampener}
            bodyColor={car.isDampener ? "#FFFFFF" : speedColor(car.vKmh, "#38181D", "#162A32")}
            showCushion={car.isDampener ? 28 : 0}
          />
        );
      })}

      {/* 环心极简仪表 */}
      <text x={cx} y={cy - 30} textAnchor="middle" fill={t.dim} fontSize={20} fontFamily={t.font.body} letterSpacing={2}>
        {label ?? "平均车速"}
      </text>
      <text
        x={cx}
        y={cy + 30}
        textAnchor="middle"
        fill={snap.jammedCount >= 5 ? t.hot : t.cool}
        fontSize={72}
        fontWeight={900}
        fontFamily={t.font.num}
      >
        {snap.avgKmh.toFixed(1)}
      </text>
      <text x={cx} y={cy + 66} textAnchor="middle" fill={t.dim} fontSize={20} fontFamily={t.font.label}>
        {sublabel ?? `km/h · 拥堵 ${snap.jammedCount} 辆`}
      </text>
    </g>
  );
};

/**
 * 场景 3 & 4：2008 名古屋 22 辆车环形跑道实验（大幅视觉主角，砍掉大段解释文字）。
 */
const RingExperiment: React.FC<{ mode?: "emerge" | "backwards" }> = ({ mode = "emerge" }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { dur } = useScene();
  const sim = getHumanSim();
  const tSec =
    mode === "emerge"
      ? interpolate(frame, [0, dur], [0, 28], { extrapolateRight: "clamp" })
      : interpolate(frame, [0, dur], [24, 46], { extrapolateRight: "clamp" });
  const snap = sampleSim(sim, tSec);
  const isBack = mode === "backwards";

  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", padding: "0 80px", gap: 40 }}>
      <svg width={980} height={750} viewBox="0 0 980 750">
        <RingTrack
          snap={snap}
          cx={490}
          cy={380}
          radius={260}
          carScale={0.82}
          showWaveArrow={isBack}
          label={isBack ? "最慢车速" : "车队均速"}
          sublabel={isBack ? `拥堵 ${snap.jammedCount} 辆 · 逆向传播` : `22 辆 · 230 m 环道`}
        />
      </svg>

      {/* 右侧只留最精炼的视觉标题与实时速度数字，绝不堆大段文字 */}
      <div style={{ flex: "0 0 560px", display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ fontFamily: t.font.display, fontSize: 68, fontWeight: 900, lineHeight: 1.18, color: t.ink }}>
          <Rich text={isBack ? "车往前开\n堵车**往后退**" : "22 辆车\n零障碍**自发堵死**"} />
        </div>
        <div style={{ display: "flex", gap: 28, alignItems: "baseline" }}>
          <div>
            <div style={{ fontSize: 20, color: t.dim, fontFamily: t.font.body }}>最慢车速</div>
            <div style={{ fontSize: 58, fontWeight: 900, color: snap.minKmh < 8 ? t.hot : t.cool, fontFamily: t.font.num }}>
              {snap.minKmh.toFixed(1)}
              <span style={{ fontSize: 24, color: t.dim }}> km/h</span>
            </div>
          </div>
          <div style={{ width: 1, height: 64, background: t.faint }} />
          <div>
            <div style={{ fontSize: 20, color: t.dim, fontFamily: t.font.body }}>滞留车辆</div>
            <div style={{ fontSize: 58, fontWeight: 900, color: snap.jammedCount >= 4 ? t.hot : t.ink, fontFamily: t.font.num }}>
              {snap.jammedCount}
              <span style={{ fontSize: 24, color: t.dim }}> / 22</span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * 场景 5（替代纯文字对比）：上半屏海浪（浮标只上下动，波形向右传）vs 下半屏高速车流（车向右开，刹车红波向左传）。
 * 完全用动作演出来，零大段文字！
 */
const OceanVsTraffic: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const phase = frame * 0.14;

  // 海浪路径（向右传播）
  const waveY = (x: number) => 210 + Math.sin(x * 0.014 - phase) * 34;
  let waveD = `M 80 ${waveY(80)}`;
  for (let x = 100; x <= 1840; x += 20) waveD += ` L ${x} ${waveY(x).toFixed(1)}`;
  const buoyX = 960;
  const buoyY = waveY(buoyX);

  // 下半屏：10 辆车稳定向右行驶，红色刹车波从右向左扫过
  const waveCenterX = 1840 - ((frame * 9.5) % 1920);
  const bottomShow = prog(frame, beat(1), 16);

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <svg width={1920} height={765} viewBox="0 0 1920 765">
        {/* 上半屏：海浪 */}
        <text x={110} y={108} fill={t.cool} fontSize={32} fontWeight={800} fontFamily={t.font.body}>
          海浪：水分子上下起伏，波向右传 →
        </text>
        <path d={`${waveD} L 1840 320 L 80 320 Z`} fill={t.cool} opacity={0.1} />
        <path d={waveD} fill="none" stroke={t.cool} strokeWidth={4} />
        {/* 浮标只沿垂直虚线上下运动 */}
        <line x1={buoyX} y1={140} x2={buoyX} y2={285} stroke={t.cool} strokeOpacity={0.4} strokeWidth={2} strokeDasharray="6 6" />
        <circle cx={buoyX} cy={buoyY} r={18} fill={t.cool} opacity={0.28} />
        <circle cx={buoyX} cy={buoyY} r={9} fill="#FFFFFF" stroke={t.cool} strokeWidth={3} />
        <text x={buoyX + 26} y={buoyY + 6} fill={t.ink} fontSize={22} fontFamily={t.font.body}>
          原地上下动
        </text>

        {/* 中间分隔线 */}
        <line x1={110} y1={375} x2={1810} y2={375} stroke={t.faint} strokeWidth={2} />

        {/* 下半屏：高速车流波 */}
        <g opacity={0.25 + 0.75 * bottomShow}>
          <text x={110} y={452} fill={t.hot} fontSize={32} fontWeight={800} fontFamily={t.font.body}>
            堵车：车子往前开 →，红色停止波往后退 ←
          </text>
          <rect x={80} y={505} width={1760} height={140} rx={12} fill="#111822" />
          <line x1={100} y1={575} x2={1820} y2={575} stroke="rgba(242,244,248,0.18)" strokeWidth={2} strokeDasharray="24 20" />

          {/* 逆向红波高亮带 */}
          <rect x={waveCenterX - 180} y={505} width={360} height={140} fill={t.hot} opacity={0.14} />

          {/* 11 辆真实汽车向右开，进入红波区间即减速亮刹车灯 */}
          {Array.from({ length: 11 }, (_, i) => {
            const x = 110 + (((i * 165 + frame * 4.2) % 1740));
            const dist = Math.abs(x - waveCenterX);
            const inWave = dist < 210;
            const bi = inWave ? Math.max(0.3, 1 - dist / 210) : 0;
            return <CarSprite key={i} x={x} y={575} scale={1.3} braking={inWave} brakeIntensity={bi} />;
          })}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/**
 * 场景 7：5 辆真实写实汽车在车道上动态演出来——前车轻点刹车，后车因 1 秒延迟间距压缩，逐级刹到归零！
 */
const ReactionChain: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const b0 = beat(0);
  const b1 = beat(1);
  const b2 = beat(2);

  const specs = [
    { speed: 95, at: b0, stop: false },
    { speed: 78, at: b1, stop: false },
    { speed: 54, at: b1 + 16, stop: false },
    { speed: 24, at: b2 - 14, stop: false },
    { speed: 0, at: b2, stop: true },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <svg width={1920} height={765} viewBox="0 0 1920 765">
        {/* 沥青车道 */}
        <rect x={70} y={240} width={1780} height={220} rx={16} fill="#111822" />
        <line x1={90} y1={350} x2={1830} y2={350} stroke="rgba(242,244,248,0.18)" strokeWidth={3} strokeDasharray="30 24" />
        <line x1={90} y1={252} x2={1830} y2={252} stroke="rgba(242,244,248,0.28)" strokeWidth={2} />
        <line x1={90} y1={448} x2={1830} y2={448} stroke="rgba(242,244,248,0.28)" strokeWidth={2} />

        {/* 5 辆车动态前进并在触发刹车时间距压缩 */}
        {specs.map((c, idx) => {
          const p = prog(frame, c.at, 18);
          // 第 1 辆在最右，刹车触发后后车因为晚 1 秒反应，往前多冲了一截（间距肉眼可见压缩！）
          const baseX = 1600 - idx * 335;
          const squeeze = idx * 14 * p;
          const x = baseX + squeeze;
          const curSpeed = Math.round(100 - (100 - c.speed) * p);
          return (
            <g key={idx}>
              {/* 彻底截停的红色冲击波圈 */}
              {c.stop && p > 0.2 && (
                <circle cx={x} cy={350} r={45 + p * 85} fill="none" stroke={t.hot} strokeWidth={3} opacity={(1 - p * 0.7) * 0.85} />
              )}

              <CarSprite x={x} y={350} scale={1.75} braking={p > 0.05} brakeIntensity={c.stop ? 1 : 0.35 + idx * 0.16} />

              {/* 简洁速度表（纯数字，不写长句） */}
              <text x={x} y={195} textAnchor="middle" fill={c.stop && p > 0.5 ? t.hot : t.ink} fontSize={44} fontWeight={900} fontFamily={t.font.num}>
                {curSpeed}
                <tspan fontSize={20} fill={t.dim}>
                  {" "}
                  km/h
                </tspan>
              </text>

              {/* 反应延迟连线 */}
              {idx < specs.length - 1 && (
                <g opacity={prog(frame, specs[idx + 1].at - 6, 10)}>
                  <line x1={x - 75} y1={515} x2={x - 245} y2={515} stroke={t.hot} strokeWidth={2.5} strokeDasharray="8 6" />
                  <polygon points={`${x - 255},515 ${x - 238},507 ${x - 238},523`} fill={t.hot} />
                  <text x={x - 165} y={555} textAnchor="middle" fill={t.hot} fontSize={24} fontWeight={700} fontFamily={t.font.num}>
                    +1.0 秒
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * 场景 11：左右双环真实仿真对比（22 辆写实汽车，左红右青对比一目了然）。
 */
const DampenerCompare: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { dur } = useScene();
  const tSec = interpolate(frame, [0, dur], [6, 40], { extrapolateRight: "clamp" });
  const fh = sampleSim(getHumanSim(), tSec);
  const fd = sampleSim(getDampSim(), tSec);
  const gainPct = Math.round(((fd.avgKmh - fh.avgKmh) / Math.max(1, fh.avgKmh)) * 100);

  return (
    <AbsoluteFill style={{ padding: "8px 70px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0 20px" }}>
        <div style={{ fontFamily: t.font.display, fontSize: 48, fontWeight: 900, color: t.ink }}>
          22 辆车，只换 <span style={{ color: t.cool, textShadow: glowT(t, t.cool, 0.5) }}>1 辆白色缓冲车</span>
        </div>
        <div style={{ fontFamily: t.font.num, fontSize: 36, fontWeight: 800, color: gainPct > 5 ? t.cool : t.dim }}>
          {gainPct > 0 ? `均速 +${gainPct}%` : "同步演化中"}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
        <div style={{ background: t.panel, border: `1px solid ${t.faint}`, borderRadius: t.radius, padding: "12px 16px", textAlign: "center" }}>
          <div style={{ fontFamily: t.font.body, fontSize: 28, fontWeight: 700, color: t.hot }}>全人类紧贴跟驰</div>
          <svg width={760} height={545} viewBox="0 0 760 545" style={{ display: "block", margin: "0 auto" }}>
            <RingTrack snap={fh} cx={380} cy={278} radius={192} carScale={0.65} label="平均车速" sublabel={`km/h · 拥堵 ${fh.jammedCount} 辆`} />
          </svg>
        </div>

        <div style={{ background: t.panel, border: `1.5px solid ${t.cool}66`, borderRadius: t.radius, padding: "12px 16px", textAlign: "center" }}>
          <div style={{ fontFamily: t.font.body, fontSize: 28, fontWeight: 700, color: t.cool }}>加入 1 辆白色缓冲车（5%）</div>
          <svg width={760} height={545} viewBox="0 0 760 545" style={{ display: "block", margin: "0 auto" }}>
            <RingTrack snap={fd} cx={380} cy={278} radius={192} carScale={0.65} label="平均车速" sublabel={`km/h · 拥堵 ${fd.jammedCount} 辆`} />
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * 场景 12（替代 3 张文字卡片）：用真实车道动作演出来——前车急刹红灯闪烁，你的白色缓冲车靠 2 秒弹性缓冲区稳稳吞掉刹车波，尾灯全程不亮红！
 */
const SpongeDemo: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const b1 = beat("1@两秒");
  const b2 = beat("2@松油门");
  const b3 = beat("3@稳住匀速");

  // 周期性演示前车一脚急刹、再加速的抖动
  const pulse = Math.max(0, Math.sin((frame / 28) * Math.PI));
  const frontBrake = pulse > 0.35;
  const frontX = 1480 - pulse * 140; // 前车剧烈减速回退
  const lead2X = 1690 - pulse * 155;

  // 你的白色缓冲车：匀速几乎不动，靠前面 2 秒缓冲带像弹簧一样把前车回退吃掉！
  const yourX = 950 - pulse * 16;
  const gapPx = frontX - yourX - 95;
  const behind1X = 590 - pulse * 8;
  const behind2X = 300 - pulse * 5;

  const p1 = prog(frame, b1, 14);
  const p2 = prog(frame, b2, 14);
  const p3 = prog(frame, b3, 14);

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <svg width={1920} height={765} viewBox="0 0 1920 765">
        {/* 高速公路单车道 */}
        <rect x={80} y={245} width={1760} height={210} rx={16} fill="#111822" />
        <line x1={100} y1={350} x2={1820} y2={350} stroke="rgba(242,244,248,0.18)" strokeWidth={3} strokeDasharray="34 26" strokeDashoffset={-frame * 6} />

        {/* 两秒弹性缓冲海绵区（实时伸缩！） */}
        <g opacity={0.25 + 0.75 * p1}>
          <rect x={yourX + 48} y={295} width={Math.max(40, gapPx)} height={110} rx={12} fill={t.cool} opacity={0.18 + pulse * 0.14} />
          <line x1={yourX + 54} y1={275} x2={frontX - 54} y2={275} stroke={t.cool} strokeWidth={2.5} strokeDasharray="8 6" />
          <text x={(yourX + frontX) / 2} y={258} textAnchor="middle" fill={t.cool} fontSize={26} fontWeight={800} fontFamily={t.font.body}>
            2 秒缓冲海绵区
          </text>
        </g>

        {/* 前方急刹的两辆车 */}
        <CarSprite x={lead2X} y={350} scale={1.7} braking={frontBrake} brakeIntensity={pulse} />
        <CarSprite x={frontX} y={350} scale={1.7} braking={frontBrake} brakeIntensity={pulse} />

        {/* 你的白色缓冲车：全程不亮刹车红灯！ */}
        <CarSprite x={yourX} y={350} scale={1.85} isDampener braking={false} showCushion={46} />

        {/* 后方因此平稳巡航的两辆车 */}
        <CarSprite x={behind1X} y={350} scale={1.7} braking={false} />
        <CarSprite x={behind2X} y={350} scale={1.7} braking={false} />

        {/* 三个极简动作标尺（跟随节拍点亮） */}
        <g opacity={p1}>
          <text x={(yourX + frontX) / 2} y={520} textAnchor="middle" fill={t.ink} fontSize={30} fontWeight={800} fontFamily={t.font.body}>
            留出缓冲距
          </text>
        </g>
        <g opacity={p2}>
          <text x={yourX} y={520} textAnchor="middle" fill={t.cool} fontSize={30} fontWeight={800} fontFamily={t.font.body}>
            松油门 · 不亮红尾灯
          </text>
        </g>
        <g opacity={p3}>
          <text x={445} y={520} textAnchor="middle" fill={t.cool} fontSize={30} fontWeight={800} fontFamily={t.font.body}>
            后方车流平稳匀速
          </text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/** 封面：高空俯视 230m 环形跑道幽灵堵车红波。 */
const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  const snap = sampleSim(getHumanSim(), 32);
  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 110px", gap: 60 }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 30 }}>
        <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.hot, letterSpacing: 4 }}>交通物理学</div>
        <div style={{ fontFamily: t.font.display, fontSize: 112, fontWeight: 900, lineHeight: 1.15, color: t.ink }}>
          <Rich text={timeline.title} />
        </div>
        <div style={{ fontFamily: t.font.body, fontSize: 40, color: t.dim, lineHeight: 1.4 }}>{timeline.subtitle}</div>
      </div>
      <div style={{ flex: "0 0 680px" }}>
        <svg width={680} height={680} viewBox="0 0 680 680">
          <RingTrack snap={snap} cx={340} cy={340} radius={230} carScale={0.76} label="幽灵堵车波" sublabel="22 辆 · 零事故" />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

export const SCENES = { HighwayHook, RingExperiment, OceanVsTraffic, ReactionChain, DampenerCompare, SpongeDemo, Cover };
