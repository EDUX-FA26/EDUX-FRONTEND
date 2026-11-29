import React, { useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { makeRevenuePlot, WIDTH, HEIGHT, LEFT, RIGHT, TOP, BOTTOM } from "./revenueChartData";

function compactCurrency(value, lang) {
  return `${new Intl.NumberFormat(lang === "en" ? "en-US" : "vi-VN", {
    notation: "compact", maximumFractionDigits: 1,
  }).format(value)} ₫`;
}

export default function RevenueChart({ months, lang, labels, loading }) {
  const [mode, setMode] = useState("column");
  const [selectedIndex, setSelectedIndex] = useState(months.length - 1);
  const locale = lang === "en" ? "en-US" : "vi-VN";
  const effectiveIndex = selectedIndex >= 0 && selectedIndex < months.length ? selectedIndex : months.length - 1;
  const selected = months[effectiveIndex];
  const money = (value) => new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);

  const plot = useMemo(() => makeRevenuePlot(months), [months]);

  const hasData = months.some((month) => month.transaction_count > 0 || month.revenue !== 0);
  const activate = (event, index) => {
    if (event.type !== "keydown" || event.key === "Enter" || event.key === " ") {
      if (event.type === "keydown") event.preventDefault();
      setSelectedIndex(index);
    }
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#8c7166]">{labels.selectedMonth}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-sm font-bold text-[#1f1b17]">{selected ? `${selected.label} ${selected.year}` : "—"}</span>
            <span className="text-lg font-black text-[#e45c15]">{money(selected?.revenue || 0)}</span>
            <span className="text-xs text-[#6b7280]">{selected?.transaction_count || 0} {labels.transactions}</span>
            {selected?.detail && <span className="basis-full break-words text-xs text-[#6b7280]">{selected.detail}</span>}
          </div>
        </div>
        <div className="flex max-w-full flex-wrap gap-1 rounded-xl border border-[#f5ebe1] bg-[#fff8f5] p-1" role="group" aria-label={labels.chartType}>
          <button type="button" aria-pressed={mode === "column"} onClick={() => setMode("column")} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c2410c] ${mode === "column" ? "bg-[#f27024] text-white" : "text-[#545f73] hover:bg-orange-100"}`}><BarChart3 className="h-4 w-4" aria-hidden="true" />{labels.tabColumns}</button>
          <button type="button" aria-pressed={mode === "area"} onClick={() => setMode("area")} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c2410c] ${mode === "area" ? "bg-[#f27024] text-white" : "text-[#545f73] hover:bg-orange-100"}`}><TrendingUp className="h-4 w-4" aria-hidden="true" />{labels.tabWave}</button>
        </div>
      </div>
      <div className="mt-4 rounded-2xl border border-[#f5ebe1] bg-gradient-to-b from-[#fffaf7] to-white p-2 sm:p-4">
        {loading ? <p className="py-20 text-center text-sm text-slate-500">{labels.loading}</p> : (
          <div className="overflow-x-auto" tabIndex={0} aria-label={labels.scrollChart}>
            <svg className="block h-[255px] w-full min-w-[760px] sm:h-[290px]" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={labels.chartDescription}>
              <defs>
                <linearGradient id="revenue-chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f97316" stopOpacity="0.25" /><stop offset="100%" stopColor="#f97316" stopOpacity="0.02" /></linearGradient>
              </defs>
              {plot.ticks.map((tick, index) => <g key={index}>
                <line x1={LEFT} x2={WIDTH - RIGHT} y1={tick.y} y2={tick.y} stroke={Math.abs(tick.value) < 0.00001 ? "#cbd5e1" : "#eaded6"} strokeDasharray={Math.abs(tick.value) < 0.00001 ? undefined : "4 5"} />
                <text x={LEFT - 12} y={tick.y + 4} textAnchor="end" fill="#786b65" fontSize="11">{compactCurrency(tick.value, lang)}</text>
              </g>)}
              {plot.points[effectiveIndex] && <line x1={plot.points[effectiveIndex].x} x2={plot.points[effectiveIndex].x} y1={TOP} y2={BOTTOM} stroke="#fed7aa" strokeDasharray="3 5" />}
              {mode === "area" && <><path d={plot.area} fill="url(#revenue-chart-fill)" /><path d={plot.line} fill="none" stroke="#ea580c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" /></>}
              {plot.points.map((point, index) => {
                const active = index === effectiveIndex;
                const height = Math.abs(plot.baseline - point.y);
                return <g key={point.key} role="button" tabIndex={0} aria-label={`${point.label} ${point.year}: ${money(point.value)}, ${point.transaction_count} ${labels.transactions}${point.detail ? `, ${point.detail}` : ""}`} onPointerEnter={() => setSelectedIndex(index)} onFocus={() => setSelectedIndex(index)} onClick={(event) => activate(event, index)} onKeyDown={(event) => activate(event, index)} style={{ cursor: "pointer" }}>
                  <rect x={point.x - 29} y={TOP} width="58" height={BOTTOM - TOP} fill="transparent" />
                  {mode === "column" && height > 0 && <rect x={point.x - 17} y={Math.min(point.y, plot.baseline)} width="34" height={height} rx="6" fill={active ? "#ea580c" : "#fb923c"} />}
                  <circle cx={point.x} cy={point.y} r={active ? 6 : 4} fill="white" stroke={active ? "#c2410c" : "#f97316"} strokeWidth="2.5" />
                  <text x={point.x} y="232" textAnchor="middle" fill={active ? "#c2410c" : "#475569"} fontSize="11" fontWeight={active ? "700" : "600"}>{point.label}</text>
                  <text x={point.x} y="249" textAnchor="middle" fill="#94a3b8" fontSize="10">{point.year}</text>
                </g>;
              })}
            </svg>
          </div>
        )}
        {!loading && !hasData && <p className="pb-2 text-center text-xs text-slate-500">{labels.noRevenue}</p>}
      </div>
      <p className="mt-2 text-xs text-[#786b65]">{labels.chartHint}</p>
    </div>
  );
}
