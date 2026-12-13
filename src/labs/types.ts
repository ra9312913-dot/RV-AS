import type React from 'react';

export type SubjectLabId =
  | 'math'
  | 'accountancy'
  | 'economics'
  | 'humanities'
  | 'psychology';

export interface PracticalMeta {
  id: string;
  label: string;
  classLevel: string;
  aim: string;
}

export interface SubjectLabMeta {
  id: SubjectLabId;
  shortLabel: string;
  fullLabel: string;
  stream: string;
  practicals: PracticalMeta[];
}

export interface ObservationTableData {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  emptyText?: string;
}

export interface FormulaConceptItem {
  title: string;
  formula?: string;
  explanation: string;
}

export interface LabInspectorPayload {
  observations: ObservationTableData;
  formulas: FormulaConceptItem[];
  summaryNote?: string;
}

export interface LabModuleProps {
  activePracticalId: string;
  onSelectPractical: (practicalId: string) => void;
  resetCounter: number;
  onUpdateInspector: (payload: LabInspectorPayload) => void;
  onToast?: (msg: string) => void;
}
