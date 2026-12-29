import { Mic, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WorkEntryDoc } from '../lib/diaryService';
import type { TaskConfig } from '../lib/org';

interface SpeechRecognitionInstance {
  lang: string;
  onresult: ((event: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

interface TaskModalProps {
  task: TaskConfig | null;
  existingEntry: WorkEntryDoc | null;
  onClose: () => void;
  onSave: (
    taskTitle: string,
    count: number,
    hoursInput: number,
    minutesInput: number,
    items: string[]
  ) => Promise<void>;
}

export function TaskModal({ task, existingEntry, onClose, onSave }: TaskModalProps) {
  const [items, setItems] = useState<string[]>(['']);
  const [countStr, setCountStr] = useState<string>('');
  const [hoursStr, setHoursStr] = useState<string>('');
  const [minutesStr, setMinutesStr] = useState<string>('');
  const [micIndex, setMicIndex] = useState<number | null>(null);
  const [micStatus, setMicStatus] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopMic = () => {
    if (recRef.current) {
      const rec = recRef.current;
      recRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore abort errors
      }
    }
    setMicIndex(null);
  };

  useEffect(() => {
    if (!task) {
      stopMic();
      return;
    }
    setErrorMsg('');
    setMicStatus('');
    stopMic();
    if (existingEntry) {
      setItems(existingEntry.items.length > 0 ? [...existingEntry.items] : ['']);
      setCountStr(existingEntry.count > 0 ? String(existingEntry.count) : '');
      setHoursStr(existingEntry.hoursInput > 0 ? String(existingEntry.hoursInput) : '');
      setMinutesStr(existingEntry.minutesInput > 0 ? String(existingEntry.minutesInput) : '');
    } else {
      setItems(['']);
      setCountStr('');
      setHoursStr('');
      setMinutesStr('');
    }
    return () => stopMic();
  }, [task, existingEntry]);

  if (!task) return null;

  const isListMode = task.mode === 'list';

  const startVoice = (idx: number) => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const Speech = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Speech) {
      setMicStatus('यो ब्राउजरमा भ्वाइस इनपुट चल्दैन। कृपया टाइप गर्नुहोस्।');
      return;
    }
    if (micIndex === idx) {
      stopMic();
      setMicStatus('');
      return;
    }
    stopMic();

    const rec = new Speech();
    rec.lang = 'ne-NP';
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript.trim();
      setItems((prev) =>
        prev.map((val, i) => (i === idx ? (val ? `${val} ${text}` : text) : val))
      );
    };
    rec.onerror = (e) => {
      rec.onend = null;
      recRef.current = null;
      setMicIndex(null);
      setMicStatus(
        e.error === 'not-allowed'
          ? 'माइक्रोफोन प्रयोग गर्ने अनुमति दिनुहोस्।'
          : 'आवाज बुझ्न सकिएन। फेरि प्रयास गर्नुहोस्।'
      );
    };
    rec.onend = () => {
      recRef.current = null;
      setMicIndex(null);
      setMicStatus('');
    };
    try {
      rec.start();
      recRef.current = rec;
      setMicIndex(idx);
      setMicStatus('सुन्दै छु… बोल्नुहोस्।');
    } catch {
      setMicStatus('माइक्रोफोन सुरु हुन सकेन।');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const hrs = Math.max(0, Math.min(240, Math.floor(Number(hoursStr) || 0)));
    const mins = Math.max(0, Math.min(59, Math.floor(Number(minutesStr) || 0)));

    let finalItems: string[] = [];
    let finalCount = 0;

    if (isListMode) {
      finalItems = items.map((s) => s.trim().slice(0, 200)).filter(Boolean).slice(0, 50);
      if (finalItems.length === 0) {
        setErrorMsg(`कृपया कम्तीमा एक ${task.itemLabel || 'विवरण'} लेख्नुहोस्।`);
        return;
      }
      finalCount = finalItems.length;
    } else {
      finalCount = Math.max(0, Math.floor(Number(countStr) || 0));
      if (finalCount < 1) {
        setErrorMsg('कृपया कम्तीमा १ संख्या राख्नुहोस्।');
        return;
      }
    }

    setSaving(true);
    try {
      await onSave(task.title, finalCount, hrs, mins, finalItems);
      stopMic();
      onClose();
    } catch {
      setErrorMsg('सेभ गर्न समस्या आयो। कृपया पुनः प्रयास गर्नुहोस्।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopMic();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#eef2f7] border border-slate-300 shadow-2xl p-6"
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 id="task-modal-title" className="text-lg font-semibold text-slate-900">
            {task.title}
          </h2>
          <button
            type="button"
            onClick={() => {
              stopMic();
              onClose();
            }}
            aria-label="बन्द गर्नुहोस्"
            className="w-10 h-10 rounded-full bg-[#dce3ee] hover:bg-[#cdd6e5] flex items-center justify-center text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isListMode ? (
            <fieldset>
              <legend className="text-sm font-medium text-slate-700 mb-2">
                {task.itemLabel || 'कामको विवरण'}
              </legend>
              <div className="space-y-2.5">
                {items.map((val, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => startVoice(idx)}
                        aria-label="बोलेर लेख्नुहोस्"
                        className={`absolute left-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                          micIndex === idx
                            ? 'bg-red-600 text-white'
                            : 'text-[#2554c7] hover:bg-blue-100'
                        }`}
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                      <input
                        type="text"
                        maxLength={200}
                        value={val}
                        onChange={(e) => {
                          const next = e.target.value;
                          setItems((prev) => prev.map((x, i) => (i === idx ? next : x)));
                        }}
                        placeholder={task.itemLabel || 'कामको विवरण'}
                        className="w-full min-h-[46px] pl-12 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base placeholder:text-slate-400"
                      />
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          stopMic();
                          setItems((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        aria-label="हटाउनुहोस्"
                        className="w-11 h-11 shrink-0 rounded-full bg-[#dce3ee] hover:bg-[#cdd6e5] border border-slate-300 flex items-center justify-center text-slate-700 text-lg"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {micStatus && <p className="text-xs text-slate-600 mt-2">{micStatus}</p>}
              {items.length < 50 && (
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, ''])}
                  className="ml-auto mt-3 w-11 h-11 rounded-full bg-[#dce3ee] hover:bg-[#cdd6e5] border border-slate-300 text-[#2554c7] flex items-center justify-center"
                  aria-label="थप्नुहोस्"
                >
                  <Plus className="w-5 h-5" />
                </button>
              )}
            </fieldset>
          ) : (
            <div>
              <label
                htmlFor="task-count-input"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {task.countLabel || 'सम्पादित कार्य संख्या'}
              </label>
              <input
                id="task-count-input"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                required
                value={countStr}
                onChange={(e) => setCountStr(e.target.value)}
                placeholder="१"
                className="no-spin w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base tabular-nums"
              />
            </div>
          )}

          <fieldset>
            <legend className="text-sm font-medium text-slate-700 mb-1.5">लागेको समय</legend>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-600">
                घण्टा
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={1}
                  inputMode="numeric"
                  value={hoursStr}
                  onChange={(e) => setHoursStr(e.target.value)}
                  placeholder="०"
                  className="no-spin mt-1 w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base tabular-nums"
                />
              </label>
              <label className="text-xs text-slate-600">
                मिनेट
                <input
                  type="number"
                  min={0}
                  max={59}
                  step={1}
                  inputMode="numeric"
                  value={minutesStr}
                  onChange={(e) => setMinutesStr(e.target.value)}
                  placeholder="०"
                  className="no-spin mt-1 w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base tabular-nums"
                />
              </label>
            </div>
          </fieldset>

          {errorMsg && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                stopMic();
                onClose();
              }}
              className="min-h-[44px] px-5 py-2 rounded-full border border-slate-300 bg-[#dce3ee] hover:bg-[#cdd6e5] text-slate-800 text-sm font-medium"
            >
              रद्द गर्नुहोस्
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 py-2 rounded-full bg-[#2554c7] hover:bg-[#1d44a6] disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              {saving ? 'सेभ हुँदैछ…' : 'सेभ गर्नुहोस्'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
