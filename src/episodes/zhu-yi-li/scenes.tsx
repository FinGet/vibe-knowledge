import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { Appear, Rich, Sfx, Slam, prog, rand, useBeat, useSlam, type Beat } from "../../kit";
import { useTheme } from "../../theme";
import type { Timeline } from "../../types";

const AREA_H = 765;

const Caption: React.FC<{ text: string; at?: Beat; x: number; y: number; w: number; kicker?: string; size?: number; align?: "left" | "center" }> = ({ text, at = 0, x, y, w, kicker, size = 56, align = "left" }) => {
  const t = useTheme();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align }}>
      <Appear at={at}>
        {kicker && <div style={{ fontFamily: t.font.body, fontSize: 28, color: t.dim, marginBottom: 16, letterSpacing: 2 }}>{kicker}</div>}
        <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: size, lineHeight: 1.3, color: t.ink, textWrap: "balance" }}>
          <Rich text={text} color={t.hot} />
        </div>
      </Appear>
    </div>
  );
};

// ============ 1. 一天的通知 ============

const APPS = [
  { app: "工作群", text: "@所有人 下午三点前交一下", c: "#4C8BF5" },
  { app: "日历", text: "10:30 周会（还有 5 分钟）", c: "#E8A33C" },
  { app: "外卖", text: "骑手已取餐，预计 12:41 送达", c: "#38B27C" },
  { app: "邮件", text: "Re: Re: Re: 关于方案的修改意见", c: "#8C7BE0" },
  { app: "工作群", text: "这个谁跟进一下？", c: "#4C8BF5" },
  { app: "短视频", text: "你关注的人发布了新作品", c: "#E25C7E" },
  { app: "家人", text: "[语音] 0'42\"", c: "#38B27C" },
  { app: "日历", text: "14:00 对齐会", c: "#E8A33C" },
  { app: "购物", text: "你的购物车商品降价了", c: "#E8763C" },
  { app: "工作群", text: "收到请回复", c: "#4C8BF5" },
  { app: "新闻", text: "今日热点：……", c: "#9AA0AA" },
  { app: "邮件", text: "【提醒】请于今日内完成填报", c: "#8C7BE0" },
];

// ============ 2. 两只秒表：2 分半 → 47 秒 ============

export const Stopwatches: React.FC<{ aAt?: Beat; bAt?: Beat; aLabel: string; bLabel: string; aSec?: number; bSec?: number; aShowAt?: Beat }> = ({ aAt = 0, bAt = 1, aLabel, bLabel, aSec = 150, bSec = 47, aShowAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const speed = 60; // 加速 60 倍
  const bDone = Math.ceil((bSec / speed) * fps);
  const slam = useSlam(beat(bAt) + bDone);
  const watch = (cx: number, showAt: Beat, at: Beat, total: number, label: string, hot: boolean) => {
    const st = beat(at);
    const k = prog(frame, beat(showAt), 10);
    const sec = Math.min(total, Math.max(0, ((frame - st) / fps) * speed));
    const done = sec >= total;
    const R = 190;
    const frac = sec / 150; // 同一个刻度：一圈 = 150 秒
    const ang = frac * 2 * Math.PI;
    const ex = cx + R * Math.sin(ang), ey = 330 - R * Math.cos(ang);
    const col = hot && done ? t.hot : t.ink;
    const mm = Math.floor(sec / 60), ss = Math.floor(sec % 60);
    return (
      <g opacity={k}>
        <circle cx={cx} cy={330} r={R} fill="none" stroke={t.ink} strokeOpacity={0.12} strokeWidth={22} />
        {frac > 0.001 && (
          <path d={`M ${cx} ${330 - R} A ${R} ${R} 0 ${frac > 0.5 ? 1 : 0} 1 ${frac >= 0.999 ? cx - 0.01 : ex} ${ey}`} fill="none" stroke={col} strokeWidth={22} strokeLinecap="round" />
        )}
        {Array.from({ length: 60 }, (_, i) => {
          const a2 = (i / 60) * 2 * Math.PI;
          const r1 = R + 26, r2 = R + (i % 5 === 0 ? 44 : 34);
          return <line key={i} x1={cx + r1 * Math.sin(a2)} y1={330 - r1 * Math.cos(a2)} x2={cx + r2 * Math.sin(a2)} y2={330 - r2 * Math.cos(a2)} stroke={t.ink} strokeOpacity={0.25} strokeWidth={i % 5 === 0 ? 2 : 1} />;
        })}
        {hot && done && <circle cx={cx} cy={330} r={R * (1 + 0.4 * (1 - slam.flash))} fill={t.hot} opacity={0.18 * slam.flash} />}
        <g transform={hot && done ? `translate(${cx + slam.shake} 330) scale(${slam.scale}) translate(${-cx} -330)` : undefined}>
          <text x={cx} y={365} textAnchor="middle" fontFamily={t.font.num} fontWeight={800} fontSize={hot && done ? 120 : 96} fill={col}>
            {mm}:{String(ss).padStart(2, "0")}
          </text>
        </g>
        <text x={cx} y={640} textAnchor="middle" fontFamily={t.font.display} fontWeight={900} fontSize={42} fill={t.ink}>
          {label}
        </text>
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        {watch(560, aShowAt, aAt, aSec, aLabel, false)}
        {watch(1360, bAt, bAt, bSec, bLabel, true)}
        <text x={960} y={720} textAnchor="middle" fontFamily={t.font.body} fontSize={24} fill={t.dim}>
          盯着同一块屏幕的平均时长
        </text>
      </svg>
      <Sfx at={bAt} offset={bDone} name="hit" volume={0.55} />
    </AbsoluteFill>
  );
};

// ============ 5. 一年的日历 ============

export const YearCalendar: React.FC<{ minutesPerDay: number; wakingHours?: number; fillAt?: Beat; numberAt?: Beat }> = ({ minutesPerDay, wakingHours = 16, fillAt = 0.5, numberAt = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const days = Math.round((minutesPerDay * 365) / 60 / wakingHours);
  const k = interpolate(frame, [beat(fillAt), beat(fillAt) + 50], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });
  const lit = Math.round(days * k);
  const numK = prog(frame, beat(numberAt), 16);
  const cell = 20, gap = 5, x0 = 150, y0 = 120;
  const months = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
  const mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let acc = 0;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        {months.map((m, i) => {
          const col = Math.floor(acc / 7);
          acc += mdays[i];
          return (
            <text key={m} x={x0 + col * (cell + gap)} y={y0 - 18} fontFamily={t.font.body} fontSize={22} fill={t.dim}>
              {m}
            </text>
          );
        })}
        {Array.from({ length: 365 }, (_, d) => {
          const c = Math.floor(d / 7), r = d % 7;
          const on = d < lit;
          return <rect key={d} x={x0 + c * (cell + gap)} y={y0 + r * (cell + gap)} width={cell} height={cell} rx={4} fill={on ? t.hot : t.ink} fillOpacity={on ? 0.95 : 0.1} />;
        })}
      </svg>
      <div style={{ position: "absolute", left: 150, top: 350, display: "flex", alignItems: "flex-end", gap: 40 }}>
        <Slam at={numberAt}>
          <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: 220, lineHeight: 0.9, color: t.hot }}>
            {days}
            <span style={{ fontFamily: t.font.display, fontSize: 70, marginLeft: 12 }}>天</span>
          </div>
        </Slam>
        <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.dim, lineHeight: 1.6, paddingBottom: 14, opacity: numK }}>
          每天 {minutesPerDay} 分钟 × 365 天
          <br />÷ 每天醒着 {wakingHours} 小时
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============ 6. 停不下来：不定时的奖励 ============

export const RewardFeed: React.FC<{ startAt?: Beat; captionAt?: Beat; caption?: string }> = ({ startAt = 0, captionAt = 1, caption }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const st = beat(startAt);
  const scroll = Math.max(0, frame - st) * 9; // 像素
  const cardH = 150, gap = 18;
  const px = 300, py = 40, pw = 420, ph = 690;
  const first = Math.floor(scroll / (cardH + gap));
  const isHit = (i: number) => rand(i * 7.31 + 2) < 0.16;
  // 时间轴上的奖励刻度
  const passed = Math.floor((scroll + ph / 2) / (cardH + gap));
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="phone">
            <rect x={px} y={py} width={pw} height={ph} rx={46} />
          </clipPath>
        </defs>
        <rect x={px - 14} y={py - 14} width={pw + 28} height={ph + 28} rx={58} fill="#0A0C10" stroke={t.ink} strokeOpacity={0.35} strokeWidth={2} />
        <g clipPath="url(#phone)">
          <rect x={px} y={py} width={pw} height={ph} fill="#161A21" />
          {Array.from({ length: 7 }, (_, j) => {
            const i = first + j;
            const y = py + 20 + i * (cardH + gap) - scroll;
            const hit = isHit(i);
            return (
              <g key={i}>
                <rect x={px + 20} y={y} width={pw - 40} height={cardH} rx={16} fill={hit ? t.hot : "#2A2F38"} fillOpacity={hit ? 0.9 : 1} />
                <rect x={px + 44} y={y + 28} width={pw - 170} height={16} rx={8} fill={hit ? "#fff" : t.dim} fillOpacity={hit ? 0.9 : 0.35} />
                <rect x={px + 44} y={y + 60} width={pw - 230} height={14} rx={7} fill={hit ? "#fff" : t.dim} fillOpacity={hit ? 0.7 : 0.22} />
                {hit && (
                  <text x={px + pw - 60} y={y + cardH - 30} textAnchor="end" fontFamily={t.font.body} fontWeight={700} fontSize={30} fill="#fff">
                    ♥ 好看
                  </text>
                )}
              </g>
            );
          })}
        </g>
        {/* 右边：每一条是好是坏，排成一条时间轴 */}
        <text x={880} y={150} fontFamily={t.font.body} fontSize={26} fill={t.dim}>
          刷过的每一条
        </text>
        {Array.from({ length: Math.min(40, passed) }, (_, i) => {
          const j = Math.max(0, passed - 40) + i;
          return <rect key={j} x={880 + i * 22} y={180} width={14} height={isHit(j) ? 70 : 30} rx={3} fill={isHit(j) ? t.hot : t.ink} fillOpacity={isHit(j) ? 1 : 0.25} transform={`translate(0 ${isHit(j) ? -40 : 0})`} />;
        })}
        <text x={880} y={300} fontFamily={t.font.body} fontSize={24} fill={t.dim} opacity={Math.min(1, passed / 10)}>
          好看的那条什么时候出现，没人知道
        </text>
      </svg>
      {caption && <Caption text={caption} at={captionAt} x={880} y={400} w={900} size={58} />}
    </AbsoluteFill>
  );
};

// ============ 8. 被打断前，写一句话 ============

export const ResumeNote: React.FC<{ pingAt?: Beat; writeAt?: Beat; doneAt?: Beat; note: string; task: string; result?: string }> = ({ pingAt = 0, writeAt = 0.5, doneAt = 1, note, task, result = "口子合上，**心就放下了**" }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const ping = prog(frame, beat(pingAt), 12);
  const ws = beat(writeAt);
  const chars = [...note];
  const shown = Math.max(0, Math.min(chars.length, Math.floor((frame - ws) / 1.6)));
  const done = prog(frame, beat(doneAt), 16);
  return (
    <AbsoluteFill>
      {/* 当前任务 */}
      <div style={{ position: "absolute", left: 200, top: 170, width: 700, height: 420, borderRadius: 20, background: "rgba(255,255,255,0.05)", border: "2px solid rgba(242,241,238,0.25)", padding: 40 }}>
        <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 44, color: t.ink }}>{task}</div>
        {[0.9, 0.75, 0.82, 0.55].map((w, i) => (
          <div key={i} style={{ marginTop: i ? 22 : 40, height: 16, width: `${w * 100}%`, borderRadius: 8, background: t.dim, opacity: 0.35 }} />
        ))}
        <div style={{ marginTop: 22, height: 16, width: "30%", borderRadius: 8, background: t.cool, opacity: 0.8 }} />
      </div>
      {/* 来消息了 */}
      <div style={{ position: "absolute", left: 980, top: 60 - (1 - ping) * 80, width: 740, opacity: ping, borderRadius: 22, background: "rgba(44,48,58,0.95)", padding: "22px 28px", display: "flex", gap: 20, alignItems: "center" }}>
        <div style={{ width: 56, height: 56, borderRadius: 14, background: "#4C8BF5", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: t.font.body, fontWeight: 700, fontSize: 26 }}>工</div>
        <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.ink }}>老板：来我办公室一下</div>
      </div>
      {/* 便签 */}
      <div style={{ position: "absolute", left: 980, top: 230, width: 740, minHeight: 250, borderRadius: 6, background: "#F6E7A6", color: "#2A2620", padding: "34px 40px", opacity: prog(frame, ws - 4, 8), transform: `rotate(-1.2deg)`, boxShadow: "0 18px 40px rgba(0,0,0,0.4)" }}>
        <div style={{ fontFamily: t.font.body, fontSize: 24, color: "#7A6E50", marginBottom: 12 }}>切走之前，写一句</div>
        <div style={{ fontFamily: t.font.display, fontWeight: 700, fontSize: 44, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>
          {chars.slice(0, shown).join("")}
          {shown < chars.length && <span style={{ opacity: Math.floor(frame / 8) % 2 ? 1 : 0 }}>|</span>}
        </div>
      </div>
      <div style={{ position: "absolute", left: 980, top: 560, opacity: done, fontFamily: t.font.display, fontWeight: 900, fontSize: 52, color: t.ink }}>
        <Rich text={result} color={t.hot} />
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
      <div style={{ position: "absolute", right: 170, top: 170, width: 560, height: 740, borderRadius: 60, background: "#0A0C10", border: "2px solid rgba(242,241,238,0.3)", overflow: "hidden" }}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} style={{ margin: "26px 26px 0", height: 92, borderRadius: 20, background: "rgba(44,48,58,0.95)", opacity: 1 - i * 0.14, display: "flex", alignItems: "center", gap: 18, padding: "0 20px" }}>
            <div style={{ width: 50, height: 50, borderRadius: 12, background: APPS[i].c }} />
            <div style={{ flex: 1 }}>
              <div style={{ height: 12, width: "40%", borderRadius: 6, background: t.dim, opacity: 0.6 }} />
              <div style={{ height: 14, width: "85%", borderRadius: 7, background: t.ink, opacity: 0.5, marginTop: 12 }} />
            </div>
          </div>
        ))}
        <div style={{ position: "absolute", right: 30, top: 30, background: t.hot, color: "#fff", borderRadius: 999, padding: "4px 22px", fontFamily: t.font.num, fontWeight: 800, fontSize: 56 }}>99+</div>
      </div>
      <div style={{ position: "absolute", left: 140, top: 230 }}>
        {lines.map((l, i) => (
          <div key={i} style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: i === 0 ? 170 : 110, lineHeight: 1.12, color: t.ink, letterSpacing: i === 0 ? 4 : 0 }}>
            <Rich text={l} color={t.hot} />
          </div>
        ))}
        {timeline.subtitle && <div style={{ marginTop: 34, fontFamily: t.font.body, fontSize: 44, color: t.dim, fontWeight: 600 }}>{timeline.subtitle}</div>}
      </div>
    </AbsoluteFill>
  );
};



// ============ 开场：短剧付费卡点 ============

export const DramaPaywall: React.FC<{ lineAt?: Beat; blackAt?: Beat; payAt?: Beat; episode?: number; line: string }> = ({ lineAt = 0, blackAt = 0.6, payAt = 0.8, episode = 10, line }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const px = 750, py = 10, pw = 420, ph = 745;
  const lineK = prog(frame, beat(lineAt), 10);
  const chars = [...line];
  const shown = Math.min(chars.length, Math.max(0, Math.floor((frame - beat(lineAt)) / 3)));
  const black = prog(frame, beat(blackAt), 6);
  const pay = interpolate(frame, [beat(payAt), beat(payAt) + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.4)) });
  const left = Math.max(0, 15 - Math.floor(Math.max(0, frame - beat(payAt)) / fps));
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="drama">
            <rect x={px} y={py} width={pw} height={ph} rx={44} />
          </clipPath>
          <linearGradient id="dramaSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3B2A3A" />
            <stop offset="1" stopColor="#1A1420" />
          </linearGradient>
        </defs>
        <rect x={px - 14} y={py - 14} width={pw + 28} height={ph + 28} rx={56} fill="#0A0C10" stroke={t.ink} strokeOpacity={0.3} strokeWidth={2} />
        <g clipPath="url(#drama)">
          <rect x={px} y={py} width={pw} height={ph} fill="url(#dramaSky)" />
          {/* 剧中两个人物剪影（示意） */}
          <g fill="#0E0A10" opacity={0.9}>
            <circle cx={px + 120} cy={py + 330} r={46} />
            <path d={`M ${px + 50} ${py + 560} Q ${px + 120} ${py + 360} ${px + 190} ${py + 560} Z`} />
            <circle cx={px + 300} cy={py + 300} r={52} />
            <path d={`M ${px + 220} ${py + 560} Q ${px + 300} ${py + 330} ${px + 380} ${py + 560} Z`} />
          </g>
          <rect x={px} y={py + 540} width={pw} height={ph - 540} fill="#0E0A10" />
          <text x={px + pw / 2} y={py + 610} textAnchor="middle" opacity={lineK} fontFamily={t.font.body} fontWeight={700} fontSize={28} fill="#fff">
            {chars.slice(0, shown).join("")}
          </text>
          <text x={px + 28} y={py + 60} fontFamily={t.font.body} fontSize={22} fill="#fff" opacity={0.7}>
            第 {episode} 集
          </text>
          <rect x={px} y={py} width={pw} height={ph} fill="#000" opacity={black * 0.82} />
          <g opacity={pay} transform={`translate(0 ${(1 - pay) * 200})`}>
            <rect x={px} y={py + ph - 330} width={pw} height={330} rx={30} fill="#F7F6F3" />
            <text x={px + pw / 2} y={py + ph - 262} textAnchor="middle" fontFamily={t.font.display} fontWeight={900} fontSize={34} fill="#14161B">
              解锁后续剧集
            </text>
            <text x={px + pw / 2} y={py + ph - 186} textAnchor="middle" fontFamily={t.font.num} fontWeight={800} fontSize={68} fill={t.hot}>
              ¥9.9
            </text>
            <rect x={px + 40} y={py + ph - 150} width={pw - 80} height={70} rx={35} fill={t.hot} />
            <text x={px + pw / 2} y={py + ph - 105} textAnchor="middle" fontFamily={t.font.body} fontWeight={700} fontSize={28} fill="#fff">
              立即解锁（{left}s）
            </text>
          </g>
        </g>
      </svg>
      <Sfx at={blackAt} name="drop" volume={0.35} />
      <Sfx at={payAt} name="pop" volume={0.6} />
    </AbsoluteFill>
  );
};

// ============ 一个人头的注意力多少钱 ============
// 价格 ÷ 人数，现场算出来。

export const AttentionPrice: React.FC<{ price: number; viewers: number; rate: number; seconds?: number; priceAt?: Beat; viewersAt?: Beat; resultAt?: Beat }> = ({ price, viewers, rate, seconds = 30, priceAt = 0, viewersAt = 0.5, resultAt = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const beat = useBeat();
  const per = price / viewers;
  const cny = per * rate;
  const on = prog(frame, 0, 10);
  // 电视
  const tx = 150, ty = 40, tw = 760, th = 440;
  const sx = tx + 24, sy = ty + 24, sw = tw - 48, sh = th - 48;
  const adLeft = Math.max(0, seconds - Math.floor((frame / Math.max(1, durationInFrames - 10)) * seconds));
  const bob = Math.sin(frame / 7) * 12;
  const hueShift = (frame * 1.2) % 360;
  // 观众：念到「一亿两千多万人」时，电视前坐满人
  const crowdK = prog(frame, beat(viewersAt), 26);
  const heads = Array.from({ length: 260 }, (_, i) => {
    const row = Math.floor(i / 26), col = i % 26;
    return { x: tx + 10 + col * 29 + (row % 2) * 14 + rand(i * 3.1) * 6, y: ty + th + 110 + row * 15, r: 7 - row * 0.25, show: rand(i * 1.7 + 4) < crowdK * 1.05 };
  });
  const k2 = prog(frame, beat(viewersAt), 12);
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0, opacity: on }}>
        <defs>
          <linearGradient id="adbg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={`hsl(${20 + hueShift * 0.05}, 85%, 58%)`} />
            <stop offset="1" stopColor={`hsl(${330 + hueShift * 0.05}, 70%, 45%)`} />
          </linearGradient>
          <clipPath id="tvscreen">
            <rect x={sx} y={sy} width={sw} height={sh} rx={8} />
          </clipPath>
        </defs>
        {/* 机身和底座 */}
        <rect x={tx} y={ty} width={tw} height={th} rx={20} fill="#16191F" stroke={t.ink} strokeOpacity={0.35} strokeWidth={2} />
        <path d={`M ${tx + tw / 2 - 60} ${ty + th} L ${tx + tw / 2 - 110} ${ty + th + 60} L ${tx + tw / 2 + 110} ${ty + th + 60} L ${tx + tw / 2 + 60} ${ty + th} Z`} fill="#16191F" stroke={t.ink} strokeOpacity={0.3} />
        {/* 广告画面（示意）：一罐饮料在跳，背景在变色 */}
        <g clipPath="url(#tvscreen)">
          <rect x={sx} y={sy} width={sw} height={sh} fill="url(#adbg)" />
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2 + frame / 40;
            return <line key={i} x1={sx + sw / 2} y1={sy + sh / 2} x2={sx + sw / 2 + Math.cos(a) * 600} y2={sy + sh / 2 + Math.sin(a) * 600} stroke="#fff" strokeOpacity={0.12} strokeWidth={40} />;
          })}
          <g transform={`translate(${sx + sw / 2} ${sy + sh / 2 + 20 + bob}) rotate(${Math.sin(frame / 9) * 6})`}>
            <rect x={-62} y={-120} width={124} height={240} rx={26} fill="#F7F6F3" />
            <rect x={-62} y={-40} width={124} height={70} fill={t.hot} />
            <ellipse cx={0} cy={-120} rx={62} ry={12} fill="#D9D6D0" />
          </g>
          {[0, 1, 2, 3].map((i) => {
            const k = (frame / 20 + i * 0.25) % 1;
            return <text key={i} x={sx + 80 + i * 170} y={sy + sh - 40 - k * 80} fontSize={36} fill="#fff" opacity={1 - k}>✦</text>;
          })}
          <rect x={sx + 18} y={sy + 18} width={84} height={40} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={sx + 60} y={sy + 46} textAnchor="middle" fontFamily={t.font.body} fontWeight={700} fontSize={24} fill="#fff">
            广告
          </text>
          <rect x={sx + sw - 112} y={sy + 18} width={94} height={40} rx={6} fill="rgba(0,0,0,0.55)" />
          <text x={sx + sw - 65} y={sy + 47} textAnchor="middle" fontFamily={t.font.num} fontWeight={700} fontSize={26} fill="#fff">
            0:{String(adLeft).padStart(2, "0")}
          </text>
        </g>
        {/* 电视前的观众 */}
        {heads.map((h, i) => (h.show ? <circle key={i} cx={h.x} cy={h.y} r={h.r} fill={t.ink} fillOpacity={0.55 - Math.floor(i / 26) * 0.035} /> : null))}
      </svg>
      {/* 右边：算账 */}
      <div style={{ position: "absolute", left: 1020, top: 40, width: 820 }}>
        <Slam at={priceAt} volume={0.45} flash={t.ink}>
          <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: 120, lineHeight: 1, color: t.ink, whiteSpace: "nowrap" }}>${(price / 1e6).toFixed(0)},000,000</div>
        </Slam>
        <Appear at={priceAt}>
          <div style={{ fontFamily: t.font.body, fontSize: 30, color: t.dim, marginTop: 12 }}>2024 年超级碗，一条 {seconds} 秒广告</div>
        </Appear>
        <div style={{ marginTop: 40, opacity: k2, transform: `translateX(${(1 - k2) * 30}px)`, fontFamily: t.font.num, fontWeight: 800, fontSize: 84, color: t.ink, whiteSpace: "nowrap" }}>
          <span style={{ color: t.dim, marginRight: 20 }}>÷</span>
          {(viewers / 1e8).toFixed(2)}
          <span style={{ fontFamily: t.font.display, fontSize: 54, marginLeft: 10 }}>亿人在看</span>
        </div>
        <Sfx at={viewersAt} name="pop" volume={0.45} />
        <div style={{ marginTop: 36, height: 3, background: t.ink, opacity: 0.25 * prog(frame, beat(resultAt), 8), width: 700 }} />
        <div style={{ marginTop: 20, display: "flex", alignItems: "flex-end", gap: 26 }}>
          <Slam at={resultAt} sfx="cash" volume={0.6}>
            <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: 190, lineHeight: 1, color: t.hot, whiteSpace: "nowrap" }}>¥{cny.toFixed(1)}</div>
          </Slam>
          <Appear at={resultAt}>
            <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 44, color: t.ink, paddingBottom: 20, whiteSpace: "nowrap" }}>买你 {seconds} 秒</div>
          </Appear>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============ 注意力的计价单位 ============

export const Ledger: React.FC<{ rows: { from: string; to: string; at?: Beat }[]; title?: string }> = ({ rows, title }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  return (
    <AbsoluteFill>
      {title && <div style={{ position: "absolute", left: 300, top: 50, fontFamily: t.font.body, fontSize: 30, color: t.dim }}>{title}</div>}
      <div style={{ position: "absolute", left: 300, right: 300, top: 120 }}>
        <div style={{ display: "flex", fontFamily: t.font.body, fontSize: 26, color: t.dim, paddingBottom: 14, borderBottom: "2px solid rgba(242,241,238,0.2)" }}>
          <div style={{ flex: 1 }}>注意力怎么计量</div>
          <div style={{ width: 140 }} />
          <div style={{ flex: 1 }}>换成什么钱</div>
        </div>
        {rows.map((r, i) => {
          const k = prog(frame, beat(r.at ?? i), 14);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", height: 130, borderBottom: "1px solid rgba(242,241,238,0.12)", opacity: k, transform: `translateX(${(1 - k) * -24}px)` }}>
              <div style={{ flex: 1, fontFamily: t.font.display, fontWeight: 900, fontSize: 56, color: t.ink }}>{r.from}</div>
              <div style={{ width: 140, textAlign: "center" }}>
                <svg width={110} height={30}>
                  <line x1={0} x2={90 * k} y1={15} y2={15} stroke={t.hot} strokeWidth={4} />
                  <path d={`M ${90 * k + 14} 15 l -16 -10 v 20 z`} fill={t.hot} />
                </svg>
              </div>
              <div style={{ flex: 1, fontFamily: t.font.display, fontWeight: 900, fontSize: 56, color: t.hot }}>{r.to}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ============ 直播间：抢你最后几秒犹豫 ============

export const LiveRoom: React.FC<{ stockAt?: Beat; countAt?: Beat; linkAt?: Beat }> = ({ stockAt = 0, countAt = 0.4, linkAt = 0.75 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const s0 = beat(stockAt), c0 = beat(countAt), l0 = beat(linkAt);
  const stock = Math.max(3, 50 - Math.floor(Math.max(0, frame - s0) / 4));
  const viewers = 12840 + Math.floor(Math.max(0, frame - s0) * 37 + Math.sin(frame / 5) * 30);
  const n = Math.max(1, 3 - Math.floor(Math.max(0, frame - c0) / (fps * 0.45)));
  const linkK = frame >= l0 ? 1 : 0;
  const countK = prog(frame, c0, 6) * (1 - linkK);
  const px = 300, py = 10, pw = 420, ph = 745;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="live">
            <rect x={px} y={py} width={pw} height={ph} rx={44} />
          </clipPath>
        </defs>
        <rect x={px - 14} y={py - 14} width={pw + 28} height={ph + 28} rx={56} fill="#0A0C10" stroke={t.ink} strokeOpacity={0.3} strokeWidth={2} />
        <g clipPath="url(#live)">
          <rect x={px} y={py} width={pw} height={ph} fill="#2A2230" />
          <circle cx={px + pw / 2} cy={py + 300} r={70} fill="#15111A" />
          <path d={`M ${px + 90} ${py + 560} Q ${px + pw / 2} ${py + 300} ${px + pw - 90} ${py + 560} Z`} fill="#15111A" />
          <rect x={px + 20} y={py + 30} width={170} height={44} rx={22} fill="rgba(0,0,0,0.45)" />
          <circle cx={px + 44} cy={py + 52} r={8} fill={t.hot} opacity={0.6 + 0.4 * Math.sin(frame / 4)} />
          <text x={px + 62} y={py + 61} fontFamily={t.font.num} fontWeight={600} fontSize={22} fill="#fff">
            {viewers.toLocaleString()} 人
          </text>
          <rect x={px + 20} y={py + 540} width={pw - 40} height={180} rx={18} fill="#F7F6F3" />
          <rect x={px + 40} y={py + 560} width={110} height={110} rx={12} fill="#D9D4CC" />
          <text x={px + 170} y={py + 595} fontFamily={t.font.body} fontWeight={700} fontSize={26} fill="#14161B">
            直播间专属价
          </text>
          <text x={px + 170} y={py + 645} fontFamily={t.font.num} fontWeight={800} fontSize={44} fill={t.hot}>
            ¥59
          </text>
          <text x={px + 290} y={py + 645} fontFamily={t.font.num} fontSize={24} fill="#8A8A8A" textDecoration="line-through">
            ¥199
          </text>
          <text x={px + 170} y={py + 690} fontFamily={t.font.body} fontWeight={700} fontSize={24} fill={t.hot}>
            仅剩 {stock} 单
          </text>
        </g>
      </svg>
      {countK > 0.01 && (
        <div style={{ position: "absolute", left: 980, top: 140, opacity: countK, fontFamily: t.font.num, fontWeight: 800, fontSize: 300, color: t.ink, lineHeight: 1 }}>{n}</div>
      )}
      <div style={{ position: "absolute", left: 980, top: 180 }}>
        <Slam at={linkAt}>
          <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 140, color: t.hot, whiteSpace: "nowrap" }}>上链接！</div>
        </Slam>
      </div>
      {[0, 1, 2].map((i) => (
        <Sfx key={i} at={countAt} offset={Math.round(i * fps * 0.45)} name="tick" volume={0.5} />
      ))}
      <div style={{ position: "absolute", left: 980, top: 470, width: 800, fontFamily: t.font.body, fontSize: 34, color: t.dim, lineHeight: 1.7, opacity: prog(frame, s0, 14) }}>
        仅剩几单、倒计时、原价划掉
        <br />
        都在抢你最后那几秒的犹豫
      </div>
    </AbsoluteFill>
  );
};

// ============ 钩子：前 3 秒 ============
// 左边：一条留存曲线（示意，开头掉得最快）；右边：常见开头一条条出现。

export const HookAnatomy: React.FC<{ hooks: { text: string; why: string; at?: Beat }[]; curveAt?: Beat }> = ({ hooks, curveAt = 0 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const ck = prog(frame, beat(curveAt), 40);
  const x0 = 140, y0 = 100, w = 720, h = 470;
  const f = (s: number) => 0.38 + 0.62 * Math.exp(-s / 2.2) - 0.0035 * s; // 0~60 秒，留下的人（示意）
  const pts: string[] = [];
  const N = 120;
  for (let i = 0; i <= N * ck; i++) {
    const s = (i / N) * 60;
    pts.push(`${i ? "L" : "M"} ${(x0 + (w * s) / 60).toFixed(1)} ${(y0 + h - f(s) * h).toFixed(1)}`);
  }
  const x3 = x0 + (w * 3) / 60;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <rect x={x0} y={y0} width={x3 - x0} height={h} fill={t.hot} fillOpacity={0.14 * ck} />
        <line x1={x0} x2={x0 + w} y1={y0 + h} y2={y0 + h} stroke={t.ink} strokeOpacity={0.3} />
        <line x1={x0} x2={x0} y1={y0} y2={y0 + h} stroke={t.ink} strokeOpacity={0.3} />
        <path d={pts.join(" ")} stroke={t.cool} strokeWidth={4} fill="none" />
        <text x={x0 + 8} y={y0 - 20} fontFamily={t.font.body} fontSize={26} fill={t.dim}>
          还在看的人
        </text>
        <text x={x0 + w} y={y0 + h + 40} textAnchor="end" fontFamily={t.font.body} fontSize={24} fill={t.dim}>
          视频时长 →
        </text>
        <text x={x3 + 12} y={y0 + 40} opacity={ck} fontFamily={t.font.display} fontWeight={900} fontSize={34} fill={t.hot}>
          前 3 秒走得最多
        </text>
        <text x={x0} y={y0 + h + 80} fontFamily={t.font.body} fontSize={22} fill={t.dim}>
          示意曲线
        </text>
      </svg>
      <div style={{ position: "absolute", left: 1000, top: 90, width: 780 }}>
        {hooks.map((hk, i) => {
          const k = prog(frame, beat(hk.at ?? i), 12);
          return (
            <div key={i} style={{ opacity: k, transform: `translateX(${(1 - k) * 30}px)`, marginBottom: 26, display: "flex", alignItems: "baseline", gap: 26 }}>
              <span style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 52, color: t.ink, whiteSpace: "nowrap" }}>「{hk.text}」</span>
              <span style={{ fontFamily: t.font.body, fontSize: 30, color: t.dim, whiteSpace: "nowrap" }}>{hk.why}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ============ 没合上的口子（蔡格尼克效应） ============

export const OpenLoops: React.FC<{ items: { text: string; at?: Beat }[]; ringAt?: Beat; caption?: string; captionAt?: Beat; closeAt?: Beat }> = ({ items, ringAt = 0, caption, captionAt = 0, closeAt }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const beat = useBeat();
  const rk = prog(frame, beat(ringAt), 30);
  const pulse = 0.5 + 0.5 * Math.sin((frame / fps) * 5);
  const closeK = closeAt !== undefined ? prog(frame, beat(closeAt), 24) : 0;
  const ring = (cx: number, cy: number, r: number, gap: number, k: number, hot: boolean) => {
    const a0 = gap / 2, a1 = 2 * Math.PI - gap / 2;
    const end = a0 + (a1 - a0) * k;
    const P = (a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
    const [sx, sy] = P(a0), [ex, ey] = P(end);
    return (
      <g>
        <path d={`M ${sx} ${sy} A ${r} ${r} 0 ${end - a0 > Math.PI ? 1 : 0} 1 ${ex} ${ey}`} fill="none" stroke={t.ink} strokeWidth={10} strokeLinecap="round" />
        {k >= 1 && hot && gap > 0.05 && <circle cx={cx} cy={cy - r} r={14 + 6 * pulse} fill={t.hot} opacity={0.5 + 0.5 * pulse} />}
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        {ring(440, 330, 200, 0.55 * (1 - closeK) + 0.0001, rk, closeK < 0.9)}
      </svg>
      {caption && <Caption text={caption} at={captionAt} x={190} y={600} w={500} size={40} align="center" />}
      <div style={{ position: "absolute", left: 900, top: 110, width: 880 }}>
        {items.map((it, i) => {
          const k = prog(frame, beat(it.at ?? i), 12);
          return (
            <div key={i} style={{ opacity: k, transform: `translateY(${(1 - k) * 16}px)`, display: "flex", alignItems: "center", gap: 26, marginBottom: 40 }}>
              <svg width={60} height={60}>
                <path d="M 30 6 A 24 24 0 1 1 13 13" fill="none" stroke={t.ink} strokeWidth={5} strokeLinecap="round" />
                <circle cx={30} cy={6} r={6} fill={t.hot} />
              </svg>
              <span style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 54, color: t.ink }}>{it.text}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ============ 开场：3 秒 ============
// 从 startAt 到 swipeAt 之间倒数 3.00 → 0.00（按真实时长比例），到 0 时这条视频被划走，下一条顶上来。

export const ThreeSeconds: React.FC<{ startAt?: Beat; swipeAt?: Beat }> = ({ startAt = 0, swipeAt = 1 }) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const beat = useBeat();
  const a = beat(startAt), b = Math.max(beat(startAt) + 20, beat(swipeAt));
  const left = 3 * Math.max(0, Math.min(1, 1 - (frame - a) / (b - a)));
  const started = frame >= a;
  const sw = interpolate(frame, [b, b + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const px = 300, py = 10, pw = 420, ph = 745;
  const card = (dy: number, hue: string, key: string) => (
    <g key={key} transform={`translate(0 ${dy})`}>
      <rect x={px} y={py} width={pw} height={ph} fill={hue} />
      <circle cx={px + pw / 2} cy={py + 300} r={80} fill="rgba(0,0,0,0.35)" />
      <path d={`M ${px + 80} ${py + 600} Q ${px + pw / 2} ${py + 300} ${px + pw - 80} ${py + 600} Z`} fill="rgba(0,0,0,0.35)" />
      <rect x={px + 30} y={py + 630} width={pw - 140} height={18} rx={9} fill="#fff" fillOpacity={0.6} />
      <rect x={px + 30} y={py + 664} width={pw - 220} height={14} rx={7} fill="#fff" fillOpacity={0.4} />
    </g>
  );
  const urgent = left < 1 && started;
  return (
    <AbsoluteFill>
      <svg width={1920} height={AREA_H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <clipPath id="three">
            <rect x={px} y={py} width={pw} height={ph} rx={44} />
          </clipPath>
        </defs>
        <rect x={px - 14} y={py - 14} width={pw + 28} height={ph + 28} rx={56} fill="#0A0C10" stroke={t.ink} strokeOpacity={0.3} strokeWidth={2} />
        <g clipPath="url(#three)">
          {card(ph * (1 - sw), "#2B3A4F", "next")}
          {card(-ph * sw, "#3B2F45", "cur")}
          {/* 播放进度条 */}
          <rect x={px} y={py + ph - 6} width={pw * Math.min(1, (3 - left) / 30)} height={6} fill="#fff" opacity={0.8 * (1 - sw)} />
        </g>
        {/* 手指上划 */}
        {sw > 0 && sw < 1 && (
          <g opacity={1 - sw}>
            <circle cx={px + pw / 2} cy={py + 600 - 380 * sw} r={34} fill="#fff" fillOpacity={0.35} stroke="#fff" strokeWidth={3} />
          </g>
        )}
      </svg>
      <div style={{ position: "absolute", left: 900, top: 120, opacity: started ? 1 : 0 }}>
        <div style={{ fontFamily: t.font.body, fontSize: 32, color: t.dim, marginBottom: 6 }}>你给它的时间</div>
        <div style={{ fontFamily: t.font.num, fontWeight: 800, fontSize: 280, lineHeight: 1, color: urgent || sw > 0 ? t.hot : t.ink, fontVariantNumeric: "tabular-nums" }}>{left.toFixed(2)}</div>
        <div style={{ marginTop: 20 }}>
          <Slam at={swipeAt}>
            <div style={{ fontFamily: t.font.display, fontWeight: 900, fontSize: 80, color: t.hot }}>划走了</div>
          </Slam>
        </div>
      </div>
      {[0, 1, 2].map((i) => (
        <Sfx key={i} at={startAt} offset={Math.round(((b - a) * i) / 3)} name="tick" volume={0.55} />
      ))}
      <Sfx at={swipeAt} name="whoosh" volume={0.5} offset={-2} />
    </AbsoluteFill>
  );
};

export const SCENES = { ThreeSeconds, DramaPaywall, AttentionPrice, Ledger, LiveRoom, HookAnatomy, OpenLoops, Stopwatches, YearCalendar, RewardFeed, ResumeNote, Cover };
