import type { Stroke } from '../types';
import {
  deleteAndroidInkModel,
  downloadAndroidInkModel,
  isAndroidDigitalInkAvailable,
  isAndroidInkDownloaded,
  recognizeWithAndroidDigitalInk,
} from './androidDigitalInk';
import {
  deleteStoredOnnxModel,
  downloadCatalogOnnxModel,
  getActiveOnnxModelId,
  importCustomOnnxModel,
  listStoredOnnxModels,
  ONNX_OCR_CATALOG,
  recognizeStrokesWithOnnx,
  setActiveOnnxModelId,
  type OnnxOcrCatalogModel,
  type StoredOnnxOcrModel,
} from './onnxOcrEngine';

export type OcrEnginePreference = 'auto' | 'mlkit' | 'onnx' | 'builtin';

export interface OcrEngineState {
  preference: OcrEnginePreference;
  androidBridgeAvailable: boolean;
  androidInkDownloaded: boolean;
  storedOnnxModels: Array<Omit<StoredOnnxOcrModel, 'bytes'>>;
  activeOnnxModelId: string | null;
  busyLabel: string | null;
  downloadProgress: number;
  lastUsedEngineLabel: string;
}

const PREF_KEY = 'slate_ocr_engine_pref_v1';

function loadPreference(): OcrEnginePreference {
  try {
    const v = localStorage.getItem(PREF_KEY);
    if (v === 'auto' || v === 'mlkit' || v === 'onnx' || v === 'builtin') return v;
  } catch {
    // Ignore
  }
  return 'auto';
}

class OcrEngineCoordinator {
  private state: OcrEngineState = {
    preference: loadPreference(),
    androidBridgeAvailable: isAndroidDigitalInkAvailable(),
    androidInkDownloaded: false,
    storedOnnxModels: [],
    activeOnnxModelId: getActiveOnnxModelId(),
    busyLabel: null,
    downloadProgress: 0,
    lastUsedEngineLabel: 'Built-in Offline Ink Engine',
  };

  private listeners = new Set<(s: OcrEngineState) => void>();
  private initialized = false;

  getState(): OcrEngineState {
    return this.state;
  }

  subscribe(cb: (s: OcrEngineState) => void): () => void {
    this.listeners.add(cb);
    cb(this.state);
    if (!this.initialized) {
      this.initialized = true;
      void this.refreshStatus();
    }
    return () => {
      this.listeners.delete(cb);
    };
  }

  private setState(patch: Partial<OcrEngineState>) {
    this.state = { ...this.state, ...patch };
    for (const cb of this.listeners) cb(this.state);
  }

  setPreference(pref: OcrEnginePreference) {
    try {
      localStorage.setItem(PREF_KEY, pref);
    } catch {
      // Ignore
    }
    this.setState({ preference: pref });
  }

  async refreshStatus(): Promise<OcrEngineState> {
    const androidBridgeAvailable = isAndroidDigitalInkAvailable();
    const [androidInkDownloaded, storedOnnxModels] = await Promise.all([
      androidBridgeAvailable ? isAndroidInkDownloaded('en-US') : Promise.resolve(false),
      listStoredOnnxModels(),
    ]);
    this.setState({
      androidBridgeAvailable,
      androidInkDownloaded,
      storedOnnxModels,
      activeOnnxModelId: getActiveOnnxModelId() || storedOnnxModels[0]?.id || null,
    });
    return this.state;
  }

  async installAndroidInk(): Promise<{ ok: boolean; error?: string }> {
    this.setState({ busyLabel: 'Downloading Android Digital Ink (~20 MB)...', downloadProgress: 40 });
    try {
      const res = await downloadAndroidInkModel('en-US');
      await this.refreshStatus();
      if (res.ok) {
        this.setState({ lastUsedEngineLabel: 'Android ML Kit Digital Ink' });
      }
      return res;
    } finally {
      this.setState({ busyLabel: null, downloadProgress: 0 });
    }
  }

  async removeAndroidInk(): Promise<void> {
    await deleteAndroidInkModel('en-US');
    await this.refreshStatus();
  }

  async installCatalogOnnx(spec: OnnxOcrCatalogModel): Promise<void> {
    this.setState({ busyLabel: `Downloading ${spec.name}...`, downloadProgress: 5 });
    try {
      await downloadCatalogOnnxModel(spec, (pct) => {
        this.setState({ downloadProgress: pct });
      });
      await this.refreshStatus();
    } finally {
      this.setState({ busyLabel: null, downloadProgress: 0 });
    }
  }

  async importCustomOnnx(params: {
    name: string;
    onnxBytes: ArrayBuffer;
    charsetText?: string;
  }): Promise<StoredOnnxOcrModel> {
    this.setState({ busyLabel: `Verifying ${params.name}...`, downloadProgress: 60 });
    try {
      const stored = await importCustomOnnxModel(params);
      await this.refreshStatus();
      return stored;
    } finally {
      this.setState({ busyLabel: null, downloadProgress: 0 });
    }
  }

  selectOnnxModel(id: string) {
    setActiveOnnxModelId(id);
    this.setState({ activeOnnxModelId: id });
  }

  async removeOnnxModel(id: string): Promise<void> {
    await deleteStoredOnnxModel(id);
    await this.refreshStatus();
  }

  async recognizeWithBestNeuralEngine(
    penStrokes: Stroke[],
    builtinFallback: (strokes: Stroke[]) => Promise<string>
  ): Promise<{ text: string; engineLabel: string }> {
    const pref = this.state.preference;

    if (pref === 'builtin') {
      const text = await builtinFallback(penStrokes);
      this.setState({ lastUsedEngineLabel: 'Built-in Offline Ink Engine' });
      return { text, engineLabel: 'Built-in Offline Ink Engine' };
    }

    // Tier 1: Android ML Kit Digital Ink Recognition (native offline neural ink)
    if (pref === 'auto' || pref === 'mlkit') {
      if (isAndroidDigitalInkAvailable()) {
        const downloaded =
          this.state.androidInkDownloaded || (await isAndroidInkDownloaded('en-US'));
        if (downloaded) {
          const mlkit = await recognizeWithAndroidDigitalInk(penStrokes, 'en-US');
          if (mlkit.ok && mlkit.text) {
            this.setState({
              androidInkDownloaded: true,
              lastUsedEngineLabel: 'Android ML Kit Digital Ink',
            });
            return { text: mlkit.text, engineLabel: 'Android ML Kit Digital Ink' };
          }
        }
      }
      if (pref === 'mlkit') {
        const text = await builtinFallback(penStrokes);
        return { text, engineLabel: 'Built-in Fallback (Download ML Kit Ink first)' };
      }
    }

    // Tier 2: ONNX Neural CTC OCR in WebAssembly (PaddleOCR v5 / CRNN / Custom .onnx)
    if (pref === 'auto' || pref === 'onnx') {
      const onnxRes = await recognizeStrokesWithOnnx(penStrokes);
      if (onnxRes.ok && onnxRes.text.trim()) {
        const label = onnxRes.modelName || 'ONNX Neural OCR';
        this.setState({ lastUsedEngineLabel: label });
        return { text: onnxRes.text, engineLabel: label };
      }
    }

    // Tier 3: Instant Built-in Offline Ink & Math OCR
    const text = await builtinFallback(penStrokes);
    this.setState({ lastUsedEngineLabel: 'Built-in Offline Ink Engine' });
    return { text, engineLabel: 'Built-in Offline Ink Engine' };
  }
}

export const ocrCoordinator = new OcrEngineCoordinator();
export { ONNX_OCR_CATALOG };
