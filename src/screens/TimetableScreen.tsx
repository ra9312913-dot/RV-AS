import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { AppSettings, DayKey, TimetableSlot } from '../types';
import { loadTimetable, saveTimetable, uid } from '../db/studyDb';
import { downloadFileOffline } from '../utils/nativeBridge';

interface TimetableScreenProps {
  settings: AppSettings;
  onToast: (msg: string) => void;
}

const DAYS: Array<{ key: DayKey; short: string; label: string }> = [
  { key: 'mon', short: 'Mon', label: 'Monday' },
  { key: 'tue', short: 'Tue', label: 'Tuesday' },
  { key: 'wed', short: 'Wed', label: 'Wednesday' },
  { key: 'thu', short: 'Thu', label: 'Thursday' },
  { key: 'fri', short: 'Fri', label: 'Friday' },
  { key: 'sat', short: 'Sat', label: 'Saturday' },
  { key: 'sun', short: 'Sun', label: 'Sunday' },
];

const EXTRA_CATEGORIES = [
  { id: 'revision', name: 'Revision & Recall', color: '#ff6b1a' },
  { id: 'lab', name: 'Lab / Practical', color: '#0284c7' },
  { id: 'self', name: 'Self Study / Homework', color: '#5b5f97' },
  { id: 'break', name: 'Break / Rest', color: '#74746f' },
];

function getTodayDayKey(): DayKey {
  const jsDay = new Date().getDay(); // 0=Sun..6=Sat
  const map: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[jsDay] || 'mon';
}

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function formatDuration(mins: number): string {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getCurrentHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const TimetableScreen: React.FC<TimetableScreenProps> = ({ settings, onToast }) => {
  const todayKey = useMemo(() => getTodayDayKey(), []);
  const todayDate = useMemo(() => getTodayDateStr(), []);

  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDay, setSelectedDay] = useState<DayKey>(todayKey);
  const [nowHHMM, setNowHHMM] = useState<string>(() => getCurrentHHMM());

  // Manual Slot Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('09:00');
  const [subjectId, setSubjectId] = useState<string>(settings.subjects[0]?.id || 'phy');
  const [title, setTitle] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Copy modal/drawer state
  const [showCopyBar, setShowCopyBar] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    loadTimetable()
      .then((loaded) => {
        if (active) {
          setSlots(loaded);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    const timer = window.setInterval(() => setNowHHMM(getCurrentHHMM()), 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const persistSlots = async (next: TimetableSlot[]) => {
    setSlots(next);
    await saveTimetable(next);
  };

  const categoryOptions = useMemo(() => {
    const subjOpts = (settings.subjects || []).map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
    }));
    return [...subjOpts, ...EXTRA_CATEGORIES];
  }, [settings.subjects]);

  const getCategoryMeta = (id: string) =>
    categoryOptions.find((c) => c.id === id) || { id, name: 'Study Block', color: '#74746f' };

  const daySlots = useMemo(
    () =>
      slots
        .filter((s) => s.day === selectedDay)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [slots, selectedDay]
  );

  const totalDayMinutes = useMemo(
    () =>
      daySlots.reduce((acc, s) => {
        if (s.subjectId === 'break') return acc;
        return acc + Math.max(0, timeToMinutes(s.endTime) - timeToMinutes(s.startTime));
      }, 0),
    [daySlots]
  );

  const completedTodayCount = useMemo(
    () =>
      daySlots.filter((s) => Array.isArray(s.completedDates) && s.completedDates.indexOf(todayDate) !== -1)
        .length,
    [daySlots, todayDate]
  );

  const countByDay = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of slots) {
      map[s.day] = (map[s.day] || 0) + 1;
    }
    return map;
  }, [slots]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setNotes('');
    if (daySlots.length > 0 && !editingId) {
      const last = daySlots[daySlots.length - 1];
      const nextStart = timeToMinutes(last.endTime);
      const nextEnd = Math.min(23 * 60 + 55, nextStart + 60);
      const fmt = (m: number) =>
        `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      setStartTime(last.endTime);
      setEndTime(fmt(nextEnd));
    }
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const sMin = timeToMinutes(startTime);
    const eMin = timeToMinutes(endTime);
    if (eMin <= sMin) {
      onToast('End time must be after Start time');
      return;
    }
    const cleanTitle = title.trim() || getCategoryMeta(subjectId).name;

    if (editingId) {
      const next = slots.map((item) =>
        item.id === editingId
          ? {
              ...item,
              day: selectedDay,
              startTime,
              endTime,
              subjectId,
              title: cleanTitle,
              notes: notes.trim() || undefined,
            }
          : item
      );
      await persistSlots(next);
      onToast('Timetable slot updated');
    } else {
      const created: TimetableSlot = {
        id: uid(),
        day: selectedDay,
        startTime,
        endTime,
        subjectId,
        title: cleanTitle,
        notes: notes.trim() || undefined,
        completedDates: [],
      };
      await persistSlots([...slots, created]);
      onToast(`Added slot for ${DAYS.find((d) => d.key === selectedDay)?.label || selectedDay}`);
    }
    setEditingId(null);
    setTitle('');
    setNotes('');
    const nextStartMins = eMin;
    const nextEndMins = Math.min(23 * 60 + 55, nextStartMins + 60);
    setStartTime(
      `${String(Math.floor(nextStartMins / 60)).padStart(2, '0')}:${String(nextStartMins % 60).padStart(2, '0')}`
    );
    setEndTime(
      `${String(Math.floor(nextEndMins / 60)).padStart(2, '0')}:${String(nextEndMins % 60).padStart(2, '0')}`
    );
  };

  const handleEditSlot = (slot: TimetableSlot) => {
    setEditingId(slot.id);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setSubjectId(slot.subjectId);
    setTitle(slot.title);
    setNotes(slot.notes || '');
  };

  const handleDeleteSlot = async (id: string) => {
    await persistSlots(slots.filter((s) => s.id !== id));
    if (editingId === id) resetForm();
    onToast('Slot removed');
  };

  const handleToggleDone = async (slot: TimetableSlot) => {
    const existing = slot.completedDates || [];
    const isDone = existing.indexOf(todayDate) !== -1;
    const nextDates = isDone
      ? existing.filter((d) => d !== todayDate)
      : [...existing.slice(-14), todayDate];
    const next = slots.map((item) =>
      item.id === slot.id ? { ...item, completedDates: nextDates } : item
    );
    await persistSlots(next);
  };

  const handleCopyDayToTargets = async (targets: DayKey[]) => {
    if (daySlots.length === 0) {
      onToast('No slots on this day to copy');
      return;
    }
    const targetSet = new Set(targets.filter((d) => d !== selectedDay));
    if (targetSet.size === 0) return;

    const kept = slots.filter((s) => !targetSet.has(s.day));
    const clones: TimetableSlot[] = [];
    targetSet.forEach((targetDay) => {
      daySlots.forEach((src) => {
        clones.push({
          ...src,
          id: uid(),
          day: targetDay,
          completedDates: [],
        });
      });
    });

    await persistSlots([...kept, ...clones]);
    setShowCopyBar(false);
    onToast(`Copied ${daySlots.length} slot${daySlots.length > 1 ? 's' : ''} to ${targetSet.size} day${targetSet.size > 1 ? 's' : ''}`);
  };

  const handleClearDay = async () => {
    if (daySlots.length === 0) return;
    await persistSlots(slots.filter((s) => s.day !== selectedDay));
    resetForm();
    onToast(`Cleared ${DAYS.find((d) => d.key === selectedDay)?.label || 'day'} schedule`);
  };

  const handleExportSchedule = async () => {
    const lines: string[] = ['DAILY STUDY TIMETABLE (OFFLINE SCHEDULE)', ''];
    for (const d of DAYS) {
      const list = slots
        .filter((s) => s.day === d.key)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
      if (list.length === 0) continue;
      lines.push(`=== ${d.label.toUpperCase()} ===`);
      for (const s of list) {
        const meta = getCategoryMeta(s.subjectId);
        lines.push(
          `${s.startTime} - ${s.endTime} | ${meta.name} | ${s.title}${s.notes ? ` (${s.notes})` : ''}`
        );
      }
      lines.push('');
    }
    if (lines.length <= 2) {
      onToast('Add at least one slot before exporting');
      return;
    }
    await downloadFileOffline('Daily-Timetable.txt', lines.join('\n'), 'text/plain');
    onToast('Exported Daily-Timetable.txt');
  };

  const selectedDayMeta = DAYS.find((d) => d.key === selectedDay) || DAYS[0];
  const nowMinutes = timeToMinutes(nowHHMM);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 pb-10">
      {/* Top Day Selector & Summary Header */}
      <div className="slate-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="h-5 w-5 text-[var(--or)]" />
            <div>
              <h1 className="font-serif-display italic text-2xl leading-none text-[var(--ink)]">
                Manual Daily Timetable
              </h1>
              <p className="mt-1 text-xs text-[var(--mute)] tabular-nums">
                {selectedDayMeta.label}
                {selectedDay === todayKey ? ' (Today)' : ''} · {daySlots.length} slot
                {daySlots.length === 1 ? '' : 's'} · {formatDuration(totalDayMinutes)} planned
                {selectedDay === todayKey && daySlots.length > 0
                  ? ` · ${completedTodayCount}/${daySlots.length} done`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCopyBar((v) => !v)}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                showCopyBar ? 'slate-btn-or' : 'slate-btn'
              }`}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Day
            </button>
            <button
              type="button"
              onClick={handleExportSchedule}
              className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[var(--or)]" />
              Export
            </button>
          </div>
        </div>

        {/* 7-Day Segmented Tabs */}
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map((d) => {
            const active = d.key === selectedDay;
            const isToday = d.key === todayKey;
            const cnt = countByDay[d.key] || 0;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => {
                  setSelectedDay(d.key);
                  setEditingId(null);
                }}
                className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl px-1.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'slate-btn-inv'
                    : isToday
                      ? 'border border-[var(--or)] bg-[var(--card2)] text-[var(--ink)]'
                      : 'slate-btn'
                }`}
              >
                <span>{d.short}</span>
                <span className="text-[10px] font-normal opacity-75 tabular-nums">
                  {cnt > 0 ? `${cnt} slot${cnt > 1 ? 's' : ''}` : isToday ? 'Today' : '—'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Optional Copy Day Bar */}
        {showCopyBar && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
            <span className="text-xs text-[var(--mute)]">
              Copy <strong>{selectedDayMeta.label}</strong> slots manually to:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopyDayToTargets(['mon', 'tue', 'wed', 'thu', 'fri'])}
                className="slate-btn min-h-[36px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                Weekdays (Mon–Fri)
              </button>
              <button
                type="button"
                onClick={() => handleCopyDayToTargets(['mon', 'tue', 'wed', 'thu', 'fri', 'sat'])}
                className="slate-btn min-h-[36px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                School Week (Mon–Sat)
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyDayToTargets(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])
                }
                className="slate-btn-or min-h-[36px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                All 7 Days
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Left: Manual Slot Builder Form */}
        <form onSubmit={handleSaveSlot} className="slate-card flex flex-col gap-3 p-4 self-start">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
            <h2 className="text-sm font-bold text-[var(--ink)]">
              {editingId ? 'Edit Time Slot' : `Add Slot · ${selectedDayMeta.label}`}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="flex items-center gap-1 text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--mute)]">Start Time</span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="slate-input min-h-[42px] w-full px-2.5 text-sm font-semibold tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--mute)]">End Time</span>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="slate-input min-h-[42px] w-full px-2.5 text-sm font-semibold tabular-nums"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--mute)]">Subject / Activity</span>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="slate-input min-h-[42px] w-full px-3 text-sm font-medium"
            >
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--mute)]">Topic / Task</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic reactions & titration prep"
              className="slate-input min-h-[42px] w-full px-3 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--mute)]">Optional Notes / Chapter</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Textbook Ch. 4, Page 52"
              className="slate-input min-h-[40px] w-full px-3 text-xs"
            />
          </label>

          <button
            type="submit"
            className="slate-btn-or mt-1 flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
          >
            {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editingId ? 'Save Changes' : 'Add Time Slot'}
          </button>
        </form>

        {/* Right: Chronological Timetable List */}
        <section className="slate-card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
            <h2 className="text-sm font-bold text-[var(--ink)]">
              {selectedDayMeta.label} Schedule
            </h2>
            {daySlots.length > 0 && (
              <button
                type="button"
                onClick={handleClearDay}
                className="text-xs font-medium text-[var(--danger)] hover:underline"
              >
                Clear Day
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-[var(--mute)]">Loading timetable...</div>
          ) : daySlots.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <p className="text-sm font-medium text-[var(--ink)]">
                No timetable slots set for {selectedDayMeta.label}.
              </p>
              <p className="max-w-md text-xs text-[var(--mute)]">
                Use the manual builder on the left to add study periods, practical lab sessions, and breaks—or copy another day&rsquo;s schedule.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] text-xs font-semibold text-[var(--mute)]">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Duration</th>
                    <th className="py-2 pr-3">Subject &amp; Task</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {daySlots.map((slot) => {
                    const meta = getCategoryMeta(slot.subjectId);
                    const sMin = timeToMinutes(slot.startTime);
                    const eMin = timeToMinutes(slot.endTime);
                    const duration = Math.max(0, eMin - sMin);
                    const isCurrentNow =
                      selectedDay === todayKey && nowMinutes >= sMin && nowMinutes < eMin;
                    const isDoneToday =
                      Array.isArray(slot.completedDates) &&
                      slot.completedDates.indexOf(todayDate) !== -1;

                    return (
                      <tr
                        key={slot.id}
                        className={`border-b border-[var(--line)] last:border-b-0 transition ${
                          isCurrentNow ? 'bg-[var(--or-soft)]' : 'hover:bg-[var(--card2)]'
                        }`}
                      >
                        <td className="py-3 pr-3 align-top font-mono text-xs font-semibold text-[var(--ink)] tabular-nums whitespace-nowrap">
                          {slot.startTime} – {slot.endTime}
                          {isCurrentNow && (
                            <div className="mt-0.5 font-sans text-[11px] font-bold text-[var(--or)]">
                              Active now
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 align-top font-mono text-xs text-[var(--mute)] tabular-nums whitespace-nowrap">
                          {formatDuration(duration)}
                        </td>
                        <td className="py-3 pr-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--mute)]">
                            <span className="font-semibold" style={{ color: meta.color }}>
                              {meta.name}
                            </span>
                            {slot.notes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{slot.notes}</span>
                              </>
                            )}
                          </div>
                          <div
                            className={`mt-0.5 font-medium text-[var(--ink)] ${
                              isDoneToday ? 'line-through opacity-60' : ''
                            }`}
                          >
                            {slot.title}
                          </div>
                        </td>
                        <td className="py-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleDone(slot)}
                              aria-label={isDoneToday ? 'Mark incomplete' : 'Mark complete'}
                              className={`flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                                isDoneToday ? 'slate-btn-inv' : 'slate-btn'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {isDoneToday ? 'Done' : 'Check'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditSlot(slot)}
                              aria-label={`Edit ${slot.title}`}
                              className="slate-btn flex h-9 w-9 items-center justify-center rounded-lg"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot.id)}
                              aria-label={`Delete ${slot.title}`}
                              className="slate-btn flex h-9 w-9 items-center justify-center rounded-lg text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
