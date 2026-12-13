import React, { useCallback, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Printer,
  RotateCcw,
  Table as TableIcon,
} from 'lucide-react';
import type {
  LabInspectorPayload,
  LabModuleProps,
  SubjectLabMeta,
} from './types';

interface LabShellProps {
  subject: SubjectLabMeta;
  activePracticalId: string;
  onSelectPractical: (id: string) => void;
  onResetActivity: () => void;
  inspector: LabInspectorPayload;
  children: React.ReactNode;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const LabShell: React.FC<LabShellProps> = ({
  subject,
  activePracticalId,
  onSelectPractical,
  onResetActivity,
  inspector,
  children,
}) => {
  const [inspectorTab, setInspectorTab] = useState<'observations' | 'formulas'>('observations');

  const activePractical = useMemo(
    () =>
      subject.practicals.find((p) => p.id === activePracticalId) ||
      subject.practicals[0],
    [subject, activePracticalId]
  );

  const handleDownloadCsv = () => {
    const { columns, rows } = inspector.observations;
    const csvLines = [
      columns.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${subject.id}-${activePractical.id}-observations.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadReportHtml = () => {
    const { columns, rows, title } = inspector.observations;
    const rowsHtml = rows
      .map(
        (r) =>
          `<tr>${r
            .map((cell) => `<td style="border:1px solid #cbd5e1;padding:6px 10px;">${String(cell)}</td>`)
            .join('')}</tr>`
      )
      .join('');
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${subject.fullLabel} - ${activePractical.label}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 840px; margin: 32px auto; padding: 0 20px; }
  h1 { font-size: 22px; margin-bottom: 4px; }
  .meta { color: #475569; font-size: 13px; margin-bottom: 18px; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-bottom: 18px; background: #f8fafc; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; }
  th { border: 1px solid #cbd5e1; padding: 7px 10px; background: #e2e8f0; text-align: left; }
  @media print { body { margin: 12px; } }
</style>
</head>
<body>
  <h1>${subject.fullLabel} — Practical Record</h1>
  <div class="meta">${activePractical.label} · ${activePractical.classLevel} · Generated ${new Date().toLocaleDateString()}</div>
  <div class="box"><strong>Aim:</strong> ${activePractical.aim}</div>
  ${inspector.summaryNote ? `<div class="box"><strong>Observation Summary:</strong> ${inspector.summaryNote}</div>` : ''}
  <h2 style="font-size:16px;">${title}</h2>
  <table>
    <thead><tr>${columns.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rowsHtml || `<tr><td colspan="${Math.max(1, columns.length)}">No observations logged</td></tr>`}</tbody>
  </table>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${subject.id}-${activePractical.id}-report.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] text-[#0F172A]">
      {/* Standalone Single-Subject Top Toolbar */}
      <div className="border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[15px] font-semibold tracking-tight text-[#0F172A]">
              {subject.fullLabel}
            </div>
            <div className="text-xs text-[#475569]">
              {subject.stream}
              <span aria-hidden="true"> · </span>
              {activePractical.classLevel}
              <span aria-hidden="true"> · </span>
              {activePractical.aim}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1">
              {subject.practicals.map((prac) => {
                const isSelected = prac.id === activePractical.id;
                return (
                  <button
                    key={prac.id}
                    type="button"
                    onClick={() => onSelectPractical(prac.id)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {prac.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onResetActivity}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#0284C7] hover:text-[#0284C7]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Activity
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Workbench: Stage (Left/Center) + Live Inspector (Right) */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-12">
        <section
          aria-label="Interactive Experiment Stage"
          className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-8"
        >
          {children}
        </section>

        <aside
          aria-label="Observation and Concept Inspector"
          className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-4"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
              <button
                type="button"
                onClick={() => setInspectorTab('observations')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  inspectorTab === 'observations'
                    ? 'bg-white text-[#0F172A]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" />
                Observations
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('formulas')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  inspectorTab === 'formulas'
                    ? 'bg-white text-[#0F172A]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Formulas & Concepts
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDownloadCsv}
                title="Download Observation CSV"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[11px] font-medium text-[#334155] hover:border-[#0284C7] hover:text-[#0284C7]"
              >
                <Download className="h-3 w-3" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadReportHtml}
                title="Download Printable Practical Report"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[11px] font-medium text-[#334155] hover:border-[#0284C7] hover:text-[#0284C7]"
              >
                <Printer className="h-3 w-3" />
                Report
              </button>
            </div>
          </div>

          {inspectorTab === 'observations' ? (
            <div className="flex flex-1 flex-col gap-3">
              <div className="text-xs font-semibold text-[#0F172A]">
                {inspector.observations.title}
              </div>

              {inspector.summaryNote && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#334155]">
                  {inspector.summaryNote}
                </div>
              )}

              <div className="max-h-[420px] overflow-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full border-collapse text-left text-xs tabular-nums">
                  <thead className="bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                    <tr>
                      {inspector.observations.columns.map((col, idx) => (
                        <th
                          key={idx}
                          className="border-b border-[#E2E8F0] px-2.5 py-2 whitespace-nowrap"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {inspector.observations.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={Math.max(1, inspector.observations.columns.length)}
                          className="px-3 py-6 text-center text-xs text-[#64748B]"
                        >
                          {inspector.observations.emptyText ||
                            'Interact with the stage controls to record live observations.'}
                        </td>
                      </tr>
                    ) : (
                      inspector.observations.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FAFC]"
                        >
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-2.5 py-2 text-[#0F172A]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto">
              {inspector.formulas.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div className="text-xs font-semibold text-[#0F172A]">{item.title}</div>
                  {item.formula && (
                    <div className="mt-1.5 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0284C7]">
                      {item.formula}
                    </div>
                  )}
                  <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                    {item.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

interface SingleSubjectLabRunnerProps {
  meta: SubjectLabMeta;
  Component: React.ComponentType<LabModuleProps>;
  onToast?: (msg: string) => void;
}

export const SingleSubjectLabRunner: React.FC<SingleSubjectLabRunnerProps> = ({
  meta,
  Component,
  onToast,
}) => {
  const [practicalId, setPracticalId] = useState<string>(meta.practicals[0].id);
  const [resetCounter, setResetCounter] = useState(0);
  const [inspector, setInspector] = useState<LabInspectorPayload>({
    observations: { title: 'Observations', columns: ['Parameter', 'Value'], rows: [] },
    formulas: [],
  });

  const handleReset = useCallback(() => {
    setResetCounter((c) => c + 1);
    onToast?.('Activity reset');
  }, [onToast]);

  return (
    <LabShell
      subject={meta}
      activePracticalId={practicalId}
      onSelectPractical={setPracticalId}
      onResetActivity={handleReset}
      inspector={inspector}
    >
      <Component
        key={`${meta.id}-${resetCounter}`}
        activePracticalId={practicalId}
        onSelectPractical={setPracticalId}
        resetCounter={resetCounter}
        onUpdateInspector={setInspector}
        onToast={onToast}
      />
    </LabShell>
  );
};
