// Direct USB Drive / OTG Storage Bridge (Scoped to Textbooks & Notebooks)
// Supports Android Native OTG/Storage Volumes, Chromium File System Access API (showDirectoryPicker), and folder fallback.

export interface UsbVolumeInfo {
  id: string;
  label: string;
  path: string;
  removable: boolean;
}

export interface UsbFileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  ext: string;
  lastModified: number;
  webFileHandle?: FileSystemFileHandle;
  webDirHandle?: FileSystemDirectoryHandle;
  browserFile?: File;
}

interface AndroidUsbBridge {
  isUsbBridgeSupported?: () => boolean;
  requestUsbStoragePermission?: (callbackId: string) => void;
  listUsbVolumes?: () => string;
  listUsbEntries?: (dirPath: string, allowedExtsJson: string) => string;
  readUsbFileBase64?: (filePath: string) => string;
  saveUsbFileBase64?: (dirPath: string, filename: string, base64Data: string) => string;
}

interface NativeWin {
  AndroidNativeBridge?: AndroidUsbBridge;
  __slateUsbPermCallback?: (callbackId: string, granted: boolean) => void;
  showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
}

function getNativeWin(): NativeWin {
  return window as unknown as NativeWin;
}

const permCallbacks = new Map<string, (granted: boolean) => void>();

if (typeof window !== 'undefined') {
  getNativeWin().__slateUsbPermCallback = (callbackId: string, granted: boolean) => {
    const cb = permCallbacks.get(callbackId);
    if (cb) {
      permCallbacks.delete(callbackId);
      cb(Boolean(granted));
    }
  };
}

export function isAndroidUsbAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(getNativeWin().AndroidNativeBridge?.isUsbBridgeSupported?.());
}

export function isWebDirectoryPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof getNativeWin().showDirectoryPicker === 'function';
}

export async function requestAndroidUsbPermission(): Promise<boolean> {
  const bridge = getNativeWin().AndroidNativeBridge;
  if (!bridge?.requestUsbStoragePermission) return true;
  return new Promise<boolean>((resolve) => {
    const id = `usb_perm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const timer = window.setTimeout(() => {
      permCallbacks.delete(id);
      resolve(false);
    }, 15000);
    permCallbacks.set(id, (granted) => {
      window.clearTimeout(timer);
      resolve(granted);
    });
    bridge.requestUsbStoragePermission!(id);
  });
}

export function listAndroidUsbVolumes(): UsbVolumeInfo[] {
  const bridge = getNativeWin().AndroidNativeBridge;
  if (!bridge?.listUsbVolumes) return [];
  try {
    const raw = bridge.listUsbVolumes();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function listAndroidUsbEntries(dirPath: string, allowedExts: string[]): UsbFileEntry[] {
  const bridge = getNativeWin().AndroidNativeBridge;
  if (!bridge?.listUsbEntries) return [];
  try {
    const raw = bridge.listUsbEntries(dirPath, JSON.stringify(allowedExts));
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes('base64,') ? base64.split('base64,')[1] : base64;
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export async function readUsbEntryAsFile(entry: UsbFileEntry): Promise<File> {
  if (entry.browserFile) return entry.browserFile;
  if (entry.webFileHandle) {
    return entry.webFileHandle.getFile();
  }
  const bridge = getNativeWin().AndroidNativeBridge;
  if (!bridge?.readUsbFileBase64) {
    throw new Error('USB reader unavailable on this device');
  }
  const resRaw = bridge.readUsbFileBase64(entry.path);
  let parsed: { ok?: boolean; base64?: string; error?: string };
  try {
    parsed = JSON.parse(resRaw);
  } catch {
    throw new Error('Invalid response reading USB file');
  }
  if (!parsed.ok || !parsed.base64) {
    throw new Error(parsed.error || 'Could not read USB file');
  }
  const bytes = base64ToUint8Array(parsed.base64);
  const mime =
    entry.ext === 'pdf'
      ? 'application/pdf'
      : entry.ext === 'json'
      ? 'application/json'
      : 'text/plain';
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([ab], entry.name, { type: mime, lastModified: entry.lastModified || Date.now() });
}

export async function readDirectoryHandleEntries(
  dirHandle: FileSystemDirectoryHandle,
  allowedExts: string[],
  basePath = ''
): Promise<UsbFileEntry[]> {
  const out: UsbFileEntry[] = [];
  const extSet = new Set(allowedExts.map((e) => e.toLowerCase().replace(/^\./, '')));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const entriesIter = (dirHandle as any).values?.();
  if (!entriesIter) return out;
  for await (const handle of entriesIter as AsyncIterable<FileSystemHandle>) {
    const entryPath = basePath ? `${basePath}/${handle.name}` : handle.name;
    if (handle.kind === 'directory') {
      out.push({
        name: handle.name,
        path: entryPath,
        isDir: true,
        size: 0,
        ext: '',
        lastModified: 0,
        webDirHandle: handle as FileSystemDirectoryHandle,
      });
    } else if (handle.kind === 'file') {
      const ext = (handle.name.split('.').pop() || '').toLowerCase();
      if (extSet.size > 0 && !extSet.has(ext)) continue;
      const fh = handle as FileSystemFileHandle;
      let size = 0;
      let lastModified = 0;
      try {
        const f = await fh.getFile();
        size = f.size;
        lastModified = f.lastModified;
      } catch {
        // Ignore stat error
      }
      out.push({
        name: handle.name,
        path: entryPath,
        isDir: false,
        size,
        ext,
        lastModified,
        webFileHandle: fh,
      });
    }
  }
  return out.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export async function writeBytesToAndroidUsb(
  dirPath: string,
  filename: string,
  bytes: Uint8Array
): Promise<{ ok: boolean; savedPath?: string; error?: string }> {
  const bridge = getNativeWin().AndroidNativeBridge;
  if (!bridge?.saveUsbFileBase64) {
    return { ok: false, error: 'Android USB write bridge unavailable' };
  }
  const b64 = uint8ArrayToBase64(bytes);
  try {
    return JSON.parse(bridge.saveUsbFileBase64(dirPath, filename, b64));
  } catch {
    return { ok: false, error: 'Failed saving file to USB drive' };
  }
}

export async function writeBlobToWebDirectory(
  dirHandle: FileSystemDirectoryHandle,
  filename: string,
  blob: Blob
): Promise<void> {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
}
