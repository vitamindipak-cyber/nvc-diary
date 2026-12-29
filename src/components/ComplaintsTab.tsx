import { ChevronDown, ChevronUp, CircleCheckBig, Clock, FileText } from 'lucide-react';
import { useState } from 'react';
import { DAY_MS, np, toBS, todayMs } from '../lib/bsDate';
import type { ComplaintLogDoc } from '../lib/diaryService';

interface ComplaintsTabProps {
  logs: ComplaintLogDoc[];
  readOnly: boolean;
  onAddLog: (type: 'added' | 'resolved', count: number) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
}

const PERIODS = [
  { days: 0, label: 'दैनिक', word: 'आज' },
  { days: 7, label: 'साप्ताहिक', word: 'यो हप्ता' },
  { days: 30, label: 'मासिक', word: 'यो महिना' },
  { days: 365, label: 'वार्षिक', word: 'यो वर्ष' },
];

export function ComplaintsTab({ logs, readOnly, onAddLog, onDeleteLog }: ComplaintsTabProps) {
  const [periodIdx, setPeriodIdx] = useState(0);
  const [addedVal, setAddedVal] = useState('');
  const [resolvedVal, setResolvedVal] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const current = PERIODS[periodIdx];
  const now = todayMs();
  const from = current.days ? now - Math.max(0, current.days - 1) * DAY_MS : now;

  const sum = (type: 'added' | 'resolved', minMs: number) =>
    logs.reduce((acc, e) => acc + (e.type === type && e.dayMs >= minMs ? e.count : 0), 0);

  const totalAdded = sum('added', 0);
  const totalDone = sum('resolved', 0);
  const remaining = Math.max(0, totalAdded - totalDone);

  const periodAdded = sum('added', from);
  const periodDone = sum('resolved', from);

  const parseIntVal = (raw: string) => Math.max(0, Math.floor(Number(raw) || 0));

  const stepField = (type: 'added' | 'resolved', delta: number) => {
    if (type === 'added') {
      const next = Math.max(0, parseIntVal(addedVal) + delta);
      setAddedVal(next > 0 ? String(next) : '');
    } else {
      const next = Math.max(0, parseIntVal(resolvedVal) + delta);
      setResolvedVal(next > 0 ? String(next) : '');
    }
  };

  const handleSubmit = async (type: 'added' | 'resolved') => {
    setStatusMsg('');
    const n = parseIntVal(type === 'added' ? addedVal : resolvedVal);
    if (!n) {
      setStatusMsg('कृपया संख्या राख्नुहोस्।');
      return;
    }
    if (type === 'resolved' && n > remaining) {
      setStatusMsg('फर्छ्यौट संख्या बाँकी उजुरीभन्दा बढी हुन सक्दैन।');
      return;
    }

    setBusy(true);
    try {
      await onAddLog(type, n);
      if (type === 'added') setAddedVal('');
      else setResolvedVal('');
      setStatusMsg('Firebase मा सेभ भयो।');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch {
      setStatusMsg('सेभ गर्न समस्या आयो। पुनः प्रयास गर्नुहोस्।');
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (logs.length === 0) return;
    const last = logs[logs.length - 1];
    if (last.type === 'added' && totalAdded - last.count < totalDone) {
      setStatusMsg('पछिल्लो थप उजुरी हटाउँदा बाँकी संख्या ऋणात्मक हुन्छ।');
      return;
    }
    setBusy(true);
    setStatusMsg('');
    try {
      await onDeleteLog(last.id);
      setStatusMsg('पछिल्लो इन्ट्री हटाइयो।');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch {
      setStatusMsg('हटाउन समस्या आयो।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="grid grid-cols-4 gap-2 sm:w-auto">
          {PERIODS.map((p, idx) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPeriodIdx(idx)}
              aria-pressed={idx === periodIdx}
              className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                idx === periodIdx
                  ? 'bg-[#2554c7] text-white border border-[#2554c7] shadow-sm'
                  : 'nvc-card-interactive text-slate-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <p className="text-sm font-medium text-slate-700 text-center sm:text-right tabular-nums">
          {current.days ? `${toBS(from)} देखि ${toBS(now)} सम्म` : toBS(now)}
        </p>
      </div>

      {/* Stat Cards with darker tinted backgrounds distinct from page canvas */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl p-4 sm:p-5 text-center bg-[#cddaf2] border border-[#acc0e4] shadow-[0_2px_8px_rgba(15,23,42,0.06)]">
          <div className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#2554c7]/15 text-[#1f47ad]">
            <FileText className="w-5 h-5" />
          </div>
          <span className="block text-xs sm:text-sm font-medium text-slate-700">कुल उजुरी</span>
          <b className="block text-2xl sm:text-3xl font-bold text-slate-900 mt-1 tabular-nums">
            {np(totalAdded)}
          </b>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 text-center bg-[#edd9c8] border border-[#d8bc9f] shadow-[0_2px_8px_rgba(15,23,42,0.06)]">
          <div className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#cc6c00]/15 text-[#a85500]">
            <Clock className="w-5 h-5" />
          </div>
          <span className="block text-xs sm:text-sm font-medium text-slate-700">चालु उजुरी</span>
          <b className="block text-2xl sm:text-3xl font-bold text-slate-900 mt-1 tabular-nums">
            {np(remaining)}
          </b>
        </div>

        <div className="rounded-2xl p-4 sm:p-5 text-center bg-[#cde6dc] border border-[#a5cdb9] shadow-[0_2px_8px_rgba(15,23,42,0.06)]">
          <div className="w-10 h-10 rounded-full mx-auto mb-2 flex items-center justify-center bg-[#0b8a5b]/15 text-[#086e48]">
            <CircleCheckBig className="w-5 h-5" />
          </div>
          <span className="block text-xs sm:text-sm font-medium text-slate-700">फर्छ्यौट भएका</span>
          <b className="block text-2xl sm:text-3xl font-bold text-slate-900 mt-1 tabular-nums">
            {np(totalDone)}
          </b>
        </div>
      </div>

      {!readOnly && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Added Complaints Entry Card */}
          <div className="nvc-card-surface rounded-2xl p-5 space-y-2.5">
            <label htmlFor="added-input" className="block text-sm font-semibold text-slate-900">
              {current.word} थप उजुरी
            </label>
            <div className="flex items-center gap-2">
              <input
                id="added-input"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={addedVal}
                onChange={(e) => setAddedVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmit('added');
                }}
                placeholder="०"
                className="no-spin flex-1 min-w-0 min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-lg tabular-nums"
              />
              <button
                type="button"
                onClick={() => stepField('added', 1)}
                aria-label="बढाउनुहोस्"
                className="w-11 h-11 shrink-0 rounded-xl bg-[#cbd5e4] hover:bg-[#bbc7d9] border border-[#b0bdd0] flex items-center justify-center text-slate-800"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => stepField('added', -1)}
                aria-label="घटाउनुहोस्"
                className="w-11 h-11 shrink-0 rounded-xl bg-[#cbd5e4] hover:bg-[#bbc7d9] border border-[#b0bdd0] flex items-center justify-center text-slate-800"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmit('added')}
                className="min-h-[46px] px-4 rounded-xl bg-[#2554c7] hover:bg-[#1d44a6] disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap shrink-0"
              >
                थप्नुहोस्
              </button>
            </div>
            <p className="text-xs text-slate-700 tabular-nums">
              {current.word} जम्मा थप: {np(periodAdded)}
            </p>
          </div>

          {/* Resolved Complaints Entry Card */}
          <div className="nvc-card-surface rounded-2xl p-5 space-y-2.5">
            <label htmlFor="resolved-input" className="block text-sm font-semibold text-slate-900">
              {current.word} फर्छ्यौट उजुरी
            </label>
            <div className="flex items-center gap-2">
              <input
                id="resolved-input"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={resolvedVal}
                onChange={(e) => setResolvedVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmit('resolved');
                }}
                placeholder="०"
                className="no-spin flex-1 min-w-0 min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-lg tabular-nums"
              />
              <button
                type="button"
                onClick={() => stepField('resolved', 1)}
                aria-label="बढाउनुहोस्"
                className="w-11 h-11 shrink-0 rounded-xl bg-[#cbd5e4] hover:bg-[#bbc7d9] border border-[#b0bdd0] flex items-center justify-center text-slate-800"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => stepField('resolved', -1)}
                aria-label="घटाउनुहोस्"
                className="w-11 h-11 shrink-0 rounded-xl bg-[#cbd5e4] hover:bg-[#bbc7d9] border border-[#b0bdd0] flex items-center justify-center text-slate-800"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmit('resolved')}
                className="min-h-[46px] px-4 rounded-xl bg-[#0b8a5b] hover:bg-[#08704a] disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap shrink-0"
              >
                थप्नुहोस्
              </button>
            </div>
            <p className="text-xs text-slate-700 tabular-nums">
              {current.word} जम्मा फर्छ्यौट: {np(periodDone)}
            </p>
          </div>
        </div>
      )}

      {statusMsg && (
        <p role="status" className="text-sm text-center font-medium text-slate-800">
          {statusMsg}
        </p>
      )}

      <div className="nvc-card-surface rounded-2xl p-5 text-center">
        <span className="block text-sm font-medium text-slate-700">बाँकी उजुरी</span>
        <b className="block text-3xl sm:text-4xl font-bold text-slate-900 mt-1 tabular-nums">
          {np(remaining)}
        </b>
        {!readOnly && logs.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={handleUndo}
            className="mt-3 text-sm font-medium text-[#2554c7] hover:underline disabled:opacity-50"
          >
            पछिल्लो इन्ट्री हटाउनुहोस्
          </button>
        )}
      </div>
    </div>
  );
}
