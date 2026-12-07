import React, { useEffect, useRef, useState } from 'react';
import '../roboticsLab/roboticsLab.css';
import { mountRoboticsLab } from '../roboticsLab/mount.js';

interface RoboticsLabScreenProps {
  initialBoardId?: string;
}

export const RoboticsLabScreen: React.FC<RoboticsLabScreenProps> = ({ initialBoardId }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [mountError, setMountError] = useState<string | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    let handle: { destroy: () => void } | null = null;
    try {
      handle = mountRoboticsLab(el, { initialBoardId });
      setMountError(null);
    } catch (err) {
      setMountError(err instanceof Error ? err.message : 'Unable to start Robotics Lab');
    }

    return () => {
      if (handle && typeof handle.destroy === 'function') {
        handle.destroy();
      }
      handle = null;
    };
  }, [initialBoardId]);

  if (mountError) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <div className="slate-card p-6 text-center">
          <h2 className="text-lg font-bold">Robotics Lab unavailable</h2>
          <p className="mt-2 text-sm text-[var(--mute)]">{mountError}</p>
        </div>
      </div>
    );
  }

  return <div ref={hostRef} className="w-full min-h-full" />;
};
