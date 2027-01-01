/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckSquare, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { RoadmapOutputModel } from './types';

interface ChecklistTask {
  id: string;
  text: string;
  subject: 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'General';
  completed: boolean;
  createdAt: number;
}

interface StoredChecklistData {
  dateKey: string;
  tasks: ChecklistTask[];
  streak: number;
  lastCompletedDateKey: string;
}

interface DailyChecklistPanelProps {
  storageScope: string; // e.g. user.uid or 'guest'
  activeRoadmapModel?: RoadmapOutputModel | null;
}

type FilterMode = 'all' | 'pending' | 'done';

const SUBJECT_OPTIONS: ChecklistTask['subject'][] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'General',
];

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function buildStarterTasks(model?: RoadmapOutputModel | null): ChecklistTask[] {
  const now = Date.now();
  if (model && model.week1Days && model.week1Days.length > 0) {
    const studyDay = model.week1Days.find((d) => !d.isRest && !d.isBoardPause);
    if (studyDay) {
      const subjectLabelMap: Record<string, ChecklistTask['subject']> = {
        physics: 'Physics',
        chemistry: 'Chemistry',
        maths: 'Mathematics',
        biology: 'Biology',
      };
      const items: ChecklistTask[] = [];
      studyDay.subjectsInvolved.slice(0, 3).forEach((sub, idx) => {
        const label = subjectLabelMap[sub] || 'General';
        items.push({
          id: `seed-${now}-${idx}`,
          text: `${label} focused study block (${studyDay.hoursLabel})`,
          subject: label,
          completed: false,
          createdAt: now + idx,
        });
      });
      if (studyDay.doneWhenText) {
        items.push({
          id: `seed-${now}-goal`,
          text: studyDay.doneWhenText.slice(0, 120),
          subject: 'General',
          completed: false,
          createdAt: now + 10,
        });
      }
      if (items.length > 0) return items;
    }
  }

  return [
    {
      id: `default-${now}-1`,
      text: 'Revise one core Physics chapter and solve 15 PYQs',
      subject: 'Physics',
      completed: false,
      createdAt: now + 1,
    },
    {
      id: `default-${now}-2`,
      text: 'Complete Chemistry NCERT notes & reaction recall',
      subject: 'Chemistry',
      completed: false,
      createdAt: now + 2,
    },
    {
      id: `default-${now}-3`,
      text: 'Practice Mathematics problem set (timed 45 min)',
      subject: 'Mathematics',
      completed: false,
      createdAt: now + 3,
    },
    {
      id: `default-${now}-4`,
      text: 'Quick Biology active recall & error log review',
      subject: 'Biology',
      completed: false,
      createdAt: now + 4,
    },
  ];
}

function loadChecklist(storageKey: string, model?: RoadmapOutputModel | null): StoredChecklistData {
  const todayKey = getTodayKey();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredChecklistData>;
      if (parsed.dateKey === todayKey && Array.isArray(parsed.tasks)) {
        return {
          dateKey: todayKey,
          tasks: parsed.tasks,
          streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
          lastCompletedDateKey:
            typeof parsed.lastCompletedDateKey === 'string' ? parsed.lastCompletedDateKey : '',
        };
      }
      // Preserve streak if yesterday was completed
      const prevStreak =
        typeof parsed.streak === 'number' &&
        parsed.lastCompletedDateKey === getYesterdayKey()
          ? parsed.streak
          : 0;
      return {
        dateKey: todayKey,
        tasks: buildStarterTasks(model),
        streak: prevStreak,
        lastCompletedDateKey:
          typeof parsed.lastCompletedDateKey === 'string' ? parsed.lastCompletedDateKey : '',
      };
    }
  } catch {
    // Ignore storage read issues
  }
  return {
    dateKey: todayKey,
    tasks: buildStarterTasks(model),
    streak: 0,
    lastCompletedDateKey: '',
  };
}

export const DailyChecklistPanel: React.FC<DailyChecklistPanelProps> = ({
  storageScope,
  activeRoadmapModel,
}) => {
  const storageKey = `iatx_roadmap_daily_checklist_v1_${storageScope}`;

  const [state, setState] = useState<StoredChecklistData>(() =>
    loadChecklist(storageKey, activeRoadmapModel)
  );
  const [newText, setNewText] = useState('');
  const [newSubject, setNewSubject] = useState<ChecklistTask['subject']>('Physics');
  const [filter, setFilter] = useState<FilterMode>('all');

  useEffect(() => {
    setState(loadChecklist(storageKey, activeRoadmapModel));
    // Re-load only when storage scope changes (e.g. sign-in/out)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [storageKey, state]);

  const totalCount = state.tasks.length;
  const doneCount = useMemo(
    () => state.tasks.filter((t) => t.completed).length,
    [state.tasks]
  );
  const progressPercent =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const visibleTasks = useMemo(() => {
    if (filter === 'pending') return state.tasks.filter((t) => !t.completed);
    if (filter === 'done') return state.tasks.filter((t) => t.completed);
    return state.tasks;
  }, [state.tasks, filter]);

  const updateTasksAndStreak = (nextTasks: ChecklistTask[]) => {
    const todayKey = getTodayKey();
    const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.completed);
    setState((prev) => {
      let streak = prev.streak;
      let lastCompletedDateKey = prev.lastCompletedDateKey;
      if (allDone && lastCompletedDateKey !== todayKey) {
        streak = lastCompletedDateKey === getYesterdayKey() ? prev.streak + 1 : 1;
        lastCompletedDateKey = todayKey;
      }
      return {
        ...prev,
        dateKey: todayKey,
        tasks: nextTasks,
        streak,
        lastCompletedDateKey,
      };
    });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    const task: ChecklistTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed.slice(0, 140),
      subject: newSubject,
      completed: false,
      createdAt: Date.now(),
    };
    updateTasksAndStreak([...state.tasks, task]);
    setNewText('');
  };

  const handleToggleTask = (id: string) => {
    updateTasksAndStreak(
      state.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    updateTasksAndStreak(state.tasks.filter((t) => t.id !== id));
  };

  const handleResetDay = () => {
    updateTasksAndStreak(buildStarterTasks(activeRoadmapModel));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.14)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Daily Study Checklist · Saved on This Device</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F171E] [text-wrap:balance]">
              Today&apos;s Study Tracker
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              Check off your daily targets across Physics, Chemistry, Mathematics, and Biology. Tasks refresh automatically each morning while keeping your streak.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetDay}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{activeRoadmapModel ? 'Reload from Roadmap' : 'Reset Starter List'}</span>
          </button>
        </div>

        {/* Summary Metrics Row */}
        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-3 gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Completed</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0F171E]">
              {doneCount}/{totalCount}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Daily Progress</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#1D4ED8]">
              {progressPercent}%
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Active Streak</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#0F171E]">
              {state.streak} <span className="text-sm font-medium text-[#64748B]">days</span>
            </p>
          </div>
        </div>

        <div className="mt-4 w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-[width] duration-200 ease-out rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Add Task Form + Filter + Task List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.14)] space-y-5">
        <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            maxLength={140}
            placeholder="Add a study task (e.g., Electrostatics 20 PYQs)"
            aria-label="New study task"
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#0F171E] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />
          <select
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value as ChecklistTask['subject'])}
            aria-label="Task subject"
            className="min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-[#0F171E] focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 cursor-pointer"
          >
            {SUBJECT_OPTIONS.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!newText.trim()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#0F171E] hover:bg-[#1E293B] disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add Task</span>
          </button>
        </form>

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: `All (${totalCount})` },
                { id: 'pending', label: `Pending (${totalCount - doneCount})` },
                { id: 'done', label: `Done (${doneCount})` },
              ] as { id: FilterMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-[#0F171E] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F171E]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-[#64748B]">
            Date: {state.dateKey}
          </span>
        </div>

        {visibleTasks.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#64748B]">
            {filter === 'pending' && totalCount > 0
              ? 'All tasks for today are completed.'
              : filter === 'done'
                ? 'No tasks completed yet today.'
                : 'No study tasks yet. Add your first task above.'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visibleTasks.map((task) => (
              <li
                key={task.id}
                className="py-3.5 flex items-center justify-between gap-3 group"
              >
                <button
                  type="button"
                  onClick={() => handleToggleTask(task.id)}
                  className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                >
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      task.completed
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'bg-white border-slate-300 group-hover:border-blue-400'
                    }`}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.75} aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium leading-snug break-words ${
                        task.completed ? 'line-through text-[#94A3B8]' : 'text-[#0F171E]'
                      }`}
                    >
                      {task.text}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">{task.subject}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTask(task.id)}
                  aria-label={`Delete task: ${task.text}`}
                  className="p-2 rounded-lg text-[#94A3B8] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
