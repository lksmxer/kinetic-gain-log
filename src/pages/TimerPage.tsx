import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Check, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { SectionHeader } from "@/components/SectionHeader";
import {
  formatTimerSeconds,
  TIMER_PRESETS,
  useRestTimer,
} from "@/hooks/use-rest-timer";
import { toast } from "@/hooks/use-toast";

export default function TimerPage() {
  const navigate = useNavigate();
  const {
    duration,
    secondsLeft,
    isRunning,
    soundEnabled,
    progress,
    setDuration,
    setSoundEnabled,
    toggle,
    reset,
    adjustSeconds,
    selectPreset,
    requestNotifications,
  } = useRestTimer();

  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  const handleEnableNotifications = async () => {
    const result = await requestNotifications();
    setNotifStatus(result);
    if (result === "granted") {
      toast({
        title: "Notifications enabled",
        description: "You'll be alerted when rest intervals finish.",
      });
    } else if (result === "denied") {
      toast({
        title: "Notifications blocked",
        description: "Enable notifications in your browser settings if desired.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-[660px] mx-auto px-4 sm:px-8 pt-6 sm:pt-12 pb-[128px] md:pb-20">
      <SectionHeader
        eyebrow="Rest timer"
        title="Stay on the clock."
        intro="Keeps ticking while you log sets or review past sessions."
      />

      <div className="mt-8 m3-card p-6 sm:p-10">
        <div className="h-[10px] w-full rounded-full bg-surface-highest overflow-hidden mb-8">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>

        <div className="text-center my-6">
          <p className="type-mono text-accent-text mb-2">
            {isRunning ? "Counting down" : secondsLeft === 0 ? "Rest complete" : "Ready"}
          </p>
          <div
            className={`font-display font-semibold tabular-nums tracking-[-0.03em] text-[68px] sm:text-[96px] leading-none ${
              secondsLeft === 0 ? "text-accent-text" : "text-ink"
            }`}
          >
            {formatTimerSeconds(secondsLeft)}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 my-8">
          <button
            type="button"
            onClick={() => adjustSeconds(-15)}
            aria-label="Subtract 15 seconds"
            className="h-[48px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-key transition-colors tabular-nums"
          >
            -15s
          </button>

          <button
            type="button"
            onClick={toggle}
            aria-label={isRunning ? "Pause timer" : "Start timer"}
            className={`h-[72px] w-[72px] bg-primary text-on-primary inline-flex items-center justify-center hover:brightness-110 transition-[border-radius,filter] shadow-stuck ${
              isRunning ? "rounded-full" : "rounded-[24px]"
            }`}
          >
            {isRunning ? (
              <Pause size={28} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play size={28} strokeWidth={2} className="ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Reset timer"
            className="h-[48px] w-[48px] rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 inline-flex items-center justify-center transition-colors"
          >
            <RotateCcw size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => adjustSeconds(15)}
            aria-label="Add 15 seconds"
            className="h-[48px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-key transition-colors tabular-nums"
          >
            +15s
          </button>
        </div>

        <div className="max-w-[440px] mx-auto mt-8">
          <div className="flex items-center justify-between mb-1">
            <span className="type-mono text-ink-muted">Target duration</span>
            <span className="type-key text-accent-text tabular-nums">
              {formatTimerSeconds(duration)}
            </span>
          </div>
          <Slider
            value={[duration]}
            min={5}
            max={600}
            step={5}
            onValueChange={(values) => setDuration(values[0])}
            aria-label="Timer duration"
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
          {TIMER_PRESETS.map((preset) => {
            const active = duration === preset && !isRunning;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => selectPreset(preset)}
                aria-pressed={active}
                className={`h-[44px] px-4 rounded-full type-tab tabular-nums inline-flex items-center gap-1.5 transition-colors active:brightness-95 ${
                  active
                    ? "bg-primary-container text-on-primary-container font-semibold"
                    : "bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                }`}
              >
                {active ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
                {formatTimerSeconds(preset)}
              </button>
            );
          })}
        </div>

        <div className="mt-8 pt-5 border-t border-hairline flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-2 transition-colors"
          >
            {soundEnabled ? (
              <Volume2 size={16} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <VolumeX size={16} strokeWidth={1.8} className="opacity-70" aria-hidden="true" />
            )}
            Chime {soundEnabled ? "on" : "off"}
          </button>

          {notifStatus !== "unsupported" ? (
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={notifStatus === "granted"}
              className="h-[44px] px-5 rounded-full bg-surface-low hover:bg-toggle active:brightness-95 type-tab text-ink-soft hover:text-ink inline-flex items-center gap-2 transition-colors disabled:opacity-70"
            >
              <Bell size={16} strokeWidth={1.8} aria-hidden="true" />
              {notifStatus === "granted"
                ? "Alerts enabled"
                : notifStatus === "denied"
                ? "Alerts blocked"
                : "Enable alerts"}
            </button>
          ) : null}
        </div>
      </div>

      <p className="type-body-sm text-ink-subtle text-center mt-5">
        Screen wake lock stays active best-effort. Configure timer defaults and auto-start in Settings.
      </p>
      <div className="flex justify-center mt-2">
        <button
          type="button"
          onClick={() => navigate("/settings")}
          className="h-[44px] px-4 rounded-full bg-track text-accent-text hover:bg-toggle active:brightness-95 type-tab inline-flex items-center gap-1.5 transition-colors"
        >
          Timer settings
        </button>
      </div>
    </div>
  );
}
