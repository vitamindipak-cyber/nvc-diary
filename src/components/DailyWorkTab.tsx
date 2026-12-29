import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { formatDurationNe, np, toBS, todayISO, todayMs } from '../lib/bsDate';
import type { WorkEntryDoc } from '../lib/diaryService';
import { DAILY_TASKS, INQUIRY_SUBTASKS, type TaskConfig } from '../lib/org';
import { TaskIcon } from './TaskIcons';
import { TaskModal } from './TaskModal';

interface DailyWorkTabProps {
  todayEntries: WorkEntryDoc[];
  onSaveWork: (
    taskTitle: string,
    count: number,
    hoursInput: number,
    minutesInput: number,
    items: string[]
  ) => Promise<void>;
}

export function DailyWorkTab({ todayEntries, onSaveWork }: DailyWorkTabProps) {
  const [inInquiry, setInInquiry] = useState(false);
  const [activeTask, setActiveTask] = useState<TaskConfig | null>(null);
  const [toast, setToast] = useState<string>('');

  const today = todayISO();
  const entryMap = new Map<string, WorkEntryDoc>();
  todayEntries.forEach((e) => {
    if (e.day === today) entryMap.set(e.task, e);
  });

  const handleCardClick = (task: TaskConfig) => {
    if (task.mode === 'submenu') {
      setInInquiry(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveTask(task);
  };

  const handleSave = async (
    taskTitle: string,
    count: number,
    hoursInput: number,
    minutesInput: number,
    items: string[]
  ) => {
    await onSaveWork(taskTitle, count, hoursInput, minutesInput, items);
    setToast(`“${taskTitle}” Firebase मा सेभ भयो।`);
    setTimeout(() => setToast(''), 3000);
  };

  const renderCard = (task: TaskConfig) => {
    const saved =
      task.mode === 'submenu'
        ? INQUIRY_SUBTASKS.reduce(
            (acc, sub) => {
              const e = entryMap.get(sub.title);
              if (e) {
                acc.count += e.count;
                acc.minutes += e.minutes;
              }
              return acc;
            },
            { count: 0, minutes: 0 }
          )
        : entryMap.get(task.title);

    const hasSaved = Boolean(saved && (saved.count > 0 || saved.minutes > 0));

    return (
      <button
        key={task.id}
        type="button"
        onClick={() => handleCardClick(task)}
        className="nvc-card-interactive group flex items-center gap-3.5 min-h-[82px] sm:min-h-[96px] p-4 sm:p-5 rounded-2xl text-left w-full"
      >
        <span
          className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-xl flex items-center justify-center border border-black/10"
          style={{ backgroundColor: `${task.color}20` }}
        >
          <TaskIcon taskId={task.id} color={task.color} className="w-5 h-5 sm:w-6 sm:h-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] sm:text-base font-semibold text-slate-900 leading-snug">
            {task.title}
          </span>
          {hasSaved && saved ? (
            <span className="block text-xs text-slate-700 mt-1 tabular-nums">
              {np(saved.count)} कार्य · {formatDurationNe(saved.minutes)}
            </span>
          ) : (
            <span className="block text-xs text-slate-600 mt-1">
              {task.mode === 'submenu' ? 'विवरण खोल्नुहोस्' : 'प्रविष्टि गर्नुहोस्'}
            </span>
          )}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        {inInquiry ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setInInquiry(false)}
              aria-label="पछाडि जानुहोस्"
              className="nvc-card-interactive w-11 h-11 rounded-full flex items-center justify-center text-slate-800"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900">उजुरी छानबिन</h2>
          </div>
        ) : (
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900">दैनिक कार्य</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
              {toBS(todayMs())}
            </p>
          </div>
        )}

        {toast && (
          <p
            role="status"
            className="text-xs sm:text-sm font-medium text-emerald-900 bg-[#cde6dc] border border-[#9fcab8] rounded-full px-3.5 py-1.5"
          >
            {toast}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {(inInquiry ? INQUIRY_SUBTASKS : DAILY_TASKS).map(renderCard)}
      </div>

      <TaskModal
        task={activeTask}
        existingEntry={activeTask ? entryMap.get(activeTask.title) ?? null : null}
        onClose={() => setActiveTask(null)}
        onSave={handleSave}
      />
    </div>
  );
}
