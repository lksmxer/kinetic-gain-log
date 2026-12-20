import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { SectionHeader } from "@/components/SectionHeader";
import {
  formatTimerSeconds,
  TIMER_PRESETS,
  useRestTimer,
} from "@/hooks/use-rest-timer";
import { useToast } from "@/hooks/use-toast";

export default function TimerPage() {
  const { toast } = useToast();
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
    <div className="max-w-[660px] mx-auto px-4 sm:px-8 pt-8 sm:pt-14 pb-[116px] md:pb-20">
      <SectionHeader
        eyebrow="Rest timer"
        title="Stay on the clock."
        intro="Runs in the background while you navigate between sets, history, and progress."
      />

      <div className="mt-10 m3-card-elevated p-6 sm:p-10">
        {/* Thick Material You linear progress indicator */}
        <div className="h-[8px] w-full rounded-full bg-surface-highest overflow-hidden mb-8">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>

        {/* Big tabular readout */}
        <div className="text-center my-6">
          <p className="type-mono text-accent-text mb-2">
            {isRunning ? "Counting down" : secondsLeft === 0 ? "Rest complete" : "Ready"}
          </p>
          <div
            className={`font-mono font-medium tabular-nums tracking-[0.06em] text-[64px] sm:text-[88px] leading-none ${
              secondsLeft === 0 ? "text-accent-text" : "text-ink"
            }`}
          >
            {formatTimerSeconds(secondsLeft)}
          </div>
        </div>

        {/* Primary transport controls with Material You morphing Large FAB */}
        <div className="flex items-center justify-center gap-3 my-8">
          <button
            type="button"
            onClick={() => adjustSeconds(-15)}
            aria-label="Subtract 15 seconds"
            className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-key transition tabular-nums"
          >
            -15s
          </button>

          <button
            type="button"
            onClick={toggle}
            aria-label={isRunning ? "Pause timer" : "Start timer"}
            className={`h-[68px] w-[68px] bg-primary text-on-primary inline-flex items-center justify-center hover:brightness-110 transition-all shadow-stuck ${
              isRunning ? "rounded-full" : "rounded-[22px]"
            }`}
          >
            {isRunning ? (
              <Pause size={26} strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <Play size={26} strokeWidth={1.9} className="ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Reset timer"
            className="h-[48px] w-[48px] rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 inline-flex items-center justify-center transition"
          >
            <RotateCcw size={18} strokeWidth={1.7} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => adjustSeconds(15)}
            aria-label="Add 15 seconds"
            className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-key transition tabular-nums"
          >
            +15s
          </button>
        </div>

        {/* Duration Slider */}
        <div className="max-w-[440px] mx-auto mt-8">
          <div className="flex items-center justify-between mb-2.5">
            <span className="type-mono text-ink-eyebrow">Target duration</span>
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

        {/* Presets */}
        <div className="flex flex-wrap items-center justify-center gap-2 mt-7">
          {TIMER_PRESETS.map((preset) => {
            const active = duration === preset && !isRunning;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => selectPreset(preset)}
                className={`h-[44px] px-4 rounded-full border type-tab tabular-nums transition-colors active:brightness-95 ${
                  active
                    ? "bg-primary text-on-primary border-primary"
                    : "border-key-border bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                }`}
              >
                {formatTimerSeconds(preset)}
              </button>
            );
          })}
        </div>

        {/* Alert toggles */}
        <div className="mt-8 pt-5 border-t border-hairline flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-2 transition"
          >
            {soundEnabled ? (
              <Volume2 size={15} strokeWidth={1.7} aria-hidden="true" />
            ) : (
              <VolumeX size={15} strokeWidth={1.7} className="opacity-70" aria-hidden="true" />
            )}
            Chime {soundEnabled ? "on" : "off"}
          </button>

          {notifStatus !== "unsupported" ? (
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={notifStatus === "granted"}
              className="h-[44px] px-5 rounded-full border border-key-border bg-surface-low hover:bg-toggle active:brightness-95 type-tab text-ink-soft hover:text-ink inline-flex items-center gap-2 transition-colors disabled:opacity-70"
            >
              <Bell size={15} strokeWidth={1.7} aria-hidden="true" />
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
        Screen wake lock stays active best-effort · configure defaults &amp; auto-start in{" "}
        <Link to="/settings" className="text-accent-text hover:underline">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
