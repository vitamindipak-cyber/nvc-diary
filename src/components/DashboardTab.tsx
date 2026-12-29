import { CircleCheckBig, Clock, FileCheck2, FileText, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  bsMonthKey,
  DAY_MS,
  formatDurationNe,
  isoFromMs,
  np,
  toBS,
  todayISO,
  todayMs,
  weekdayShort,
} from '../lib/bsDate';
import type { ComplaintLogDoc, WorkEntryDoc } from '../lib/diaryService';
import { CHART_COLORS } from '../lib/org';

interface DashboardTabProps {
  workEntries: WorkEntryDoc[];
  complaintLogs: ComplaintLogDoc[];
}

const PERIODS = [
  { days: 0, label: 'आज' },
  { days: 7, label: 'साप्ताहिक' },
  { days: 30, label: 'मासिक' },
  { days: 365, label: 'वार्षिक' },
];

export function DashboardTab({ workEntries, complaintLogs }: DashboardTabProps) {
  const [days, setDays] = useState<number>(0);
  const [detailType, setDetailType] = useState<'count' | 'time' | null>(null);

  const now = todayMs();
  const todayStr = todayISO();

  const yearInfo = useMemo(() => {
    const keys: string[] = [];
    let start = now;
    for (let ms = now; ms > now - 400 * DAY_MS; ms -= DAY_MS) {
      const k = bsMonthKey(ms);
      if (!keys.includes(k)) {
        if (keys.length === 12) break;
        keys.push(k);
      }
      start = ms;
    }
    return { keys: keys.reverse(), start };
  }, [now]);

  const from = days === 365 ? yearInfo.start : now - Math.max(0, days - 1) * DAY_MS;

  const { taskRows, totalCount, totalMinutes, workByDay } = useMemo(() => {
    const taskMap = new Map<string, { count: number; minutes: number }>();
    const dayMap = new Map<string, number>();

    for (const entry of workEntries) {
      dayMap.set(entry.day, (dayMap.get(entry.day) || 0) + entry.minutes);
      const entryMs = Date.parse(entry.day);
      if (entryMs < from || entryMs > now) continue;
      const prev = taskMap.get(entry.task) || { count: 0, minutes: 0 };
      prev.count += entry.count;
      prev.minutes += entry.minutes;
      taskMap.set(entry.task, prev);
    }

    const rows = Array.from(taskMap.entries())
      .filter(([, v]) => v.count > 0 || v.minutes > 0)
      .sort((a, b) => b[1].minutes - a[1].minutes);

    return {
      taskRows: rows,
      totalCount: rows.reduce((n, [, v]) => n + v.count, 0),
      totalMinutes: rows.reduce((n, [, v]) => n + v.minutes, 0),
      workByDay: dayMap,
    };
  }, [workEntries, from, now]);

  const complaintSummary = useMemo(() => {
    const sum = (type: 'added' | 'resolved', minMs: number) =>
      complaintLogs.reduce((acc, e) => acc + (e.type === type && e.dayMs >= minMs ? e.count : 0), 0);
    const total = sum('added', 0);
    const done = sum('resolved', 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return {
      periodAdded: sum('added', from),
      periodDone: sum('resolved', from),
      total,
      done,
      active: Math.max(0, total - done),
      pct,
    };
  }, [complaintLogs, from]);

  const trendPoints = useMemo(() => {
    if (days === 365) {
      const sums = new Map<string, number>(yearInfo.keys.map((k) => [k, 0]));
      for (let ms = yearInfo.start; ms <= now; ms += DAY_MS) {
        const k = bsMonthKey(ms);
        const mins = workByDay.get(isoFromMs(ms)) || 0;
        sums.set(k, (sums.get(k) || 0) + mins);
      }
      return yearInfo.keys.map((k) => ({
        label: k.split(' ')[0].replace(',', '').slice(0, 3),
        title: k,
        minutes: sums.get(k) || 0,
      }));
    }

    const n = days === 30 ? 30 : 7;
    return Array.from({ length: n }, (_, i) => {
      const ms = now - (n - 1 - i) * DAY_MS;
      const bs = toBS(ms);
      const label =
        n === 7
          ? weekdayShort(ms)
          : (n - 1 - i) % 5 === 0
            ? bs.split(' ')[1]?.replace(',', '') || ''
            : '';
      return {
        label,
        title: bs,
        minutes: workByDay.get(isoFromMs(ms)) || 0,
      };
    });
  }, [days, yearInfo, now, workByDay]);

  const maxTrend = Math.max(1, ...trendPoints.map((p) => p.minutes));
  const maxTaskMin = Math.max(1, ...taskRows.map(([, v]) => v.minutes));
  const periodLabel = PERIODS.find((p) => p.days === days)?.label || '';

  const detailSorted = useMemo(() => {
    if (!detailType) return [];
    const key = detailType === 'count' ? 'count' : 'minutes';
    return [...taskRows].filter(([, v]) => v[key] > 0).sort((a, b) => b[1][key] - a[1][key]);
  }, [detailType, taskRows]);

  const detailSum = useMemo(() => {
    if (!detailType) return 0;
    const key = detailType === 'count' ? 'count' : 'minutes';
    return detailSorted.reduce((n, [, v]) => n + v[key], 0);
  }, [detailType, detailSorted]);

  const detailMax = useMemo(() => {
    if (!detailType) return 1;
    const key = detailType === 'count' ? 'count' : 'minutes';
    return Math.max(1, ...detailSorted.map(([, v]) => v[key]));
  }, [detailType, detailSorted]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="grid grid-cols-4 gap-2 sm:w-auto">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              onClick={() => setDays(p.days)}
              aria-pressed={days === p.days}
              className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                days === p.days
                  ? 'bg-[#2554c7] text-white border border-[#2554c7] shadow-sm'
                  : 'nvc-card-interactive text-slate-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-600 text-center sm:text-right tabular-nums">
          {toBS(Date.parse(todayStr))}
        </p>
      </div>

      {/* 4 KPI Cards — visibly darker than light background */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setDetailType('count')}
          className="rounded-2xl p-4 sm:p-5 text-center bg-[#d7d1ec] hover:bg-[#cbc3e6] border border-[#b9afe0] shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition-all"
        >
          <span className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#5f43b8]/15 text-[#4c329c]">
            <FileCheck2 className="w-5 h-5" />
          </span>
          <b className="block text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {np(totalCount)}
          </b>
          <span className="block text-xs sm:text-sm font-medium text-slate-700 mt-0.5">
            सम्पादित कार्य
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDetailType('time')}
          className="rounded-2xl p-4 sm:p-5 text-center bg-[#cce2e8] hover:bg-[#bed8e0] border border-[#a5c6d1] shadow-[0_2px_8px_rgba(15,23,42,0.06)] transition-all"
        >
          <span className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#107087]/15 text-[#0c596b]">
            <Clock className="w-5 h-5" />
          </span>
          <b className="block text-xl sm:text-2xl font-bold text-slate-900 tabular-nums leading-tight py-0.5">
            {formatDurationNe(totalMinutes)}
          </b>
          <span className="block text-xs sm:text-sm font-medium text-slate-700 mt-0.5">
            लागेको समय
          </span>
        </button>

        <div className="rounded-2xl p-4 sm:p-5 text-center bg-[#cddaf2] border border-[#acc0e4] shadow-[0_2px_8px_rgba(15,23,42,0.06)]">
          <span className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#2554c7]/15 text-[#1f47ad]">
            <FileText className="w-5 h-5" />
          </span>
          <b className="block text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {np(complaintSummary.periodAdded)}
          </b>
          <span className="block text-xs sm:text-sm font-medium text-slate-700 mt-0.5">
            थप उजुरी
          </span>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 text-center bg-[#cde6dc] border border-[#a5cdb9] shadow-[0_2px_8px_rgba(15,23,42,0.06)]">
          <span className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#0b8a5b]/15 text-[#086e48]">
            <CircleCheckBig className="w-5 h-5" />
          </span>
          <b className="block text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {np(complaintSummary.periodDone)}
          </b>
          <span className="block text-xs sm:text-sm font-medium text-slate-700 mt-0.5">
            फर्छ्यौट उजुरी
          </span>
        </div>
      </div>

      {/* Charts Row: Balanced 2-col on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Donut Card */}
        <div className="lg:col-span-5 nvc-card-surface rounded-2xl p-5 flex flex-col justify-between">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            उजुरी स्थिति (सुरुदेखि)
          </h3>
          <div className="flex items-center gap-6 my-auto">
            <div
              className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 rounded-full grid place-items-center"
              style={{
                background:
                  complaintSummary.total > 0
                    ? `conic-gradient(#0b8a5b ${complaintSummary.pct}%, #d97706 0)`
                    : '#c5cedb',
              }}
            >
              <b className="w-20 h-20 sm:w-[92px] sm:h-[92px] rounded-full bg-[#eef2f7] text-slate-900 text-lg font-bold grid place-items-center tabular-nums">
                {np(complaintSummary.pct)}%
              </b>
            </div>
            <div className="space-y-2.5 text-sm text-slate-800">
              <div className="flex items-center justify-between gap-5">
                <span className="text-slate-700">कुल उजुरी</span>
                <strong className="tabular-nums text-slate-900">
                  {np(complaintSummary.total)}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-5">
                <span className="text-amber-800 font-medium">चालु उजुरी</span>
                <strong className="tabular-nums text-slate-900">
                  {np(complaintSummary.active)}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-5">
                <span className="text-emerald-800 font-medium">फर्छ्यौट</span>
                <strong className="tabular-nums text-slate-900">
                  {np(complaintSummary.done)}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Trend Bar Chart Card */}
        <div className="lg:col-span-7 nvc-card-surface rounded-2xl p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            {days === 365
              ? 'पछिल्लो १२ महिनाको कार्य समय'
              : `पछिल्लो ${days === 30 ? '३०' : '७'} दिनको कार्य समय`}
          </h3>
          <div className={`flex items-end h-36 sm:h-40 ${days === 30 ? 'gap-0.5' : 'gap-1.5 sm:gap-2'}`}>
            {trendPoints.map((pt) => {
              const barHeight = Math.round((pt.minutes / maxTrend) * 100);
              return (
                <div
                  key={pt.title}
                  title={`${pt.title}: ${formatDurationNe(pt.minutes)}`}
                  className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1"
                >
                  {pt.minutes > 0 && days !== 30 && (
                    <span className="text-[10px] text-slate-700 font-medium tabular-nums truncate max-w-full">
                      {np((pt.minutes / 60).toFixed(1))}
                      {days === 365 ? '' : ' घ.'}
                    </span>
                  )}
                  <div
                    className="w-full max-w-[32px] rounded-t-md bg-gradient-to-b from-[#5f43b8] to-[#2554c7]"
                    style={{ height: pt.minutes > 0 ? `${Math.max(6, barHeight)}%` : '3px', opacity: pt.minutes > 0 ? 1 : 0.25 }}
                  />
                  <span className="text-[10px] sm:text-xs text-slate-700 h-4 leading-4 truncate max-w-full">
                    {pt.label || '\u00a0'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Task-wise Breakdown Panel */}
      <div className="nvc-card-surface rounded-2xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-4">कार्य अनुसार रिपोर्ट</h3>
        {taskRows.length === 0 ? (
          <p className="text-sm text-slate-600">यस अवधिमा कुनै कार्य सेभ गरिएको छैन।</p>
        ) : (
          <div className="space-y-3.5">
            {taskRows.map(([name, t], i) => (
              <div key={name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-900 truncate">{name}</span>
                  <span className="text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                    {np(t.count)} कार्य · {formatDurationNe(t.minutes)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#c6d0df] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(3, (t.minutes / maxTaskMin) * 100)}%`,
                      backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* KPI Drilldown Modal */}
      {detailType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailType(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-3xl bg-[#eef2f7] border border-slate-300 shadow-2xl p-6"
          >
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-lg font-semibold text-slate-900">
                {detailType === 'count' ? 'सम्पादित कार्य' : 'लागेको समय'} ({periodLabel})
              </h2>
              <button
                type="button"
                onClick={() => setDetailType(null)}
                aria-label="बन्द गर्नुहोस्"
                className="w-9 h-9 rounded-full bg-[#dce3ee] hover:bg-[#cdd6e5] flex items-center justify-center text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm font-medium text-slate-700 mb-5 tabular-nums">
              {detailType === 'count'
                ? `जम्मा संख्या: ${np(detailSum)}`
                : `जम्मा समय: ${formatDurationNe(detailSum)}`}
            </p>
            {detailSorted.length === 0 ? (
              <p className="text-sm text-slate-600">यस अवधिमा कुनै कार्य सेभ गरिएको छैन।</p>
            ) : (
              <div className="space-y-3.5">
                {detailSorted.map(([name, t], i) => {
                  const val = detailType === 'count' ? t.count : t.minutes;
                  const pct = detailSum > 0 ? Math.round((val / detailSum) * 100) : 0;
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-medium text-slate-900 truncate">{name}</span>
                        <span className="text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                          {detailType === 'count' ? np(val) : formatDurationNe(val)} ({np(pct)}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#c6d0df] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(4, (val / detailMax) * 100)}%`,
                            backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end mt-6">
              <button
                type="button"
                onClick={() => setDetailType(null)}
                className="min-h-[42px] px-5 py-2 rounded-full bg-[#2554c7] hover:bg-[#1d44a6] text-white text-sm font-medium"
              >
                बन्द गर्नुहोस्
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
