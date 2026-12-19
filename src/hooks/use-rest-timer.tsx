import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useWorkoutStore } from "@/lib/store";

export const TIMER_PRESETS = [30, 60, 90, 120, 180, 300] as const;

interface RestTimerContextValue {
  duration: number;
  secondsLeft: number;
  isRunning: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  progress: number;
  setDuration: (seconds: number) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  start: () => void;
  startDefault: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  adjustSeconds: (delta: number) => void;
  selectPreset: (seconds: number) => void;
  requestNotifications: () => Promise<NotificationPermission | "unsupported">;
}

const RestTimerContext = createContext<RestTimerContextValue | undefined>(undefined);

function playCompletionChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.3);
    });
  } catch {
    // Ignore Web Audio errors when autoplay is blocked
  }
}

export function formatTimerSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export const RestTimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, updateSettings } = useWorkoutStore();
  const defaultRest = settings.defaultRestSeconds ?? 90;
  const soundEnabled = settings.timerSound ?? true;
  const hapticsEnabled = settings.timerHaptics ?? true;

  const [duration, setDurationState] = useState(defaultRest);
  const [secondsLeft, setSecondsLeft] = useState(defaultRest);
  const [isRunning, setIsRunning] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const prevDefaultRef = useRef(defaultRest);

  // Sync timer preset when user updates default rest duration in Settings while idle
  useEffect(() => {
    if (prevDefaultRef.current !== defaultRest) {
      prevDefaultRef.current = defaultRest;
      if (!isRunning) {
        setDurationState(defaultRest);
        setSecondsLeft(defaultRest);
      }
    }
  }, [defaultRest, isRunning]);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isRunning) {
      releaseWakeLock();
      return;
    }

    if (typeof navigator !== "undefined" && "wakeLock" in navigator) {
      (
        navigator as unknown as {
          wakeLock: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
        }
      ).wakeLock
        .request("screen")
        .then((sentinel) => {
          wakeLockRef.current = sentinel;
        })
        .catch(() => {});
    }

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setIsRunning(false);
          if (soundEnabled) playCompletionChime();
          if (hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
            navigator.vibrate?.([180, 90, 180]);
          }
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification("Rest Timer Complete", {
              body: "Ready for your next set.",
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(interval);
      releaseWakeLock();
    };
  }, [isRunning, soundEnabled, hapticsEnabled, releaseWakeLock]);

  const setDuration = useCallback(
    (seconds: number) => {
      const clamped = Math.max(5, Math.min(600, Math.round(seconds)));
      setDurationState(clamped);
      if (!isRunning) {
        setSecondsLeft(clamped);
      }
    },
    [isRunning]
  );

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      updateSettings({ timerSound: enabled });
    },
    [updateSettings]
  );

  const setHapticsEnabled = useCallback(
    (enabled: boolean) => {
      updateSettings({ timerHaptics: enabled });
    },
    [updateSettings]
  );

  const start = useCallback(() => {
    setSecondsLeft((prev) => (prev === 0 ? duration : prev));
    setIsRunning(true);
  }, [duration]);

  const startDefault = useCallback(() => {
    const target = settings.defaultRestSeconds ?? 90;
    setDurationState(target);
    setSecondsLeft(target);
    setIsRunning(true);
  }, [settings.defaultRestSeconds]);

  const pause = useCallback(() => {
    setIsRunning(false);
  }, []);

  const toggle = useCallback(() => {
    if (isRunning) {
      setIsRunning(false);
    } else {
      setSecondsLeft((prev) => (prev === 0 ? duration : prev));
      setIsRunning(true);
    }
  }, [isRunning, duration]);

  const reset = useCallback(() => {
    setIsRunning(false);
    setSecondsLeft(duration);
  }, [duration]);

  const adjustSeconds = useCallback((delta: number) => {
    setSecondsLeft((prev) => Math.max(0, Math.min(900, prev + delta)));
  }, []);

  const selectPreset = useCallback((seconds: number) => {
    const clamped = Math.max(5, Math.min(600, Math.round(seconds)));
    setIsRunning(false);
    setDurationState(clamped);
    setSecondsLeft(clamped);
  }, []);

  const requestNotifications = useCallback(async (): Promise<NotificationPermission | "unsupported"> => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    try {
      return await Notification.requestPermission();
    } catch {
      return "denied";
    }
  }, []);

  const progress = duration > 0 ? Math.max(0, Math.min(1, 1 - secondsLeft / duration)) : 0;

  const value = useMemo<RestTimerContextValue>(
    () => ({
      duration,
      secondsLeft,
      isRunning,
      soundEnabled,
      hapticsEnabled,
      progress,
      setDuration,
      setSoundEnabled,
      setHapticsEnabled,
      start,
      startDefault,
      pause,
      toggle,
      reset,
      adjustSeconds,
      selectPreset,
      requestNotifications,
    }),
    [
      duration,
      secondsLeft,
      isRunning,
      soundEnabled,
      hapticsEnabled,
      progress,
      setDuration,
      setSoundEnabled,
      setHapticsEnabled,
      start,
      startDefault,
      pause,
      toggle,
      reset,
      adjustSeconds,
      selectPreset,
      requestNotifications,
    ]
  );

  return <RestTimerContext.Provider value={value}>{children}</RestTimerContext.Provider>;
};

export function useRestTimer(): RestTimerContextValue {
  const ctx = useContext(RestTimerContext);
  if (!ctx) {
    throw new Error("useRestTimer must be used within a RestTimerProvider");
  }
  return ctx;
}
