import React, { useEffect, useRef, useState } from 'react';
import { Cpu, Download, ExternalLink, FileArchive, Fingerprint, KeyRound, Lock, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { AppSettings, PaperStyle, Subject } from '../types';
import {
  exportFullBackup,
  fmtBytes,
  getStorageInfo,
  hashPassword,
  hashPin,
  importFullBackup,
  requestPersistStorage,
  uid,
  type FullBackupPayload,
} from '../db/studyDb';
import {
  getBiometricCapabilities,
  openFingerprintRegistrationApp,
  type BiometricCapabilities,
} from '../utils/biometricLock';
import { ConfirmModal, PinModal } from '../components/PinModal';
import { OcrEngineModal } from '../components/OcrEngineModal';
import { PalmSensitivitySlider } from '../components/PalmSensitivitySlider';
import { ocrCoordinator, type OcrEngineState } from '../ocr/ocrRouter';
import { downloadFileOffline } from '../utils/nativeBridge';
import { exportAllNotesAndFlashcardsZip } from '../utils/offlineZipPdf';
import {
  getPreferredSmolVariant,
  setPreferredSmolVariant,
  type SmolLm2Variant,
} from '../ai/modelRouter';

const COLORS = ['#0c0c0c', '#ff6b1a', '#2e86ab', '#2a9d8f', '#5b5f97', '#3da35d', '#a23b72', '#c0392b'];
const ICONS = ['🔭', '🧪', '📐', '🌱', '📖', '✒️', '🌍', '💻', '🎨', '🎵', '📚', '🏛️'];

const PRESET_SUBJECTS: Array<{ name: string; icon: string; color: string }> = [
  { name: 'Computer Science', icon: '💻', color: '#0c0c0c' },
  { name: 'History', icon: '🏛️', color: '#8d6e63' },
  { name: 'Geography', icon: '🌍', color: '#2a9d8f' },
  { name: 'Economics', icon: '📚', color: '#5b5f97' },
  { name: 'Art', icon: '🎨', color: '#ff6b1a' },
  { name: 'Music', icon: '🎵', color: '#a23b72' },
];

interface SettingsScreenProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onCancelGate: () => void;
  onLockNow?: () => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onSaveSettings,
  onCancelGate,
  onLockNow,
  onToast,
  onDataChange,
}) => {
  // Only require PIN gate if user explicitly configured a PIN
  const [unlocked, setUnlocked] = useState(!settings.pin);
  const [changingPin, setChangingPin] = useState(false);
  const [storage, setStorage] = useState<{
    usage: number | null;
    quota: number | null;
    persisted: boolean | null;
  }>({ usage: null, quota: null, persisted: null });
  const [workSubjects, setWorkSubjects] = useState<Subject[]>(settings.subjects);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectIcon, setNewSubjectIcon] = useState('📚');
  const [newSubjectColor, setNewSubjectColor] = useState(COLORS[1]);
  const [removeTarget, setRemoveTarget] = useState<number | null>(null);
  const [exportingZip, setExportingZip] = useState(false);
  const [zipStatus, setZipStatus] = useState('');
  const [showOcrModal, setShowOcrModal] = useState(false);
  const [ocrState, setOcrState] = useState<OcrEngineState>(() => ocrCoordinator.getState());
  const [smolVariant, setSmolVariant] = useState<SmolLm2Variant>(() => getPreferredSmolVariant());
  const [newAppPw, setNewAppPw] = useState('');
  const [confirmAppPw, setConfirmAppPw] = useState('');
  const [bioCap, setBioCap] = useState<BiometricCapabilities>({
    available: false,
    enrolled: false,
    source: 'none',
    message: 'Checking fingerprint support...',
  });
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const refreshStorage = () => {
    getStorageInfo().then(setStorage);
  };

  useEffect(() => {
    if (unlocked) refreshStorage();
  }, [unlocked]);

  useEffect(() => {
    setWorkSubjects(settings.subjects);
  }, [settings.subjects]);

  useEffect(() => {
    return ocrCoordinator.subscribe(setOcrState);
  }, []);

  useEffect(() => {
    getBiometricCapabilities().then(setBioCap);
  }, []);

  if (!unlocked && settings.pin) {
    return (
      <PinModal
        title="Enter Settings PIN"
        subtitle="Settings are locked with your PIN."
        onCancel={onCancelGate}
        onSubmit={(val) => {
          if (val && hashPin(val) === settings.pin) {
            setUnlocked(true);
          } else {
            onToast('Wrong PIN');
            onCancelGate();
          }
        }}
      />
    );
  }

  const handleAddSubjectNotebook = async (name: string, icon: string, color: string) => {
    const cleanName = name.trim();
    if (!cleanName) {
      onToast('Enter a subject name first');
      return;
    }
    const created: Subject = {
      id: uid(),
      name: cleanName,
      icon,
      color,
    };
    const next = [...workSubjects, created];
    setWorkSubjects(next);
    await onSaveSettings({ ...settings, subjects: next });
    setNewSubjectName('');
    onDataChange();
    onToast(`Added "${cleanName}" notebook`);
  };

  const handleExportBackup = async () => {
    const payload = await exportFullBackup();
    const json = JSON.stringify(payload, null, 2);
    await downloadFileOffline(
      `slate-backup-${new Date().toISOString().slice(0, 10)}.json`,
      json,
      'application/json'
    );
    onToast('Offline backup downloaded');
  };

  const handleExportPdfZip = async () => {
    if (exportingZip) return;
    setExportingZip(true);
    setZipStatus('Preparing export...');
    try {
      const summary = await exportAllNotesAndFlashcardsZip(settings.subjects, setZipStatus);
      const blob = new Blob([summary.zipBytes.buffer as ArrayBuffer], {
        type: 'application/zip',
      });
      await downloadFileOffline(summary.filename, blob, 'application/zip');
      onToast(
        `Exported ZIP: ${summary.notebookPdfCount} notebook PDFs (${summary.pageCount} pages), ${summary.flashcardCount} flashcards & JSON backup`
      );
    } catch (err) {
      onToast('Export failed: ' + (err instanceof Error ? err.message : 'Error'));
    } finally {
      setExportingZip(false);
      setZipStatus('');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as FullBackupPayload;
      await importFullBackup(parsed);
      await onSaveSettings(parsed.settings);
      onDataChange();
      onToast('Backup restored successfully');
    } catch (err) {
      onToast('Restore failed: ' + (err instanceof Error ? err.message : 'Invalid file'));
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const pctUsed =
    storage.quota && storage.usage !== null
      ? Math.min(100, (storage.usage / storage.quota) * 100)
      : 0;

  const existingNamesLower = new Set(workSubjects.map((s) => s.name.trim().toLowerCase()));
  const availablePresets = PRESET_SUBJECTS.filter(
    (p) => !existingNamesLower.has(p.name.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-10">
      {/* Subject Notebooks Manager */}
      <div className="slate-card space-y-4 p-5">
        <div>
          <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">Subject Notebooks</h2>
          <p className="mt-1 text-sm text-[var(--mute)]">
            Add separate notebooks for new subjects or customize icons and names. Changes appear right away under My Notebooks.
          </p>
        </div>

        {/* Add New Subject Notebook Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddSubjectNotebook(newSubjectName, newSubjectIcon, newSubjectColor);
          }}
          className="slate-subcard space-y-3 p-4"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              aria-label="New subject notebook name"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="New subject notebook name (e.g. History, Coding)..."
              className="slate-input min-h-[44px] min-w-[200px] flex-1 px-3.5 text-sm font-medium"
            />
            <button
              type="submit"
              className="slate-btn-or flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Subject Notebook
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-[var(--mute)]">Icon:</span>
              {ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setNewSubjectIcon(ic)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition ${
                    newSubjectIcon === ic
                      ? 'border-[var(--or)] bg-[var(--or-soft)] scale-105'
                      : 'border-[var(--line)] bg-[var(--card)]'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-[var(--mute)]">Color:</span>
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => setNewSubjectColor(c)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    newSubjectColor === c
                      ? 'border-[var(--or)] scale-110'
                      : 'border-[var(--card)] opacity-80'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {availablePresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-2.5">
              <span className="mr-1 text-xs font-medium text-[var(--mute)]">Quick add:</span>
              {availablePresets.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleAddSubjectNotebook(preset.name, preset.icon, preset.color)}
                  className="slate-btn flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <span>{preset.icon}</span>
                  <span>+ {preset.name}</span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Existing Subject Notebooks */}
        <div className="space-y-2.5">
          {workSubjects.map((s, idx) => (
            <div key={s.id} className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                aria-label="Cycle subject color"
                onClick={() => {
                  const next = [...workSubjects];
                  next[idx] = {
                    ...s,
                    color: COLORS[(COLORS.indexOf(s.color) + 1) % COLORS.length],
                  };
                  setWorkSubjects(next);
                }}
                className="h-11 w-11 shrink-0 rounded-xl border border-[var(--line)] shadow-xs"
                style={{ backgroundColor: s.color }}
                title="Tap to change notebook color"
              />
              <button
                type="button"
                onClick={() => {
                  const next = [...workSubjects];
                  next[idx] = {
                    ...s,
                    icon: ICONS[(ICONS.indexOf(s.icon) + 1) % ICONS.length],
                  };
                  setWorkSubjects(next);
                }}
                className="slate-btn flex min-h-[44px] min-w-[48px] items-center justify-center rounded-xl text-xl"
                title="Tap to change notebook icon"
              >
                {s.icon}
              </button>
              <input
                type="text"
                aria-label={`Subject name for ${s.name}`}
                value={s.name}
                onChange={(e) => {
                  const next = [...workSubjects];
                  next[idx] = { ...s, name: e.target.value };
                  setWorkSubjects(next);
                }}
                className="slate-input min-h-[44px] min-w-[140px] flex-1 px-3 text-base"
              />
              <button
                type="button"
                onClick={() => setRemoveTarget(idx)}
                className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[var(--danger-bg)] px-3.5 text-sm font-medium text-[var(--danger)] whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-4 w-4" />
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={async () => {
              const clean = workSubjects.filter((s) => s.name.trim().length > 0);
              await onSaveSettings({ ...settings, subjects: clean });
              onDataChange();
              onToast('Saved subject notebooks');
            }}
            className="slate-btn-inv min-h-[44px] rounded-xl px-5 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Save Changes
          </button>
        </div>
      </div>

      {/* Options */}
      <div className="slate-card space-y-3 p-5">
        <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">Options</h2>

        <div className="flex items-center justify-between gap-4 py-1">
          <span className="text-base text-[var(--ink)]">Keep screen awake while reading</span>
          <button
            type="button"
            onClick={() => onSaveSettings({ ...settings, keepAwake: !settings.keepAwake })}
            className={`min-h-[42px] min-w-[76px] rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 ${
              settings.keepAwake ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            {settings.keepAwake ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <span className="text-base text-[var(--ink)]">
            Allow finger drawing (default: stylus only)
          </span>
          <button
            type="button"
            onClick={() => onSaveSettings({ ...settings, fingerDraw: !settings.fingerDraw })}
            className={`min-h-[42px] min-w-[76px] rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 ${
              settings.fingerDraw ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            {settings.fingerDraw ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 py-1">
          <span className="text-base text-[var(--ink)]">
            Palm rejection sensitivity (max tip size)
          </span>
          <PalmSensitivitySlider
            onChange={(px) => onSaveSettings({ ...settings, palmSensitivityPx: px })}
          />
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <span className="text-base text-[var(--ink)]">Default notebook paper</span>
          <select
            aria-label="Default paper style"
            value={settings.defaultPaper || 'ruled'}
            onChange={(e) =>
              onSaveSettings({ ...settings, defaultPaper: e.target.value as PaperStyle })
            }
            className="slate-input min-h-[42px] px-3 text-sm font-medium"
          >
            <option value="ruled">Ruled</option>
            <option value="grid">Grid</option>
            <option value="dot">Dots</option>
            <option value="axes">XY Axes</option>
            <option value="isometric">3D Iso</option>
            <option value="blank">Blank</option>
          </select>
        </div>
      </div>

      {/* Offline Handwriting OCR */}
      <div className="slate-card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">
              Offline Handwriting OCR
            </h2>
            <p className="mt-1 text-sm text-[var(--mute)]">
              Configure Android ML Kit Digital Ink, lightweight ONNX neural OCR models, or custom .onnx imports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOcrModal(true)}
            className="slate-btn-inv flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Cpu className="h-4 w-4 text-[var(--or)]" />
            Manage OCR Engines
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-[var(--mute)]">
          <span className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2.5 py-1">
            Priority: {ocrState.preference.toUpperCase()}
          </span>
          <span className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2.5 py-1">
            Android ML Kit: {ocrState.androidInkDownloaded ? 'Ready Offline' : ocrState.androidBridgeAvailable ? 'Not Downloaded' : 'APK Only'}
          </span>
          <span className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2.5 py-1">
            ONNX Models: {ocrState.storedOnnxModels.length} cached
          </span>
        </div>
      </div>

      {/* Offline AI Model Routing */}
      <div className="slate-card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">
              Offline AI Model Routing
            </h2>
            <p className="mt-1 text-sm text-[var(--mute)]">
              Maths &amp; Science route to <strong>SmolLM2</strong> (Hybrid BM25+Vector RAG, 150–250 token sections, 0.34 cutoff). Languages route to the <strong>Regular Model</strong>, and simple definitions skip RAG.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['SmolLM2-360M-Instruct', 'SmolLM2-135M-Instruct'] as SmolLm2Variant[]).map((variant) => {
            const active = smolVariant === variant;
            return (
              <button
                key={variant}
                type="button"
                onClick={() => {
                  setPreferredSmolVariant(variant);
                  setSmolVariant(variant);
                  onToast(
                    variant === 'SmolLM2-135M-Instruct'
                      ? 'Maths & Science set to SmolLM2-135M (Low RAM)'
                      : 'Maths & Science set to SmolLM2-360M-Instruct'
                  );
                }}
                className={
                  active
                    ? 'slate-btn-inv flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold'
                    : 'slate-btn flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold'
                }
              >
                {variant === 'SmolLM2-135M-Instruct'
                  ? 'SmolLM2-135M (Low RAM 3 GB)'
                  : 'SmolLM2-360M-Instruct (Default)'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Storage */}
      <div className="slate-card p-5">
        <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">Storage</h2>
        <p className="mt-2 text-sm text-[var(--ink)] tabular-nums">
          {storage.quota
            ? `Used ${fmtBytes(storage.usage)} of ${fmtBytes(storage.quota)} (free ${fmtBytes(
                storage.quota - (storage.usage || 0)
              )})`
            : 'Storage size not reported by this WebView'}
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--card2)] border border-[var(--line)]">
          <div className="h-full bg-[var(--or)]" style={{ width: `${pctUsed}%` }} />
        </div>
        {storage.persisted !== null && (
          <p className="mt-2 text-xs text-[var(--mute)]">
            {storage.persisted
              ? 'Persistent storage: on'
              : 'Persistent storage: off (Android may clear browser cache if space runs very low)'}
          </p>
        )}
        <div className="mt-3">
          <button
            type="button"
            onClick={async () => {
              const ok = await requestPersistStorage();
              onToast(ok ? 'Storage is now persistent' : 'Not granted by this device');
              refreshStorage();
            }}
            className="slate-btn-inv flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
          >
            <ShieldCheck className="h-4 w-4 text-[var(--or)]" />
            Keep my data safe
          </button>
        </div>
      </div>

      {/* Offline Backup & PDF ZIP Export */}
      <div className="slate-card space-y-3 p-5">
        <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">
          Export &amp; Local Backup
        </h2>
        <p className="text-sm text-[var(--mute)]">
          Export all handwritten notes, typed notes, and flashcards as readable PDFs inside a single offline ZIP file—along with a JSON backup.
        </p>

        {zipStatus && (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3.5 py-2 text-xs font-medium text-[var(--ink)]">
            {zipStatus}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={exportingZip}
            onClick={handleExportPdfZip}
            className="slate-btn-inv flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap disabled:opacity-60"
          >
            <FileArchive className="h-4 w-4" />
            {exportingZip ? 'Building PDF ZIP...' : 'Export Notes & Flashcards (PDF ZIP)'}
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="slate-btn flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export JSON Only
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="slate-btn flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Restore Backup
          </button>
        </div>
      </div>

      {/* App Entry Lock & Fingerprint */}
      <div className="slate-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">
              App Lock &amp; Fingerprint
            </h2>
            <p className="mt-1 text-sm text-[var(--mute)]">
              Require Fingerprint unlock when entering Slate. Automatically redirects to your App Password after 2 failed fingerprint scans.
            </p>
          </div>
          {onLockNow && (
            <button
              type="button"
              onClick={onLockNow}
              className="slate-btn-inv flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--or)]" />
              Lock App Now
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <span className="text-sm font-medium text-[var(--ink)]">
            Require lock when entering app
          </span>
          <button
            type="button"
            onClick={() =>
              onSaveSettings({
                ...settings,
                appLockEnabled: settings.appLockEnabled === false,
              })
            }
            className={`min-h-[40px] min-w-[76px] rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 ${
              settings.appLockEnabled !== false ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            {settings.appLockEnabled !== false ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-1">
          <div>
            <div className="text-sm font-medium text-[var(--ink)]">Fingerprint option on entry</div>
            <div className="text-xs text-[var(--mute)]">{bioCap.message}</div>
          </div>
          <button
            type="button"
            onClick={() =>
              onSaveSettings({
                ...settings,
                fingerprintEnabled: settings.fingerprintEnabled === false,
              })
            }
            className={`min-h-[40px] min-w-[76px] rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 ${
              settings.fingerprintEnabled !== false ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            {settings.fingerprintEnabled !== false ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--card2)] p-3.5">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
              <Fingerprint className="h-4 w-4 text-[var(--or)]" />
              <span>Fingerprint registration lives in a separate app</span>
            </div>
            <p className="text-xs text-[var(--mute)]">
              Register your finger in the companion Slate Fingerprint app or device Security settings—Slate opens automatically when touched.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const res = openFingerprintRegistrationApp();
              if (!res.launched) {
                onToast('Launch the separate Slate Fingerprint app or Android Security settings');
              }
            }}
            className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[var(--or)]" />
            Open Fingerprint App
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const pw = newAppPw.trim();
            if (pw.length < 4) {
              onToast('App password must be at least 4 characters');
              return;
            }
            if (pw !== confirmAppPw.trim()) {
              onToast('Passwords do not match');
              return;
            }
            const hashed = await hashPassword(pw);
            await onSaveSettings({
              ...settings,
              appLockEnabled: true,
              appPasswordHash: hashed,
            });
            setNewAppPw('');
            setConfirmAppPw('');
            onToast('App password saved');
          }}
          className="slate-subcard space-y-3 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--ink)]">
              {settings.appPasswordHash ? 'Change App Password' : 'Set App Password (Fallback)'}
            </span>
            {settings.appPasswordHash && (
              <span className="rounded-lg bg-[var(--card)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ok,#15803d)]">
                Configured
              </span>
            )}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="password"
              value={newAppPw}
              onChange={(e) => setNewAppPw(e.target.value)}
              placeholder="New password (4+ chars)..."
              className="slate-input min-h-[42px] px-3 text-sm"
            />
            <input
              type="password"
              value={confirmAppPw}
              onChange={(e) => setConfirmAppPw(e.target.value)}
              placeholder="Confirm password..."
              className="slate-input min-h-[42px] px-3 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {settings.appPasswordHash ? 'Update App Password' : 'Save App Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Optional Settings PIN */}
      <div className="slate-card space-y-3 p-5">
        <h2 className="font-serif-display italic text-2xl text-[var(--ink)]">Settings PIN</h2>
        <p className="text-sm text-[var(--mute)]">
          {settings.pin
            ? 'PIN protection is currently enabled.'
            : 'Optional: lock Settings with a 4+ digit PIN.'}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setChangingPin(true)}
            className="slate-btn flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
          >
            <KeyRound className="h-4 w-4" />
            {settings.pin ? 'Change PIN' : 'Set Settings PIN'}
          </button>
          {settings.pin && (
            <button
              type="button"
              onClick={async () => {
                await onSaveSettings({ ...settings, pin: undefined });
                onToast('Settings PIN removed');
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--danger-bg)] px-4 text-sm font-semibold text-[var(--danger)] whitespace-nowrap"
            >
              Remove PIN
            </button>
          )}
        </div>
      </div>

      {changingPin && (
        <PinModal
          title="New PIN (4 or more digits)"
          onCancel={() => setChangingPin(false)}
          onSubmit={async (v) => {
            if (v && v.length >= 4) {
              await onSaveSettings({ ...settings, pin: hashPin(v) });
              setChangingPin(false);
              onToast('PIN saved');
            } else {
              onToast('PIN too short');
            }
          }}
        />
      )}

      {removeTarget !== null && workSubjects[removeTarget] && (
        <ConfirmModal
          message={`Remove ${workSubjects[removeTarget].name}? Its notebook pages stay stored safely.`}
          confirmLabel="Remove"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={async () => {
            const next = workSubjects.filter((_, i) => i !== removeTarget);
            setWorkSubjects(next);
            setRemoveTarget(null);
            await onSaveSettings({ ...settings, subjects: next });
            onDataChange();
            onToast('Subject notebook removed');
          }}
        />
      )}
      <OcrEngineModal
        open={showOcrModal}
        fingerDraw={!!settings.fingerDraw}
        onToggleFingerDraw={() => onSaveSettings({ ...settings, fingerDraw: !settings.fingerDraw })}
        onClose={() => setShowOcrModal(false)}
        onToast={onToast}
      />
    </div>
  );
};
