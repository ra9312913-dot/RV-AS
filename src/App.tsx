import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, Home, Lock } from 'lucide-react';
import type { AppSettings, BookItem, Flashcard, NotebookPage, RouteEntry } from './types';
import {
  dbAll,
  DEFAULT_SUBJECTS,
  isUsingMemoryFallback,
  loadSettings,
  openStudyDB,
  requestPersistStorage,
  saveSettings,
  seedStarterContentIfNeeded,
  seedStarterPracticalsIfNeeded,
} from './db/studyDb';
import { setPalmSensitivityPx } from './utils/stylusInput';
import { HomeScreen } from './screens/HomeScreen';
import { NotebookScreen } from './screens/NotebookScreen';
import { SplashScreen } from './components/SplashScreen';
import { AppLockScreen } from './components/AppLockScreen';

// Code-split heavy/secondary labs & tools to keep initial RAM usage lean on 3 GB Android tablets
const TextbooksScreen = lazy(() =>
  import('./screens/TextbooksScreen').then((m) => ({ default: m.TextbooksScreen }))
);
const LibraryScreen = lazy(() =>
  import('./screens/LibraryScreen').then((m) => ({ default: m.LibraryScreen }))
);
const LiteratureLabScreen = lazy(() =>
  import('./screens/LiteratureLabScreen').then((m) => ({ default: m.LiteratureLabScreen }))
);
const PracticalRecordsScreen = lazy(() =>
  import('./screens/PracticalRecordsScreen').then((m) => ({ default: m.PracticalRecordsScreen }))
);
const ChemistryLabScreen = lazy(() =>
  import('./screens/ChemistryLabScreen').then((m) => ({ default: m.ChemistryLabScreen }))
);
const PhysicsLabScreen = lazy(() =>
  import('./screens/PhysicsLabScreen').then((m) => ({ default: m.PhysicsLabScreen }))
);
const MathLabScreen = lazy(() =>
  import('./screens/MathLabScreen').then((m) => ({ default: m.MathLabScreen }))
);
const OrganicChemLabScreen = lazy(() =>
  import('./screens/OrganicChemLabScreen').then((m) => ({ default: m.OrganicChemLabScreen }))
);
const OpticsLabScreen = lazy(() =>
  import('./screens/OpticsLabScreen').then((m) => ({ default: m.OpticsLabScreen }))
);
const AtomsNucleiScreen = lazy(() =>
  import('./screens/AtomsNucleiScreen').then((m) => ({ default: m.AtomsNucleiScreen }))
);
const BiologyLabScreen = lazy(() =>
  import('./screens/BiologyLabScreen').then((m) => ({ default: m.BiologyLabScreen }))
);
const RoboticsLabScreen = lazy(() =>
  import('./screens/RoboticsLabScreen').then((m) => ({ default: m.RoboticsLabScreen }))
);
const OldMapsIndiaScreen = lazy(() =>
  import('./screens/OldMapsIndiaScreen').then((m) => ({ default: m.OldMapsIndiaScreen }))
);
const AppliedMathLabScreen = lazy(() =>
  import('./screens/AppliedMathLabScreen').then((m) => ({ default: m.AppliedMathLabScreen }))
);
const AccountancyLabScreen = lazy(() =>
  import('./screens/AccountancyLabScreen').then((m) => ({ default: m.AccountancyLabScreen }))
);
const EconomicsLabScreen = lazy(() =>
  import('./screens/EconomicsLabScreen').then((m) => ({ default: m.EconomicsLabScreen }))
);
const HumanitiesLabScreen = lazy(() =>
  import('./screens/HumanitiesLabScreen').then((m) => ({ default: m.HumanitiesLabScreen }))
);
const PsychologyLabScreen = lazy(() =>
  import('./screens/PsychologyLabScreen').then((m) => ({ default: m.PsychologyLabScreen }))
);
const GraphingScreen = lazy(() =>
  import('./screens/GraphingScreen').then((m) => ({ default: m.GraphingScreen }))
);
const AiTutorScreen = lazy(() =>
  import('./screens/AiTutorScreen').then((m) => ({ default: m.AiTutorScreen }))
);
const SearchScreen = lazy(() =>
  import('./screens/SearchScreen').then((m) => ({ default: m.SearchScreen }))
);
const StudyToolsScreen = lazy(() =>
  import('./screens/StudyToolsScreen').then((m) => ({ default: m.StudyToolsScreen }))
);
const TimetableScreen = lazy(() =>
  import('./screens/TimetableScreen').then((m) => ({ default: m.TimetableScreen }))
);
const TestGeneratorScreen = lazy(() =>
  import('./screens/TestGeneratorScreen').then((m) => ({ default: m.TestGeneratorScreen }))
);
const PythonScreen = lazy(() =>
  import('./screens/PythonScreen').then((m) => ({ default: m.PythonScreen }))
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);

const HOME_ROUTE: RouteEntry = { name: 'home', title: 'Slate' };

export default function App() {
  const [ready, setReady] = useState(false);
  const [appUnlocked, setAppUnlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    subjects: DEFAULT_SUBJECTS,
    appLockEnabled: true,
    fingerprintEnabled: true,
    keepAwake: false,
    fingerDraw: false,
    palmSensitivityPx: 20,
    defaultPaper: 'ruled',
  });
  const [counts, setCounts] = useState({ pages: 0, books: 0, cards: 0 });
  const [stack, setStack] = useState<RouteEntry[]>([]);
  const [current, setCurrent] = useState<RouteEntry>(HOME_ROUTE);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const refreshCounts = useCallback(async () => {
    try {
      const [pages, books, cards] = await Promise.all([
        dbAll<NotebookPage>('pages'),
        dbAll<BookItem>('books'),
        dbAll<Flashcard>('flashcards'),
      ]);
      setCounts({ pages: pages.length, books: books.length, cards: cards.length });
    } catch {
      // Ignore count errors
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const minSplash = new Promise<void>((resolve) => window.setTimeout(resolve, 450));
        try {
          await openStudyDB();
        } catch {
          // Falls back to in-memory storage when browser blocks cookies/site data
        }
        await seedStarterContentIfNeeded();
        await seedStarterPracticalsIfNeeded();
        const loaded = await loadSettings();
        if (!isUsingMemoryFallback()) {
          requestPersistStorage();
        }
        if (!mounted) return;
        setSettings(loaded);
        if (typeof loaded.palmSensitivityPx === 'number') {
          setPalmSensitivityPx(loaded.palmSensitivityPx);
        }
        if (loaded.appLockEnabled === false) {
          setAppUnlocked(true);
        }
        await Promise.all([refreshCounts(), minSplash]);
        if (!mounted) return;
        setReady(true);
        if (isUsingMemoryFallback()) {
          showToast('Browser blocked site storage/cookies — running in temporary session mode');
        }
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Storage failed to start');
      }
    })();

    // Kiosk guard: keep navigation strictly inside the app
    const linkGuard = (e: MouseEvent) => {
      let el = e.target as HTMLElement | null;
      while (el && el.tagName !== 'A') el = el.parentElement;
      if (el) {
        const href = el.getAttribute('href');
        if (href && !href.startsWith('#') && !href.startsWith('blob:') && !href.startsWith('data:')) {
          e.preventDefault();
        }
      }
    };
    document.addEventListener('click', linkGuard, true);

    return () => {
      mounted = false;
      document.removeEventListener('click', linkGuard, true);
    };
  }, [refreshCounts]);

  // Wake Lock management when keepAwake setting is enabled
  useEffect(() => {
    let active = true;
    const manageWakeLock = async () => {
      if (!('wakeLock' in navigator)) return;
      if (settings.keepAwake) {
        try {
          if (!wakeLockRef.current && active) {
            wakeLockRef.current = await navigator.wakeLock.request('screen');
          }
        } catch {
          // Device denied wake lock
        }
      } else if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // Ignore
        }
        wakeLockRef.current = null;
      }
    };
    manageWakeLock();
    return () => {
      active = false;
    };
  }, [settings.keepAwake]);

  const navigate = useCallback((next: RouteEntry) => {
    setStack((prev) => [...prev, current]);
    setCurrent(next);
    if (screenRef.current) screenRef.current.scrollTop = 0;
  }, [current]);

  const goBack = useCallback(() => {
    setStack((prev) => {
      if (prev.length === 0) {
        setCurrent(HOME_ROUTE);
        return [];
      }
      const next = prev[prev.length - 1];
      setCurrent(next);
      return prev.slice(0, -1);
    });
    if (screenRef.current) screenRef.current.scrollTop = 0;
  }, []);

  const goHome = useCallback(() => {
    setStack([]);
    setCurrent(HOME_ROUTE);
    if (screenRef.current) screenRef.current.scrollTop = 0;
  }, []);

  useEffect(() => {
    const win = window as Window & { __studyAppGoBack?: () => boolean };
    win.__studyAppGoBack = () => {
      if (stack.length > 0) {
        goBack();
        return true;
      }
      return false;
    };
    return () => {
      delete win.__studyAppGoBack;
    };
  }, [stack.length, goBack]);

  const handleSaveSettings = async (next: AppSettings) => {
    setSettings(next);
    if (typeof next.palmSensitivityPx === 'number') {
      setPalmSensitivityPx(next.palmSensitivityPx);
    }
    await saveSettings(next);
  };

  const handleToggleFingerDraw = async () => {
    const next = { ...settings, fingerDraw: !settings.fingerDraw };
    await handleSaveSettings(next);
    showToast(next.fingerDraw ? 'Finger drawing enabled' : 'Stylus-only palm rejection enabled');
  };

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-lg text-[var(--danger)]">
        Storage failed to start: {error}
      </div>
    );
  }

  if (!ready) {
    return <SplashScreen />;
  }

  if (settings.appLockEnabled !== false && !appUnlocked) {
    return (
      <AppLockScreen
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onUnlock={() => setAppUnlocked(true)}
        onToast={showToast}
      />
    );
  }

  return (
    <div id="app" className="flex h-full flex-col text-[var(--ink)]">
      {/* Frosted Editorial Top Bar matching Slate-mono interface */}
      <header className="slate-header">
        <button
          type="button"
          onClick={goBack}
          style={{ visibility: stack.length > 0 ? 'visible' : 'hidden' }}
          className="slate-pill"
        >
          <ChevronLeft className="h-[18px] w-[18px]" />
          Back
        </button>

        <div className="slate-wordmark truncate text-center">
          {current.title}
        </div>

        <div className="flex items-center gap-2">
          {settings.appLockEnabled !== false && (
            <button
              type="button"
              onClick={() => setAppUnlocked(false)}
              title="Lock App"
              aria-label="Lock App"
              className="slate-pill"
            >
              <Lock className="h-[16px] w-[16px] text-[var(--or)]" />
            </button>
          )}
          <button
            type="button"
            onClick={goHome}
            className="slate-pill"
          >
            <Home className="h-[18px] w-[18px]" />
            Home
          </button>
        </div>
      </header>

      {/* Main Scrollable Viewport */}
      <main
        ref={screenRef}
        className={
          current.name === 'robotics' ||
          current.name === 'biolab' ||
          current.name === 'humanbody' ||
          current.name === 'oldmaps' ||
          current.name === 'appliedmath' ||
          current.name === 'accountancy' ||
          current.name === 'economics' ||
          current.name === 'humanities' ||
          current.name === 'psychology'
            ? 'flex-1 overflow-y-auto p-0'
            : 'flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 pb-[calc(48px+env(safe-area-inset-bottom,0px))]'
        }
      >
        <Suspense
          fallback={
            <div className="mx-auto flex max-w-md flex-col items-center justify-center py-24 text-center text-sm text-[var(--mute)]">
              Loading module...
            </div>
          }
        >
          {current.name === 'home' && (
            <HomeScreen
              settings={settings}
              counts={counts}
              onNavigate={navigate}
              onToggleFingerDraw={handleToggleFingerDraw}
              onToast={showToast}
            />
          )}

          {current.name === 'notebook' && current.subject && (
            <NotebookScreen
              subject={
                settings.subjects.find((s) => s.id === current.subject!.id) || current.subject
              }
              settings={settings}
              initialPageId={current.initialId}
              onToggleFingerDraw={handleToggleFingerDraw}
              onNavigate={navigate}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}

          {current.name === 'textbooks' && (
            <TextbooksScreen
              settings={settings}
              initialBookId={current.initialId}
              initialPage={current.initialPage}
              onToggleFingerDraw={handleToggleFingerDraw}
              onNavigate={navigate}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}

          {current.name === 'library' && (
            <LibraryScreen
              initialStoryId={current.initialId}
              fingerDraw={!!settings.fingerDraw}
              onToggleFingerDraw={handleToggleFingerDraw}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}

          {current.name === 'litlab' && (
            <LiteratureLabScreen onToast={showToast} />
          )}

          {current.name === 'practicals' && (
            <PracticalRecordsScreen
              settings={settings}
              onToggleFingerDraw={handleToggleFingerDraw}
              onOpenChemLab={(labId, practicalId) =>
                navigate({
                  name: 'chemlab',
                  title: 'Virtual Chemistry Lab',
                  initialId: labId,
                  linkedPracticalId: practicalId,
                })
              }
              onOpenPhysicsLab={(labId, practicalId) =>
                navigate({
                  name: 'physicslab',
                  title: 'Physics Practical',
                  initialId: labId,
                  linkedPracticalId: practicalId,
                })
              }
              onToast={showToast}
            />
          )}

          {current.name === 'chemlab' && (
            <ChemistryLabScreen
              initialLabId={current.initialId}
              initialLinkedPracticalId={current.linkedPracticalId}
              onOpenPracticals={() =>
                navigate({ name: 'practicals', title: 'Practical Records' })
              }
              onToast={showToast}
            />
          )}

          {current.name === 'physicslab' && (
            <PhysicsLabScreen
              initialLabId={current.initialId}
              initialLinkedPracticalId={current.linkedPracticalId}
              onOpenPracticals={() =>
                navigate({ name: 'practicals', title: 'Practical Records' })
              }
              onToast={showToast}
            />
          )}

          {current.name === 'mathlab' && (
            <MathLabScreen onNavigate={navigate} onToast={showToast} />
          )}

          {current.name === 'organicchem' && (
            <OrganicChemLabScreen onNavigate={navigate} onToast={showToast} />
          )}

          {current.name === 'opticslab' && (
            <OpticsLabScreen onNavigate={navigate} onToast={showToast} />
          )}

          {current.name === 'atoms' && <AtomsNucleiScreen onToast={showToast} />}

          {current.name === 'biolab' && <BiologyLabScreen onToast={showToast} />}

          {current.name === 'robotics' && (
            <RoboticsLabScreen initialBoardId={current.initialId} />
          )}

          {current.name === 'humanbody' && (
            <BiologyLabScreen initialModule="humanbody" onToast={showToast} />
          )}

          {current.name === 'oldmaps' && (
            <OldMapsIndiaScreen
              fingerDraw={!!settings.fingerDraw}
              onToggleFingerDraw={handleToggleFingerDraw}
              onToast={showToast}
            />
          )}

          {current.name === 'appliedmath' && <AppliedMathLabScreen onToast={showToast} />}
          {current.name === 'accountancy' && <AccountancyLabScreen onToast={showToast} />}
          {current.name === 'economics' && <EconomicsLabScreen onToast={showToast} />}
          {current.name === 'humanities' && <HumanitiesLabScreen onToast={showToast} />}
          {current.name === 'psychology' && <PsychologyLabScreen onToast={showToast} />}

          {current.name === 'graph' && (
            <GraphingScreen
              fingerDraw={!!settings.fingerDraw}
              onToggleFingerDraw={handleToggleFingerDraw}
              onToast={showToast}
            />
          )}

          {current.name === 'ai' && (
            <AiTutorScreen
              settings={settings}
              initialSubject={current.subject}
              initialPrompt={current.initialPrompt}
              onToggleFingerDraw={handleToggleFingerDraw}
              onNavigate={navigate}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}

          {current.name === 'search' && (
            <SearchScreen settings={settings} onNavigate={navigate} />
          )}

          {current.name === 'study' && (
            <StudyToolsScreen
              settings={settings}
              initialTab={current.initialId === 'cards' ? 'cards' : 'timer'}
              onToggleFingerDraw={handleToggleFingerDraw}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}

          {current.name === 'timetable' && (
            <TimetableScreen settings={settings} onToast={showToast} />
          )}

          {current.name === 'testgen' && (
            <TestGeneratorScreen
              settings={settings}
              onToggleFingerDraw={handleToggleFingerDraw}
              onNavigate={navigate}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}

          {current.name === 'python' && <PythonScreen onToast={showToast} />}

          {current.name === 'settings' && (
            <SettingsScreen
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onCancelGate={goHome}
              onLockNow={() => setAppUnlocked(false)}
              onToast={showToast}
              onDataChange={refreshCounts}
            />
          )}
        </Suspense>
      </main>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 z-50 max-w-[85%] -translate-x-1/2 rounded-full border border-[var(--line)] bg-[var(--inv)] px-5 py-2.5 text-center text-sm font-medium text-[var(--invt)] shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
