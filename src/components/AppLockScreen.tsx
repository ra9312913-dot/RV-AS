import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, Fingerprint, KeyRound, Lock } from 'lucide-react';
import type { AppSettings } from '../types';
import { hashPassword, verifyPassword } from '../db/studyDb';
import {
  cancelFingerprintPrompt,
  getBiometricCapabilities,
  openFingerprintRegistrationApp,
  subscribeBiometricResume,
  verifyFingerprint,
  type BiometricCapabilities,
} from '../utils/biometricLock';

interface AppLockScreenProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onUnlock: () => void;
  onToast?: (msg: string) => void;
}

const MAX_FINGERPRINT_FAILURES = 2;

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  settings,
  onSaveSettings,
  onUnlock,
  onToast,
}) => {
  const hasStoredSecret = Boolean(settings.appPasswordHash || settings.pin);
  const fingerprintAllowed = settings.fingerprintEnabled !== false;

  const [mode, setMode] = useState<'fingerprint' | 'password'>(
    fingerprintAllowed ? 'fingerprint' : 'password'
  );
  const [failedCount, setFailedCount] = useState<number>(0);
  const [scanning, setScanning] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [redirectBanner, setRedirectBanner] = useState<string | null>(null);
  const [bioCap, setBioCap] = useState<BiometricCapabilities>({
    available: false,
    enrolled: false,
    source: 'none',
    message: 'Waiting for fingerprint sensor...',
  });

  // Password form state (unlock or first-time setup)
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [confirmInput, setConfirmInput] = useState<string>('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState<boolean>(false);

  const autoTriggeredRef = useRef<boolean>(false);
  const scanningRef = useRef<boolean>(false);
  const failedCountRef = useRef<number>(0);
  const passwordFieldRef = useRef<HTMLInputElement | null>(null);

  failedCountRef.current = failedCount;

  const handleScanFingerprint = useCallback(
    async (isAutoStart = false) => {
      if (scanningRef.current) return;
      scanningRef.current = true;
      setScanning(true);
      setStatusMsg(null);

      try {
        const res = await verifyFingerprint(settings.biometricCredentialId, { isAutoStart });

        if (res.ok) {
          setFailedCount(0);
          setRedirectBanner(null);
          onUnlock();
          return;
        }

        if (res.usePassword) {
          cancelFingerprintPrompt();
          setMode('password');
          return;
        }

        if (res.gestureRequired) {
          setStatusMsg('Tap the fingerprint circle once to wake the browser sensor.');
          return;
        }

        const stepFailures = Math.max(1, res.failedCount || 1);
        const nextCount = Math.min(
          MAX_FINGERPRINT_FAILURES,
          failedCountRef.current + stepFailures
        );
        setFailedCount(nextCount);

        if (res.redirectPassword || nextCount >= MAX_FINGERPRINT_FAILURES) {
          cancelFingerprintPrompt();
          setRedirectBanner('Fingerprint failed twice — redirected to password unlock.');
          setMode('password');
          setStatusMsg(null);
        } else {
          setStatusMsg(
            `Fingerprint not recognized (${nextCount}/${MAX_FINGERPRINT_FAILURES} fails). One more failure switches to password.`
          );
        }
      } finally {
        scanningRef.current = false;
        setScanning(false);
      }
    },
    [onUnlock, settings.biometricCredentialId]
  );

  const checkAndAutoListen = useCallback(() => {
    getBiometricCapabilities().then((cap) => {
      setBioCap(cap);
      if (
        fingerprintAllowed &&
        mode === 'fingerprint' &&
        cap.enrolled &&
        !autoTriggeredRef.current &&
        failedCountRef.current < MAX_FINGERPRINT_FAILURES
      ) {
        autoTriggeredRef.current = true;
        handleScanFingerprint(true);
      }
    });
  }, [fingerprintAllowed, handleScanFingerprint, mode]);

  useEffect(() => {
    checkAndAutoListen();
    const unsub = subscribeBiometricResume(() => {
      // Returning from the separate Fingerprint Registration app refreshes status and auto-listens
      autoTriggeredRef.current = false;
      checkAndAutoListen();
    });
    return () => {
      unsub();
      cancelFingerprintPrompt();
    };
  }, [checkAndAutoListen]);

  useEffect(() => {
    if (mode === 'password') {
      const id = window.setTimeout(() => {
        passwordFieldRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [mode]);

  const handleOpenRegistrationApp = () => {
    const res = openFingerprintRegistrationApp();
    if (!res.launched) {
      onToast?.('Open the separate Slate Fingerprint app or device Security settings to register a finger');
      setStatusMsg(
        'Fingerprint registration runs in the separate Slate Fingerprint app or your tablet Security settings.'
      );
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    const trimmed = passwordInput.trim();
    if (!trimmed || trimmed.length < 4) {
      setPwError('Enter at least 4 characters.');
      return;
    }

    setSavingPw(true);
    try {
      if (!hasStoredSecret) {
        if (trimmed !== confirmInput.trim()) {
          setPwError('Passwords do not match.');
          return;
        }
        const hashed = await hashPassword(trimmed);
        await onSaveSettings({
          ...settings,
          appLockEnabled: true,
          appPasswordHash: hashed,
        });
        onToast?.('App password created & unlocked');
        onUnlock();
        return;
      }

      const okAppPw = settings.appPasswordHash
        ? await verifyPassword(trimmed, settings.appPasswordHash)
        : false;
      const okPin = settings.pin ? await verifyPassword(trimmed, settings.pin) : false;

      if (okAppPw || okPin) {
        onUnlock();
      } else {
        setPwError('Incorrect password. Please try again.');
        setPasswordInput('');
      }
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="fixed top-0 right-0 bottom-0 left-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--bg)] px-4 py-8">
      <div className="slate-card w-full max-w-md space-y-5 p-6 shadow-xl">
        {/* Header Branding */}
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--inv)] text-[var(--or)]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif-display text-2xl italic leading-none text-[var(--ink)]">
                Slate
              </h1>
              <p className="mt-1 text-xs font-medium text-[var(--mute)]">
                Put finger on sensor to open automatically
              </p>
            </div>
          </div>

          <span className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--mute)]">
            {mode === 'fingerprint' ? 'AUTO SCAN' : 'PASSWORD'}
          </span>
        </div>

        {/* 2-Failure Redirect Banner */}
        {redirectBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--or)] bg-[var(--or-soft)] p-3 text-xs font-semibold text-[var(--ink)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--or)]" />
            <span>{redirectBanner}</span>
          </div>
        )}

        {/* MODE 1: AUTOMATIC FINGERPRINT UNLOCK */}
        {mode === 'fingerprint' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => handleScanFingerprint(false)}
              className="slate-subcard flex w-full flex-col items-center p-6 text-center transition hover:border-[var(--or)]"
              aria-label="Touch fingerprint sensor to unlock Slate"
            >
              <span
                className={`flex h-24 w-24 items-center justify-center rounded-full border-2 transition ${
                  scanning
                    ? 'border-[var(--or)] bg-[var(--or-soft)] animate-pulse'
                    : 'border-[var(--line2)] bg-[var(--card)]'
                }`}
              >
                <Fingerprint className="h-12 w-12 text-[var(--or)]" />
              </span>

              <h2 className="mt-4 text-lg font-bold text-[var(--ink)]">
                {scanning ? 'Place Finger on Sensor...' : 'Touch Sensor to Open'}
              </h2>
              <p className="mt-1 text-xs text-[var(--mute)]">{bioCap.message}</p>

              {/* 2-Attempt Visual Indicator */}
              <div className="mt-4 flex items-center gap-2">
                {[0, 1].map((idx) => {
                  const failed = idx < failedCount;
                  return (
                    <span
                      key={idx}
                      className={`inline-flex h-2.5 w-8 rounded-full transition ${
                        failed ? 'bg-[#c63d2b]' : 'bg-[var(--line2)]'
                      }`}
                    />
                  );
                })}
                <span className="ml-1 font-mono text-[11px] text-[var(--mute)]">
                  {failedCount}/{MAX_FINGERPRINT_FAILURES} fails
                </span>
              </div>
            </button>

            {statusMsg && (
              <div className="rounded-xl bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]">
                {statusMsg}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              {!bioCap.enrolled && (
                <button
                  type="button"
                  onClick={handleOpenRegistrationApp}
                  className="slate-btn-or flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open Fingerprint Registration App
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  cancelFingerprintPrompt();
                  setMode('password');
                }}
                className="slate-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium"
              >
                <KeyRound className="h-4 w-4" />
                {hasStoredSecret ? 'Use Password Instead' : 'Set & Use App Password'}
              </button>
            </div>
          </div>
        )}

        {/* MODE 2: PASSWORD UNLOCK (or First-Time Password Setup) */}
        {mode === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)]">
                {hasStoredSecret ? 'Enter App Password' : 'Create Your App Password'}
              </h2>
              <p className="mt-1 text-xs text-[var(--mute)]">
                {hasStoredSecret
                  ? 'Enter your password (or Settings PIN) to open Slate.'
                  : 'No password has been set yet. Create a password (4+ characters) to protect your workspace.'}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--mute)]">
                  {hasStoredSecret ? 'Password' : 'New Password (4+ characters)'}
                </label>
                <input
                  ref={passwordFieldRef}
                  type="password"
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password..."
                  className="slate-input min-h-[46px] w-full px-3.5 text-base"
                />
              </div>

              {!hasStoredSecret && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--mute)]">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmInput}
                    onChange={(e) => setConfirmInput(e.target.value)}
                    placeholder="Re-enter password..."
                    className="slate-input min-h-[46px] w-full px-3.5 text-base"
                  />
                </div>
              )}
            </div>

            {pwError && (
              <div className="rounded-xl bg-[var(--danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)]">
                {pwError}
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="submit"
                disabled={savingPw}
                className="slate-btn-inv flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4 text-[var(--or)]" />
                {hasStoredSecret ? 'Unlock Workspace' : 'Save Password & Unlock'}
              </button>

              {fingerprintAllowed && failedCount < MAX_FINGERPRINT_FAILURES && (
                <button
                  type="button"
                  onClick={() => {
                    setPwError(null);
                    setMode('fingerprint');
                    autoTriggeredRef.current = false;
                  }}
                  className="slate-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold"
                >
                  <Fingerprint className="h-4 w-4 text-[var(--or)]" />
                  Back to Fingerprint
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
