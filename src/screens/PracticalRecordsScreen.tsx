import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FilePlus2,
  FileText,
  FlaskConical,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  BlobRecord,
  PaperStyle,
  PracticalAttachment,
  PracticalRecord,
  Stroke,
} from '../types';
import { dbAll, dbDel, dbGet, dbPut, fmtBytes, uid } from '../db/studyDb';
import { hasPdfMagicBytes, loadPdfDocument, readFileAsBytes, toPdfBytes, type PDFDocumentProxy } from '../pdf/pdfjs';
import { StylusCanvas } from '../components/StylusCanvas';
import { AnnotatablePdfCanvas, type PdfFitMode } from '../components/AnnotatablePdfCanvas';
import { downloadFileOffline } from '../utils/nativeBridge';
import { CBSE_46_LABS } from '../utils/cbse46Catalog';
import { CBSE_30_PHYSICS_LABS } from '../utils/cbse30PhysicsCatalog';
import { getLabGuidancePack } from '../utils/chemLabAssistantData';

interface PracticalRecordsScreenProps {
  settings: AppSettings;
  onToggleFingerDraw: () => void;
  onOpenChemLab?: (labId?: string, practicalId?: string) => void;
  onOpenPhysicsLab?: (labId?: string, practicalId?: string) => void;
  onToast: (msg: string) => void;
}

interface PracticalTemplate {
  id: string;
  subjectId: string;
  label: string;
  title: string;
  aim: string;
  apparatus: string;
  theory: string;
  procedure: string;
  observationHeaders: string[];
  observationRows: Array<{ cells: string[] }>;
  calculations: string;
  result: string;
  precautions: string;
}

const PRACTICAL_TEMPLATES: PracticalTemplate[] = [
  {
    id: 'tpl-phy-ohm',
    subjectId: 'phy',
    label: "Ohm's Law (V–I)",
    title: "Verification of Ohm's Law",
    aim: 'To determine the resistance per cm of a given wire by plotting potential difference (V) vs current (I).',
    apparatus: 'Battery eliminator, ammeter, voltmeter, rheostat, resistance wire, plug key, connecting wires.',
    theory: 'V = I · R at constant temperature. Slope of V vs I gives resistance R.',
    procedure: '1. Connect circuit cleanly.\n2. Record V and I for 4 rheostat positions.\n3. Compute R = V / I for each reading.',
    observationHeaders: ['S.No', 'Voltmeter V (V)', 'Ammeter I (A)', 'R = V/I (Ω)'],
    observationRows: [
      { cells: ['1', '', '', ''] },
      { cells: ['2', '', '', ''] },
      { cells: ['3', '', '', ''] },
    ],
    calculations: 'Mean R = (R₁ + R₂ + R₃) / 3 = ',
    result: 'The resistance of the given wire is ____ Ω.',
    precautions: 'Ensure tight connections and switch off key when idle.',
  },
  {
    id: 'tpl-phy-pendulum',
    subjectId: 'phy',
    label: 'Simple Pendulum (g)',
    title: 'Acceleration Due to Gravity by Simple Pendulum',
    aim: 'To determine acceleration due to gravity (g) using a simple pendulum and L–T² relationship.',
    apparatus: 'Metal bob with hook, inextensible thread, split cork, clamp stand, stopwatch, meter scale.',
    theory: 'Time period T = 2π √(L / g) ⇒ g = 4π² (L / T²).',
    procedure: '1. Measure effective length L = l + r.\n2. Time 20 oscillations twice and find mean t.\n3. Calculate T = t / 20 and L / T².',
    observationHeaders: ['S.No', 'Length L (cm)', 'Time for 20 Osc (s)', 'Period T (s)', 'L / T² (cm/s²)'],
    observationRows: [
      { cells: ['1', '80', '', '', ''] },
      { cells: ['2', '90', '', '', ''] },
      { cells: ['3', '100', '', '', ''] },
    ],
    calculations: 'g = 4π² × mean(L/T²) = ',
    result: 'Acceleration due to gravity g = ____ m/s².',
    precautions: 'Keep amplitude small (< 10°) and avoid air drafts.',
  },
  {
    id: 'tpl-phy-mirror',
    subjectId: 'phy',
    label: 'Concave Mirror Focal Length',
    title: 'Focal Length of a Concave Mirror (u–v Method)',
    aim: 'To find the value of v for different values of u and determine focal length f of a concave mirror.',
    apparatus: 'Concave mirror, optical bench, uprights, two needles, meter scale.',
    theory: 'Mirror formula: 1/f = 1/v + 1/u ⇒ f = (u · v) / (u + v) (with New Cartesian sign convention).',
    procedure: '1. Estimate rough focal length using a distant object.\n2. Align object and image needles without parallax for 4 positions of u.\n3. Compute f = uv / (u + v).',
    observationHeaders: ['S.No', 'Object Dist u (cm)', 'Image Dist v (cm)', 'Focal Length f (cm)'],
    observationRows: [
      { cells: ['1', '', '', ''] },
      { cells: ['2', '', '', ''] },
      { cells: ['3', '', '', ''] },
    ],
    calculations: 'Mean focal length f = ',
    result: 'The focal length of the concave mirror is ____ cm.',
    precautions: 'Remove parallax error carefully with eye 30 cm behind needle.',
  },
  {
    id: 'tpl-che-titration',
    subjectId: 'che',
    label: 'Acid–Base Titration',
    title: 'Volumetric Titration: Oxalic Acid vs NaOH',
    aim: 'To find the molarity and strength of given NaOH solution against standard Oxalic Acid.',
    apparatus: '50 mL burette, 10 mL pipette, conical flask, funnel, phenolphthalein indicator, oxalic acid, NaOH.',
    theory: 'H₂C₂O₄ + 2NaOH → Na₂C₂O₄ + 2H₂O. Using n₁M₁V₁ = n₂M₂V₂.',
    procedure: '1. Fill burette with NaOH.\n2. Pipette 10 mL standard oxalic acid + indicator into flask.\n3. Titrate to permanent faint pink endpoint.',
    observationHeaders: ['S.No', 'Initial Burette (mL)', 'Final Burette (mL)', 'Volume Used (mL)'],
    observationRows: [
      { cells: ['1', '0.0', '', ''] },
      { cells: ['2', '', '', ''] },
      { cells: ['3', '', '', ''] },
    ],
    calculations: 'M₂ = (2 × M₁ × V₁) / V₂ = ',
    result: 'Molarity of NaOH solution = ____ mol/L.',
    precautions: 'Rinse pipette and burette with their respective solutions before filling.',
  },
  {
    id: 'tpl-che-salt',
    subjectId: 'che',
    label: 'Qualitative Salt Analysis',
    title: 'Identification of Cation & Anion in Inorganic Salt',
    aim: 'To identify one acidic radical (anion) and one basic radical (cation) in the given inorganic salt.',
    apparatus: 'Test tubes, holder, Bunsen burner, platinum wire, dilute/conc. H₂SO₄, group reagents.',
    theory: 'Preliminary physical & dry heating tests followed by wet confirmatory tests identify anions (CO₃²⁻, Cl⁻, SO₄²⁻, NO₃⁻) and cations (NH₄⁺, Pb²⁺, Cu²⁺, Fe³⁺, Al³⁺, Zn²⁺, Ca²⁺).',
    procedure: '1. Observe colour, odour, and solubility.\n2. Perform dilute H₂SO₄ and conc. H₂SO₄ tests for anions.\n3. Perform zero-to-six group analysis for cations.',
    observationHeaders: ['Experiment', 'Observation', 'Inference'],
    observationRows: [
      { cells: ['Physical appearance', '', ''] },
      { cells: ['Salt + Dil. H₂SO₄', '', ''] },
      { cells: ['Salt + NaOH / Nessler', '', ''] },
      { cells: ['Confirmatory test', '', ''] },
    ],
    calculations: 'No volumetric calculation required; confirm ionic reactions.',
    result: 'The given salt contains Acidic Radical (____) and Basic Radical (____).',
    precautions: 'Hold test tube away from face while heating.',
  },
  {
    id: 'tpl-che-ph',
    subjectId: 'che',
    label: 'pH of Solutions',
    title: 'Determination of pH Using Universal Indicator',
    aim: 'To find the pH of water, lemon juice, dilute HCl, NaOH, and baking soda solution.',
    apparatus: 'Test tubes, dropper, universal indicator / pH paper strips, standard colour chart.',
    theory: 'pH = −log₁₀[H⁺]. pH < 7 is acidic, pH = 7 neutral, pH > 7 basic.',
    procedure: '1. Take 5 mL of each sample in clean test tubes.\n2. Add 2 drops of universal indicator.\n3. Match colour against standard pH chart.',
    observationHeaders: ['Sample', 'Colour Produced', 'Approx pH', 'Nature'],
    observationRows: [
      { cells: ['Dilute HCl', '', '', 'Acidic'] },
      { cells: ['Distilled Water', '', '', 'Neutral'] },
      { cells: ['Baking Soda', '', '', 'Basic'] },
    ],
    calculations: '[H⁺] = 10^(-pH) mol/L',
    result: 'Samples successfully classified by pH.',
    precautions: 'Use clean separate droppers for each sample.',
  },
];

export const PracticalRecordsScreen: React.FC<PracticalRecordsScreenProps> = ({
  settings,
  onToggleFingerDraw,
  onOpenChemLab,
  onOpenPhysicsLab,
  onToast,
}) => {
  const subjects = settings.subjects || [];
  // Prefer Chemistry/Physics visible immediately if present
  const defaultSubjectId = useMemo(() => {
    const preferred = subjects.find((s) => s.id === 'che' || s.id === 'phy');
    return preferred?.id || subjects[0]?.id || 'phy';
  }, [subjects]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(defaultSubjectId);
  const [records, setRecords] = useState<PracticalRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSketch, setShowSketch] = useState(false);
  const [sketchPaper, setSketchPaper] = useState<PaperStyle>('grid');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showChemLinkPicker, setShowChemLinkPicker] = useState(false);
  const [chemLinkQuery, setChemLinkQuery] = useState('');
  const [showPhyLinkPicker, setShowPhyLinkPicker] = useState(false);
  const [phyLinkQuery, setPhyLinkQuery] = useState('');

  // Attachment preview state
  const [previewAttachment, setPreviewAttachment] = useState<{
    att: PracticalAttachment;
    pdfDoc?: PDFDocumentProxy;
    pdfPage?: number;
    textContent?: string;
    imageUrl?: string;
  } | null>(null);
  const [previewScale, setPreviewScale] = useState(1.0);
  const [previewFitMode, setPreviewFitMode] = useState<PdfFitMode>('fit-width');
  const [previewEffectiveScale, setPreviewEffectiveScale] = useState(1.0);

  useEffect(() => {
    dbAll<PracticalRecord>('practicals').then((all) => {
      const sorted = [...all].sort((a, b) => a.experimentNumber - b.experimentNumber || a.createdAt - b.createdAt);
      setRecords(sorted);
    });
  }, []);

  const subjectRecords = useMemo(
    () =>
      records
        .filter((r) => r.subjectId === selectedSubjectId)
        .sort((a, b) => a.experimentNumber - b.experimentNumber || a.createdAt - b.createdAt),
    [records, selectedSubjectId]
  );

  // Ensure selectedId points to a valid record in the active subject
  useEffect(() => {
    if (subjectRecords.length === 0) {
      setSelectedId(null);
    } else if (!selectedId || !subjectRecords.some((r) => r.id === selectedId)) {
      setSelectedId(subjectRecords[0].id);
    }
  }, [subjectRecords, selectedId]);

  const current = useMemo(
    () => subjectRecords.find((r) => r.id === selectedId) || null,
    [subjectRecords, selectedId]
  );

  const countBySubject = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      map.set(r.subjectId, (map.get(r.subjectId) || 0) + 1);
    }
    return map;
  }, [records]);

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);

  const linkedChemLab = useMemo(
    () =>
      current?.linkedChemLabId
        ? CBSE_46_LABS.find((l) => l.id === current.linkedChemLabId) || null
        : null,
    [current?.linkedChemLabId]
  );

  const filteredChemLabs = useMemo(() => {
    const q = chemLinkQuery.trim().toLowerCase();
    if (!q) return CBSE_46_LABS;
    return CBSE_46_LABS.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        String(l.num).includes(q)
    );
  }, [chemLinkQuery]);

  const linkedPhysicsLab = useMemo(
    () =>
      current?.linkedPhysicsLabId
        ? CBSE_30_PHYSICS_LABS.find((l) => l.id === current.linkedPhysicsLabId) || null
        : null,
    [current?.linkedPhysicsLabId]
  );

  const filteredPhysicsLabs = useMemo(() => {
    const q = phyLinkQuery.trim().toLowerCase();
    if (!q) return CBSE_30_PHYSICS_LABS;
    return CBSE_30_PHYSICS_LABS.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        String(l.num).includes(q)
    );
  }, [phyLinkQuery]);

  const persistRecord = async (updated: PracticalRecord) => {
    const stamped: PracticalRecord = { ...updated, updatedAt: Date.now() };
    setRecords((prev) => {
      const exists = prev.some((r) => r.id === stamped.id);
      return exists ? prev.map((r) => (r.id === stamped.id ? stamped : r)) : [...prev, stamped];
    });
    await dbPut('practicals', stamped);
  };

  const createNewRecord = async (tpl?: PracticalTemplate) => {
    const targetSubj = tpl ? (subjects.some((s) => s.id === tpl.subjectId) ? tpl.subjectId : selectedSubjectId) : selectedSubjectId;
    if (targetSubj !== selectedSubjectId) setSelectedSubjectId(targetSubj);
    const subjList = records.filter((r) => r.subjectId === targetSubj);
    const nextNum =
      subjList.length > 0 ? Math.max(...subjList.map((r) => r.experimentNumber)) + 1 : 1;
    const now = Date.now();
    const rec: PracticalRecord = {
      id: uid(),
      subjectId: targetSubj,
      experimentNumber: nextNum,
      title: tpl ? tpl.title : `${subjects.find((s) => s.id === targetSubj)?.name || 'Lab'} Experiment ${nextNum}`,
      date: new Date().toISOString().slice(0, 10),
      aim: tpl?.aim || '',
      apparatus: tpl?.apparatus || '',
      theory: tpl?.theory || '',
      procedure: tpl?.procedure || '',
      observationHeaders: tpl ? [...tpl.observationHeaders] : ['S.No', 'Reading 1', 'Reading 2', 'Calculated'],
      observationRows: tpl
        ? tpl.observationRows.map((row) => ({ cells: [...row.cells] }))
        : [{ cells: ['1', '', '', ''] }, { cells: ['2', '', '', ''] }],
      calculations: tpl?.calculations || '',
      result: tpl?.result || '',
      precautions: tpl?.precautions || '',
      sketchStrokes: [],
      attachments: [],
      createdAt: now,
      updatedAt: now,
    };
    await persistRecord(rec);
    setSelectedId(rec.id);
    setShowTemplates(false);
    onToast(`Created Exp ${nextNum}`);
  };

  const deleteRecord = async (id: string) => {
    const target = records.find((r) => r.id === id);
    if (target) {
      for (const att of target.attachments) {
        await dbDel('blobs', att.id);
      }
    }
    await dbDel('practicals', id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setConfirmDeleteId(null);
    onToast('Practical record deleted');
  };

  const handleAttachFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !current) return;
    setUploading(true);
    try {
      const nextAtts: PracticalAttachment[] = [...current.attachments];
      for (const file of Array.from(files)) {
        const bytes = await readFileAsBytes(file);
        const pdf =
          file.name.toLowerCase().endsWith('.pdf') ||
          file.type === 'application/pdf' ||
          hasPdfMagicBytes(bytes);
        const mimeType = pdf
          ? 'application/pdf'
          : file.type || (file.name.match(/\.(txt|csv|md|py)$/i) ? 'text/plain' : 'application/octet-stream');
        const blobId = uid();
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        const blobRec: BlobRecord = {
          id: blobId,
          data: ab,
          mimeType,
        };
        await dbPut('blobs', blobRec);
        nextAtts.push({
          id: blobId,
          name: file.name,
          mimeType,
          size: bytes.byteLength,
          addedAt: Date.now(),
        });
      }
      await persistRecord({ ...current, attachments: nextAtts });
      onToast(`Attached ${files.length} file${files.length > 1 ? 's' : ''}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to attach file');
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = async (attId: string) => {
    if (!current) return;
    await dbDel('blobs', attId);
    await persistRecord({
      ...current,
      attachments: current.attachments.filter((a) => a.id !== attId),
    });
    onToast('File removed');
  };

  const openAttachmentPreview = async (att: PracticalAttachment) => {
    const rec = await dbGet<BlobRecord>('blobs', att.id);
    if (!rec) {
      onToast('Attached file missing from storage');
      return;
    }
    if (att.mimeType === 'application/pdf' || att.name.toLowerCase().endsWith('.pdf')) {
      try {
        const pdfBytes = toPdfBytes(rec.data);
        if (!pdfBytes) {
          onToast('Stored PDF file appears corrupted');
          return;
        }
        const doc = await loadPdfDocument(pdfBytes);
        setPreviewFitMode('fit-width');
        setPreviewAttachment({ att, pdfDoc: doc, pdfPage: 1 });
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not render PDF');
      }
      return;
    }
    if (att.mimeType.startsWith('image/')) {
      const blob = new Blob([rec.data], { type: att.mimeType });
      const url = URL.createObjectURL(blob);
      setPreviewAttachment({ att, imageUrl: url });
      return;
    }
    // Text / CSV / Code fallback
    try {
      const text =
        typeof rec.data === 'string'
          ? rec.data
          : new TextDecoder().decode(new Uint8Array(rec.data));
      setPreviewAttachment({ att, textContent: text });
    } catch {
      onToast('Preview not supported for this binary file — try Download');
    }
  };

  const closePreview = () => {
    if (previewAttachment?.imageUrl) {
      URL.revokeObjectURL(previewAttachment.imageUrl);
    }
    if (previewAttachment?.pdfDoc) {
      previewAttachment.pdfDoc.destroy().catch(() => {});
    }
    setPreviewAttachment(null);
  };

  const downloadAttachment = async (att: PracticalAttachment) => {
    const rec = await dbGet<BlobRecord>('blobs', att.id);
    if (!rec) {
      onToast('File not found');
      return;
    }
    const blob = new Blob([rec.data], { type: att.mimeType || 'application/octet-stream' });
    await downloadFileOffline(att.name, blob, att.mimeType);
    onToast(`Downloaded ${att.name}`);
  };

  const exportRecordText = async (rec: PracticalRecord) => {
    const subjName = subjects.find((s) => s.id === rec.subjectId)?.name || rec.subjectId;
    const obsLines = [
      rec.observationHeaders.join(' | '),
      rec.observationHeaders.map(() => '---').join(' | '),
      ...rec.observationRows.map((r) => r.cells.join(' | ')),
    ].join('\n');
    const content = [
      `${subjName.toUpperCase()} PRACTICAL RECORD — EXPERIMENT #${rec.experimentNumber}`,
      `Title: ${rec.title}`,
      `Date: ${rec.date}`,
      '',
      `AIM:\n${rec.aim}`,
      '',
      `APPARATUS & MATERIALS:\n${rec.apparatus}`,
      '',
      `THEORY & FORMULA:\n${rec.theory}`,
      '',
      `PROCEDURE:\n${rec.procedure}`,
      '',
      `OBSERVATIONS:\n${obsLines}`,
      '',
      `CALCULATIONS:\n${rec.calculations}`,
      '',
      `RESULT:\n${rec.result}`,
      '',
      `PRECAUTIONS:\n${rec.precautions}`,
    ].join('\n');
    const safeName = `${subjName}-Exp${rec.experimentNumber}-${rec.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.txt`;
    await downloadFileOffline(safeName, content, 'text/plain');
    onToast(`Saved ${safeName}`);
  };

  const subjectTemplates = useMemo(
    () =>
      PRACTICAL_TEMPLATES.filter((t) => t.subjectId === selectedSubjectId).length > 0
        ? PRACTICAL_TEMPLATES.filter((t) => t.subjectId === selectedSubjectId)
        : PRACTICAL_TEMPLATES,
    [selectedSubjectId]
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 pb-10">
      {/* Subject Selector Strip */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-1 flex items-center gap-2 px-1">
            <FlaskConical className="h-5 w-5 text-[var(--or)]" />
            <span className="text-sm font-semibold text-[var(--ink)]">Lab Subjects</span>
          </div>
          {subjects.map((s) => {
            const active = s.id === selectedSubjectId;
            const count = countBySubject.get(s.id) || 0;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSubjectId(s.id)}
                className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition ${
                  active ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                <span aria-hidden="true">{s.icon}</span>
                <span>{s.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active ? 'bg-white/15' : 'bg-[var(--card2)] text-[var(--mute)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenChemLab && (
            <button
              type="button"
              onClick={() => onOpenChemLab(current?.linkedChemLabId, current?.id)}
              className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[var(--or)]" />
              Virtual Chemistry Lab
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              showTemplates ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Experiment Templates
          </button>
          <button
            type="button"
            onClick={() => createNewRecord()}
            className="slate-btn-or flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Experiment
          </button>
        </div>
      </div>

      {/* Collapsible Experiment Template Picker */}
      {showTemplates && (
        <div className="slate-card p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
              Quick-Fill {activeSubject?.name || ''} &amp; Lab Templates
            </span>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="slate-btn flex h-7 w-7 items-center justify-center rounded-lg"
              aria-label="Close templates"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {subjectTemplates.map((tpl) => {
              const tplSubj = subjects.find((s) => s.id === tpl.subjectId);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => createNewRecord(tpl)}
                  className="slate-subcard flex flex-col items-start gap-1 p-3 text-left transition hover:border-[var(--or)]"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--or)]">
                      {tplSubj?.name || tpl.subjectId.toUpperCase()}
                    </span>
                    <span className="text-[11px] text-[var(--mute)]">+ Use Template</span>
                  </div>
                  <div className="text-sm font-semibold text-[var(--ink)]">{tpl.label}</div>
                  <div className="line-clamp-1 text-xs text-[var(--mute)]">{tpl.aim}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split: Experiment Index + Practical Record Sheet */}
      <div className="grid gap-4 lg:grid-cols-[290px_1fr]">
        {/* Left List: Subject Experiments */}
        <aside className="slate-card flex flex-col gap-2 p-3">
          <div className="flex items-center justify-between px-1 py-1">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
              {activeSubject?.name || 'Subject'} Records ({subjectRecords.length})
            </h3>
          </div>

          {subjectRecords.length === 0 ? (
            <div className="slate-subcard p-4 text-center text-xs text-[var(--mute)]">
              No practical records in {activeSubject?.name || 'this subject'} yet. Tap{' '}
              <strong>New Experiment</strong> or pick a template above.
            </div>
          ) : (
            <div className="space-y-2">
              {subjectRecords.map((rec) => {
                const isActive = current?.id === rec.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(rec.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`flex w-full flex-col gap-1 rounded-2xl border p-3 text-left transition ${
                      isActive
                        ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                        : 'border-[var(--line)] bg-[var(--card2)] text-[var(--ink)] hover:border-[var(--or)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] opacity-80">
                      <span className="font-mono font-semibold">
                        EXP {String(rec.experimentNumber).padStart(2, '0')}
                      </span>
                      <span>{rec.date}</span>
                    </div>
                    <div className="line-clamp-2 text-sm font-semibold leading-snug">
                      {rec.title || 'Untitled Experiment'}
                    </div>
                    {rec.attachments.length > 0 && (
                      <div className="mt-0.5 text-[11px] opacity-80">
                        {rec.attachments.length} lab file{rec.attachments.length > 1 ? 's' : ''}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Editor: Structured Lab Experiment + Files */}
        <section className="slate-card space-y-5 p-4 sm:p-6">
          {!current ? (
            <div className="py-12 text-center text-sm text-[var(--mute)]">
              Select or create a practical record to log your experiment, observations, apparatus sketch, and lab files.
            </div>
          ) : (
            <>
              {/* Header Bar */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--mute)]">
                    Exp #
                    <input
                      type="number"
                      min={1}
                      value={current.experimentNumber}
                      onChange={(e) =>
                        persistRecord({
                          ...current,
                          experimentNumber: Math.max(1, parseInt(e.target.value || '1', 10)),
                        })
                      }
                      className="slate-input min-h-[38px] w-16 px-2 text-center text-sm font-semibold tabular-nums"
                    />
                  </label>
                  <input
                    type="date"
                    value={current.date}
                    onChange={(e) => persistRecord({ ...current, date: e.target.value })}
                    className="slate-input min-h-[38px] px-2.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    value={current.title}
                    onChange={(e) => persistRecord({ ...current, title: e.target.value })}
                    placeholder="Experiment title..."
                    className="slate-input min-h-[40px] min-w-[220px] flex-1 px-3 text-base font-semibold"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportRecordText(current)}
                    className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--or)]" />
                    Export
                  </button>

                  {confirmDeleteId === current.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => deleteRecord(current.id)}
                        className="min-h-[38px] rounded-xl bg-[var(--danger)] px-3 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="slate-btn min-h-[38px] rounded-xl px-2.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(current.id)}
                      aria-label="Delete practical record"
                      className="slate-btn flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Virtual Lab Link Bar (Physics Practical vs Virtual Chemistry Lab) */}
              {selectedSubjectId === 'phy' ? (
                <div className="flex flex-col gap-2.5 border-b border-[var(--line)] pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 text-xs">
                      {linkedPhysicsLab ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--or)]">
                            Linked Physics Practical #{String(linkedPhysicsLab.num).padStart(2, '0')}:
                          </span>
                          <span className="font-semibold text-[var(--ink)]">
                            {linkedPhysicsLab.title}
                          </span>
                          <span aria-hidden="true" className="text-[var(--mute)]">·</span>
                          <span className="font-mono text-[11px] text-[var(--mute)]">
                            {linkedPhysicsLab.equation}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[var(--mute)]">
                          Run interactive Physics instruments &amp; log trials directly from the separate Physics Practical workbench.
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {onOpenPhysicsLab && (
                        <button
                          type="button"
                          onClick={() => onOpenPhysicsLab(linkedPhysicsLab?.id, current.id)}
                          className="slate-btn-or flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                        >
                          <FlaskConical className="h-3.5 w-3.5" />
                          {linkedPhysicsLab ? 'Run in Physics Practical' : 'Open Physics Practical'}
                        </button>
                      )}
                      {linkedPhysicsLab && (
                        <button
                          type="button"
                          onClick={() => {
                            persistRecord({
                              ...current,
                              aim: current.aim || linkedPhysicsLab.aim,
                              apparatus: current.apparatus || linkedPhysicsLab.apparatus.join(', '),
                              theory: current.theory || linkedPhysicsLab.equation,
                              procedure:
                                current.procedure ||
                                linkedPhysicsLab.procedure.map((s, i) => `${i + 1}. ${s}`).join('\n'),
                              precautions:
                                current.precautions ||
                                linkedPhysicsLab.precautions.map((p, i) => `${i + 1}. ${p}`).join('\n'),
                            });
                            onToast('Synced Aim, Apparatus & Procedure from Physics Practical');
                          }}
                          className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-medium whitespace-nowrap"
                        >
                          Sync Procedure
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowPhyLinkPicker((v) => !v)}
                        className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                      >
                        {linkedPhysicsLab ? 'Change Physics Lab' : 'Link Physics Practical'}
                      </button>
                      {linkedPhysicsLab && (
                        <button
                          type="button"
                          onClick={() => {
                            persistRecord({ ...current, linkedPhysicsLabId: undefined });
                            onToast('Unlinked Physics Practical');
                          }}
                          className="slate-btn min-h-[34px] rounded-xl px-2.5 text-xs text-[var(--danger)] whitespace-nowrap"
                        >
                          Unlink
                        </button>
                      )}
                    </div>
                  </div>

                  {showPhyLinkPicker && (
                    <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={phyLinkQuery}
                          onChange={(e) => setPhyLinkQuery(e.target.value)}
                          placeholder="Search 30 CBSE Physics practicals..."
                          className="slate-input min-h-[36px] min-w-[220px] flex-1 px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPhyLinkPicker(false)}
                          className="slate-btn min-h-[36px] rounded-xl px-3 text-xs"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid max-h-[210px] gap-1.5 overflow-y-auto sm:grid-cols-2">
                        {filteredPhysicsLabs.map((lab) => {
                          const isLinked = current.linkedPhysicsLabId === lab.id;
                          return (
                            <button
                              key={lab.id}
                              type="button"
                              onClick={() => {
                                persistRecord({ ...current, linkedPhysicsLabId: lab.id });
                                setShowPhyLinkPicker(false);
                                onToast(`Linked Physics Practical #${String(lab.num).padStart(2, '0')}: ${lab.title}`);
                              }}
                              className={`flex flex-col items-start rounded-xl border p-2.5 text-left text-xs transition ${
                                isLinked
                                  ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                                  : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--or)]'
                              }`}
                            >
                              <span className="font-mono text-[10px] font-bold text-[var(--or)]">
                                #{String(lab.num).padStart(2, '0')} · {lab.classLevel}
                              </span>
                              <span className="font-semibold">{lab.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 border-b border-[var(--line)] pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 text-xs">
                      {linkedChemLab ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--or)]">
                            Linked Virtual Lab #{String(linkedChemLab.num).padStart(2, '0')}:
                          </span>
                          <span className="font-semibold text-[var(--ink)]">
                            {linkedChemLab.title}
                          </span>
                          <span aria-hidden="true" className="text-[var(--mute)]">·</span>
                          <span className="font-mono text-[11px] text-[var(--mute)]">
                            {linkedChemLab.equation}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[var(--mute)]">
                          Want interactive guidance &amp; readings? Link this practical record to any of the 46 Virtual Chemistry Labs.
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {linkedChemLab && onOpenChemLab && (
                        <button
                          type="button"
                          onClick={() => onOpenChemLab(linkedChemLab.id, current.id)}
                          className="slate-btn-or flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                        >
                          <FlaskConical className="h-3.5 w-3.5" />
                          Run in Virtual Lab
                        </button>
                      )}
                      {linkedChemLab && (
                        <button
                          type="button"
                          onClick={() => {
                            const pack = getLabGuidancePack({
                              activeModule: linkedChemLab.engineKind,
                              activeLab: linkedChemLab,
                              activePresetKey: linkedChemLab.presetKey,
                              checkedPrereqIds: [],
                            });
                            const apparatusText = pack.prerequisites
                              .filter((p) => p.category !== 'Setup & Safety')
                              .map((p) => `${p.label} (${p.detail})`)
                              .join('\n');
                            const procText = pack.procedureTable
                              .map((r) => `${r.stepNo}. [${r.stage}] ${r.instruction}`)
                              .join('\n');
                            persistRecord({
                              ...current,
                              aim: current.aim || linkedChemLab.aim,
                              apparatus: current.apparatus || apparatusText,
                              theory: current.theory || linkedChemLab.equation,
                              procedure: current.procedure || procText,
                              precautions:
                                current.precautions ||
                                pack.precautions.map((p, i) => `${i + 1}. ${p}`).join('\n'),
                            });
                            onToast('Filled missing Aim, Apparatus & Procedure from Virtual Lab');
                          }}
                          className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-medium whitespace-nowrap"
                        >
                          Sync Procedure &amp; Prereqs
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowChemLinkPicker((v) => !v)}
                        className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                      >
                        {linkedChemLab ? 'Change Lab Link' : 'Link Virtual Chem Lab'}
                      </button>
                      {linkedChemLab && (
                        <button
                          type="button"
                          onClick={() => {
                            persistRecord({ ...current, linkedChemLabId: undefined });
                            onToast('Unlinked Virtual Chemistry Lab');
                          }}
                          className="slate-btn min-h-[34px] rounded-xl px-2.5 text-xs text-[var(--danger)] whitespace-nowrap"
                        >
                          Unlink
                        </button>
                      )}
                    </div>
                  </div>

                  {showChemLinkPicker && (
                    <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={chemLinkQuery}
                          onChange={(e) => setChemLinkQuery(e.target.value)}
                          placeholder="Search 46 CBSE Chemistry labs to link..."
                          className="slate-input min-h-[36px] min-w-[220px] flex-1 px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowChemLinkPicker(false)}
                          className="slate-btn min-h-[36px] rounded-xl px-3 text-xs"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid max-h-[210px] gap-1.5 overflow-y-auto sm:grid-cols-2">
                        {filteredChemLabs.map((lab) => {
                          const isLinked = current.linkedChemLabId === lab.id;
                          return (
                            <button
                              key={lab.id}
                              type="button"
                              onClick={() => {
                                persistRecord({ ...current, linkedChemLabId: lab.id });
                                setShowChemLinkPicker(false);
                                onToast(`Linked to Lab #${String(lab.num).padStart(2, '0')}: ${lab.title}`);
                              }}
                              className={`flex flex-col items-start rounded-xl border p-2.5 text-left text-xs transition ${
                                isLinked
                                  ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                                  : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--or)]'
                              }`}
                            >
                              <span className="font-mono text-[10px] font-bold text-[var(--or)]">
                                #{String(lab.num).padStart(2, '0')} · {lab.classLevel}
                              </span>
                              <span className="font-semibold">{lab.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Lab Sections Grid */}
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Aim
                  </span>
                  <textarea
                    rows={3}
                    value={current.aim}
                    onChange={(e) => persistRecord({ ...current, aim: e.target.value })}
                    placeholder="Objective of the experiment..."
                    className="slate-input w-full p-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Apparatus &amp; Chemicals / Materials
                  </span>
                  <textarea
                    rows={3}
                    value={current.apparatus}
                    onChange={(e) => persistRecord({ ...current, apparatus: e.target.value })}
                    placeholder="List instruments, glassware, reagents..."
                    className="slate-input w-full p-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Theory &amp; Formula
                  </span>
                  <textarea
                    rows={3}
                    value={current.theory}
                    onChange={(e) => persistRecord({ ...current, theory: e.target.value })}
                    placeholder="Scientific law, balanced reaction, or formula..."
                    className="slate-input w-full p-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Procedure
                  </span>
                  <textarea
                    rows={3}
                    value={current.procedure}
                    onChange={(e) => persistRecord({ ...current, procedure: e.target.value })}
                    placeholder="Step-by-step experimental method..."
                    className="slate-input w-full p-3 text-sm"
                  />
                </label>
              </div>

              {/* Dynamic Observation & Readings Table */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Observations &amp; Readings Table
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        persistRecord({
                          ...current,
                          observationHeaders: [
                            ...current.observationHeaders,
                            `Col ${current.observationHeaders.length + 1}`,
                          ],
                          observationRows: current.observationRows.map((r) => ({
                            cells: [...r.cells, ''],
                          })),
                        })
                      }
                      className="slate-btn min-h-[34px] rounded-xl px-2.5 text-xs font-medium whitespace-nowrap"
                    >
                      + Column
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistRecord({
                          ...current,
                          observationRows: [
                            ...current.observationRows,
                            {
                              cells: current.observationHeaders.map((_, idx) =>
                                idx === 0 ? String(current.observationRows.length + 1) : ''
                              ),
                            },
                          ],
                        })
                      }
                      className="slate-btn-or min-h-[34px] rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap"
                    >
                      + Row
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-2">
                  <table className="w-full min-w-[460px] border-collapse text-sm">
                    <thead>
                      <tr>
                        {current.observationHeaders.map((hdr, colIdx) => (
                          <th key={colIdx} className="p-1 text-left">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={hdr}
                                onChange={(e) => {
                                  const nextHeaders = [...current.observationHeaders];
                                  nextHeaders[colIdx] = e.target.value;
                                  persistRecord({ ...current, observationHeaders: nextHeaders });
                                }}
                                className="slate-input min-h-[34px] w-full px-2 text-xs font-semibold"
                              />
                              {current.observationHeaders.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Remove column"
                                  onClick={() =>
                                    persistRecord({
                                      ...current,
                                      observationHeaders: current.observationHeaders.filter(
                                        (_, i) => i !== colIdx
                                      ),
                                      observationRows: current.observationRows.map((r) => ({
                                        cells: r.cells.filter((_, i) => i !== colIdx),
                                      })),
                                    })
                                  }
                                  className="text-[var(--mute)] hover:text-[var(--danger)]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </th>
                        ))}
                        <th className="w-8" />
                      </tr>
                    </thead>
                    <tbody>
                      {current.observationRows.map((row, rowIdx) => (
                        <tr key={rowIdx}>
                          {current.observationHeaders.map((_, colIdx) => (
                            <td key={colIdx} className="p-1">
                              <input
                                type="text"
                                value={row.cells[colIdx] ?? ''}
                                onChange={(e) => {
                                  const nextRows = current.observationRows.map((r, ri) =>
                                    ri === rowIdx
                                      ? {
                                          cells: current.observationHeaders.map((__, ci) =>
                                            ci === colIdx ? e.target.value : r.cells[ci] ?? ''
                                          ),
                                        }
                                      : r
                                  );
                                  persistRecord({ ...current, observationRows: nextRows });
                                }}
                                className="slate-input min-h-[34px] w-full px-2 text-xs tabular-nums"
                              />
                            </td>
                          ))}
                          <td className="p-1 text-center">
                            {current.observationRows.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove row"
                                onClick={() =>
                                  persistRecord({
                                    ...current,
                                    observationRows: current.observationRows.filter(
                                      (_, ri) => ri !== rowIdx
                                    ),
                                  })
                                }
                                className="text-[var(--mute)] hover:text-[var(--danger)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Calculations, Result & Precautions */}
              <div className="grid gap-4 md:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Calculations
                  </span>
                  <textarea
                    rows={3}
                    value={current.calculations}
                    onChange={(e) => persistRecord({ ...current, calculations: e.target.value })}
                    placeholder="Substitute readings and compute..."
                    className="slate-input w-full p-3 font-mono text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Result
                  </span>
                  <textarea
                    rows={3}
                    value={current.result}
                    onChange={(e) => persistRecord({ ...current, result: e.target.value })}
                    placeholder="Final measured value & conclusion..."
                    className="slate-input w-full p-3 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Precautions
                  </span>
                  <textarea
                    rows={3}
                    value={current.precautions}
                    onChange={(e) => persistRecord({ ...current, precautions: e.target.value })}
                    placeholder="Safety & accuracy precautions..."
                    className="slate-input w-full p-3 text-sm"
                  />
                </label>
              </div>

              {/* Optional Apparatus / Circuit Stylus Diagram */}
              <div className="slate-subcard p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <PenTool className="h-4 w-4 text-[var(--or)]" />
                    <span>Apparatus / Circuit / Ray Diagram Sketch</span>
                    {current.sketchStrokes && current.sketchStrokes.length > 0 && (
                      <span className="rounded-full bg-[var(--card)] px-2 py-0.5 text-[11px] text-[var(--mute)]">
                        {current.sketchStrokes.length} strokes
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSketch((v) => !v)}
                    className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold"
                  >
                    {showSketch ? 'Hide Canvas' : 'Draw Diagram'}
                  </button>
                </div>

                {showSketch && (
                  <div className="mt-3">
                    <StylusCanvas
                      strokes={current.sketchStrokes || []}
                      paper={sketchPaper}
                      fingerDraw={!!settings.fingerDraw}
                      onToggleFingerDraw={onToggleFingerDraw}
                      onChangeStrokes={(next: Stroke[]) =>
                        persistRecord({ ...current, sketchStrokes: next })
                      }
                      onChangePaper={setSketchPaper}
                      onToast={onToast}
                    />
                  </div>
                )}
              </div>

              {/* Practical Files & Attachments */}
              <div className="slate-subcard space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--or)]" />
                    <span className="text-sm font-semibold text-[var(--ink)]">
                      Practical Files &amp; Lab Attachments ({current.attachments.length})
                    </span>
                  </div>

                  <label className="slate-btn-inv inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap">
                    <FilePlus2 className="h-4 w-4" />
                    {uploading ? 'Attaching...' : 'Attach Lab File (PDF / Image / TXT)'}
                    <input
                      type="file"
                      multiple
                      accept="application/pdf,.pdf,image/*,text/plain,.txt,.csv,.md,*/*"
                      className="hidden"
                      onChange={(e) => {
                        handleAttachFiles(e.target.files);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>

                {current.attachments.length === 0 ? (
                  <p className="text-xs text-[var(--mute)]">
                    Attach PDF lab manuals, titration/graph photos, or CSV observation sheets to keep everything offline under this experiment.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {current.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--ink)]">
                            {att.name}
                          </div>
                          <div className="text-[11px] text-[var(--mute)]">
                            {fmtBytes(att.size)} · {new Date(att.addedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openAttachmentPreview(att)}
                            aria-label={`Preview ${att.name}`}
                            className="slate-btn flex h-8 w-8 items-center justify-center rounded-lg text-[var(--or)]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadAttachment(att)}
                            aria-label={`Download ${att.name}`}
                            className="slate-btn flex h-8 w-8 items-center justify-center rounded-lg"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAttachment(att.id)}
                            aria-label={`Remove ${att.name}`}
                            className="slate-btn flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Offline File Preview Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="slate-card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden p-4">
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2.5">
              <div className="truncate text-base font-semibold text-[var(--ink)]">
                {previewAttachment.att.name}
              </div>
              <button
                type="button"
                onClick={closePreview}
                className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto">
              {previewAttachment.pdfDoc && (
                <div className="flex w-full flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      disabled={(previewAttachment.pdfPage || 1) <= 1}
                      onClick={() =>
                        setPreviewAttachment((p) =>
                          p ? { ...p, pdfPage: Math.max(1, (p.pdfPage || 1) - 1) } : p
                        )
                      }
                      className="slate-btn flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </button>
                    <span className="px-1.5 text-xs font-medium tabular-nums text-[var(--mute)]">
                      Page {previewAttachment.pdfPage} of {previewAttachment.pdfDoc.numPages}
                    </span>
                    <button
                      type="button"
                      disabled={
                        (previewAttachment.pdfPage || 1) >= previewAttachment.pdfDoc.numPages
                      }
                      onClick={() =>
                        setPreviewAttachment((p) =>
                          p && p.pdfDoc
                            ? {
                                ...p,
                                pdfPage: Math.min(p.pdfDoc.numPages, (p.pdfPage || 1) + 1),
                              }
                            : p
                        )
                      }
                      className="slate-btn flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs disabled:opacity-40"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(
                          0.35,
                          +((previewEffectiveScale || previewScale) - 0.15).toFixed(2)
                        );
                        setPreviewFitMode('custom');
                        setPreviewScale(next);
                      }}
                      aria-label="Zoom out PDF"
                      className="slate-btn flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFitMode('fit-width')}
                      className="min-h-[36px] px-1.5 text-xs font-medium tabular-nums text-[var(--ink)]"
                      title="Reset to Fit Width"
                    >
                      {Math.round((previewEffectiveScale || previewScale) * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(
                          3.0,
                          +((previewEffectiveScale || previewScale) + 0.15).toFixed(2)
                        );
                        setPreviewFitMode('custom');
                        setPreviewScale(next);
                      }}
                      aria-label="Zoom in PDF"
                      className="slate-btn flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFitMode('fit-width')}
                      className={`min-h-[36px] rounded-xl px-2.5 text-xs font-medium whitespace-nowrap ${
                        previewFitMode === 'fit-width' ? 'slate-btn-inv' : 'slate-btn'
                      }`}
                    >
                      Fit Width
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewFitMode('fit-page')}
                      className={`min-h-[36px] rounded-xl px-2.5 text-xs font-medium whitespace-nowrap ${
                        previewFitMode === 'fit-page' ? 'slate-btn-inv' : 'slate-btn'
                      }`}
                    >
                      Fit Page
                    </button>
                  </div>
                  <AnnotatablePdfCanvas
                    pdfDoc={previewAttachment.pdfDoc}
                    pageNum={previewAttachment.pdfPage || 1}
                    scale={previewScale}
                    fitMode={previewFitMode}
                    strokes={[]}
                    fingerDraw={false}
                    hideToolbar
                    viewportClassName="h-[68vh] min-h-[360px]"
                    externalTool="read"
                    onChangeScale={setPreviewScale}
                    onChangeFitMode={setPreviewFitMode}
                    onEffectiveScaleChange={setPreviewEffectiveScale}
                    onChangeStrokes={() => {}}
                    onToast={onToast}
                  />
                </div>
              )}

              {previewAttachment.imageUrl && (
                <div className="flex justify-center">
                  <img
                    src={previewAttachment.imageUrl}
                    alt={previewAttachment.att.name}
                    className="max-h-[72vh] rounded-xl object-contain"
                  />
                </div>
              )}

              {previewAttachment.textContent !== undefined && (
                <pre className="whitespace-pre-wrap rounded-xl bg-[var(--card2)] p-4 font-mono text-xs text-[var(--ink)]">
                  {previewAttachment.textContent}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
