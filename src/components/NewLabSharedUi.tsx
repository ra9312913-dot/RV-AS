import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  HelpCircle,
  RotateCcw,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import { LAB_I18N, type LabLocale, type LabVivaItem } from '../utils/newLabsShared';

interface LocaleSwitcherProps {
  locale: LabLocale;
  onChange: (next: LabLocale) => void;
}

export const LabLocaleSwitcher: React.FC<LocaleSwitcherProps> = ({ locale, onChange }) => (
  <div className="inline-flex items-center rounded-xl border border-[var(--line)] bg-[var(--card)] p-0.5">
    {(
      [
        { id: 'en', label: 'EN' },
        { id: 'hi', label: 'हिं' },
        { id: 'kn', label: 'ಕಂ' },
      ] as const
    ).map((item) => (
      <button
        key={item.id}
        type="button"
        onClick={() => onChange(item.id)}
        className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition whitespace-nowrap ${
          locale === item.id
            ? 'bg-[var(--inv)] text-[var(--invt)]'
            : 'text-[var(--mute)] hover:text-[var(--ink)]'
        }`}
      >
        {item.label}
      </button>
    ))}
  </div>
);

interface ObservationTableCardProps {
  locale: LabLocale;
  note: string;
  headers: string[];
  rows: string[][];
  onRecord: () => void;
  onUndo?: () => void;
  onClear?: () => void;
  onExportCsv?: () => void;
  onSavePractical?: () => void;
  savingPractical?: boolean;
  children?: React.ReactNode;
}

export const ObservationTableCard: React.FC<ObservationTableCardProps> = ({
  locale,
  note,
  headers,
  rows,
  onRecord,
  onUndo,
  onClear,
  onExportCsv,
  onSavePractical,
  savingPractical,
  children,
}) => {
  const s = LAB_I18N[locale];
  return (
    <div className="slate-card flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-[var(--ink)]">{s.observationTable}</h3>
          <p className="text-xs text-[var(--mute)]">{note}</p>
        </div>
        <button
          type="button"
          onClick={onRecord}
          className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          {s.recordReading}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left font-mono text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
              <th className="py-2 pr-2">#</th>
              {headers.map((h) => (
                <th key={h} className="py-2 pr-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + 1}
                  className="py-5 text-center font-sans text-xs text-[var(--mute)]"
                >
                  {s.noReadings}
                </td>
              </tr>
            ) : (
              rows.map((cells, idx) => (
                <tr key={idx} className="border-b border-[var(--line)]/60">
                  <td className="py-2 pr-2 font-bold text-[var(--mute)]">{idx + 1}</td>
                  {cells.map((cell, ci) => (
                    <td
                      key={ci}
                      className={`py-2 pr-2 ${ci === cells.length - 1 ? 'font-bold text-[var(--or)]' : ''}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {children}

      <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-2.5">
        {onUndo && rows.length > 0 && (
          <button
            type="button"
            onClick={onUndo}
            className="slate-btn flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {s.undo}
          </button>
        )}
        {onClear && rows.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="slate-btn flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {s.clear}
          </button>
        )}
        {onExportCsv && rows.length > 0 && (
          <button
            type="button"
            onClick={onExportCsv}
            className="slate-btn flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[var(--or)]" />
            {s.exportCsv}
          </button>
        )}
        {onSavePractical && (
          <button
            type="button"
            disabled={savingPractical}
            onClick={onSavePractical}
            className="slate-btn-inv ml-auto flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 text-[var(--or)]" />
            {savingPractical ? 'Saving...' : s.savePractical}
          </button>
        )}
      </div>
    </div>
  );
};

interface VerifyResultCardProps {
  locale: LabLocale;
  title: string;
  placeholder: string;
  unit?: string;
  formulaHint: string;
  value: string;
  onChange: (val: string) => void;
  onCheck: () => void;
  feedback: { ok: boolean; msg: string } | null;
}

export const VerifyResultCard: React.FC<VerifyResultCardProps> = ({
  locale,
  title,
  placeholder,
  unit,
  formulaHint,
  value,
  onChange,
  onCheck,
  feedback,
}) => {
  const [showHint, setShowHint] = useState(false);
  const s = LAB_I18N[locale];
  return (
    <div className="slate-card flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--ink)]">{title}</h3>
        <button
          type="button"
          onClick={() => setShowHint((v) => !v)}
          className="slate-btn flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap"
        >
          <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
          {s.formulaHint}
        </button>
      </div>

      {showHint && (
        <div className="slate-subcard p-3 font-mono text-xs text-[var(--ink)]">
          {formulaHint}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onCheck();
          }}
          placeholder={placeholder}
          className="slate-input min-h-[42px] flex-1 px-3 font-mono text-sm tabular-nums"
        />
        {unit && <span className="font-mono text-xs text-[var(--mute)]">{unit}</span>}
        <button
          type="button"
          onClick={onCheck}
          className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <CheckCircle2 className="h-4 w-4" />
          {s.checkResult}
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.ok
              ? 'border-emerald-600/30 bg-emerald-500/10 text-[var(--ok)]'
              : 'border-red-600/30 bg-[var(--danger-bg)] text-[var(--danger)]'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}
    </div>
  );
};

interface VivaAndNoviCardProps {
  locale: LabLocale;
  vivaItems: LabVivaItem[];
  onAskNovi: () => void;
}

export const VivaAndNoviCard: React.FC<VivaAndNoviCardProps> = ({
  locale,
  vivaItems,
  onAskNovi,
}) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const s = LAB_I18N[locale];
  return (
    <div className="slate-card flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[var(--ink)]">{s.vivaQuestions}</h3>
        <button
          type="button"
          onClick={onAskNovi}
          className="slate-btn-inv flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Bot className="h-3.5 w-3.5 text-[var(--or)]" />
          {s.askNoviAi}
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        {vivaItems.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={idx} className="slate-subcard overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-semibold text-[var(--ink)]"
              >
                <span>Q{idx + 1}. {item.q}</span>
                {isOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[var(--or)]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--mute)]" />
                )}
              </button>
              {isOpen && (
                <div className="border-t border-[var(--line)] px-3 py-2 text-xs leading-relaxed text-[var(--mute)]">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
