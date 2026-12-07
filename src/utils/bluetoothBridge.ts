// Direct Bluetooth File Transfer & Import Bridge
// Supports Android Native RFCOMM Socket + OPP Bluetooth Inbox AND Desktop Web Bluetooth / Folder Fallback

import { base64ToUint8Array, uint8ArrayToBase64 } from './usbBridge';
import { MAX_OFFLINE_IMPORT_BYTES, toExactArrayBuffer } from './deviceMemory';

export interface PairedBluetoothDevice {
  name: string;
  address: string;
  kind: string;
}

export interface BluetoothInboxEntry {
  name: string;
  path: string;
  size: number;
  ext: string;
  lastModified: number;
  source: string;
  browserFile?: File;
}

export interface ReceivedBluetoothNotice {
  name: string;
  path: string;
  size: number;
}

interface AndroidBluetoothBridge {
  isBluetoothSupported?: () => boolean;
  isBluetoothEnabled?: () => boolean;
  requestBluetoothPermissions?: (callbackId: string) => void;
  requestEnableBluetooth?: (callbackId: string) => void;
  listPairedBluetoothDevices?: () => string;
  startBluetoothReceiveServer?: () => string;
  stopBluetoothReceiveServer?: () => void;
  sendFileOverBluetooth?: (
    address: string,
    filename: string,
    base64Data: string,
    callbackId: string
  ) => void;
  scanBluetoothInbox?: () => string;
  readBluetoothFileBase64?: (filePath: string) => string;
}

interface BtWin {
  AndroidNativeBridge?: AndroidBluetoothBridge;
  __slateBtPermCallback?: (callbackId: string, granted: boolean) => void;
  __slateBtEnableCallback?: (callbackId: string, enabled: boolean) => void;
  __slateBtFileReceived?: (payloadJson: string) => void;
  __slateBtSendCallback?: (callbackId: string, ok: boolean, err: string) => void;
}

function getBtWin(): BtWin {
  return window as unknown as BtWin;
}

const btPermCallbacks = new Map<string, (granted: boolean) => void>();
const btEnableCallbacks = new Map<string, (enabled: boolean) => void>();
const btSendCallbacks = new Map<string, (res: { ok: boolean; error?: string }) => void>();
const btReceiveListeners = new Set<(info: ReceivedBluetoothNotice) => void>();

if (typeof window !== 'undefined') {
  const w = getBtWin();
  w.__slateBtPermCallback = (callbackId: string, granted: boolean) => {
    const cb = btPermCallbacks.get(callbackId);
    if (cb) {
      btPermCallbacks.delete(callbackId);
      cb(Boolean(granted));
    }
  };
  w.__slateBtEnableCallback = (callbackId: string, enabled: boolean) => {
    const cb = btEnableCallbacks.get(callbackId);
    if (cb) {
      btEnableCallbacks.delete(callbackId);
      cb(Boolean(enabled));
    }
  };
  w.__slateBtSendCallback = (callbackId: string, ok: boolean, err: string) => {
    const cb = btSendCallbacks.get(callbackId);
    if (cb) {
      btSendCallbacks.delete(callbackId);
      cb({ ok: Boolean(ok), error: err || undefined });
    }
  };
  w.__slateBtFileReceived = (payloadJson: string) => {
    try {
      const info = JSON.parse(payloadJson) as ReceivedBluetoothNotice;
      btReceiveListeners.forEach((fn) => fn(info));
    } catch {
      // Ignore malformed notification
    }
  };
}

export function isAndroidBluetoothBridgeAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof getBtWin().AndroidNativeBridge?.scanBluetoothInbox === 'function';
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return 'bluetooth' in navigator;
}

export function getAndroidBluetoothState(): {
  nativeAvailable: boolean;
  supported: boolean;
  enabled: boolean;
} {
  const bridge = typeof window !== 'undefined' ? getBtWin().AndroidNativeBridge : undefined;
  if (!bridge || typeof bridge.isBluetoothSupported !== 'function') {
    return { nativeAvailable: false, supported: false, enabled: false };
  }
  return {
    nativeAvailable: true,
    supported: Boolean(bridge.isBluetoothSupported()),
    enabled: Boolean(bridge.isBluetoothEnabled?.()),
  };
}

export async function requestAndroidBluetoothPermissions(): Promise<boolean> {
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.requestBluetoothPermissions) return true;
  return new Promise<boolean>((resolve) => {
    const id = `bt_perm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const timer = window.setTimeout(() => {
      btPermCallbacks.delete(id);
      resolve(false);
    }, 20000);
    btPermCallbacks.set(id, (granted) => {
      window.clearTimeout(timer);
      resolve(granted);
    });
    bridge.requestBluetoothPermissions!(id);
  });
}

export async function requestAndroidEnableBluetooth(): Promise<boolean> {
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.requestEnableBluetooth) return false;
  return new Promise<boolean>((resolve) => {
    const id = `bt_en_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const timer = window.setTimeout(() => {
      btEnableCallbacks.delete(id);
      resolve(false);
    }, 25000);
    btEnableCallbacks.set(id, (enabled) => {
      window.clearTimeout(timer);
      resolve(enabled);
    });
    bridge.requestEnableBluetooth!(id);
  });
}

export function listPairedBluetoothDevices(): PairedBluetoothDevice[] {
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.listPairedBluetoothDevices) return [];
  try {
    const parsed = JSON.parse(bridge.listPairedBluetoothDevices());
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function startBluetoothReceiveListener(): { ok: boolean; listening?: boolean; error?: string } {
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.startBluetoothReceiveServer) {
    return { ok: false, error: 'Direct Bluetooth receiver available in Android app only.' };
  }
  try {
    return JSON.parse(bridge.startBluetoothReceiveServer());
  } catch {
    return { ok: false, error: 'Could not start Bluetooth listener.' };
  }
}

export function stopBluetoothReceiveListener(): void {
  const bridge = getBtWin().AndroidNativeBridge;
  bridge?.stopBluetoothReceiveServer?.();
}

export function onBluetoothFileReceived(
  handler: (info: ReceivedBluetoothNotice) => void
): () => void {
  btReceiveListeners.add(handler);
  return () => {
    btReceiveListeners.delete(handler);
  };
}

export function scanAndroidBluetoothInbox(allowedExts?: string[]): BluetoothInboxEntry[] {
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.scanBluetoothInbox) return [];
  try {
    const parsed = JSON.parse(bridge.scanBluetoothInbox());
    if (!Array.isArray(parsed)) return [];
    const extSet = allowedExts?.length
      ? new Set(allowedExts.map((x) => x.toLowerCase().replace(/^\./, '')))
      : null;
    return (parsed as BluetoothInboxEntry[]).filter((item) =>
      extSet ? extSet.has((item.ext || '').toLowerCase()) : true
    );
  } catch {
    return [];
  }
}

export async function readBluetoothEntryAsFile(entry: BluetoothInboxEntry): Promise<File> {
  if (entry.browserFile) return entry.browserFile;
  if (entry.size > MAX_OFFLINE_IMPORT_BYTES) {
    throw new Error('File exceeds 32 MB memory-safe limit for 3 GB tablets');
  }
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.readBluetoothFileBase64) {
    throw new Error('Bluetooth reader unavailable on this platform');
  }
  const raw = bridge.readBluetoothFileBase64(entry.path);
  let parsed: { ok?: boolean; base64?: string; error?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid response reading Bluetooth file');
  }
  if (!parsed.ok || !parsed.base64) {
    throw new Error(parsed.error || 'Could not read Bluetooth file');
  }
  const bytes = base64ToUint8Array(parsed.base64);
  parsed.base64 = undefined; // Release Base64 string ASAP for 3 GB RAM GC
  const ab = toExactArrayBuffer(bytes);
  const mime =
    entry.ext === 'pdf'
      ? 'application/pdf'
      : entry.ext === 'json'
      ? 'application/json'
      : 'text/plain';
  return new File([ab], entry.name, { type: mime, lastModified: entry.lastModified || Date.now() });
}

export async function sendBytesViaBluetooth(
  address: string,
  filename: string,
  bytes: Uint8Array
): Promise<{ ok: boolean; error?: string }> {
  const bridge = getBtWin().AndroidNativeBridge;
  if (!bridge?.sendFileOverBluetooth) {
    return { ok: false, error: 'Direct Bluetooth sending requires the Android tablet app' };
  }
  if (bytes.byteLength > MAX_OFFLINE_IMPORT_BYTES) {
    return { ok: false, error: 'File exceeds 32 MB Bluetooth send limit' };
  }
  const b64 = uint8ArrayToBase64(bytes);
  return new Promise<{ ok: boolean; error?: string }>((resolve) => {
    const id = `bt_send_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const timer = window.setTimeout(() => {
      btSendCallbacks.delete(id);
      resolve({ ok: false, error: 'Bluetooth transfer timed out' });
    }, 45000);
    btSendCallbacks.set(id, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });
    bridge.sendFileOverBluetooth!(address, filename, b64, id);
  });
}

export async function connectDesktopWebBluetoothDevice(): Promise<{
  deviceName: string;
  noteText?: string;
}> {
  const nav = navigator as Navigator & {
    bluetooth?: {
      requestDevice: (opts: {
        acceptAllDevices?: boolean;
        optionalServices?: string[];
      }) => Promise<{
        name?: string;
        gatt?: {
          connect: () => Promise<{
            getPrimaryService: (uuid: string) => Promise<{
              getCharacteristics: () => Promise<Array<{
                properties: { read: boolean };
                readValue: () => Promise<DataView>;
              }>>;
            }>;
          }>;
          disconnect: () => void;
        };
      }>;
    };
  };
  if (!nav.bluetooth) {
    throw new Error('Web Bluetooth is unavailable in this browser');
  }
  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: ['6e400001-b5a3-f393-e0a9-e50e24dcca9e', 'device_information'],
  });
  let noteText: string | undefined;
  if (device.gatt) {
    try {
      const server = await device.gatt.connect();
      try {
        const svc = await server.getPrimaryService('6e400001-b5a3-f393-e0a9-e50e24dcca9e');
        const chars = await svc.getCharacteristics();
        for (const c of chars) {
          if (c.properties.read) {
            const val = await c.readValue();
            const txt = new TextDecoder().decode(val.buffer);
            if (txt.trim()) {
              noteText = txt;
              break;
            }
          }
        }
      } catch {
        // Device connected cleanly without UART text service
      } finally {
        device.gatt.disconnect();
      }
    } catch {
      // Paired/selected without active GATT data characteristic
    }
  }
  return { deviceName: device.name || 'Bluetooth Device', noteText };
}
