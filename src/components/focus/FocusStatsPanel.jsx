import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import {
  Clock, Flame, Target, CheckCircle2, BarChart2, X,
  Sparkles, Lightbulb, TrendingUp, TrendingDown,
  ListTodo, RotateCcw, Award, Zap, ChevronLeft, ChevronRight,
  AlertCircle, Timer, Sunrise, Sun, Sunset, Moon, Play, AlertTriangle
} from 'lucide-react';
import FocusService from '../../services/focus.service';
import TodoService from '../../services/todo.service';
import {
  formatDuration,
  formatDateTimeVN,
  formatShortDate,
  weekdayLabel,
} from '../../helper/focusFormat';

const TIMEFRAMES = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'last_7_days', label: '7 ngày' },
  { key: 'last_30_days', label: '30 ngày' },
  { key: 'this_semester', label: 'Học kỳ' },
  { key: 'all_time', label: 'Tất cả' },
];

const TABS = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart2 },
  { key: 'heatmap', label: 'Bản đồ & Todo', icon: Flame },
  { key: 'insights', label: 'Trợ lý AI', icon: Sparkles },
  { key: 'history', label: 'Lịch sử', icon: Clock },
];

/** Thẻ chỉ số tổng quan phong cách Lofi Glassmorphism (compact để vừa 1 khung hình) */
function StatCard({ icon: Icon, label, value, sub, trend, trendValue, color = 'orange' }) {
  const colorMap = {
    orange: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    purple: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    teal: 'text-teal-400 bg-teal-500/10 border-teal-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  };

  return (
    <div className="rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 px-3 py-2.5 flex flex-col justify-between transition-all duration-200">
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1 truncate">
          <Icon size={13} className={colorMap[color].split(' ')[0]} />
          {label}
        </span>
        {trend && trendValue && (
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shrink-0 ${trend === 'up' ? 'text-emerald-300 bg-emerald-500/20' : 'text-rose-300 bg-rose-500/20'}`}>
            {trend === 'up' ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            {trendValue}
          </span>
        )}
      </div>
      <div>
        <div className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-tight" style={{ color: '#ffffff' }}>
          {value}
        </div>
        {sub && <div className="text-[10px] text-white/50 mt-0.5 truncate">{sub}</div>}
      </div>
    </div>
  );
}

/** Biểu đồ phân bổ tròn Donut Chart vẽ bằng SVG thuần (Pomodoro vs Stopwatch) — gọn cho bố cục 2 cột */
function ModeDonutChart({ modes = [], totalSeconds = 0, peakSlot }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius; // ~238.76

  const pomo = modes.find((m) => m.mode === 'pomodoro') || { percentage: 0, focusSeconds: 0 };
  const stop = modes.find((m) => m.mode === 'stopwatch') || { percentage: 0, focusSeconds: 0 };

  const pomoStroke = (pomo.percentage / 100) * circumference;
  const stopStroke = (stop.percentage / 100) * circumference;

  return (
    <div className="flex flex-col justify-between gap-2.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 h-full">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-white" style={{ color: '#ffffff' }}>
          Phân bổ chế độ
        </span>
        <span className="text-[10px] text-white/50">{formatDuration(totalSeconds)}</span>
      </div>

      <div className="flex items-center gap-3.5">
        <div className="relative w-24 h-24 flex items-center justify-center flex-shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" />
            {pomo.percentage > 0 && (
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#f97316"
                strokeWidth="12"
                strokeDasharray={`${pomoStroke} ${circumference}`}
                strokeDashoffset="0"
                className="transition-all duration-700 ease-out"
              />
            )}
            {stop.percentage > 0 && (
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#a855f7"
                strokeWidth="12"
                strokeDasharray={`${stopStroke} ${circumference}`}
                strokeDashoffset={-pomoStroke}
                className="transition-all duration-700 ease-out"
              />
            )}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xs font-extrabold text-white" style={{ color: '#ffffff' }}>{pomo.percentage}%</span>
            <span className="text-[9px] text-white/55">Pomo</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 flex-1 min-w-0 text-[11px]">
          <div className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-white/[0.04]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
              <span className="text-white/90 font-medium truncate">Pomodoro</span>
            </div>
            <span className="font-bold text-white shrink-0 tabular-nums">{pomo.percentage}%</span>
          </div>

          <div className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-white/[0.04]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
              <span className="text-white/90 font-medium truncate">Stopwatch</span>
            </div>
            <span className="font-bold text-white shrink-0 tabular-nums">{stop.percentage}%</span>
          </div>
        </div>
      </div>

      {peakSlot ? (
        <div className="flex items-center gap-1.5 text-[10px] text-amber-300 font-medium pt-1.5 border-t border-white/10 truncate">
          <Zap size={12} className="text-amber-400 shrink-0" />
          <span className="truncate">
            Giờ vàng: <b className="text-white font-bold">{peakSlot.label}</b> ({peakSlot.percentage}%)
          </span>
        </div>
      ) : (
        <div className="text-[10px] text-white/40 pt-1.5 border-t border-white/10">
          Chưa đủ dữ liệu khung giờ vàng
        </div>
      )}
    </div>
  );
}

/** Thẻ phân bổ 4 khung giờ học trong ngày (dùng sẵn dữ liệu distribution.timeSlots — 0 API thêm) */
const SLOT_META = {
  morning: { short: 'Buổi sáng', hours: '5h – 12h', icon: Sunrise, bar: 'from-amber-400 to-orange-400', iconColor: 'text-amber-300' },
  afternoon: { short: 'Buổi chiều', hours: '12h – 18h', icon: Sun, bar: 'from-orange-500 to-amber-400', iconColor: 'text-orange-400' },
  evening: { short: 'Buổi tối', hours: '18h – 22h', icon: Sunset, bar: 'from-purple-500 to-pink-400', iconColor: 'text-purple-300' },
  night: { short: 'Đêm muộn', hours: '22h – 5h', icon: Moon, bar: 'from-indigo-500 to-sky-400', iconColor: 'text-indigo-300' },
};

function TimeSlotsCard({ timeSlots = [], peakSlot }) {
  const slots = timeSlots.length
    ? timeSlots
    : [
        { slot: 'morning', focusSeconds: 0, percentage: 0 },
        { slot: 'afternoon', focusSeconds: 0, percentage: 0 },
        { slot: 'evening', focusSeconds: 0, percentage: 0 },
        { slot: 'night', focusSeconds: 0, percentage: 0 },
      ];

  return (
    <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5">
          <Zap size={14} className="text-amber-400 shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-white" style={{ color: '#ffffff' }}>
            Khung giờ tập trung trong ngày
          </span>
        </div>
        {peakSlot && (
          <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-400/25 px-2 py-0.5 rounded-full">
            Hiệu quả nhất: {SLOT_META[peakSlot.slot]?.short || peakSlot.label}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {slots.map((s) => {
          const meta = SLOT_META[s.slot] || SLOT_META.morning;
          const Icon = meta.icon;
          const isPeak = peakSlot?.slot === s.slot && s.focusSeconds > 0;

          return (
            <div
              key={s.slot}
              className={`rounded-xl p-2.5 border transition ${
                isPeak
                  ? 'bg-amber-500/10 border-amber-400/35 shadow-sm'
                  : 'bg-white/[0.03] border-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="flex items-center gap-1 text-[11px] font-bold text-white/90 truncate">
                  <Icon size={13} className={`${meta.iconColor} shrink-0`} />
                  {meta.short}
                </span>
                <span className={`text-[11px] font-extrabold tabular-nums ${isPeak ? 'text-amber-300' : 'text-white/75'}`}>
                  {s.percentage || 0}%
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-1.5">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${meta.bar} transition-all duration-700`}
                  style={{ width: `${Math.max(s.focusSeconds > 0 ? 6 : 0, s.percentage || 0)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-white/50">
                <span>{meta.hours}</span>
                <span className="font-semibold text-white/75">{formatDuration(s.focusSeconds)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Thanh tiến độ Mục tiêu học hôm nay (Daily Goal — gọn 1 dải) */
const GOAL_PRESETS = [60, 120, 180, 240];

function DailyGoalCard({ todaySeconds = 0, todaySessions = 0 }) {
  const [goalMinutes, setGoalMinutes] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('focus_daily_goal_minutes'));
      return Number.isFinite(saved) && saved >= 15 ? saved : 120;
    } catch {
      return 120;
    }
  });

  const handleSelectGoal = (mins) => {
    setGoalMinutes(mins);
    try {
      localStorage.setItem('focus_daily_goal_minutes', String(mins));
    } catch {}
  };

  const goalSeconds = goalMinutes * 60;
  const pct = Math.min(100, Math.round((todaySeconds / Math.max(1, goalSeconds)) * 100));
  const achieved = pct >= 100;

  return (
    <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500/15 via-purple-500/10 to-teal-500/10 border border-orange-400/25">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <Target size={14} className="text-orange-400 shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-white">
            Mục tiêu hôm nay
          </span>
          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
            achieved
              ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30'
              : 'bg-white/10 text-orange-200'
          }`}>
            {achieved ? 'Đạt mục tiêu! 🎉' : `${pct}%`}
          </span>
          <span className="hidden sm:inline text-[11px] text-white/65">
            · <b className="text-white">{formatDuration(todaySeconds)}</b> / {formatDuration(goalSeconds)} ({todaySessions} phiên)
          </span>
        </div>

        <div className="flex items-center gap-1">
          {GOAL_PRESETS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => handleSelectGoal(mins)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                goalMinutes === mins
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'bg-white/10 text-white/60 hover:text-white hover:bg-white/15'
              }`}
            >
              {mins / 60}h
            </button>
          ))}
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${
            achieved
              ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
              : 'bg-gradient-to-r from-orange-500 via-amber-400 to-teal-400'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex sm:hidden items-center justify-between mt-1 text-[10px] text-white/70">
        <span><b className="text-white">{formatDuration(todaySeconds)}</b> / {formatDuration(goalSeconds)}</span>
        <span className="text-white/55">{todaySessions} phiên</span>
      </div>
    </div>
  );
}

/** Biểu đồ cột hoạt động hàng ngày (Daily Bar Chart) phân tách Pomodoro & Stopwatch */
function DailyBarChart({ items = [], timeframe }) {
  const max = Math.max(1, ...items.map((i) => i.focusSeconds || 0));
  const labelStep = items.length <= 8 ? 1 : Math.ceil(items.length / 6);
  const compact = items.length > 14;

  return (
    <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 h-full flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white truncate" style={{ color: '#ffffff' }}>
            Hoạt động từng ngày
          </span>
          {timeframe === 'all_time' && (
            <span className="text-[9px] text-white/45 shrink-0">(30 ngày gần nhất)</span>
          )}
        </div>
        <div className="flex items-center gap-2.5 text-[10px] text-white/70 shrink-0">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Pomodoro</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> Stopwatch</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 min-h-[130px] items-center justify-center text-xs text-white/45">
          Chưa có dữ liệu hoạt động trong khoảng thời gian này.
        </div>
      ) : (
        <div
          className={`flex flex-1 min-h-[130px] items-end pt-5 pb-0.5 ${compact ? 'gap-0.5 sm:gap-1' : 'gap-1.5 sm:gap-2'}`}
          role="img"
          aria-label="Biểu đồ cột hoạt động"
        >
          {items.map((item, idx) => {
            const total = item.focusSeconds || 0;
            const pomo = item.pomodoroFocusSeconds || 0;
            const stop = item.stopwatchFocusSeconds || 0;
            const height = Math.max(total > 0 ? 10 : 3, (total / max) * 100);

            const pomoPct = total > 0 ? (pomo / total) * 100 : 100;
            const stopPct = total > 0 ? (stop / total) * 100 : 0;
            const showLabel = idx % labelStep === 0 || idx === items.length - 1;

            return (
              <div key={item.date} className="group relative flex flex-1 min-w-0 flex-col items-center justify-end h-full">
                {/* Tooltip khi hover */}
                <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 z-20 hidden whitespace-nowrap rounded-xl bg-black/95 p-2 text-[10px] text-white group-hover:flex flex-col shadow-xl border border-white/15">
                  <span className="font-bold text-orange-300">{formatShortDate(item.date)} ({weekdayLabel(item.date)})</span>
                  <span>Tổng: {formatDuration(total)} ({item.sessions || 0} phiên)</span>
                  {stop > 0 && <span className="text-purple-300">Stopwatch: {formatDuration(stop)}</span>}
                </div>

                {/* Bar container */}
                <div
                  className={`w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-all duration-300 group-hover:brightness-125 ${compact ? 'max-w-[12px]' : 'max-w-[26px]'}`}
                  style={{ height: `${height}%` }}
                >
                  {total > 0 ? (
                    <>
                      {stopPct > 0 && (
                        <div style={{ height: `${stopPct}%` }} className="w-full bg-purple-500" />
                      )}
                      {pomoPct > 0 && (
                        <div style={{ height: `${pomoPct}%` }} className="w-full bg-orange-500" />
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full bg-white/10" />
                  )}
                </div>

                {/* X-axis label */}
                <span className={`text-[9px] mt-1 whitespace-nowrap transition-colors ${showLabel ? 'text-white/60 group-hover:text-white' : 'opacity-0 select-none'}`}>
                  {showLabel ? formatShortDate(item.date) : '.'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Bản đồ nhiệt học tập (Study Consistency Heatmap: 180 ngày — lấp đầy chiều ngang + nhãn Thứ/Tháng + tóm tắt) */
const HEATMAP_DAY_LABELS = ['T2', '', 'T4', '', 'T6', '', ''];

function ConsistencyHeatmap({ items = [] }) {
  const [hovered, setHovered] = useState(null);

  const { weeks, monthLabels, summary } = useMemo(() => {
    if (!items.length) {
      return { weeks: [], monthLabels: [], summary: { activeDays: 0, totalSeconds: 0, bestDay: null } };
    }
    const res = [];
    let currentWeek = [];

    const firstDay = new Date(`${items[0].date}T00:00:00Z`).getUTCDay();
    const leadingBlanks = (firstDay + 6) % 7;
    for (let i = 0; i < leadingBlanks; i++) {
      currentWeek.push(null);
    }

    let activeDays = 0;
    let totalSeconds = 0;
    let bestDay = null;

    items.forEach((item) => {
      if ((item.focusSeconds || 0) > 0) {
        activeDays += 1;
        totalSeconds += item.focusSeconds;
        if (!bestDay || item.focusSeconds > bestDay.focusSeconds) bestDay = item;
      }
      currentWeek.push(item);
      if (currentWeek.length === 7) {
        res.push(currentWeek);
        currentWeek = [];
      }
    });

    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push(null);
      }
      res.push(currentWeek);
    }

    // Nhãn tháng trên từng cột tuần
    let lastMonth = '';
    const labels = res.map((week) => {
      const validDay = week.find(Boolean);
      if (!validDay) return '';
      const m = validDay.date.slice(5, 7);
      if (m !== lastMonth) {
        lastMonth = m;
        return `Th${Number(m)}`;
      }
      return '';
    });

    return { weeks: res, monthLabels: labels, summary: { activeDays, totalSeconds, bestDay } };
  }, [items]);

  const levelColors = [
    'bg-white/[0.07]',
    'bg-amber-900/70 hover:ring-1 hover:ring-amber-500',
    'bg-amber-600 hover:ring-1 hover:ring-amber-400',
    'bg-orange-500 hover:ring-1 hover:ring-orange-300',
    'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)] hover:ring-1 hover:ring-white',
  ];

  return (
    <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame size={16} className="text-orange-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-white" style={{ color: '#ffffff' }}>
            Bản đồ nhiệt nhất quán ({items.length || 180} ngày)
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-white/50 select-none">
          <span>Ít</span>
          {levelColors.map((cls, idx) => (
            <span key={idx} className={`w-3 h-3 rounded-xs ${cls.split(' ')[0]}`} />
          ))}
          <span>Nhiều</span>
        </div>
      </div>

      {/* Lưới Heatmap giãn đều kín chiều ngang + nhãn Thứ & Tháng */}
      <div className="overflow-x-auto pb-1" style={{ scrollbarWidth: 'thin', scrollbarColor: '#4a3b5c transparent' }}>
        <div className="flex gap-2 min-w-[600px] w-full">
          {/* Cột nhãn Thứ (T2, T4, T6) */}
          <div className="flex flex-col gap-1.5 pt-5 shrink-0">
            {HEATMAP_DAY_LABELS.map((lbl, idx) => (
              <span key={idx} className="h-4 flex items-center text-[10px] text-white/40 font-mono leading-none">
                {lbl}
              </span>
            ))}
          </div>

          {/* Các cột tuần co giãn đều theo chiều ngang */}
          <div className="flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(1, weeks.length)}, minmax(0, 1fr))` }}>
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5 items-center">
                <span className="h-3.5 text-[9px] text-white/45 whitespace-nowrap leading-none">
                  {monthLabels[wIdx]}
                </span>
                {week.map((day, dIdx) => {
                  if (!day) {
                    return <div key={dIdx} className="w-full aspect-square max-w-[18px] rounded-xs opacity-0" />;
                  }
                  return (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHovered(day)}
                      onMouseLeave={() => setHovered(null)}
                      className={`w-full aspect-square max-w-[18px] rounded-xs transition-transform cursor-pointer hover:scale-125 ${levelColors[day.level] || levelColors[0]}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Hàng thông tin hover + 3 chỉ số tóm tắt nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
        <div className="text-white/75 min-h-[18px]">
          {hovered ? (
            <span>
              <b className="text-orange-300 font-bold">{formatShortDate(hovered.date)} ({weekdayLabel(hovered.date)})</b>: {formatDuration(hovered.focusSeconds)} ({hovered.count} phiên, {hovered.pomodoros} 🍅)
            </span>
          ) : (
            <span className="text-[11px] text-white/40 italic">Rê chuột vào ô bất kỳ để xem chi tiết ngày học</span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-white/65">
          <span>
            Đã học: <b className="text-white">{summary.activeDays} ngày</b>
          </span>
          <span>
            Tổng: <b className="text-orange-300">{formatDuration(summary.totalSeconds)}</b>
          </span>
          {summary.bestDay && (
            <span className="hidden sm:inline">
              Đỉnh: <b className="text-amber-300">{formatDuration(summary.bestDay.focusSeconds)}</b> ({formatShortDate(summary.bestDay.date)})
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Tiến độ hoàn thành To-Do tổng thể & nhiệm vụ gắn với phiên học */
function TodosProgressPanel({ todosData, allTodoStats }) {
  const { overview, topTasks = [] } = todosData || {};
  const linkedRate = overview?.completionRate || 0;
  const completedLinked = overview?.completedTasks || 0;
  const pendingLinked = overview?.pendingTasks || 0;
  const totalLinked = overview?.totalLinkedTasks || 0;

  const allTotal = allTodoStats?.total || 0;
  const allCompleted = allTodoStats?.byStatus?.COMPLETED || 0;
  const allOpen = (allTodoStats?.byStatus?.TODO || 0) + (allTodoStats?.byStatus?.IN_PROGRESS || 0);
  const allRate = allTodoStats?.completionRate || 0;
  const overdue = allTodoStats?.overdue || 0;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-3">
      {/* 2 cột song song: Toàn bộ To-Do-List & Nhiệm vụ gắn phiên Focus */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Cột 1: Tiến độ toàn bộ To-Do-List */}
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white" style={{ color: '#ffffff' }}>
              Tiến độ toàn bộ To-Do-List
            </span>
            <span className="text-sm font-extrabold text-emerald-300 tabular-nums">{allRate}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-300 rounded-full transition-all duration-700"
              style={{ width: `${Math.min(100, allRate)}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 mt-2.5">
            <div className="rounded-xl bg-white/[0.03] border border-white/5 px-2 py-1.5 text-center">
              <div className="text-xs font-extrabold text-white">{allTotal}</div>
              <div className="text-[10px] text-white/50">Tổng việc</div>
            </div>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2 py-1.5 text-center">
              <div className="text-xs font-extrabold text-emerald-300">{allCompleted}</div>
              <div className="text-[10px] text-emerald-200/70">Đã xong</div>
            </div>
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-2 py-1.5 text-center">
              <div className="text-xs font-extrabold text-amber-300">{allOpen}</div>
              <div className="text-[10px] text-amber-200/70">
                {overdue > 0 ? `${overdue} quá hạn` : 'Đang mở'}
              </div>
            </div>
          </div>
        </div>

        {/* Cột 2: Tiến độ nhiệm vụ có gắn phiên Focus */}
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white" style={{ color: '#ffffff' }}>
              Nhiệm vụ gắn phiên Focus
            </span>
            <span className="text-sm font-extrabold text-teal-300 tabular-nums">{linkedRate}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-teal-500 to-cyan-300 rounded-full transition-all duration-700"
              style={{ width: `${Math.min(100, linkedRate)}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 mt-2.5">
            <div className="rounded-xl bg-white/[0.03] border border-white/5 px-2 py-1.5 text-center">
              <div className="text-xs font-extrabold text-white">{totalLinked}</div>
              <div className="text-[10px] text-white/50">Đã gắn phiên</div>
            </div>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2 py-1.5 text-center">
              <div className="text-xs font-extrabold text-emerald-300">{completedLinked}</div>
              <div className="text-[10px] text-emerald-200/70">Hoàn thành</div>
            </div>
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-2 py-1.5 text-center">
              <div className="text-xs font-extrabold text-amber-300">{pendingLinked}</div>
              <div className="text-[10px] text-amber-200/70">Đang làm</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-[160px] p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col">
        <div className="text-xs font-bold uppercase tracking-wider text-white mb-3" style={{ color: '#ffffff' }}>
          Nhiệm vụ được tập trung nhiều nhất
        </div>
        {topTasks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-5">
            <div className="w-10 h-10 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-teal-300">
              <ListTodo size={18} />
            </div>
            <p className="text-xs font-semibold text-white/80">
              Chưa có nhiệm vụ nào được gắn phiên học trong khoảng thời gian này
            </p>
            <p className="text-[11px] text-white/45 max-w-md">
              Chọn nhiệm vụ trong modal <b>New Session</b> hoặc bấm nút <b>▶</b> trên To-Do-List, sau đó hoàn thành phiên để thống kê thời gian cho từng đầu việc.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 overflow-y-auto pr-1">
            {topTasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 transition text-xs">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${t.status === 'COMPLETED' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span className="truncate text-white font-medium" style={{ color: '#ffffff' }}>{t.title}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-white/70">
                  <span className="text-[10px] text-white/45">{t.sessions} phiên</span>
                  <span className="text-[11px] font-mono text-orange-300 font-bold">{formatDuration(t.focusSeconds)}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                    {t.status === 'COMPLETED' ? 'Hoàn thành' : 'Đang làm'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Tab Trợ lý Phân tích AI EduX — Focus Score + Chẩn đoán 2 chiều + Nút 1 chạm chạy phiên đề xuất */
function AiInsightsTab({
  insights,
  overview,
  distribution,
  hasActiveSession = false,
  onStartSuggestedSession,
  onRefresh,
  onClose,
  loading,
}) {
  if (loading) {
    return (
      <div className="flex-1 p-6 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col items-center justify-center gap-3 text-center min-h-[260px]">
        <Sparkles size={26} className="text-orange-400 animate-spin" />
        <span className="text-xs text-white/70">Trợ lý AI EduX đang phân tích dữ liệu học tập của bạn…</span>
      </div>
    );
  }

  const {
    headline,
    persona,
    focusScore,
    highlights = [],
    improvements = [],
    recommendation,
    suggestedSession,
    isAiGenerated,
  } = insights || {};

  const m = overview?.metrics;
  const score = focusScore?.overall ?? 0;
  const pillars = focusScore?.pillars || [
    { key: 'focusQuality', label: 'Độ tập trung', score: 0 },
    { key: 'consistency', label: 'Độ đều đặn', score: 0 },
    { key: 'goalAlignment', label: 'Gắn mục tiêu', score: 0 },
  ];

  // Vòng tròn điểm Focus Score
  const ringR = 30;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - Math.min(100, Math.max(0, score)) / 100);
  const scoreColor =
    score >= 75 ? '#34d399' : score >= 45 ? '#fb923c' : '#f472b6';

  const pillarBarColors = {
    focusQuality: 'from-orange-500 to-amber-400',
    consistency: 'from-amber-400 to-emerald-400',
    goalAlignment: 'from-teal-400 to-cyan-300',
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-3">
      {/* ── HÀNG 1: HERO QUOTE + VÒNG ĐIỂM FOCUS SCORE ── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
        {/* Hero Quote (7 cột) */}
        <div className="md:col-span-7 relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500/20 via-purple-500/15 to-white/[0.03] p-4 sm:p-5 border border-orange-500/35 shadow-xl flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1.5" style={{ color: '#fb923c' }}>
                <Sparkles size={13} className="animate-pulse text-orange-400" />
                {isAiGenerated ? 'Trợ lý AI EduX' : 'Cố vấn học tập EduX'}
              </span>
              {persona && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-amber-200 border border-amber-300/25">
                  ⚡ {persona}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onRefresh}
              title="Phân tích lại bằng AI"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-white/70 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Phân tích lại</span>
            </button>
          </div>

          <div
            className="text-sm sm:text-base font-bold tracking-wide leading-relaxed"
            style={{ color: '#ffffff', textShadow: '0 2px 8px rgba(0,0,0,0.45)' }}
          >
            "{headline || 'Khởi đầu đã có — duy trì nhịp học đều đặn mỗi ngày để bứt phá!'}"
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10 text-[11px] text-white/70">
            <span>Tập trung: <b className="text-white">{formatDuration(m?.totalFocusSeconds)}</b></span>
            <span>·</span>
            <span>Chuỗi: <b className="text-amber-300">{m?.currentStreak || 0} ngày</b></span>
            {distribution?.peakSlot && (
              <>
                <span>·</span>
                <span>Giờ vàng: <b className="text-purple-200">{SLOT_META[distribution.peakSlot.slot]?.short || distribution.peakSlot.label}</b></span>
              </>
            )}
          </div>
        </div>

        {/* Focus Score Card (5 cột) */}
        <div className="md:col-span-5 rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex items-center gap-3.5">
          <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 76 76">
              <circle cx="38" cy="38" r={ringR} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
              <circle
                cx="38"
                cy="38"
                r={ringR}
                fill="none"
                stroke={scoreColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-extrabold text-white leading-none tabular-nums">{score}</span>
              <span className="text-[9px] text-white/50 mt-0.5">/ 100</span>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">
              Điểm Tập Trung
            </span>
            {pillars.map((p) => (
              <div key={p.key} className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-white/75 truncate">{p.label}</span>
                  <span className="font-bold text-white tabular-nums">{p.score}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${pillarBarColors[p.key] || 'from-orange-500 to-amber-400'} transition-all duration-700`}
                    style={{ width: `${Math.max(p.score > 0 ? 6 : 0, p.score)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── HÀNG 2: CHẨN ĐOÁN 2 CHIỀU (ĐIỂM SÁNG & CẦN KHẮC PHỤC) ── */}
      <div className="grid flex-1 min-h-[160px] grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
        {/* Điểm sáng học tập */}
        <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col">
          <div
            className="text-xs font-bold uppercase tracking-wider mb-2.5 flex items-center gap-1.5"
            style={{ color: '#2dd4bf' }}
          >
            <Award size={15} className="text-teal-400" /> Điểm sáng học tập
          </div>
          <ul className="flex flex-col gap-2.5 flex-1">
            {highlights.map((h, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed" style={{ color: '#ffffff' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-teal-400 mt-1.5 shrink-0 shadow-[0_0_6px_#2dd4bf]" />
                <span className="text-white/95 font-medium" style={{ color: '#ffffff' }}>{h}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Cần khắc phục & Lời khuyên */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider mb-2.5 flex items-center gap-1.5 text-amber-300">
              <AlertTriangle size={14} className="text-amber-400 shrink-0" />
              <span>Cần cải thiện</span>
            </div>
            <ul className="flex flex-col gap-2">
              {(improvements.length > 0 ? improvements : [recommendation].filter(Boolean)).map((imp, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-amber-50/95">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                  <span>{imp}</span>
                </li>
              ))}
            </ul>
          </div>

          {recommendation && (
            <div className="pt-2.5 border-t border-amber-400/20 flex items-start gap-2 text-xs text-amber-100/95">
              <Lightbulb size={15} className="text-amber-300 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{recommendation}</p>
            </div>
          )}
        </div>
      </div>

      {/* ── HÀNG 3: PHIÊN HỌC AI ĐỀ XUẤT — 1 CHẠM CHẠY NGAY ── */}
      {suggestedSession && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-teal-500/15 via-purple-500/15 to-orange-500/15 border border-teal-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                Phiên học AI đề xuất
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-200 border border-orange-400/30">
                🍅 {suggestedSession.focusMinutes || 25} phút
              </span>
              {suggestedSession.todoId && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-200">
                  📌 Gắn To-Do
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm font-bold text-white truncate">
              {suggestedSession.title}
            </p>
            {suggestedSession.reason && (
              <p className="text-[11px] text-white/65 line-clamp-1">
                {suggestedSession.reason}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (hasActiveSession) {
                onClose?.();
              } else if (onStartSuggestedSession) {
                onStartSuggestedSession(suggestedSession);
              } else {
                onClose?.();
              }
            }}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#2dd4bf] hover:bg-[#5eead4] text-[#181226] text-xs font-extrabold shadow-md transition active:scale-95 shrink-0 cursor-pointer"
          >
            <Play size={13} fill="currentColor" />
            <span>
              {hasActiveSession
                ? 'Quay lại phiên đang chạy'
                : `Bắt đầu phiên ${suggestedSession.focusMinutes || 25}p ngay`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Tab Lịch sử phiên học chi tiết (có bộ lọc trạng thái + phân trang neo đáy gọn 1 khung hình) */
const HISTORY_FILTERS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
  { key: 'CANCELLED', label: 'Bỏ dở' },
];

function SessionHistoryTab({ history, page, setPage, statusFilter, onChangeStatusFilter, loading, error, onRetry }) {
  const { items = [], pagination: pg } = history || {};

  return (
    <div className="flex flex-1 min-h-0 flex-col justify-between gap-3">
      {/* Thanh lọc trạng thái + tổng số phiên */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10 text-[11px] font-bold">
          {HISTORY_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => onChangeStatusFilter(f.key)}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                statusFilter === f.key
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <span className="text-[11px] text-white/50 font-medium tabular-nums">
          Tổng: <b className="text-white">{pg?.total ?? items.length}</b> phiên
        </span>
      </div>

      {/* Danh sách phiên học */}
      <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto pr-0.5">
        {error ? (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white font-bold cursor-pointer shrink-0"
            >
              Thử lại
            </button>
          </div>
        ) : loading && items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-white/50 text-xs py-12">
            <Clock size={22} className="text-orange-400 animate-pulse" />
            <span>Đang tải lịch sử phiên học…</span>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 rounded-2xl bg-white/[0.04] border border-white/10 p-8 flex flex-col items-center justify-center text-center gap-2">
            <Clock size={22} className="text-white/30" />
            <p className="text-xs text-white/60">
              {statusFilter === 'COMPLETED'
                ? 'Chưa có phiên hoàn thành nào.'
                : statusFilter === 'CANCELLED'
                  ? 'Tuyệt vời! Bạn chưa có phiên nào bị bỏ dở.'
                  : 'Chưa có phiên học nào được lưu lại.'}
            </p>
          </div>
        ) : (
          items.map((s) => (
            <div key={s.id} className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 transition flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white font-mono" style={{ color: '#ffffff' }}>
                    {formatDuration(s.focusSeconds)}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-white/70">
                    {s.timerMode === 'stopwatch' ? '⏱️ Stopwatch' : '🍅 Pomodoro'}
                  </span>
                  {s.completedPomodoros > 0 && (
                    <span className="text-[10px] text-orange-300 font-semibold">
                      +{s.completedPomodoros} 🍅
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-white/65 truncate">
                  {s.todoTitle ? `📌 ${s.todoTitle}` : s.note ? `📝 ${s.note}` : 'Không gắn nhiệm vụ'}
                </span>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${s.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/25' : 'bg-white/10 text-white/55'}`}>
                  {s.status === 'COMPLETED' ? 'Hoàn thành' : 'Bỏ dở'}
                </span>
                <span className="text-[10px] text-white/45 tabular-nums">{formatDateTimeVN(s.startedAt)}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination neo gọn ở đáy */}
      {pg && pg.totalPages > 1 && (
        <div className="mt-auto flex items-center justify-between text-xs text-white/60 pt-2.5 border-t border-white/10">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronLeft size={13} /> Trước
          </button>
          <span className="font-semibold text-white/75 tabular-nums">Trang {pg.page} / {pg.totalPages}</span>
          <button
            type="button"
            disabled={page >= pg.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
          >
            Sau <ChevronRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Dashboard Thống kê Focus Room Toàn Diện (Lazy-load từng tab + Cache theo timeframe) */
export default function FocusStatsPanel({
  refreshKey,
  hasActiveSession = false,
  onStartSuggestedSession,
  onTodayUpdate,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [timeframe, setTimeframe] = useState('last_7_days');

  const [overview, setOverview] = useState(null);
  const [daily, setDaily] = useState([]);
  const [heatmap, setHeatmap] = useState([]);
  const [distribution, setDistribution] = useState(null);
  const [todosData, setTodosData] = useState(null);
  const [allTodoStats, setAllTodoStats] = useState(null);
  const [insights, setInsights] = useState(null);
  const [history, setHistory] = useState({ items: [], pagination: null });
  const [page, setPage] = useState(1);
  const [historyStatusFilter, setHistoryStatusFilter] = useState('ALL');

  const [overviewLoading, setOverviewLoading] = useState(true);
  const [heatmapTabLoading, setHeatmapTabLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [insightsLoading, setInsightsLoading] = useState(false);
  // Tách lỗi riêng theo từng tab để lỗi ở 1 tab không che mất các tab khác
  const [tabErrors, setTabErrors] = useState({ overview: null, heatmap: null, insights: null, history: null });
  const setTabError = useCallback((tab, msg) => {
    setTabErrors((prev) => (prev[tab] === msg ? prev : { ...prev, [tab]: msg }));
  }, []);

  // Cache theo timeframe / tab để không gọi lại API thừa khi chuyển tab
  const cacheRef = useRef({
    overview: {},
    heatmap: null,
    todos: {},
    allTodoStats: null,
    insights: {},
    history: {},
  });

  // Xóa cache khi vừa có phiên học mới kết thúc
  useEffect(() => {
    cacheRef.current = {
      overview: {},
      heatmap: null,
      todos: {},
      allTodoStats: null,
      insights: {},
      history: {},
    };
  }, [refreshKey]);

  // 1. Tab Tổng quan: chỉ gọi 3 API (overview, daily, distribution)
  const loadOverviewTab = useCallback(async (force = false) => {
    const cached = !force ? cacheRef.current.overview[timeframe] : null;
    if (cached) {
      setOverview(cached.overview);
      setDaily(cached.daily);
      setDistribution(cached.distribution);
      setTabError('overview', null);
      setOverviewLoading(false);
      return;
    }

    try {
      setOverviewLoading(true);
      setTabError('overview', null);
      const [oRes, dRes, distRes] = await Promise.all([
        FocusService.getOverview({ timeframe }),
        FocusService.getDailyStats({ timeframe }),
        FocusService.getDistribution({ timeframe }),
      ]);

      const next = {
        overview: oRes.data,
        daily: dRes.data || [],
        distribution: distRes.data,
      };
      cacheRef.current.overview[timeframe] = next;
      setOverview(next.overview);
      setDaily(next.daily);
      setDistribution(next.distribution);
      if (next.overview?.today?.focusSeconds !== undefined) {
        onTodayUpdate?.(next.overview.today.focusSeconds);
      }
    } catch (err) {
      console.error('Focus overview load error:', err);
      setTabError('overview', err?.response ? 'Không thể tải dữ liệu thống kê. Vui lòng thử lại.' : 'Mất kết nối máy chủ. Hãy kiểm tra Backend và bấm Thử lại.');
    } finally {
      setOverviewLoading(false);
    }
  }, [timeframe, onTodayUpdate, setTabError]);

  // 2. Tab Bản đồ nhiệt & Todo: heatmap + thống kê toàn bộ To-Do chỉ tải 1 lần, todos gắn phiên tải theo timeframe
  const loadHeatmapTab = useCallback(async (force = false) => {
    const hasHeatmap = !force && cacheRef.current.heatmap !== null;
    const hasTodos = !force && cacheRef.current.todos[timeframe] !== undefined;
    const hasAllTodoStats = !force && cacheRef.current.allTodoStats !== null;

    if (hasHeatmap) setHeatmap(cacheRef.current.heatmap);
    if (hasTodos) setTodosData(cacheRef.current.todos[timeframe]);
    if (hasAllTodoStats) setAllTodoStats(cacheRef.current.allTodoStats);
    if (hasHeatmap && hasTodos && hasAllTodoStats) {
      setTabError('heatmap', null);
      return;
    }

    try {
      setHeatmapTabLoading(true);
      setTabError('heatmap', null);
      const tasks = [];
      if (!hasHeatmap) {
        tasks.push(
          FocusService.getHeatmap(180).then((res) => {
            const data = res.data || [];
            cacheRef.current.heatmap = data;
            setHeatmap(data);
          })
        );
      }
      if (!hasTodos) {
        tasks.push(
          FocusService.getTodosStats({ timeframe, limit: 10 }).then((res) => {
            cacheRef.current.todos[timeframe] = res.data;
            setTodosData(res.data);
          })
        );
      }
      if (!hasAllTodoStats) {
        tasks.push(
          TodoService.getStats()
            .then((res) => {
              cacheRef.current.allTodoStats = res.data;
              setAllTodoStats(res.data);
            })
            .catch(() => {})
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      console.error('Focus heatmap/todos load error:', err);
      setTabError('heatmap', err?.response ? 'Không thể tải bản đồ nhiệt & tiến độ Todo.' : 'Mất kết nối máy chủ. Hãy bấm Thử lại.');
    } finally {
      setHeatmapTabLoading(false);
    }
  }, [timeframe, setTabError]);

  // 3. Tab Trợ lý AI: cache theo timeframe, chỉ gọi lại Gemini khi bấm Làm mới
  const loadInsights = useCallback(async (force = false) => {
    const cached = !force ? cacheRef.current.insights[timeframe] : null;
    if (cached) {
      setInsights(cached);
      setTabError('insights', null);
      return;
    }

    try {
      setInsightsLoading(true);
      setTabError('insights', null);
      const res = await FocusService.getInsights({ timeframe });
      cacheRef.current.insights[timeframe] = res.data;
      setInsights(res.data);
    } catch (err) {
      console.warn('Insights load notice:', err.message);
      setTabError('insights', err?.response ? 'Không thể tải phân tích AI lúc này.' : 'Mất kết nối máy chủ. Hãy bấm Thử lại.');
    } finally {
      setInsightsLoading(false);
    }
  }, [timeframe, setTabError]);

  // 4. Tab Lịch sử: đồng bộ theo cả timeframe & bộ lọc trạng thái (ALL | COMPLETED | CANCELLED), có tự thử lại 1 lần khi mạng chập chờn
  const loadHistoryTab = useCallback(async (force = false) => {
    const cacheKey = `${timeframe}:${historyStatusFilter}:${page}`;
    const cached = !force ? cacheRef.current.history[cacheKey] : null;
    if (cached) {
      setHistory(cached);
      setTabError('history', null);
      return;
    }

    const fetchHistory = () => {
      const params = {
        timeframe,
        page,
        limit: 8,
        ...(historyStatusFilter !== 'ALL' ? { status: historyStatusFilter } : {}),
      };
      return FocusService.getHistory(params);
    };

    try {
      setHistoryLoading(true);
      setTabError('history', null);
      let res;
      try {
        res = await fetchHistory();
      } catch (firstErr) {
        // Nếu lỗi kết nối tạm thời (vd. backend đang restart), thử lại 1 lần sau 500ms
        if (!firstErr?.response) {
          await new Promise((r) => setTimeout(r, 500));
          res = await fetchHistory();
        } else {
          throw firstErr;
        }
      }
      cacheRef.current.history[cacheKey] = res.data;
      setHistory(res.data);
    } catch (err) {
      console.error('Focus history load error:', err);
      setTabError(
        'history',
        err?.response
          ? err.response.data?.message || 'Không thể tải lịch sử phiên học.'
          : 'Mất kết nối máy chủ. Hãy kiểm tra Backend đang chạy và bấm Thử lại.'
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [timeframe, page, historyStatusFilter, setTabError]);

  const handleChangeTimeframe = (nextTf) => {
    setTimeframe(nextTf);
    setPage(1);
  };

  const handleChangeHistoryFilter = (nextStatus) => {
    setHistoryStatusFilter(nextStatus);
    setPage(1);
  };

  useEffect(() => {
    if (activeTab === 'overview') loadOverviewTab();
  }, [activeTab, loadOverviewTab, refreshKey]);

  useEffect(() => {
    if (activeTab === 'heatmap') loadHeatmapTab();
  }, [activeTab, loadHeatmapTab, refreshKey]);

  useEffect(() => {
    if (activeTab === 'insights') loadInsights(false);
  }, [activeTab, loadInsights, refreshKey]);

  useEffect(() => {
    if (activeTab === 'history') loadHistoryTab();
  }, [activeTab, loadHistoryTab, refreshKey]);

  const handleForceRefresh = () => {
    if (activeTab === 'overview') loadOverviewTab(true);
    else if (activeTab === 'heatmap') loadHeatmapTab(true);
    else if (activeTab === 'insights') loadInsights(true);
    else if (activeTab === 'history') loadHistoryTab(true);
  };

  const m = overview?.metrics;
  const comp = overview?.comparison;

  return (
    <div className="flex flex-1 min-h-full flex-col gap-3 text-white">
      {/* ── HEADER + TIMEFRAME GỘP GỌN ── */}
      <div className="flex flex-col gap-2 pb-2.5 border-b border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart2 size={17} className="text-orange-400" />
            <span className="text-sm sm:text-base font-bold tracking-wide" style={{ color: '#ffffff' }}>
              Thống kê Focus Room
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Timeframe selector pill buttons (gọn ngay cạnh header trên màn lớn) */}
            <div className="flex items-center gap-0.5 overflow-x-auto bg-white/[0.04] p-0.5 rounded-lg border border-white/10 text-[11px] font-semibold">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.key}
                  type="button"
                  onClick={() => handleChangeTimeframe(tf.key)}
                  className={`rounded-md px-2 py-1 transition-all whitespace-nowrap active:scale-95 cursor-pointer ${timeframe === tf.key ? 'bg-orange-500 text-white shadow-xs' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleForceRefresh}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Làm mới dữ liệu"
            >
              <RotateCcw size={14} />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
                title="Đóng bảng thống kê (Esc)"
              >
                <X size={17} />
              </button>
            )}
          </div>
        </div>

        {/* ── TAB BAR ── */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${isActive ? 'bg-white/15 text-white shadow-xs' : 'text-white/50 hover:text-white/80 hover:bg-white/5'}`}
              >
                <Icon size={13} className={isActive ? 'text-orange-400' : ''} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── TAB CONTENT ── */}
      {activeTab !== 'history' && tabErrors[activeTab] ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{tabErrors[activeTab]}</span>
          </div>
          <button
            type="button"
            onClick={handleForceRefresh}
            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-white font-bold cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : (
        <>
          {/* TAB 1: TỔNG QUAN (Tối ưu cân đối lấp đầy đúng 1 khung hình) */}
          {activeTab === 'overview' && (
            overviewLoading && !overview ? (
              <div className="flex-1 py-12 flex flex-col items-center justify-center gap-3 text-white/50 text-xs">
                <BarChart2 size={24} className="text-orange-400 animate-pulse" />
                <span>Đang nạp dữ liệu tổng quan…</span>
              </div>
            ) : (
              <div className="flex flex-1 min-h-0 flex-col gap-3">
                <DailyGoalCard
                  todaySeconds={overview?.today?.focusSeconds || 0}
                  todaySessions={overview?.today?.completedSessions || 0}
                />

                {/* Lưới 6 thẻ 3×2 gọn */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <StatCard
                    icon={Clock}
                    label="Tổng thời gian"
                    value={formatDuration(m?.totalFocusSeconds)}
                    sub={comp?.diffPercent != null
                      ? `${comp.diffPercent > 0 ? '+' : ''}${comp.diffPercent}% kỳ trước`
                      : 'Toàn thời gian'}
                    trend={comp?.diffPercent != null && comp?.trend !== 'neutral' ? comp.trend : undefined}
                    trendValue={comp?.diffPercent ? `${Math.abs(comp.diffPercent)}%` : undefined}
                    color="orange"
                  />

                  <StatCard
                    icon={CheckCircle2}
                    label="Phiên hoàn thành"
                    value={m?.completedSessions || 0}
                    sub={m?.cancelledSessions ? `${m.cancelledSessions} phiên bỏ dở` : '100% hoàn thành'}
                    color="emerald"
                  />

                  <StatCard
                    icon={Timer}
                    label="Pomodoro"
                    value={`${m?.pomodoros || 0} 🍅`}
                    sub={`Hôm nay: ${overview?.today?.pomodoros || 0} 🍅`}
                    color="orange"
                  />

                  <StatCard
                    icon={Flame}
                    label="Chuỗi học tập"
                    value={`${m?.currentStreak || 0} ngày`}
                    sub={`Kỷ lục ${m?.longestStreak || 0} ngày`}
                    color="amber"
                  />

                  <StatCard
                    icon={Target}
                    label="TB / Phiên"
                    value={formatDuration(m?.averageSessionSeconds)}
                    sub={`Dài nhất ${formatDuration(m?.longestSessionSeconds)}`}
                    color="purple"
                  />

                  <StatCard
                    icon={ListTodo}
                    label="Hoàn thành Todo"
                    value={`${m?.todoCompletionRate || 0}%`}
                    sub={`${m?.completedLinkedTodos || 0}/${m?.totalLinkedTodos || 0} nhiệm vụ`}
                    color="teal"
                  />
                </div>

                {/* 2 Biểu đồ đặt cạnh nhau và tự giãn đều lấp đầy chiều cao khung hình */}
                <div className="grid flex-1 min-h-[190px] grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch">
                  <div className="md:col-span-7 flex flex-col">
                    <DailyBarChart items={daily} timeframe={timeframe} />
                  </div>
                  <div className="md:col-span-5 flex flex-col">
                    <ModeDonutChart
                      modes={distribution?.modes}
                      totalSeconds={distribution?.totalFocusSeconds}
                      peakSlot={distribution?.peakSlot}
                    />
                  </div>
                </div>

                {/* Hàng đáy: Phân bổ 4 khung giờ tập trung trong ngày (Sáng / Chiều / Tối / Đêm) */}
                <TimeSlotsCard
                  timeSlots={distribution?.timeSlots}
                  peakSlot={distribution?.peakSlot}
                />
              </div>
            )
          )}

          {/* TAB 2: BẢN ĐỒ NHIỆT & TIẾN ĐỘ TODO */}
          {activeTab === 'heatmap' && (
            heatmapTabLoading && heatmap.length === 0 ? (
              <div className="flex-1 py-12 flex flex-col items-center justify-center gap-3 text-white/50 text-xs">
                <Flame size={24} className="text-orange-400 animate-pulse" />
                <span>Đang tải bản đồ nhiệt & tiến độ Todo…</span>
              </div>
            ) : (
              <div className="flex flex-1 min-h-0 flex-col gap-3">
                <ConsistencyHeatmap items={heatmap} />
                <TodosProgressPanel todosData={todosData} allTodoStats={allTodoStats} />
              </div>
            )
          )}

          {/* TAB 3: TRỢ LÝ AI */}
          {activeTab === 'insights' && (
            <AiInsightsTab
              insights={insights}
              overview={overview}
              distribution={distribution}
              hasActiveSession={hasActiveSession}
              onStartSuggestedSession={onStartSuggestedSession}
              onRefresh={() => loadInsights(true)}
              onClose={onClose}
              loading={insightsLoading}
            />
          )}

          {/* TAB 4: LỊCH SỬ PHIÊN HỌC */}
          {activeTab === 'history' && (
            <SessionHistoryTab
              history={history}
              page={page}
              setPage={setPage}
              statusFilter={historyStatusFilter}
              onChangeStatusFilter={handleChangeHistoryFilter}
              loading={historyLoading}
              error={tabErrors.history}
              onRetry={() => loadHistoryTab(true)}
            />
          )}
        </>
      )}
    </div>
  );
}
