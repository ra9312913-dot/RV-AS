import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckSquare,
  ClipboardCopy,
  FlaskConical,
  Send,
  Square,
  Table2,
  X,
} from 'lucide-react';
import {
  answerLabAssistantQuestion,
  type LabGuidancePack,
  type LiveCoachAdvice,
} from '../utils/chemLabAssistantData';
import { AiMarkdown } from './AiMarkdown';

export type AssistantViewTab = 'coach' | 'prereq' | 'table';

interface ChemLiveAssistantPanelProps {
  pack: LabGuidancePack;
  coach: LiveCoachAdvice;
  activeTab: AssistantViewTab;
  onChangeTab: (tab: AssistantViewTab) => void;
  checkedPrereqIds: string[];
  onTogglePrereq: (id: string) => void;
  onMarkAllPrereqs: () => void;
  onResetPrereqs: () => void;
  onSyncProcedureToPractical?: (procedureText: string, apparatusText: string, precautionsText: string) => void;
  hasLinkedPractical?: boolean;
  onClose?: () => void;
  onToast: (msg: string) => void;
}

export const ChemLiveAssistantPanel: React.FC<ChemLiveAssistantPanelProps> = ({
  pack,
  coach,
  activeTab,
  onChangeTab,
  checkedPrereqIds,
  onTogglePrereq,
  onMarkAllPrereqs,
  onResetPrereqs,
  onSyncProcedureToPractical,
  hasLinkedPractical,
  onClose,
  onToast,
}) => {
  const [question, setQuestion] = useState('');
  const [assistantReply, setAssistantReply] = useState<string>('');

  // Clear stale reply when experiment switches
  useEffect(() => {
    setAssistantReply('');
  }, [pack.key]);

  const askAssistant = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const res = answerLabAssistantQuestion(clean, pack, coach);
    setAssistantReply(res.reply);
    if (res.openProcedureTable || res.switchTab === 'table') {
      onChangeTab('table');
    } else if (res.switchTab === 'prereq') {
      onChangeTab('prereq');
    }
    setQuestion('');
  };

  const handleCopyProcedureTable = async () => {
    const lines = [
      `STUDENT PROCEDURE INSTRUCTION TABLE — ${pack.title}`,
      `Reaction: ${pack.equation}`,
      '',
      'Step | Stage | Action / Instruction | Apparatus & Reagents | Expected Observation | Precaution',
      '--- | --- | --- | --- | --- | ---',
      ...pack.procedureTable.map(
        (r) =>
          `${r.stepNo} | ${r.stage} | ${r.instruction} | ${r.apparatusAndReagent} | ${r.expectedObservation} | ${r.precaution}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast('Procedure table copied');
    } catch {
      onToast('Procedure table ready below');
    }
  };

  const handlePushToPractical = () => {
    if (!onSyncProcedureToPractical) return;
    const procText = pack.procedureTable
      .map((r) => `${r.stepNo}. [${r.stage}] ${r.instruction} (Expect: ${r.expectedObservation})`)
      .join('\n');
    const appText = pack.prerequisites
      .filter((p) => p.category !== 'Setup & Safety')
      .map((p) => p.label)
      .join(', ');
    const precText = pack.precautions.map((p, i) => `${i + 1}. ${p}`).join('\n');
    onSyncProcedureToPractical(procText, appText, precText);
  };

  const checkedSet = new Set(checkedPrereqIds);
  const prereqCategories: Array<'Glassware & Apparatus' | 'Reagents & Chemicals' | 'Setup & Safety'> = [
    'Glassware & Apparatus',
    'Reagents & Chemicals',
    'Setup & Safety',
  ];

  return (
    <section className="slate-card flex flex-col gap-3.5 p-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mute)]">
            <span className="font-semibold text-[var(--or)]">Live Lab Assistant</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Prerequisites {coach.prereqDone}/{coach.prereqTotal} ready
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[var(--ink)]">{coach.stageLabel}</span>
          </div>
          <h3 className="mt-0.5 truncate text-base font-bold text-[var(--ink)]">{pack.title}</h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-xl bg-[var(--card2)] p-1">
            <button
              type="button"
              onClick={() => onChangeTab('coach')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeTab === 'coach'
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              Live Guide
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('prereq')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeTab === 'prereq'
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              Prerequisites ({coach.prereqDone}/{coach.prereqTotal})
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('table')}
              className={`flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                activeTab === 'table'
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Procedure Table
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Hide Live Lab Assistant"
              className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: LIVE REACTION COACH & Q&A */}
      {activeTab === 'coach' && (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--mute)]">
                Next Recommended Action
              </div>
              <p className="text-sm font-medium leading-relaxed text-[var(--ink)]">
                {coach.nextAction}
              </p>
              <div className="pt-1 font-mono text-xs text-[var(--mute)]">
                Reaction: <span className="text-[var(--ink)]">{pack.equation}</span>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[var(--line)] pt-2.5 md:border-t-0 md:border-l md:pl-4 md:pt-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--mute)]">Completion Goal</span>
                {coach.missingPrereqs.length > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllPrereqs}
                    className="font-semibold text-[var(--or)] hover:underline whitespace-nowrap"
                  >
                    Mark All Ready
                  </button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink)]">{pack.completionCriteria}</p>
              {coach.missingPrereqs.length > 0 && (
                <p className="text-xs text-[var(--mute)]">
                  Missing check: {coach.missingPrereqs[0].label}
                </p>
              )}
            </div>
          </div>

          {/* Ask Assistant / Student Command Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askAssistant(question);
            }}
            className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='Ask lab assistant (e.g. "show procedure instruction table", "what prerequisites?", "why heat?")...'
              className="slate-input min-h-[40px] min-w-[240px] flex-1 px-3 text-xs"
            />
            <button
              type="submit"
              className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              Ask Assistant
            </button>
          </form>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onChangeTab('table')}
              className="slate-btn flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap"
            >
              <Table2 className="h-3.5 w-3.5 text-[var(--or)]" />
              Procedure Instruction Table
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('prereq')}
              className="slate-btn flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[var(--or)]" />
              All Prerequisites ({coach.prereqTotal})
            </button>
            <button
              type="button"
              onClick={() => askAssistant('Show balanced equation and mechanism')}
              className="slate-btn min-h-[34px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap"
            >
              Reaction &amp; Theory
            </button>
            <button
              type="button"
              onClick={() => askAssistant('What are the safety precautions and troubleshooting tips?')}
              className="slate-btn min-h-[34px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap"
            >
              Precautions
            </button>
          </div>

          {assistantReply && (
            <div className="border-t border-[var(--line)] pt-3 text-xs leading-relaxed text-[var(--ink)]">
              <AiMarkdown text={assistantReply} />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FULL PREREQUISITES CHECKLIST */}
      {activeTab === 'prereq' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--mute)]">
              Verify all required glassware, reagents, molarities, and safety setup before starting the reaction.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onMarkAllPrereqs}
                className="slate-btn-or flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-xs font-semibold whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                Mark All Ready
              </button>
              <button
                type="button"
                onClick={onResetPrereqs}
                className="slate-btn min-h-[34px] rounded-lg px-3 text-xs font-medium whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {prereqCategories.map((cat) => {
              const items = pack.prerequisites.filter((p) => p.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-2 border-t border-[var(--line)] pt-2">
                  <div className="text-xs font-bold text-[var(--ink)]">{cat}</div>
                  <div className="space-y-1.5">
                    {items.map((item) => {
                      const done = checkedSet.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onTogglePrereq(item.id)}
                          className={`flex w-full items-start gap-2 rounded-xl p-2 text-left transition ${
                            done ? 'bg-[var(--card2)] opacity-80' : 'hover:bg-[var(--card2)]'
                          }`}
                        >
                          {done ? (
                            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[var(--or)]" />
                          ) : (
                            <Square className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mute)]" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs font-semibold text-[var(--ink)] ${
                                done ? 'line-through' : ''
                              }`}
                            >
                              {item.label}
                            </div>
                            <div className="mt-0.5 text-[11px] leading-snug text-[var(--mute)]">
                              {item.detail}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT PROCEDURE INSTRUCTION TABLE */}
      {activeTab === 'table' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[var(--ink)]">
                Student Procedure Instruction Table ({pack.procedureTable.length} Steps)
              </h4>
              <p className="text-xs text-[var(--mute)]">
                Follow steps in order. Completion criteria: {pack.completionCriteria}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasLinkedPractical && onSyncProcedureToPractical && (
                <button
                  type="button"
                  onClick={handlePushToPractical}
                  className="slate-btn-or flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Copy Procedure to Linked Practical
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyProcedureTable}
                className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy Table
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border-t border-[var(--line)] pt-2">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] font-semibold text-[var(--mute)]">
                  <th className="py-2 pr-3">Step</th>
                  <th className="py-2 pr-3">Stage</th>
                  <th className="py-2 pr-3">Student Action / Instruction</th>
                  <th className="py-2 pr-3">Apparatus &amp; Reagents</th>
                  <th className="py-2 pr-3">Expected Observation</th>
                  <th className="py-2">Precaution / Target</th>
                </tr>
              </thead>
              <tbody>
                {pack.procedureTable.map((row) => (
                  <tr
                    key={row.stepNo}
                    className="border-b border-[var(--line)] last:border-b-0 align-top hover:bg-[var(--card2)]"
                  >
                    <td className="py-2.5 pr-3 font-mono font-bold text-[var(--or)] tabular-nums whitespace-nowrap">
                      {String(row.stepNo).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[var(--ink)] whitespace-nowrap">
                      {row.stage}
                    </td>
                    <td className="py-2.5 pr-3 leading-relaxed text-[var(--ink)]">
                      {row.instruction}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[var(--mute)]">
                      {row.apparatusAndReagent}
                    </td>
                    <td className="py-2.5 pr-3 leading-relaxed text-[var(--ink)]">
                      {row.expectedObservation}
                    </td>
                    <td className="py-2.5 leading-relaxed text-[var(--mute)]">
                      {row.precaution}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
