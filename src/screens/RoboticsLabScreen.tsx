import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Box,
  Bug,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircuitBoard,
  Compass,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  LayoutGrid,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import '../roboticsLab/roboticsLab.css';
import {
  ArmWaypoint,
  generateStudioSketch,
  MissionId,
  ROVER_MISSIONS,
  RoverCameraMode,
  RoverParams,
} from '../roboticsLab/studio/arenaPhysics';
import {
  ArmTelemetry,
  BoardDefinition,
  RoboticsStudioViewport,
  RoverTelemetry,
} from '../roboticsLab/studio/RoboticsStudioViewport';
import {
  ArduinoRunnerInstance,
  checkArduinoSyntax,
  createArduinoRunner,
  SerialEntry,
  STUDIO_BOARDS,
  STUDIO_CIRCUIT_PRESETS,
} from '../roboticsLab/studio/studioData';
import { mountBoardsStage } from '../roboticsLab/studio/mountBoardsStage.js';
import {
  BoardsCompareView,
  BoardsDatasheetView,
} from '../roboticsLab/studio/BoardsDatasheetCompare';
import { initLab } from '../roboticsLab/lab/lab.js';
import { initLearnArduino } from '../roboticsLab/arduinoCourse.js';

import {
  ARM_ZOO_PRESETS,
  ArmZooPresetId,
  HexapodGait,
  HexapodParams,
  HexapodTelemetry,
} from '../roboticsLab/studio/extraRobots3d';

interface RoboticsLabScreenProps {
  initialBoardId?: string;
}

type WorkspaceId = 'boards' | 'workbench' | 'arena' | 'datasheet' | 'compare' | 'learn';
type ArenaSubMode = 'rover' | 'arm' | 'circuit' | 'hexapod' | 'zoo';

const WORKSPACE_TABS: {
  id: WorkspaceId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'boards', label: 'Boards 2D', Icon: Cpu },
  { id: 'workbench', label: 'Workbench 3D', Icon: FlaskConical },
  { id: 'arena', label: 'Bot Arena 3D', Icon: Bot },
  { id: 'datasheet', label: 'Datasheet', Icon: FileText },
  { id: 'compare', label: 'Compare', Icon: LayoutGrid },
  { id: 'learn', label: 'Learn Arduino', Icon: BookOpen },
];

const ARENA_SUBMODES: {
  id: ArenaSubMode;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'rover', label: '3D Rover', Icon: Compass },
  { id: 'arm', label: '3D Arm', Icon: Bot },
  { id: 'circuit', label: '3D Circuit', Icon: CircuitBoard },
  { id: 'hexapod', label: '3D Hexapod', Icon: Bug },
  { id: 'zoo', label: 'Arm Zoo & URDF', Icon: Box },
];

const INITIAL_ARM_WAYPOINTS: ArmWaypoint[] = [
  { x: 18, y: 10, z: -13, grip: false },
  { x: 18, y: 2.3, z: -13, grip: true },
  { x: 18, y: 13, z: -13, grip: true },
  { x: 14, y: 12, z: 13, grip: true },
  { x: 14, y: 3.6, z: 13, grip: false },
];

interface PendingBoardsIntent {
  partId?: string;
  action?: 'quiz' | 'assembly';
}

export const RoboticsLabScreen: React.FC<RoboticsLabScreenProps> = ({ initialBoardId }) => {
  const [workspace, setWorkspace] = useState<WorkspaceId>('boards');
  const [boardId, setBoardId] = useState<string>(() => {
    const found = STUDIO_BOARDS.find((b) => b.id === initialBoardId);
    if (found) return found.id;
    try {
      const saved = JSON.parse(localStorage.getItem('rl.lastBoard') || '{}');
      const cachedBoard = STUDIO_BOARDS.find((b) => b.id === saved?.id);
      if (cachedBoard) return cachedBoard.id;
    } catch {
      // ignore storage errors
    }
    return STUDIO_BOARDS[0].id;
  });

  const activeBoard: BoardDefinition = useMemo(
    () => STUDIO_BOARDS.find((b) => b.id === boardId) || STUDIO_BOARDS[0],
    [boardId]
  );

  // Sync external initialBoardId updates
  useEffect(() => {
    if (initialBoardId && STUDIO_BOARDS.some((b) => b.id === initialBoardId)) {
      setBoardId(initialBoardId);
    }
  }, [initialBoardId]);

  // ── 1) BOARDS 3D WORKSPACE STATE & HANDLE ───────────────────────────────────
  const boardsHostRef = useRef<HTMLDivElement | null>(null);
  const boardsHandleRef = useRef<ReturnType<typeof mountBoardsStage> | null>(null);
  const pendingBoardsIntentRef = useRef<PendingBoardsIntent | null>(null);
  const [, setScoresNonce] = useState(0);

  // ── 2) WORKBENCH 3D WORKSPACE STATE & HANDLE ────────────────────────────────
  const workbenchHostRef = useRef<HTMLDivElement | null>(null);
  const pendingWorkbenchAddRef = useRef<string | null>(null);
  const [workbenchError, setWorkbenchError] = useState<string | null>(null);

  // ── 3) LEARN ARDUINO WORKSPACE HANDLE ───────────────────────────────────────
  const learnHostRef = useRef<HTMLDivElement | null>(null);

  // ── 4) BOT ARENA 3D WORKSPACE STATE & HANDLE ────────────────────────────────
  const arenaHostRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<RoboticsStudioViewport | null>(null);
  const [arenaMountError, setArenaMountError] = useState<string | null>(null);
  const [arenaMode, setArenaMode] = useState<ArenaSubMode>('rover');
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // 3D Rover state
  const [missionId, setMissionId] = useState<MissionId>('line');
  const [roverRunning, setRoverRunning] = useState<boolean>(true);
  const [roverCamMode, setRoverCamMode] = useState<RoverCameraMode>('orbit');
  const [roverParams, setRoverParams] = useState<RoverParams>({ ...ROVER_MISSIONS[0].defaults });
  const [roverTel, setRoverTel] = useState<RoverTelemetry>({
    x: 32.8,
    z: 0,
    headingDeg: 90,
    sonarCm: 42,
    irL: false,
    irC: true,
    irR: false,
    speedL: 16,
    speedR: 16,
    goalDistCm: null,
    goalReached: false,
  });

  // 3D Arm state
  const [armTarget, setArmTarget] = useState<{ x: number; y: number; z: number }>({
    x: 18,
    y: 11,
    z: -13,
  });
  const [armElbowUp, setArmElbowUp] = useState<boolean>(true);
  const [armGripOpen, setArmGripOpen] = useState<boolean>(true);
  const [armWaypoints, setArmWaypoints] = useState<ArmWaypoint[]>(INITIAL_ARM_WAYPOINTS);
  const [armTel, setArmTel] = useState<ArmTelemetry>({
    x: 18,
    y: 11,
    z: -13,
    yawDeg: 36,
    shoulderDeg: 40,
    elbowDeg: -65,
    clamped: false,
    heldBlockId: null,
    gripOpen: true,
  });

  // 3D Circuit Breadboard state
  const [presetId, setPresetId] = useState<string>(STUDIO_CIRCUIT_PRESETS[0].id);
  const [sketchSrc, setSketchSrc] = useState<string>(STUDIO_CIRCUIT_PRESETS[0].src);
  const [circuitRunning, setCircuitRunning] = useState<boolean>(true);
  const [buttonPressed, setButtonPressed] = useState<boolean>(false);
  const [potVal, setPotVal] = useState<number>(512);
  const [serialLog, setSerialLog] = useState<SerialEntry[]>([]);
  const [circuitStatus, setCircuitStatus] = useState<{ ok: boolean; msg: string }>({
    ok: true,
    msg: 'Running live simulation',
  });
  const [circuitReadout, setCircuitReadout] = useState<{
    d13: boolean;
    servoDeg: number;
    toneFreq: number;
  }>({ d13: false, servoDeg: 90, toneFreq: 0 });

  // 3D Hexapod state
  const [hexParams, setHexParams] = useState<HexapodParams>({
    gait: 'tripod',
    bodyHeightCm: 6.2,
    pitchDeg: 0,
    rollDeg: 0,
    strideCm: 2.8,
    speedScale: 1.0,
  });
  const [hexAutoWalk, setHexAutoWalk] = useState<boolean>(true);
  const [hexTel, setHexTel] = useState<HexapodTelemetry>({
    x: 0,
    z: 0,
    headingDeg: 0,
    gait: 'tripod',
    legsGrounded: 3,
    sonarCm: 45,
  });

  // 3D Robot Arm Zoo & URDF Viewer state
  const [zooPresetId, setZooPresetId] = useState<ArmZooPresetId>('ur5e');
  const [urdfXmlDraft, setUrdfXmlDraft] = useState<string>(ARM_ZOO_PRESETS[0].urdfXml);
  const [urdfJointVals, setUrdfJointVals] = useState<number[]>(
    ARM_ZOO_PRESETS[0].poses[0].values.slice()
  );
  const [urdfShowAxes, setUrdfShowAxes] = useState<boolean>(true);
  const [urdfShowWire, setUrdfShowWire] = useState<boolean>(false);
  const [urdfInfo, setUrdfInfo] = useState<{
    robotName: string;
    joints: { name: string; type: string; lower: number; upper: number; value: number }[];
    eePos: [number, number, number];
    error?: string;
  }>({
    robotName: 'ur5e_cobot',
    joints: [],
    eePos: [0, 22, 0],
  });

  const runnerRef = useRef<ArduinoRunnerInstance | null>(null);
  const buttonPressedRef = useRef<boolean>(false);
  const potValRef = useRef<number>(512);
  const workspaceRef = useRef<WorkspaceId>(workspace);
  workspaceRef.current = workspace;
  const arenaModeRef = useRef<ArenaSubMode>(arenaMode);
  arenaModeRef.current = arenaMode;
  const boardIdRef = useRef<string>(boardId);
  boardIdRef.current = boardId;
  const activeBoardRef = useRef<BoardDefinition>(activeBoard);
  activeBoardRef.current = activeBoard;

  // Navigation helpers between workspaces
  const openWorkbenchWithBoard = useCallback((targetBoardId: string) => {
    setBoardId(targetBoardId);
    pendingWorkbenchAddRef.current = targetBoardId;
    setWorkspace('workbench');
  }, []);

  const openBoardsWithIntent = useCallback(
    (targetBoardId: string, intent?: PendingBoardsIntent) => {
      setBoardId(targetBoardId);
      pendingBoardsIntentRef.current = intent || null;
      setWorkspace('boards');
    },
    []
  );

  // ── MOUNT BOARDS 3D STAGE (MUTUAL EXCLUSION: DISPOSES PREVIOUS 3D VIEW) ────
  useEffect(() => {
    if (workspace !== 'boards') return;
    const host = boardsHostRef.current;
    if (!host) return;

    const intent = pendingBoardsIntentRef.current;
    pendingBoardsIntentRef.current = null;

    const handle = mountBoardsStage(host, {
      initialBoardId: boardIdRef.current,
      initialPartId: intent?.partId,
      initialAction: intent?.action || null,
      onBoardChange: (nextId: string) => setBoardId(nextId),
      onOpenWorkbench: (id: string) => openWorkbenchWithBoard(id),
      onOpenDatasheet: () => setWorkspace('datasheet'),
      onScoresChange: () => setScoresNonce((n) => n + 1),
    });
    boardsHandleRef.current = handle;

    return () => {
      boardsHandleRef.current = null;
      handle.destroy();
    };
  }, [workspace, openWorkbenchWithBoard]);

  // Sync top bar board selector -> Boards 3D handle
  useEffect(() => {
    if (workspace === 'boards') {
      boardsHandleRef.current?.setBoardId(boardId);
    }
  }, [workspace, boardId]);

  // ── MOUNT WORKBENCH 3D (MUTUAL EXCLUSION: DISPOSES PREVIOUS 3D VIEW) ────────
  useEffect(() => {
    if (workspace !== 'workbench') return;
    const host = workbenchHostRef.current;
    if (!host) return;

    setWorkbenchError(null);
    let handle: { getLab?: () => unknown; dispose?: () => void } | null = null;
    try {
      handle = initLab(host, {
        boards: STUDIO_BOARDS,
        initialBoardId: pendingWorkbenchAddRef.current || boardIdRef.current,
      });
      if (pendingWorkbenchAddRef.current) {
        const pendingId = pendingWorkbenchAddRef.current;
        pendingWorkbenchAddRef.current = null;
        window.dispatchEvent(new CustomEvent('lab:add-board', { detail: { id: pendingId } }));
      }
    } catch (err) {
      setWorkbenchError(
        err instanceof Error ? err.message : 'Workbench could not initialize WebGL on this device.'
      );
    }

    return () => {
      try {
        handle?.dispose?.();
      } catch {
        // ignore disposal cleanup error
      }
      host.innerHTML = '';
    };
  }, [workspace]);

  // ── MOUNT LEARN ARDUINO (0 WEBGL CONTEXTS) ─────────────────────────────────
  useEffect(() => {
    if (workspace !== 'learn') return;
    const host = learnHostRef.current;
    if (!host) return;

    const handle = initLearnArduino(host, {
      onOpenWorkbench: () => openWorkbenchWithBoard('uno'),
    });

    return () => {
      try {
        handle?.dispose?.();
      } catch {
        // ignore audio/DOM cleanup error
      }
      host.innerHTML = '';
    };
  }, [workspace, openWorkbenchWithBoard]);

  // ── BOT ARENA: COMPILE & HARDWARE SYNC ─────────────────────────────────────
  useEffect(() => {
    buttonPressedRef.current = buttonPressed;
    if (runnerRef.current) {
      runnerRef.current.digitalIn[2] = buttonPressed ? 0 : 1;
      runnerRef.current.digitalIn[7] = buttonPressed ? 0 : 1;
    }
  }, [buttonPressed]);

  useEffect(() => {
    potValRef.current = potVal;
    if (runnerRef.current) {
      runnerRef.current.analogIn[0] = potVal;
      runnerRef.current.analogIn[5] = Math.round(80 + (potVal / 1023) * 320);
    }
  }, [potVal]);

  const compileAndStartSketch = useCallback((src: string) => {
    const runner = createArduinoRunner(src);
    if (runner.error) {
      runnerRef.current = null;
      setCircuitStatus({ ok: false, msg: runner.error });
      return;
    }
    runner.digitalIn[2] = buttonPressedRef.current ? 0 : 1;
    runner.digitalIn[7] = buttonPressedRef.current ? 0 : 1;
    runner.analogIn[0] = potValRef.current;
    runner.analogIn[5] = Math.round(80 + (potValRef.current / 1023) * 320);
    const ok = runner.start();
    if (!ok || runner.error) {
      runnerRef.current = null;
      setCircuitStatus({ ok: false, msg: runner.error || 'Runtime error' });
      return;
    }
    runnerRef.current = runner;
    setSerialLog([]);
    setCircuitStatus({ ok: true, msg: 'Sketch running on simulated UNO' });
  }, []);

  // ── MOUNT BOT ARENA 3D (MUTUAL EXCLUSION: DISPOSES PREVIOUS 3D VIEW) ────────
  useEffect(() => {
    if (workspace !== 'arena') return;
    const host = arenaHostRef.current;
    if (!host) return;

    let vp: RoboticsStudioViewport | null = null;
    try {
      vp = new RoboticsStudioViewport(host, {
        onPartSelect: () => {},
        onPinHover: () => {},
        onRoverTelemetry: (t) => setRoverTel(t),
        onArmTelemetry: (t) => setArmTel(t),
        onArmTargetPicked: (x, y, z) => setArmTarget({ x, y, z }),
        onCircuitButtonToggle: () => setButtonPressed((prev) => !prev),
        onCircuitPotStep: () => setPotVal((prev) => (prev + 170) % 1024),
        onHexapodTelemetry: (t) => setHexTel(t),
        onUrdfTelemetry: (info) => setUrdfInfo(info),
      });
      viewportRef.current = vp;
      vp.setMode(arenaModeRef.current, activeBoardRef.current);
      if (arenaModeRef.current === 'circuit') {
        compileAndStartSketch(sketchSrc);
        vp.setCircuitRunning(circuitRunning);
      }
      setArenaMountError(null);
    } catch (err) {
      setArenaMountError(
        err instanceof Error ? err.message : 'Unable to initialize Bot Arena 3D viewport'
      );
    }

    return () => {
      viewportRef.current = null;
      if (vp) vp.dispose();
    };
  }, [workspace]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync sub-mode changes within Bot Arena 3D
  useEffect(() => {
    if (workspace !== 'arena') return;
    const vp = viewportRef.current;
    if (!vp) return;
    vp.setMode(arenaMode, activeBoard);
    if (arenaMode === 'circuit') {
      compileAndStartSketch(sketchSrc);
      vp.setCircuitRunning(circuitRunning);
    }
  }, [workspace, arenaMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync board selector -> Bot Arena 3D
  useEffect(() => {
    if (workspace === 'arena') {
      viewportRef.current?.setBoard(activeBoard);
    }
  }, [workspace, activeBoard]);

  // Sync Rover controls
  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'rover') {
      viewportRef.current?.setRoverRunning(roverRunning);
    }
  }, [workspace, arenaMode, roverRunning]);

  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'rover') {
      viewportRef.current?.setRoverParams(roverParams);
    }
  }, [workspace, arenaMode, roverParams]);

  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'rover') {
      viewportRef.current?.setRoverCameraMode(roverCamMode);
    }
  }, [workspace, arenaMode, roverCamMode]);

  // Sync Arm controls
  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'arm') {
      viewportRef.current?.setArmTarget(
        armTarget.x,
        armTarget.y,
        armTarget.z,
        armElbowUp,
        armGripOpen
      );
    }
  }, [workspace, arenaMode, armTarget, armElbowUp, armGripOpen]);

  // Sync Hexapod controls
  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'hexapod') {
      viewportRef.current?.setHexapodParams(hexParams);
    }
  }, [workspace, arenaMode, hexParams]);

  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'hexapod') {
      viewportRef.current?.setHexapodControl(0, 0, hexAutoWalk);
    }
  }, [workspace, arenaMode, hexAutoWalk]);

  // Sync URDF Arm Zoo joint sliders & visual overlays
  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'zoo') {
      viewportRef.current?.setUrdfJointValues(urdfJointVals);
    }
  }, [workspace, arenaMode, urdfJointVals]);

  useEffect(() => {
    if (workspace === 'arena' && arenaMode === 'zoo') {
      viewportRef.current?.setUrdfDisplay(urdfShowAxes, urdfShowWire);
    }
  }, [workspace, arenaMode, urdfShowAxes, urdfShowWire]);

  // Circuit simulation tick when inside Bot Arena 3D -> 3D Circuit
  useEffect(() => {
    if (workspace !== 'arena' || arenaMode !== 'circuit') return;
    viewportRef.current?.setCircuitRunning(circuitRunning);

    let raf = 0;
    let lastMs = performance.now();
    let uiTimer = 0;

    const stepLoop = (nowMs: number) => {
      const dtMs = Math.min(50, Math.max(1, nowMs - lastMs));
      lastMs = nowMs;
      const runner = runnerRef.current;
      const vp = viewportRef.current;

      if (runner && vp) {
        if (circuitRunning) {
          runner.analogIn[0] = potValRef.current;
          runner.digitalIn[2] = buttonPressedRef.current ? 0 : 1;
          runner.digitalIn[7] = buttonPressedRef.current ? 0 : 1;
          runner.tick(dtMs);
        }

        let servoAngle = 90;
        const firstServo = runner.servoPins.values().next();
        if (!firstServo.done) servoAngle = firstServo.value;

        vp.syncCircuitHardware(
          {
            pwmOut: runner.pwmOut,
            digitalOut: runner.digitalOut,
            servoAngle,
            toneFreq: runner.toneState.freq,
            buttonPressed: buttonPressedRef.current,
            potVal: potValRef.current,
            lcdReady: runner.lcd.ready,
            lcdGrid: runner.lcd.grid,
            lcdPixels: runner.lcd.pixels,
          },
          dtMs / 1000
        );

        uiTimer += dtMs;
        if (uiTimer >= 120) {
          uiTimer = 0;
          setCircuitReadout({
            d13: Boolean(runner.digitalOut[13] || runner.pwmOut[13] > 100),
            servoDeg: servoAngle,
            toneFreq: runner.toneState.freq,
          });
          setSerialLog(runner.serial.slice(-24));
          if (runner.error) {
            setCircuitStatus({ ok: false, msg: runner.error });
          }
        }
      }

      if (circuitRunning) {
        raf = requestAnimationFrame(stepLoop);
      }
    };

    if (circuitRunning) {
      raf = requestAnimationFrame(stepLoop);
    } else {
      stepLoop(performance.now());
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [workspace, arenaMode, circuitRunning]);

  // Keyboard shortcuts for Bot Arena manual drive & HUD toggle
  useEffect(() => {
    const keys = { up: false, down: false, left: false, right: false };

    const pushManual = () => {
      const fwd = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
      const turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
      viewportRef.current?.setRoverManualInput(fwd, turn);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (workspaceRef.current !== 'arena') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockVisible((v) => !v);
        return;
      }
      if (arenaModeRef.current === 'rover') {
        if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') { keys.up = true; pushManual(); }
        if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') { keys.down = true; pushManual(); }
        if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') { keys.left = true; pushManual(); }
        if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') { keys.right = true; pushManual(); }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (workspaceRef.current !== 'arena') return;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') { keys.up = false; pushManual(); }
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') { keys.down = false; pushManual(); }
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') { keys.left = false; pushManual(); }
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') { keys.right = false; pushManual(); }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleSelectMission = (nextId: MissionId) => {
    const preset = ROVER_MISSIONS.find((m) => m.id === nextId) || ROVER_MISSIONS[0];
    setMissionId(nextId);
    setRoverParams({ ...preset.defaults });
    setRoverRunning(true);
    viewportRef.current?.setRoverMission(nextId);
  };

  const handleSelectPreset = (nextPresetId: string) => {
    const found = STUDIO_CIRCUIT_PRESETS.find((p) => p.id === nextPresetId);
    if (!found) return;
    setPresetId(nextPresetId);
    setSketchSrc(found.src);
    setCircuitRunning(true);
    compileAndStartSketch(found.src);
  };

  const handleCopyCode = (code: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1400);
  };

  const generatedRobotCode = useMemo(
    () =>
      generateStudioSketch(
        arenaMode === 'arm' ? 'arm' : 'rover',
        boardId,
        missionId,
        roverParams,
        armWaypoints
      ),
    [arenaMode, boardId, missionId, roverParams, armWaypoints]
  );

  return (
    <div className="rl-root flex flex-col w-full h-[calc(100vh-58px)] min-h-[540px] bg-[var(--paper)] text-[var(--ink)] overflow-hidden">
      {/* ── UNIFIED SPATIAL STUDIO HEADER BAR (ORANGISH-REDDISH THEME) ── */}
      <header className="shrink-0 z-30 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 border-b border-[var(--line)] bg-[var(--paper)]">
        <div className="hidden lg:flex items-center gap-2 pr-1">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#d9381e] to-[#f05a28] text-white shadow-sm">
            <Cpu className="w-4 h-4" />
          </span>
          <div className="leading-tight">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#c63114]">
              Robotics Lab
            </div>
            <div className="text-[11px] text-[var(--muted)]">2D Boards &amp; 3D Simulators</div>
          </div>
        </div>

        <nav
          aria-label="Robotics Lab Workspaces"
          className="flex items-center gap-1 rounded-2xl border border-[#e84422]/25 bg-[var(--paper-2)] p-1 overflow-x-auto max-w-full"
        >
          {WORKSPACE_TABS.map(({ id, label, Icon }) => {
            const active = workspace === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setWorkspace(id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#d9381e] to-[#f05a28] text-white shadow-sm'
                    : 'text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[#c63114]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
            Controller
          </span>
          <select
            aria-label="Active controller board"
            value={boardId}
            onChange={(e) => setBoardId(e.target.value)}
            className="min-h-[40px] rounded-xl border border-[#e84422]/30 bg-[var(--paper-2)] px-3 text-xs font-semibold text-[var(--ink)] focus:outline-none focus:border-[#e84422]"
          >
            {STUDIO_BOARDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* ── WORKSPACE BODY (STRICT MUTUAL EXCLUSION: <= 1 WEBGL CONTEXT ACTIVE) ── */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {/* 1) BOARDS 2D: Full 2D PCB Viewer + Pin Inspector + Part Quiz + 2D Disassemble & Solder */}
        {workspace === 'boards' && (
          <div ref={boardsHostRef} className="rl-root rl-studio-host w-full h-full" />
        )}

        {/* 2) WORKBENCH 3D: Full Green Cutting Mat + 14 Modules + Missions + Free Build + Pin Driver */}
        {workspace === 'workbench' && (
          <div className="rl-root rl-studio-host w-full h-full relative">
            <div id="lab-root" ref={workbenchHostRef} className="w-full h-full" />
            {workbenchError && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-w-md rounded-2xl border border-red-400 bg-[var(--paper)] p-5 text-center shadow-xl">
                <p className="font-semibold text-sm">{workbenchError}</p>
              </div>
            )}
          </div>
        )}

        {/* 3) BOT ARENA 3D: Rover + 3-DOF Arm + 3D Breadboard Circuit */}
        {workspace === 'arena' && (
          <div className="relative w-full h-full bg-[#11151d] text-slate-100 overflow-hidden select-none">
            {arenaMountError ? (
              <div className="mx-auto max-w-xl p-6">
                <div className="slate-card p-6 text-center text-[var(--ink)]">
                  <h2 className="text-lg font-bold">Bot Arena 3D unavailable</h2>
                  <p className="mt-2 text-sm text-[var(--mute)]">{arenaMountError}</p>
                </div>
              </div>
            ) : (
              <>
                <div ref={arenaHostRef} className="absolute top-0 right-0 bottom-0 left-0" />

                {/* Sub-mode switcher & dock/inspector controls */}
                <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#161b24]/95 p-1 shadow-lg overflow-x-auto max-w-full">
                    {ARENA_SUBMODES.map(({ id, label, Icon }) => {
                      const active = arenaMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setArenaMode(id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#e84422] text-white'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pointer-events-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDockVisible((v) => !v)}
                      title="Toggle bottom controls (H)"
                      className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-[#161b24]/95 text-xs font-semibold text-slate-200 hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {dockVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span className="hidden sm:inline">{dockVisible ? 'Hide Controls' : 'Show Controls'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setInspectorOpen((v) => !v)}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        inspectorOpen
                          ? 'border-[#e84422] bg-[#e84422] text-white'
                          : 'border-slate-700 bg-[#161b24]/95 text-slate-100 hover:bg-slate-800'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                      <span>{arenaMode === 'circuit' ? 'Code & Serial' : 'Inspector'}</span>
                    </button>
                  </div>
                </div>

                {/* Telemetry Pill */}
                <div className="pointer-events-none absolute top-16 left-3 right-3 sm:right-auto z-10 max-w-sm">
                  {arenaMode === 'rover' && (
                    <div className="pointer-events-auto rounded-xl border border-slate-700 bg-[#161b24]/95 px-3 py-2 shadow-lg">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                        <span>
                          SONAR{' '}
                          <strong className={roverTel.sonarCm < roverParams.avoidCm ? 'text-amber-400' : 'text-sky-400'}>
                            {roverTel.sonarCm.toFixed(1)} cm
                          </strong>
                        </span>
                        <span>
                          IR{' '}
                          <strong className={roverTel.irL ? 'text-orange-400' : 'text-slate-500'}>L</strong>{' '}
                          <strong className={roverTel.irC ? 'text-orange-400' : 'text-slate-500'}>C</strong>{' '}
                          <strong className={roverTel.irR ? 'text-orange-400' : 'text-slate-500'}>R</strong>
                        </span>
                        <span className="text-slate-300">
                          PWM L:{roverTel.speedL} R:{roverTel.speedR}
                        </span>
                        {roverTel.goalReached && (
                          <span className="font-sans font-bold text-emerald-400">Goal Reached!</span>
                        )}
                      </div>
                    </div>
                  )}

                  {arenaMode === 'arm' && (
                    <div className="pointer-events-auto rounded-xl border border-slate-700 bg-[#161b24]/95 px-3 py-2 shadow-lg">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                        <span>
                          XYZ <strong className="text-white">{armTel.x}, {armTel.y}, {armTel.z}</strong>
                        </span>
                        <span className="text-slate-300">
                          YAW {armTel.yawDeg}° · SHD {armTel.shoulderDeg}° · ELB {armTel.elbowDeg}°
                        </span>
                        {armTel.heldBlockId && (
                          <span className="font-sans font-bold text-emerald-400">
                            Holding {armTel.heldBlockId}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Tap the 3D cutting mat or any cube (B1–B3) to move the end effector.
                      </p>
                    </div>
                  )}

                  {arenaMode === 'circuit' && (
                    <div className="pointer-events-auto rounded-xl border border-slate-700 bg-[#161b24]/95 px-3 py-2 shadow-lg">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                        <span>
                          D13 <strong className={circuitReadout.d13 ? 'text-orange-400' : 'text-slate-500'}>{circuitReadout.d13 ? 'HIGH' : 'LOW'}</strong>
                        </span>
                        <span>
                          SERVO <strong className="text-sky-400">{circuitReadout.servoDeg}°</strong>
                        </span>
                        <span>
                          TONE <strong className="text-amber-300">{circuitReadout.toneFreq ? `${circuitReadout.toneFreq}Hz` : 'OFF'}</strong>
                        </span>
                        <span>
                          A0 <strong className="text-emerald-400">{potVal}</strong>
                        </span>
                      </div>
                      {!circuitStatus.ok && (
                        <p className="mt-1 text-xs font-semibold text-rose-400">{circuitStatus.msg}</p>
                      )}
                    </div>
                  )}

                  {arenaMode === 'hexapod' && (
                    <div className="pointer-events-auto rounded-xl border border-slate-700 bg-[#161b24]/95 px-3 py-2 shadow-lg">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                        <span>
                          GAIT <strong className="text-orange-400 uppercase">{hexTel.gait}</strong>
                        </span>
                        <span>
                          STANCE <strong className="text-emerald-400">{hexTel.legsGrounded}/6</strong>
                        </span>
                        <span>
                          EDGE <strong className="text-sky-400">{hexTel.sonarCm} cm</strong>
                        </span>
                        <span className="text-slate-300">
                          HDG {hexTel.headingDeg}°
                        </span>
                      </div>
                    </div>
                  )}

                  {arenaMode === 'zoo' && (
                    <div className="pointer-events-auto rounded-xl border border-slate-700 bg-[#161b24]/95 px-3 py-2 shadow-lg">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                        <span>
                          URDF <strong className="text-orange-400">{urdfInfo.robotName}</strong>
                        </span>
                        <span>
                          DOF <strong className="text-sky-400">{urdfInfo.joints.length}</strong>
                        </span>
                        <span>
                          EE <strong className="text-emerald-400">({urdfInfo.eePos[0]}, {urdfInfo.eePos[1]}, {urdfInfo.eePos[2]})</strong>
                        </span>
                      </div>
                      {urdfInfo.error && (
                        <p className="mt-1 text-xs font-semibold text-rose-400">{urdfInfo.error}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Collapsible Bottom Control Dock */}
                {dockVisible && (
                  <section
                    aria-label="Bot Arena 3D Controls"
                    className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 mx-auto max-w-5xl rounded-2xl border border-slate-700/80 bg-[#161b24]/95 px-3 py-2.5 shadow-2xl"
                  >
                    {arenaMode === 'rover' && (
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Select Rover Mission"
                            value={missionId}
                            onChange={(e) => handleSelectMission(e.target.value as MissionId)}
                            className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-white"
                          >
                            {ROVER_MISSIONS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.title}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setRoverRunning((r) => !r)}
                            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                              roverRunning ? 'bg-slate-800 border border-slate-600 text-white' : 'bg-[#e84422] text-white'
                            }`}
                          >
                            {roverRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            <span>{roverRunning ? 'Pause' : 'Run'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => viewportRef.current?.resetRoverState()}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Reset</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {(['orbit', 'chase', 'top'] as RoverCameraMode[]).map((cm) => (
                            <button
                              key={cm}
                              type="button"
                              onClick={() => setRoverCamMode(cm)}
                              className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
                                roverCamMode === cm
                                  ? 'bg-[#e84422] text-white'
                                  : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              {cm} Cam
                            </button>
                          ))}

                          {missionId === 'manual' && (
                            <div className="flex items-center gap-1 pl-1" style={{ touchAction: 'none' }}>
                              <button
                                type="button"
                                aria-label="Turn left"
                                onPointerDown={() => viewportRef.current?.setRoverManualInput(0.75, 1)}
                                onPointerUp={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerLeave={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerCancel={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronLeft className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Drive forward"
                                onPointerDown={() => viewportRef.current?.setRoverManualInput(1, 0)}
                                onPointerUp={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerLeave={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerCancel={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronUp className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Reverse"
                                onPointerDown={() => viewportRef.current?.setRoverManualInput(-0.85, 0)}
                                onPointerUp={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerLeave={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerCancel={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronDown className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Turn right"
                                onPointerDown={() => viewportRef.current?.setRoverManualInput(0.75, -1)}
                                onPointerUp={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerLeave={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                onPointerCancel={() => viewportRef.current?.setRoverManualInput(0, 0)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronRight className="w-5 h-5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {arenaMode === 'arm' && (
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setArmGripOpen((g) => !g)}
                            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                              armGripOpen
                                ? 'border border-slate-600 bg-slate-800 text-white'
                                : 'bg-[#e84422] text-white'
                            }`}
                          >
                            {armGripOpen ? 'Close Gripper' : 'Open Gripper'}
                          </button>

                          <button
                            type="button"
                            onClick={() => setArmElbowUp((u) => !u)}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold whitespace-nowrap"
                          >
                            Elbow: {armElbowUp ? 'Up' : 'Down'}
                          </button>

                          <div className="flex items-center gap-2 px-1">
                            <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">Claw Y</span>
                            <input
                              type="range"
                              min={2}
                              max={22}
                              step={0.5}
                              value={armTarget.y}
                              onChange={(e) => setArmTarget((t) => ({ ...t, y: Number(e.target.value) }))}
                              className="w-24 sm:w-28 accent-[#e84422]"
                              aria-label="Arm claw height"
                            />
                            <span className="text-xs font-mono tabular-nums text-slate-400 w-9">
                              {armTarget.y.toFixed(1)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => viewportRef.current?.triggerArmAutoDemo()}
                            className="min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            Auto Pick &amp; Place
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setArmWaypoints((wps) => [
                                ...wps,
                                { x: armTarget.x, y: armTarget.y, z: armTarget.z, grip: !armGripOpen },
                              ])
                            }
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Waypoint</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => viewportRef.current?.playArmSequence(armWaypoints)}
                            disabled={armWaypoints.length === 0}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Run ({armWaypoints.length})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setArmTarget({ x: 18, y: 11, z: -13 });
                              setArmGripOpen(true);
                              viewportRef.current?.resetArmScene();
                            }}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold whitespace-nowrap"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    )}

                    {arenaMode === 'circuit' && (
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Select Arduino lesson sketch"
                            value={presetId}
                            onChange={(e) => handleSelectPreset(e.target.value)}
                            className="min-h-[42px] max-w-[240px] sm:max-w-[300px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-white"
                          >
                            {STUDIO_CIRCUIT_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setCircuitRunning((r) => !r)}
                            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                              circuitRunning ? 'bg-slate-800 border border-slate-600 text-white' : 'bg-[#e84422] text-white'
                            }`}
                          >
                            {circuitRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            <span>{circuitRunning ? 'Pause' : 'Run'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCircuitRunning(true);
                              compileAndStartSketch(sketchSrc);
                            }}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Restart</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            style={{ touchAction: 'none' }}
                            onPointerDown={() => setButtonPressed(true)}
                            onPointerUp={() => setButtonPressed(false)}
                            onPointerLeave={() => setButtonPressed(false)}
                            onPointerCancel={() => setButtonPressed(false)}
                            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                              buttonPressed
                                ? 'bg-[#e84422] text-white'
                                : 'border border-slate-600 bg-slate-800 text-slate-100'
                            }`}
                          >
                            Hold Button (D2)
                          </button>

                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">Pot A0</span>
                            <input
                              type="range"
                              min={0}
                              max={1023}
                              value={potVal}
                              onChange={(e) => setPotVal(Number(e.target.value))}
                              className="w-24 sm:w-28 accent-[#e84422]"
                              aria-label="Potentiometer A0 value"
                            />
                            <span className="text-xs font-mono tabular-nums text-slate-400 w-9">{potVal}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {arenaMode === 'hexapod' && (
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {(['tripod', 'ripple'] as HexapodGait[]).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setHexParams((p) => ({ ...p, gait: g }))}
                              className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold capitalize whitespace-nowrap ${
                                hexParams.gait === g
                                  ? 'bg-[#e84422] text-white'
                                  : 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              {g} Gait
                            </button>
                          ))}

                          <button
                            type="button"
                            onClick={() => setHexAutoWalk((w) => !w)}
                            className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                              hexAutoWalk ? 'bg-slate-800 border border-slate-600 text-white' : 'bg-[#e84422] text-white'
                            }`}
                          >
                            {hexAutoWalk ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                            <span>{hexAutoWalk ? 'Auto Cruise' : 'Manual / Hold'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => viewportRef.current?.resetHexapod()}
                            className="min-h-[42px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Center</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-2 px-1">
                            <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">Lift</span>
                            <input
                              type="range"
                              min={4.2}
                              max={8.8}
                              step={0.2}
                              value={hexParams.bodyHeightCm}
                              onChange={(e) => setHexParams((p) => ({ ...p, bodyHeightCm: Number(e.target.value) }))}
                              className="w-24 accent-[#e84422]"
                              aria-label="Hexapod body height"
                            />
                            <span className="text-xs font-mono tabular-nums text-slate-400 w-10">
                              {hexParams.bodyHeightCm.toFixed(1)}cm
                            </span>
                          </div>

                          {!hexAutoWalk && (
                            <div className="flex items-center gap-1" style={{ touchAction: 'none' }}>
                              <button
                                type="button"
                                aria-label="Hexapod Pivot Left"
                                onPointerDown={() => viewportRef.current?.setHexapodControl(0.4, 1, false)}
                                onPointerUp={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                onPointerLeave={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronLeft className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Hexapod Walk Forward"
                                onPointerDown={() => viewportRef.current?.setHexapodControl(1, 0, false)}
                                onPointerUp={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                onPointerLeave={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronUp className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Hexapod Walk Backward"
                                onPointerDown={() => viewportRef.current?.setHexapodControl(-0.9, 0, false)}
                                onPointerUp={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                onPointerLeave={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronDown className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Hexapod Pivot Right"
                                onPointerDown={() => viewportRef.current?.setHexapodControl(0.4, -1, false)}
                                onPointerUp={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                onPointerLeave={() => viewportRef.current?.setHexapodControl(0, 0, false)}
                                className="w-11 h-11 rounded-xl border border-slate-600 bg-slate-800 active:bg-[#e84422] flex items-center justify-center"
                              >
                                <ChevronRight className="w-5 h-5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {arenaMode === 'zoo' && (
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Select Robot Arm Zoo model"
                            value={zooPresetId}
                            onChange={(e) => {
                              const nextId = e.target.value as ArmZooPresetId;
                              const model = ARM_ZOO_PRESETS.find((m) => m.id === nextId) || ARM_ZOO_PRESETS[0];
                              setZooPresetId(nextId);
                              setUrdfXmlDraft(model.urdfXml);
                              const vals = model.poses[0]?.values.slice() || [];
                              setUrdfJointVals(vals);
                              viewportRef.current?.mountUrdfRobot(model.urdfXml, vals);
                            }}
                            className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-white"
                          >
                            {ARM_ZOO_PRESETS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.dof})
                              </option>
                            ))}
                          </select>

                          {(ARM_ZOO_PRESETS.find((m) => m.id === zooPresetId)?.poses || []).map((pose) => (
                            <button
                              key={pose.label}
                              type="button"
                              onClick={() => setUrdfJointVals(pose.values.slice())}
                              className="min-h-[40px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold whitespace-nowrap"
                            >
                              {pose.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setUrdfShowAxes((a) => !a)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap ${
                              urdfShowAxes ? 'bg-[#e84422] text-white' : 'border border-slate-700 bg-slate-800 text-slate-300'
                            }`}
                          >
                            Joint Axes
                          </button>
                          <button
                            type="button"
                            onClick={() => setUrdfShowWire((w) => !w)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap ${
                              urdfShowWire ? 'bg-sky-600 text-white' : 'border border-slate-700 bg-slate-800 text-slate-300'
                            }`}
                          >
                            Collision Mesh
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const dataUrl = viewportRef.current?.capturePngDataUrl();
                              if (!dataUrl) return;
                              const a = document.createElement('a');
                              a.href = dataUrl;
                              a.download = `${urdfInfo.robotName || 'robot'}.png`;
                              a.click();
                            }}
                            className="min-h-[40px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>PNG</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Slide-Over Inspector Drawer */}
                {inspectorOpen && (
                  <aside
                    aria-label="Bot Arena Inspector"
                    className="pointer-events-auto absolute top-16 right-3 bottom-20 z-30 w-[330px] sm:w-[390px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-700 bg-[#141923] shadow-2xl flex flex-col overflow-hidden"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                      <h2 className="text-sm font-bold text-white flex items-center gap-2">
                        <Box className="w-4 h-4 text-[#e84422]" />
                        <span>
                          {arenaMode === 'rover'
                            ? 'Rover Tuning & Code'
                            : arenaMode === 'arm'
                            ? '3-DOF Kinematics & Waypoints'
                            : arenaMode === 'hexapod'
                            ? 'Hexapod Pose & Gait IK'
                            : arenaMode === 'zoo'
                            ? 'Joint Control & URDF XML'
                            : 'Arduino C++ Editor & Serial'}
                        </span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => setInspectorOpen(false)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                        aria-label="Close inspector"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 text-xs text-slate-300 space-y-4">
                      {arenaMode === 'rover' && (
                        <>
                          <p className="text-slate-300 leading-relaxed">
                            {ROVER_MISSIONS.find((m) => m.id === missionId)?.subtitle}
                          </p>
                          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Motor Base PWM</span>
                                <span className="font-mono text-white">{roverParams.basePwm}</span>
                              </div>
                              <input
                                type="range"
                                min={90}
                                max={255}
                                value={roverParams.basePwm}
                                onChange={(e) => setRoverParams((p) => ({ ...p, basePwm: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Sonar Stop Threshold (cm)</span>
                                <span className="font-mono text-white">{roverParams.avoidCm} cm</span>
                              </div>
                              <input
                                type="range"
                                min={6}
                                max={28}
                                value={roverParams.avoidCm}
                                onChange={(e) => setRoverParams((p) => ({ ...p, avoidCm: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>PID Steering Kp</span>
                                <span className="font-mono text-white">{roverParams.kp.toFixed(2)}</span>
                              </div>
                              <input
                                type="range"
                                min={0.4}
                                max={3.0}
                                step={0.05}
                                value={roverParams.kp}
                                onChange={(e) => setRoverParams((p) => ({ ...p, kp: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">Generated Sketch ({activeBoard.name})</span>
                              <button
                                type="button"
                                onClick={() => handleCopyCode(generatedRobotCode)}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
                              >
                                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre className="rounded-xl border border-slate-800 bg-[#0c0f15] p-3 font-mono text-[11px] leading-relaxed text-slate-200 overflow-x-auto">
                              {generatedRobotCode}
                            </pre>
                          </div>
                        </>
                      )}

                      {arenaMode === 'arm' && (
                        <>
                          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Target X (cm)</span>
                                <span className="font-mono text-white">{armTarget.x.toFixed(1)}</span>
                              </div>
                              <input
                                type="range"
                                min={-25}
                                max={25}
                                step={0.5}
                                value={armTarget.x}
                                onChange={(e) => setArmTarget((t) => ({ ...t, x: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Target Z (cm)</span>
                                <span className="font-mono text-white">{armTarget.z.toFixed(1)}</span>
                              </div>
                              <input
                                type="range"
                                min={-24}
                                max={24}
                                step={0.5}
                                value={armTarget.z}
                                onChange={(e) => setArmTarget((t) => ({ ...t, z: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-bold text-white">Waypoints ({armWaypoints.length})</span>
                              {armWaypoints.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setArmWaypoints([])}
                                  className="text-rose-400 hover:text-rose-300 text-xs font-semibold"
                                >
                                  Clear All
                                </button>
                              )}
                            </div>
                            <div className="space-y-1.5 max-h-40 overflow-y-auto">
                              {armWaypoints.map((w, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px]"
                                >
                                  <span>
                                    #{idx + 1} ({w.x.toFixed(0)}, {w.y.toFixed(1)}, {w.z.toFixed(0)}) · {w.grip ? 'GRAB' : 'OPEN'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setArmWaypoints((prev) => prev.filter((_, i) => i !== idx))}
                                    className="text-slate-500 hover:text-rose-400"
                                    aria-label="Remove waypoint"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">Generated 3-DOF Code</span>
                              <button
                                type="button"
                                onClick={() => handleCopyCode(generatedRobotCode)}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
                              >
                                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre className="rounded-xl border border-slate-800 bg-[#0c0f15] p-3 font-mono text-[11px] leading-relaxed text-slate-200 overflow-x-auto">
                              {generatedRobotCode}
                            </pre>
                          </div>
                        </>
                      )}

                      {arenaMode === 'circuit' && (
                        <>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCircuitRunning(true);
                                compileAndStartSketch(sketchSrc);
                              }}
                              className="flex-1 min-h-[40px] rounded-xl bg-[#e84422] hover:bg-[#c63114] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Upload &amp; Run</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = checkArduinoSyntax(sketchSrc);
                                setCircuitStatus({
                                  ok: res.ok,
                                  msg: res.ok ? 'Syntax check passed cleanly!' : res.error || 'Syntax error',
                                });
                              }}
                              className="min-h-[40px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
                            >
                              Verify Syntax
                            </button>
                          </div>

                          <textarea
                            value={sketchSrc}
                            onChange={(e) => setSketchSrc(e.target.value)}
                            spellCheck={false}
                            rows={12}
                            aria-label="Arduino C++ Sketch Editor"
                            className="w-full rounded-xl border border-slate-700 bg-[#0c0f15] p-3 font-mono text-[11px] leading-relaxed text-slate-100 focus:outline-none focus:border-[#e84422]"
                          />

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="font-bold text-white">Serial Monitor (9600 baud)</span>
                              <button
                                type="button"
                                onClick={() => setSerialLog([])}
                                className="text-[11px] text-slate-400 hover:text-white"
                              >
                                Clear
                              </button>
                            </div>
                              <div className="h-32 overflow-y-auto rounded-xl border border-slate-800 bg-[#0b0e14] p-2.5 font-mono text-[11px] text-emerald-300 space-y-0.5">
                              {serialLog.length === 0 ? (
                                <div className="text-slate-500">No Serial output yet...</div>
                              ) : (
                                serialLog.map((entry, idx) => (
                                  <div key={idx}>
                                    <span className="text-slate-500 mr-2">[{entry.t.toFixed(1)}s]</span>
                                    <span>{entry.text}</span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      {arenaMode === 'hexapod' && (
                        <>
                          <p className="text-slate-300 leading-relaxed">
                            18-DOF hexagonal walker using Tripod (3+3) or Ripple (6-phase) gait synthesis and body pitch/roll inverse pose compensation.
                          </p>
                          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Body Pitch</span>
                                <span className="font-mono text-white">{hexParams.pitchDeg}°</span>
                              </div>
                              <input
                                type="range"
                                min={-14}
                                max={14}
                                step={1}
                                value={hexParams.pitchDeg}
                                onChange={(e) => setHexParams((p) => ({ ...p, pitchDeg: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Body Roll</span>
                                <span className="font-mono text-white">{hexParams.rollDeg}°</span>
                              </div>
                              <input
                                type="range"
                                min={-14}
                                max={14}
                                step={1}
                                value={hexParams.rollDeg}
                                onChange={(e) => setHexParams((p) => ({ ...p, rollDeg: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Stride Length</span>
                                <span className="font-mono text-white">{hexParams.strideCm.toFixed(1)} cm</span>
                              </div>
                              <input
                                type="range"
                                min={1.0}
                                max={4.5}
                                step={0.2}
                                value={hexParams.strideCm}
                                onChange={(e) => setHexParams((p) => ({ ...p, strideCm: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span>Gait Cadence Speed</span>
                                <span className="font-mono text-white">{hexParams.speedScale.toFixed(1)}×</span>
                              </div>
                              <input
                                type="range"
                                min={0.3}
                                max={2.0}
                                step={0.1}
                                value={hexParams.speedScale}
                                onChange={(e) => setHexParams((p) => ({ ...p, speedScale: Number(e.target.value) }))}
                                className="w-full accent-[#e84422]"
                              />
                            </div>
                          </div>
                        </>
                      )}

                      {arenaMode === 'zoo' && (
                        <>
                          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">Joint Angles / Strokes</span>
                              <button
                                type="button"
                                onClick={() => setUrdfJointVals(urdfInfo.joints.map(() => 0))}
                                className="text-[11px] font-semibold text-orange-400 hover:text-orange-300"
                              >
                                Zero All Joints
                              </button>
                            </div>
                            {urdfInfo.joints.map((j, idx) => {
                              const val = urdfJointVals[idx] ?? j.value ?? 0;
                              return (
                                <div key={j.name}>
                                  <div className="flex justify-between text-[11px] mb-1">
                                    <span className="font-mono text-slate-200">{j.name}</span>
                                    <span className="font-mono text-sky-300">
                                      {j.type === 'prismatic'
                                        ? `${val.toFixed(2)} cm`
                                        : `${Math.round((val * 180) / Math.PI)}° (${val.toFixed(2)} rad)`}
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={j.lower}
                                    max={j.upper}
                                    step={0.04}
                                    value={val}
                                    onChange={(e) => {
                                      const nextVal = Number(e.target.value);
                                      setUrdfJointVals((prev) => {
                                        const next = urdfInfo.joints.map((_, k) => prev[k] ?? 0);
                                        next[idx] = nextVal;
                                        return next;
                                      });
                                    }}
                                    className="w-full accent-[#e84422]"
                                  />
                                </div>
                              );
                            })}
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-white">URDF XML Definition</span>
                              <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold flex items-center gap-1">
                                <Upload className="w-3 h-3" />
                                <span>Load .urdf</span>
                                <input
                                  type="file"
                                  accept=".urdf,.xml"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                      const txt = String(reader.result || '');
                                      setUrdfXmlDraft(txt);
                                      viewportRef.current?.mountUrdfRobot(txt, []);
                                      setUrdfJointVals([]);
                                    };
                                    reader.readAsText(f);
                                  }}
                                />
                              </label>
                            </div>
                            <textarea
                              value={urdfXmlDraft}
                              onChange={(e) => setUrdfXmlDraft(e.target.value)}
                              spellCheck={false}
                              rows={8}
                              aria-label="URDF XML Source Editor"
                              className="w-full rounded-xl border border-slate-700 bg-[#0c0f15] p-2.5 font-mono text-[10px] leading-relaxed text-slate-200 focus:outline-none focus:border-[#e84422]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                viewportRef.current?.mountUrdfRobot(urdfXmlDraft, []);
                                setUrdfJointVals([]);
                              }}
                              className="w-full min-h-[38px] rounded-xl bg-[#e84422] hover:bg-[#c63114] text-white text-xs font-semibold"
                            >
                              Parse &amp; Render URDF Robot
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </aside>
                )}
              </>
            )}
          </div>
        )}

        {/* 4) DATASHEET (0 WebGL) */}
        {workspace === 'datasheet' && (
          <div className="rl-root w-full h-full overflow-y-auto">
            <BoardsDatasheetView
              board={activeBoard}
              onInspectPartIn3D={(partId) => openBoardsWithIntent(activeBoard.id, { partId })}
              onStartQuiz={() => openBoardsWithIntent(activeBoard.id, { action: 'quiz' })}
              onStartAssembly={() => openBoardsWithIntent(activeBoard.id, { action: 'assembly' })}
              onOpenWorkbench={(id) => openWorkbenchWithBoard(id)}
            />
          </div>
        )}

        {/* 5) COMPARE MATRIX (0 WebGL) */}
        {workspace === 'compare' && (
          <div className="rl-root w-full h-full overflow-y-auto">
            <BoardsCompareView
              activeBoardId={boardId}
              onSelectBoard3D={(id) => openBoardsWithIntent(id)}
              onSelectDatasheet={(id) => {
                setBoardId(id);
                setWorkspace('datasheet');
              }}
            />
          </div>
        )}

        {/* 6) LEARN ARDUINO TEXTBOOK + CODE STUDIO + STUDY AI (0 WebGL) */}
        {workspace === 'learn' && (
          <div className="rl-root w-full h-full overflow-y-auto">
            <section className="learn rl-page" aria-label="Learn Arduino interactive book and coding studio">
              <div className="wrap wrap--page">
                <div ref={learnHostRef} />
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
