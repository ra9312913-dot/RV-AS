export interface BiometricCapabilities {
  available: boolean;
  enrolled: boolean;
  source: 'native' | 'webauthn' | 'none';
  message: string;
}

export interface BiometricAttemptResult {
  ok: boolean;
  failedCount: number;
  redirectPassword: boolean;
  usePassword?: boolean;
  unavailable?: boolean;
  gestureRequired?: boolean;
  error?: string;
}

interface AndroidBiometricBridge {
  isBiometricSupported?: () => string;
  authenticateBiometric?: (callbackId: string, title: string, subtitle: string) => void;
  cancelBiometricPrompt?: () => void;
  openFingerprintEnrollerApp?: () => boolean;
}

type BioWin = {
  AndroidNativeBridge?: AndroidBiometricBridge;
  __slateBiometricCallback?: (callbackId: string, payloadJson: string) => void;
  __slateBiometricStatusChanged?: () => void;
};

const bioListeners = new Map<string, (payload: Record<string, unknown>) => void>();

function ensureBioDispatcher(): void {
  const w = window as unknown as BioWin;
  if (!w.__slateBiometricCallback) {
    w.__slateBiometricCallback = (callbackId: string, payloadJson: string) => {
      const cb = bioListeners.get(callbackId);
      if (!cb) return;
      bioListeners.delete(callbackId);
      try {
        cb(JSON.parse(payloadJson) as Record<string, unknown>);
      } catch {
        cb({ ok: false, error: 'Invalid biometric response' });
      }
    };
  }
}

function randomChallenge(len = 32): Uint8Array {
  const arr = new Uint8Array(len);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return arr;
}

function fromBase64Url(b64u: string): ArrayBuffer {
  const padLen = (4 - (b64u.length % 4)) % 4;
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export function isAndroidBiometricBridge(): boolean {
  const w = window as unknown as BioWin;
  return typeof w.AndroidNativeBridge?.authenticateBiometric === 'function';
}

export function openFingerprintRegistrationApp(): { launched: boolean; method: 'external_app' | 'unsupported' } {
  const w = window as unknown as BioWin;
  if (typeof w.AndroidNativeBridge?.openFingerprintEnrollerApp === 'function') {
    const ok = w.AndroidNativeBridge.openFingerprintEnrollerApp();
    return { launched: Boolean(ok), method: ok ? 'external_app' : 'unsupported' };
  }
  return { launched: false, method: 'unsupported' };
}

export function subscribeBiometricResume(listener: () => void): () => void {
  const w = window as unknown as BioWin;
  w.__slateBiometricStatusChanged = listener;
  const onVis = () => {
    if (document.visibilityState === 'visible') {
      listener();
    }
  };
  document.addEventListener('visibilitychange', onVis);
  return () => {
    if (w.__slateBiometricStatusChanged === listener) {
      delete w.__slateBiometricStatusChanged;
    }
    document.removeEventListener('visibilitychange', onVis);
  };
}

export async function getBiometricCapabilities(): Promise<BiometricCapabilities> {
  const w = window as unknown as BioWin;
  if (typeof w.AndroidNativeBridge?.isBiometricSupported === 'function') {
    try {
      const parsed = JSON.parse(w.AndroidNativeBridge.isBiometricSupported()) as {
        supported?: boolean;
        enrolled?: boolean;
        status?: string;
      };
      if (parsed.enrolled) {
        return {
          available: true,
          enrolled: true,
          source: 'native',
          message: 'Place your finger on the sensor to open Slate',
        };
      }
      if (parsed.supported) {
        return {
          available: true,
          enrolled: false,
          source: 'native',
          message: 'No fingerprint registered yet — open Slate Fingerprint app to register',
        };
      }
      return {
        available: false,
        enrolled: false,
        source: 'none',
        message: 'Fingerprint hardware unavailable on this device',
      };
    } catch {
      // Fall through to web check
    }
  }

  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.PublicKeyCredential !== 'undefined' &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      const ok = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (ok) {
        return {
          available: true,
          enrolled: true,
          source: 'webauthn',
          message: 'Touch sensor or tap below to unlock with fingerprint',
        };
      }
    }
  } catch {
    // Ignore restricted iframe / WebAuthn check errors
  }

  return {
    available: false,
    enrolled: false,
    source: 'none',
    message: 'Fingerprint sensor unavailable in this browser',
  };
}

export async function verifyFingerprint(
  credentialId?: string,
  options?: { isAutoStart?: boolean }
): Promise<BiometricAttemptResult> {
  const w = window as unknown as BioWin;

  // 1. Android APK Native BiometricPrompt — triggers automatically on open
  if (typeof w.AndroidNativeBridge?.authenticateBiometric === 'function') {
    ensureBioDispatcher();
    return new Promise<BiometricAttemptResult>((resolve) => {
      const callbackId = `bio_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const timer = window.setTimeout(() => {
        bioListeners.delete(callbackId);
        resolve({
          ok: false,
          failedCount: 1,
          redirectPassword: false,
          error: 'Fingerprint scan timed out',
        });
      }, 65000);

      bioListeners.set(callbackId, (payload) => {
        window.clearTimeout(timer);
        resolve({
          ok: Boolean(payload.ok),
          failedCount: Number(payload.failedCount || (payload.ok ? 0 : 1)),
          redirectPassword: Boolean(payload.redirectPassword),
          usePassword: Boolean(payload.usePassword),
          unavailable: Boolean(payload.unavailable),
          error: typeof payload.error === 'string' ? payload.error : undefined,
        });
      });

      w.AndroidNativeBridge!.authenticateBiometric!(
        callbackId,
        'Open Slate',
        'Put your finger on the sensor (2 failures switch to password)'
      );
    });
  }

  // 2. Web / PWA WebAuthn Platform Authenticator (registered via external OS/companion flow)
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.credentials?.get &&
      typeof window.PublicKeyCredential !== 'undefined'
    ) {
      const challenge = randomChallenge(32);
      const publicKey: PublicKeyCredentialRequestOptions = {
        challenge: challenge.buffer as ArrayBuffer,
        userVerification: 'required',
        timeout: 35000,
      };
      if (credentialId) {
        publicKey.allowCredentials = [
          {
            id: fromBase64Url(credentialId),
            type: 'public-key',
          },
        ];
      }
      const assertion = await navigator.credentials.get({ publicKey });
      if (assertion) {
        return { ok: true, failedCount: 0, redirectPassword: false };
      }
      return {
        ok: false,
        failedCount: 1,
        redirectPassword: false,
        error: 'Fingerprint verification failed',
      };
    }
  } catch (err) {
    const errName = err instanceof DOMException ? err.name : '';
    const msg = err instanceof Error ? err.message : 'Fingerprint check did not match';
    // When browser blocks silent auto-start before a tap, don't burn a failure attempt
    if (options?.isAutoStart && (errName === 'NotAllowedError' || errName === 'SecurityError')) {
      return {
        ok: false,
        failedCount: 0,
        redirectPassword: false,
        gestureRequired: true,
        error: 'Tap fingerprint pad to wake sensor',
      };
    }
    return {
      ok: false,
      failedCount: 1,
      redirectPassword: false,
      error: msg,
    };
  }

  return {
    ok: false,
    failedCount: 1,
    redirectPassword: false,
    unavailable: true,
    error: 'Fingerprint sensor unavailable on this browser',
  };
}

export function cancelFingerprintPrompt(): void {
  const w = window as unknown as BioWin;
  try {
    w.AndroidNativeBridge?.cancelBiometricPrompt?.();
  } catch {
    // Ignore cancel errors
  }
}
