import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from "remotion";
import { Appear, Draw, Rich, Sfx, Slam, prog, useBeat, type Beat } from "../../kit";
import { useTheme, type Theme } from "../../theme";
import type { Timeline } from "../../types";
import { f, fixedPoints, iterate } from "./trap";

const AREA_H = 765;

/** 卡点：负数表示「本画面一开始就已经在了」（承接上一个画面）。 */
const useAt = () => {
  const beat = useBeat();
  return (at: Beat) => (typeof at === "number" && at < 0 ? -200 : beat(at));
};

const money = (n: number) => "¥" + n.toLocaleString("en-US");

// ============ 1. 工资条：工资一直涨，结余一直是 0 ============

export const Paycheck: React.FC<{ rows: { label: string; income: number; at?: Beat }[]; slamAt?: Beat }> = ({ rows, slamAt = 1.6 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const max = Math.max(...rows.map((r) => r.income));
  const bx = 330, bw = 700, rowH = 118, y0 = 70;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 150, top: 10, fontFamily: t.font.body, fontSize: 24, color: t.dim }}>每月工资（深色）与花掉的钱（红色），示意</div>
      {rows.map((r, i) => {
        const st = beat(r.at ?? i);
        const k = prog(frame, st, 12);
        const w = (bw * r.income) / max;
        const sp = prog(frame, st + 8, 18);
        const zero = prog(frame, st + 24, 8);
        return (
          <div key={i} style={{ position: "absolute", left: 150, top: y0 + i * rowH, width: 1100, height: 90, opacity: k, transform: `translateX(${(1 - k) * -20}px)` }}>
            <div style={{ position: "absolute", left: 0, top: 22, fontFamily: t.font.display, fontWeight: 900, fontSize: 36, color: t.ink }}>{r.label}</div>
            <div style={{ position: "absolute", left: bx - 150, top: 14, width: w, height: 60, border: `3px solid ${t.ink}`, background: "rgba(29,42,38,0.06)" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${sp * 100}%`, background: t.hot, opacity: 0.85 }} />
              <div style={{ position: "absolute", left: 18, top: 8, fontFamily: t.font.num, fontWeight: 700, fontSize: 38, color: sp > 0.3 ? "#FFF8EE" : t.ink }}>{money(r.income)}</div>
            </div>
            <div style={{ position: "absolute", left: bx - 150 + w + 24, top: 22, fontFamily: t.font.body, fontSize: 30, color: t.dim, opacity: zero, whiteSpace: "nowrap" }}>
              结余 <span style={{ fontFamily: t.font.num, fontWeight: 700, color: t.hot }}>¥0</span>
            </div>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 1330, top: 170, width: 480, textAlign: "center" }}>
        <Appear at={slamAt}>
          <div style={{ fontFamily: t.font.body, fontSize: 34, color: t.dim, marginBottom: 10 }}>五年后，月底结余</div>
        </Appear>
        <Slam at={slamAt}>
          <div style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 260, lineHeight: 1, color: t.hot }}>¥0</div>
        </Slam>
      </div>
      {rows.map((r, i) => (
        <Sfx key={i} at={r.at ?? i} offset={8} name="cash" volume={0.25} />
      ))}
    </AbsoluteFill>
  );
};

// ============ 2. 跑轮：越跑越快，位移为零 ============

const Mouse: React.FC<{ x: number; y: number; phase: number; color: string; s?: number }> = ({ x, y, phase, color, s = 1 }) => {
  const leg = (o: number) => Math.sin(phase + o) * 14;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* 尾巴 */}
      <path d={`M -70 -20 C -120 -30 -130 ${10 + Math.sin(phase * 0.5) * 10} -165 ${-5 + Math.sin(phase * 0.5) * 14}`} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
      {/* 腿 */}
      {[-40, -20, 30, 50].map((lx, i) => (
        <line key={i} x1={lx} y1={-10} x2={lx + leg(i * 1.6)} y2={22} stroke={color} strokeWidth={7} strokeLinecap="round" />
      ))}
      {/* 身体 */}
      <ellipse cx={0} cy={-38} rx={78} ry={42} fill={color} />
      {/* 头 */}
      <path d="M 50 -66 Q 112 -60 122 -30 Q 100 -14 56 -12 Z" fill={color} />
      <circle cx={62} cy={-74} r={20} fill={color} />
      <circle cx={62} cy={-74} r={10} fill="#E9C9B8" opacity={0.6} />
      <circle cx={92} cy={-44} r={5} fill="#F1EDE1" />
      <circle cx={122} cy={-30} r={5} fill="#E9A0A0" />
    </g>
  );
};

const wheelAngle = (fr: number) => 5 * fr + 0.045 * fr * fr; // 越转越快

const Wheel: React.FC<{ cx: number; cy: number; R: number; angle: number; phase: number; t: Theme }> = ({ cx, cy, R, angle, phase, t }) => (
  <g>
    {/* 支架 */}
    <path d={`M ${cx} ${cy} L ${cx - R * 0.55} ${cy + R + 70} M ${cx} ${cy} L ${cx + R * 0.55} ${cy + R + 70}`} stroke={t.ink} strokeWidth={10} strokeLinecap="round" opacity={0.75} />
    <line x1={cx - R * 0.8} x2={cx + R * 0.8} y1={cy + R + 70} y2={cy + R + 70} stroke={t.ink} strokeWidth={6} strokeLinecap="round" opacity={0.5} />
    <g transform={`rotate(${angle} ${cx} ${cy})`}>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={t.ink} strokeWidth={8} />
      <circle cx={cx} cy={cy} r={R - 34} fill="none" stroke={t.ink} strokeWidth={4} opacity={0.7} />
      {Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2;
        return <line key={i} x1={cx + (R - 34) * Math.cos(a)} y1={cy + (R - 34) * Math.sin(a)} x2={cx + R * Math.cos(a)} y2={cy + R * Math.sin(a)} stroke={t.ink} strokeWidth={3} opacity={0.75} />;
      })}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <line key={i} x1={cx} y1={cy} x2={cx + (R - 34) * Math.cos(a)} y2={cy + (R - 34) * Math.sin(a)} stroke={t.ink} strokeWidth={3} opacity={0.35} />;
      })}
    </g>
    <circle cx={cx} cy={cy} r={14} fill={t.ink} />
    <Mouse x={cx} y={cy + R - 36} phase={phase} color={t.ink} />
  </g>
);

export const RatWheel: React.FC<{ tags: { text: string; cost: string; at?: Beat }[]; stayAt?: Beat }> = ({ tags, stayAt = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const ang = wheelAngle(frame);
  const R = 290, cx = 560, cy = 330;
  const laps = ang / 360;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <Wheel cx={cx} cy={cy} R={R} angle={ang} phase={(ang / 180) * Math.PI * 1.4} t={t} />
        {/* 速度线 */}
        {Array.from({ length: 5 }, (_, i) => {
          const k = ((frame * (0.04 + frame * 0.0003) + i * 0.2) % 1);
          return <line key={i} x1={cx - 230 - k * 60} x2={cx - 180 - k * 60} y1={cy + 150 + i * 14} y2={cy + 150 + i * 14} stroke={t.ink} strokeWidth={3} opacity={(1 - k) * 0.35 * Math.min(1, frame / 60)} />;
        })}
      </svg>
      <div style={{ position: "absolute", left: 1050, top: 30, width: 760 }}>
        {tags.map((tg, i) => {
          const k = prog(frame, beat(tg.at ?? i), 12);
          return (
            <div key={i} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", borderBottom: `2px solid rgba(29,42,38,0.15)`, padding: "18px 0", opacity: k, transform: `translateX(${(1 - k) * 30}px)` }}>
              <span style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 50, color: t.ink }}>{tg.text}</span>
              <span style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 40, color: t.hot }}>{tg.cost}</span>
            </div>
          );
        })}
        {tags.map((tg, i) => (
          <Sfx key={i} at={tg.at ?? i} name="pop" volume={0.35} />
        ))}
        <div style={{ marginTop: 50, display: "flex", gap: 70 }}>
          <div>
            <div style={{ fontFamily: t.font.body, fontSize: 28, color: t.dim }}>转了</div>
            <div style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 96, color: t.ink, fontVariantNumeric: "tabular-nums" }}>
              {laps.toFixed(0)}
              <span style={{ fontSize: 40, marginLeft: 8 }}>圈</span>
            </div>
          </div>
          <div>
            <div style={{ fontFamily: t.font.body, fontSize: 28, color: t.dim }}>离开原地</div>
            <Slam at={stayAt}>
              <div style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 96, color: t.hot }}>
                0<span style={{ fontSize: 40, marginLeft: 8 }}>米</span>
              </div>
            </Slam>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============ 3. 修车单：$1,500 ============

export const RepairBill: React.FC<{ showAt?: Beat; amountAt?: Beat; questionAt?: Beat }> = ({ showAt = 1, amountAt = 1.5, questionAt = 1.8 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const s0 = beat(showAt);
  const k = interpolate(frame, [s0, s0 + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const lines = [
    ["刹车片更换", "$240"],
    ["变速箱检修", "$1,020"],
    ["工时费", "$240"],
  ];
  // 开场先放一本《科学》杂志（不剧透）
  const mag = prog(frame, 0, 12) * (1 - prog(frame, s0, 10));
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 360, top: 90, width: 420, height: 560, opacity: mag, background: "#FBF8EF", border: `2px solid ${t.ink}`, padding: 34, transform: "rotate(-2deg)", boxShadow: "0 18px 40px rgba(60,50,30,0.18)" }}>
        <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 92, color: t.hot, letterSpacing: 2 }}>Science</div>
        <div style={{ fontFamily: t.font.num, fontSize: 28, color: t.dim, marginTop: 4 }}>2013</div>
        <div style={{ marginTop: 40, fontFamily: t.font.display, fontWeight: 900, fontSize: 40, color: t.ink, lineHeight: 1.3 }}>Poverty Impedes Cognitive Function</div>
        <div style={{ marginTop: 24, fontFamily: t.font.body, fontSize: 26, color: t.dim }}>贫穷妨碍认知功能</div>
      </div>
      <div style={{ position: "absolute", left: 300, top: 40 + (1 - k) * 60, width: 560, opacity: k, background: "#FBF8EF", border: `2px solid ${t.ink}`, padding: "36px 44px", transform: "rotate(-1.5deg)", boxShadow: "0 18px 40px rgba(60,50,30,0.2)" }}>
        <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 48, color: t.ink, borderBottom: `3px double ${t.ink}`, paddingBottom: 14 }}>汽车维修单</div>
        {lines.map(([a, b], i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontFamily: t.font.body, fontSize: 32, color: t.ink, padding: "18px 0", borderBottom: "1px dashed rgba(29,42,38,0.3)", opacity: prog(frame, s0 + 8 + i * 5, 8) }}>
            <span>{a}</span>
            <span style={{ fontFamily: t.font.num, fontWeight: 600 }}>{b}</span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 26 }}>
          <span style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 40, color: t.ink }}>合计</span>
          <Slam at={amountAt}>
            <span style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 110, color: t.hot }}>$1,500</span>
          </Slam>
        </div>
      </div>
      <div style={{ position: "absolute", left: 1040, top: 150, width: 760 }}>
        <Appear at={showAt}>
          <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.dim }}>在商场里拦住路人，先问：</div>
        </Appear>
        <Appear at={questionAt}>
          <div style={{ marginTop: 24, fontFamily: t.font.display, fontWeight: 900, fontSize: 76, color: t.ink, lineHeight: 1.25 }}>
            车坏了，
            <br />
            你打算怎么办？
          </div>
          <div style={{ marginTop: 40, display: "flex", gap: 22 }}>
            {["刷信用卡", "找人借", "先不修"].map((s, i) => (
              <span key={s} style={{ fontFamily: t.font.body, fontSize: 30, color: t.ink, border: `2px solid rgba(29,42,38,0.35)`, padding: "8px 22px", opacity: prog(frame, beat(questionAt) + 10 + i * 6, 8) }}>
                {s}？
              </span>
            ))}
          </div>
        </Appear>
      </div>
    </AbsoluteFill>
  );
};

// ============ 4. 两组人的分数 ============

export const ScarcityBars: React.FC<{ groups: { cond: string; rich: number; poor: number; richAt?: Beat; poorAt?: Beat; drop?: boolean }[] }> = ({ groups }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const base = 600, Hmax = 470, bw = 150, gx = [420, 1080];
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <line x1={300} x2={1560} y1={base} y2={base} stroke={t.ink} strokeWidth={3} />
        <text x={300} y={60} fontFamily={t.font.body} fontSize={26} fill={t.dim}>
          智力题得分
        </text>
        {groups.map((g, i) => {
          const x = gx[i];
          const rs = beat(g.richAt ?? i * 2), ps = beat(g.poorAt ?? i * 2 + 1);
          const rk = interpolate(frame, [rs, rs + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
          const pk = interpolate(frame, [ps, ps + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
          const rh = Hmax * g.rich * rk, ph = Hmax * g.poor * pk;
          const show = prog(frame, 0, 12);
          return (
            <g key={i}>
              <text x={x + bw + 10} y={base + 60} textAnchor="middle" fontFamily={t.font.display} fontWeight={900} fontSize={40} fill={t.ink} opacity={show}>
                {g.cond}
              </text>
              <rect x={x} y={base - rh} width={bw} height={rh} fill={t.ink} />
              <rect x={x + bw + 20} y={base - ph} width={bw} height={ph} fill={g.drop ? t.hot : t.hot} opacity={g.drop ? 1 : 0.75} />
              {rk > 0.5 && (
                <text x={x + bw / 2} y={base - rh + 46} textAnchor="middle" fontFamily={t.font.body} fontWeight={700} fontSize={28} fill="#F1EDE1">
                  高收入
                </text>
              )}
              {pk > 0.5 && (
                <text x={x + bw * 1.5 + 20} y={base - ph + 46} textAnchor="middle" fontFamily={t.font.body} fontWeight={700} fontSize={28} fill="#FFF8EE">
                  低收入
                </text>
              )}
              {g.drop && pk >= 1 && (
                <g opacity={prog(frame, ps + 18, 10)}>
                  <line x1={x + bw * 1.5 + 20} x2={x + bw * 1.5 + 20} y1={base - Hmax * g.rich + 6} y2={base - ph - 14} stroke={t.hot} strokeWidth={3} strokeDasharray="8 6" />
                  <path d={`M ${x + bw * 1.5 + 8} ${base - ph - 26} l 12 16 l 12 -16 z`} fill={t.hot} />
                  <text x={x + bw * 2 + 40} y={base - (Hmax * (g.rich + g.poor)) / 2 + 10} fontFamily={t.font.display} fontWeight={900} fontSize={44} fill={t.hot}>
                    明显下滑
                  </text>
                </g>
              )}
            </g>
          );
        })}
        <text x={1560} y={base + 110} textAnchor="end" fontFamily={t.font.body} fontSize={22} fill={t.dim}>
          柱高为示意，比较的是同一套题
        </text>
      </svg>
      {groups.map((g, i) => (
        <Sfx key={i} at={g.poorAt ?? i * 2 + 1} name={g.drop ? "drop" : "tick"} volume={0.4} offset={6} />
      ))}
    </AbsoluteFill>
  );
};

// ============ 5. 带宽被占满 ============

export const Bandwidth: React.FC<{ items: { text: string; w: number; at?: Beat }[]; restText: string; restAt?: Beat; caption?: string; captionAt?: Beat; barAt?: Beat }> = ({ items, restText, restAt = 1.8, caption, captionAt = 0.5, barAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const x0 = 200, W0 = 1520, y = 210, h = 170;
  const bk = prog(frame, beat(barAt), 14);
  let acc = 0;
  const used = items.reduce((s, it) => s + it.w, 0);
  const shades = [0.92, 0.75, 0.58];
  const rk = prog(frame, beat(restAt), 12);
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="hatch" width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={16} stroke="#F1EDE1" strokeWidth={3} opacity={0.25} />
          </pattern>
        </defs>
        <text x={x0} y={y - 30} fontFamily={t.font.body} fontSize={30} fill={t.dim} opacity={bk}>
          一个人的脑力带宽
        </text>
        <rect x={x0} y={y} width={W0 * bk} height={h} fill="none" stroke={t.ink} strokeWidth={4} />
        {items.map((it, i) => {
          const st = beat(it.at ?? i);
          const k = interpolate(frame, [st, st + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.2)) });
          const x = x0 + acc * W0;
          acc += it.w;
          const w = it.w * W0 * Math.min(1, k);
          return (
            <g key={i}>
              <rect x={x} y={y} width={w} height={h} fill={t.ink} opacity={shades[i % 3]} />
              <rect x={x} y={y} width={w} height={h} fill="url(#hatch)" />
              <text x={x + 28} y={y + h / 2 + 16} fontFamily={t.font.display} fontWeight={900} fontSize={46} fill="#F1EDE1" opacity={k}>
                {it.text}
              </text>
            </g>
          );
        })}
        <g opacity={rk}>
          <rect x={x0 + used * W0} y={y} width={(1 - used) * W0} height={h} fill={t.cool} opacity={0.18} />
          <text x={x0 + used * W0 + ((1 - used) * W0) / 2} y={y + h / 2 + 14} textAnchor="middle" fontFamily={t.font.display} fontWeight={900} fontSize={36} fill={t.cool}>
            {restText}
          </text>
          <text x={x0 + used * W0 + ((1 - used) * W0) / 2} y={y + h + 50} textAnchor="middle" fontFamily={t.font.body} fontSize={26} fill={t.cool}>
            所剩无几
          </text>
        </g>
      </svg>
      {items.map((it, i) => (
        <Sfx key={i} at={it.at ?? i} name="drop" volume={0.3} />
      ))}
      {caption && (
        <div style={{ position: "absolute", left: x0, top: 500, width: W0 }}>
          <Appear at={captionAt}>
            <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 72, color: t.ink }}>
              <Rich text={caption} color={t.hot} />
            </div>
          </Appear>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ============ 6. 靴子理论 ============

const Boot: React.FC<{ x: number; y: number; s?: number; color: string; opacity?: number }> = ({ x, y, s = 1, color, opacity = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
    <path d="M 0 -80 L 34 -80 L 34 -32 Q 40 -26 60 -24 Q 82 -20 84 -6 L 84 0 L 0 0 Z" fill={color} />
    <rect x={-3} y={-86} width={40} height={10} fill={color} />
    <rect x={0} y={-3} width={84} height={6} fill={color} opacity={0.6} />
  </g>
);

export const Boots: React.FC<{ goodAt?: Beat; cheapAt?: Beat; runAt?: Beat; totalAt?: Beat; wetAt?: Beat }> = ({ goodAt = 1, cheapAt = 1.5, runAt = 2, totalAt = 2.6, wetAt = 2.9 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const tl0 = 560, tl1 = 1500;
  const yr = (y: number) => tl0 + ((tl1 - tl0) * y) / 10;
  const r0 = beat(runAt), r1 = Math.max(r0 + 30, beat(totalAt));
  const years = interpolate(frame, [r0, r1], [0, 10], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const gk = prog(frame, beat(goodAt), 12);
  const ck = prog(frame, beat(cheapAt), 12);
  const bought = frame < beat(cheapAt) ? 0 : Math.min(10, 1 + Math.floor(years + 1e-6 >= 10 ? 9 : years));
  const spent = bought * 10;
  const wet = prog(frame, beat(wetAt), 14);
  const rowY = [210, 500];
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        {/* 年份尺 */}
        <g opacity={prog(frame, 0, 12)}>
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i}>
              <line x1={yr(i)} x2={yr(i)} y1={60} y2={640} stroke={t.ink} strokeOpacity={i % 5 === 0 ? 0.25 : 0.1} strokeWidth={1.5} strokeDasharray={i % 5 === 0 ? undefined : "4 8"} />
              <text x={yr(i)} y={680} textAnchor="middle" fontFamily={t.font.num} fontSize={28} fill={t.dim}>
                {i}
              </text>
            </g>
          ))}
          <text x={yr(10) + 30} y={680} fontFamily={t.font.body} fontSize={24} fill={t.dim}>
            年
          </text>
          {years > 0 && <line x1={yr(years)} x2={yr(years)} y1={60} y2={640} stroke={t.ink} strokeWidth={3} />}
        </g>
        {/* 好靴子：一双穿十年 */}
        <g opacity={gk}>
          <text x={150} y={rowY[0] - 20} fontFamily={t.font.display} fontWeight={900} fontSize={46} fill={t.ink}>
            好靴子
          </text>
          <text x={150} y={rowY[0] + 30} fontFamily={t.font.body} fontSize={30} fill={t.dim}>
            50 块，穿十年
          </text>
          <Boot x={yr(0) - 40} y={rowY[0] + 30} color={t.ink} s={1.05} />
          <rect x={yr(0) + 60} y={rowY[0] - 4} width={Math.max(0, yr(Math.max(0.6, years)) - yr(0) - 60)} height={10} fill={t.ink} opacity={0.35} />
          <text x={1580} y={rowY[0] + 20} fontFamily={t.font.num} fontWeight={700} fontSize={84} fill={t.ink}>
            $50
          </text>
        </g>
        {/* 便宜靴子：每年一双 */}
        <g opacity={ck}>
          <text x={150} y={rowY[1] - 20} fontFamily={t.font.display} fontWeight={900} fontSize={46} fill={t.ink}>
            便宜靴子
          </text>
          <text x={150} y={rowY[1] + 30} fontFamily={t.font.body} fontSize={30} fill={t.dim}>
            10 块，一年就坏
          </text>
          {Array.from({ length: bought }, (_, i) => {
            const appear = prog(frame, i === 0 ? beat(cheapAt) : r0 + ((r1 - r0) * i) / 10, 6);
            return <Boot key={i} x={yr(i) + 4} y={rowY[1] + 30 - (1 - appear) * 30} s={0.9} color={t.hot} opacity={appear * (i === bought - 1 ? 1 : 0.55)} />;
          })}
          {/* 漏水 */}
          {Array.from({ length: 6 }, (_, i) => {
            const k = ((frame / 26 + i / 6) % 1);
            return <circle key={i} cx={yr(Math.max(0, bought - 1)) + 30 + (i % 3) * 18} cy={rowY[1] + 40 + k * 60} r={5} fill={t.cool} opacity={wet * (1 - k)} />;
          })}
        </g>
      </svg>
      <div style={{ position: "absolute", left: 1580, top: rowY[1] - 80 }}>
        {frame < beat(totalAt) ? (
          <div style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 84, color: t.hot, opacity: ck }}>${spent}</div>
        ) : (
          <Slam at={totalAt}>
            <div style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 110, color: t.hot }}>$100</div>
          </Slam>
        )}
        <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.cool, opacity: wet, marginTop: 4 }}>脚还是湿的</div>
      </div>
      {Array.from({ length: 9 }, (_, i) => (
        <Sfx key={i} at={runAt} offset={Math.round(((r1 - r0) * (i + 1)) / 10)} name="tick" volume={0.3} />
      ))}
    </AbsoluteFill>
  );
};

// ============ 7. 贫困陷阱：S 形曲线 + 逐年迭代 ============

type Ball = { x0: number; at?: Beat; shockAt?: Beat; dx?: number; color?: "hot" | "cool"; label?: string };
type Note = { text: string; at?: Beat; color?: "hot" | "cool"; big?: boolean };

const SEG = 10; // 每走一步（竖一下或横一下）用的帧数

/** 沿蛛网折线走到第 s 段时的位置，和已经走过的折线。 */
const walk = (verts: [number, number][], s: number) => {
  if (s <= 0) return { pos: verts[0], trail: [verts[0]] };
  const i = Math.floor(s);
  if (i >= verts.length - 1) return { pos: verts[verts.length - 1], trail: verts };
  const u = Easing.inOut(Easing.cubic)(s - i);
  const a = verts[i], b = verts[i + 1];
  const pos: [number, number] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  return { pos, trail: [...verts.slice(0, i + 1), pos] };
};

export const PovertyTrap: React.FC<{
  axesAt?: Beat;
  diagAt?: Beat;
  curveAt?: Beat;
  aboveAt?: Beat;
  belowAt?: Beat;
  thresholdAt?: Beat;
  balls?: Ball[];
  notes?: Note[];
}> = ({ axesAt = 0, diagAt = 0.5, curveAt = 1, aboveAt, belowAt, thresholdAt, balls = [], notes = [] }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const at = useAt();
  const cx0 = 260, cy0 = 30, S = 640;
  const X = (v: number) => cx0 + v * S;
  const Y = (v: number) => cy0 + S - v * S;
  const [eL, eM, eH] = fixedPoints();
  const ak = prog(frame, at(axesAt), 14);
  const dk = prog(frame, at(diagAt), 20);
  const ck = prog(frame, at(curveAt), 40);
  const upk = aboveAt !== undefined ? prog(frame, at(aboveAt), 16) : 0;
  const dnk = belowAt !== undefined ? prog(frame, at(belowAt), 16) : 0;
  const thk = thresholdAt !== undefined ? prog(frame, at(thresholdAt), 12) : 0;
  const N = 200;
  const curve = Array.from({ length: N + 1 }, (_, i) => {
    const x = i / N;
    return `${i ? "L" : "M"} ${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`;
  }).join(" ");
  const region = (a: number, b: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const x = a + ((b - a) * i) / 60;
      pts.push(`${X(x).toFixed(1)},${Y(f(x)).toFixed(1)}`);
    }
    pts.push(`${X(b)},${Y(b)}`, `${X(a)},${Y(a)}`);
    return pts.join(" ");
  };
  const arrow = (x: number, dir: 1 | -1, col: string, k: number) => {
    const px = X(x), py = Y(x);
    const d = 22 * dir;
    return <path d={`M ${px - d * 0.7} ${py + d * 0.7 - 12 * dir} L ${px + d * 0.7} ${py - d * 0.7} L ${px - d * 0.7 + 12 * dir} ${py + d * 0.7}`} fill="none" stroke={col} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={k} />;
  };
  const colOf = (c?: string) => (c === "cool" ? t.cool : c === "hot" ? t.hot : t.ink);
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        {/* 坐标轴 */}
        <g opacity={ak}>
          <line x1={X(0)} y1={Y(0)} x2={X(1.03)} y2={Y(0)} stroke={t.ink} strokeWidth={3} />
          <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1.03)} stroke={t.ink} strokeWidth={3} />
          <path d={`M ${X(1.03)} ${Y(0)} l -14 -8 v 16 z`} fill={t.ink} />
          <path d={`M ${X(0)} ${Y(1.03)} l -8 14 h 16 z`} fill={t.ink} />
          <text x={X(1)} y={Y(0) + 48} textAnchor="end" fontFamily={t.font.body} fontWeight={700} fontSize={28} fill={t.ink}>
            今年的家底
          </text>
          <text x={X(0) - 20} y={Y(1) + 10} textAnchor="end" fontFamily={t.font.body} fontWeight={700} fontSize={28} fill={t.ink}>
            明年
          </text>
          <text x={X(0) - 20} y={Y(1) + 46} textAnchor="end" fontFamily={t.font.body} fontWeight={700} fontSize={28} fill={t.ink}>
            的家底
          </text>
        </g>
        {/* 涨落区 */}
        <polygon points={region(eM, eH)} fill={t.cool} opacity={0.2 * upk} />
        <polygon points={region(eL, eM)} fill={t.hot} opacity={0.16 * dnk} />
        {arrow(0.73, 1, t.cool, upk)}
        {arrow(0.27, -1, t.hot, dnk)}
        {/* 对角线：明年 = 今年 */}
        <Draw d={`M ${X(0)} ${Y(0)} L ${X(1)} ${Y(1)}`} progress={dk} length={950} stroke={t.ink} strokeOpacity={0.55} strokeWidth={3} strokeDasharray={undefined} fill="none" />
        <text x={X(1) - 10} y={Y(1) - 18} textAnchor="end" fontFamily={t.font.body} fontSize={24} fill={t.dim} opacity={dk}>
          明年 = 今年
        </text>
        {/* S 形曲线 */}
        <Draw d={curve} progress={ck} length={1500} stroke={t.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
        {/* 三个不动点 */}
        <g opacity={thk}>
          <circle cx={X(eL)} cy={Y(eL)} r={11} fill={t.ink} />
          <text x={X(eL) + 22} y={Y(eL) - 14} fontFamily={t.font.body} fontWeight={700} fontSize={26} fill={t.ink}>
            原地
          </text>
          <circle cx={X(eH)} cy={Y(eH)} r={11} fill={t.ink} />
          <text x={X(eH) - 22} y={Y(eH) + 44} textAnchor="end" fontFamily={t.font.body} fontWeight={700} fontSize={26} fill={t.ink}>
            安稳
          </text>
          <line x1={X(eM)} x2={X(eM)} y1={Y(eM)} y2={Y(0)} stroke={t.hot} strokeWidth={2.5} strokeDasharray="8 7" />
          <circle cx={X(eM)} cy={Y(eM)} r={14} fill={t.bg} stroke={t.hot} strokeWidth={5} />
          <text x={X(eM) + 26} y={Y(eM) + 50} fontFamily={t.font.display} fontWeight={900} fontSize={36} fill={t.hot}>
            门槛
          </text>
        </g>
        {/* 小球：逐年迭代，明年 = f(今年) */}
        {balls.map((b, i) => {
          const col = colOf(b.color);
          const showF = b.at !== undefined ? at(b.at) : -200;
          const vis = b.shockAt !== undefined ? 1 : prog(frame, showF, 8);
          let pos: [number, number] = [b.x0, b.x0];
          let trail: [number, number][] = [];
          let shockLine: [number, number] | null = null;
          if (b.shockAt !== undefined && frame >= at(b.shockAt)) {
            const sf = at(b.shockAt);
            const x1 = b.x0 + (b.dx ?? -0.3);
            const jk = interpolate(frame, [sf, sf + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            const xj = b.x0 + (x1 - b.x0) * jk;
            shockLine = [b.x0, xj];
            if (jk < 1) pos = [xj, xj];
            else {
              const w = walk(iterate(x1, 8), (frame - sf - 14) / SEG);
              pos = w.pos;
              trail = w.trail;
            }
          } else if (b.shockAt === undefined && frame >= showF + 10) {
            const w = walk(iterate(b.x0, 8), (frame - showF - 10) / SEG);
            pos = w.pos;
            trail = w.trail;
          }
          return (
            <g key={i} opacity={vis}>
              {shockLine && <line x1={X(shockLine[0])} y1={Y(shockLine[0])} x2={X(shockLine[1])} y2={Y(shockLine[1])} stroke={col} strokeWidth={4} strokeDasharray="4 8" opacity={0.7} />}
              {trail.length > 1 && <path d={trail.map((p, j) => `${j ? "L" : "M"} ${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(" ")} fill="none" stroke={col} strokeWidth={4} opacity={0.85} />}
              <circle cx={X(pos[0])} cy={Y(pos[1])} r={17} fill={col} stroke={t.bg} strokeWidth={4} />
              {b.label && (
                <text x={X(pos[0]) + (b.color === "hot" ? -28 : 28)} y={Y(pos[1]) + (b.color === "hot" ? 10 : -20)} textAnchor={b.color === "hot" ? "end" : "start"} fontFamily={t.font.body} fontWeight={700} fontSize={28} fill={col}>
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {balls.map((b, i) => (b.shockAt !== undefined ? <Sfx key={i} at={b.shockAt} name="hit" volume={0.45} /> : null))}
      <div style={{ position: "absolute", left: 1080, top: 90, width: 760 }}>
        {notes.map((n, i) => (
          <Appear key={i} at={n.at ?? i}>
            <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: n.big ? 110 : 54, lineHeight: 1.3, marginBottom: n.big ? 40 : 30, color: n.color === "cool" ? t.cool : t.ink }}>
              <Rich text={n.text} color={n.color === "cool" ? t.cool : t.hot} />
            </div>
          </Appear>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// ============ 封面 ============

export const Cover: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const t = useTheme();
  const lines = timeline.title.split("\n");
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <Wheel cx={1400} cy={470} R={300} angle={12} phase={1} t={t} />
      </svg>
      <div style={{ position: "absolute", left: 150, top: 250 }}>
        {lines.map((l, i) => (
          <div key={i} style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: i === 0 ? 190 : 104, lineHeight: 1.15, color: t.ink, letterSpacing: i === 0 ? 6 : 0 }}>
            <Rich text={l} color={t.hot} />
          </div>
        ))}
        {timeline.subtitle && <div style={{ marginTop: 40, fontFamily: t.font.body, fontSize: 46, color: t.dim, fontWeight: 600 }}>{timeline.subtitle}</div>}
        <div style={{ marginTop: 60, display: "flex", alignItems: "baseline", gap: 24, fontFamily: t.font.body, fontSize: 36, color: t.dim }}>
          月底结余 <span style={{ fontFamily: t.font.num, fontWeight: 700, fontSize: 96, color: t.hot }}>¥0</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const SCENES = { Paycheck, RatWheel, RepairBill, ScarcityBars, Bandwidth, Boots, PovertyTrap, Cover };
