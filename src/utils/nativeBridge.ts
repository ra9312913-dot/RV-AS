// Native Android 8.1 WebView + Browser Offline File Download Helper

interface NativeAndroidWindow {
  AndroidNativeBridge?: {
    saveBase64File?: (filename: string, base64Data: string, mimeType: string) => boolean;
  };
  __studyAppGoBack?: () => boolean;
}

export function isNativeAndroidShell(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as NativeAndroidWindow).AndroidNativeBridge?.saveBase64File)
  );
}

export async function downloadFileOffline(
  filename: string,
  content: Blob | string,
  mimeType = 'application/octet-stream'
): Promise<void> {
  const bridge = (window as unknown as NativeAndroidWindow).AndroidNativeBridge;

  if (bridge?.saveBase64File) {
    let dataUrl: string;
    if (typeof content === 'string' && content.startsWith('data:')) {
      dataUrl = content;
    } else {
      const blob =
        typeof content === 'string' ? new Blob([content], { type: mimeType }) : content;
      dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('Failed to encode file'));
        reader.readAsDataURL(blob);
      });
    }
    if (bridge.saveBase64File(filename, dataUrl, mimeType)) {
      return;
    }
  }

  // Standard Chrome / PWA download fallback
  let url: string;
  let shouldRevoke = false;
  if (typeof content === 'string' && content.startsWith('data:')) {
    url = content;
  } else {
    const blob =
      typeof content === 'string' ? new Blob([content], { type: mimeType }) : content;
    url = URL.createObjectURL(blob);
    shouldRevoke = true;
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  if (shouldRevoke) {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
