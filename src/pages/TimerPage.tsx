import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Pause, Play, RotateCcw, Settings, Volume2, VolumeX } from "lucide-react";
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

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-[110px] md:pb-20">
      <SectionHeader
        eyebrow="Rest timer"
        title="Stay on the clock."
        intro="Runs continuously across tabs while you log sets or review progress."
        action={
          <Link
            to="/settings"
            className="h-[40px] px-4 rounded-xl border border-hairline bg-track hover:bg-toggle type-tab text-ink-soft hover:text-ink inline-flex items-center gap-2 transition-colors"
          >
            <Settings size={15} aria-hidden="true" />
            Defaults
          </Link>
        }
      />

      <div className="mt-6 kinetic-card p-6 sm:p-10">
        {/* Radial progress dial around tabular countdown */}
        <div className="relative mx-auto w-[240px] h-[240px] sm:w-[270px] sm:h-[270px] flex items-center justify-center">
          <svg
            viewBox="0 0 240 240"
            className="absolute inset-0 w-full h-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="120"
              cy="120"
              r={radius}
              fill="none"
              stroke="var(--timeline-rail)"
              strokeWidth="10"
            />
            <circle
              cx="120"
              cy="120"
              r={radius}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 0.3s ease" }}
            />
          </svg>

          <div className="text-center z-10 px-4">
            <p className="type-mono text-accent-text mb-1.5">
              {isRunning ? "Counting down" : secondsLeft === 0 ? "Rest complete" : "Ready"}
            </p>
            <div
              className={`font-mono font-semibold tabular-nums tracking-[0.04em] text-[48px] sm:text-[56px] leading-none ${
                secondsLeft === 0 ? "text-accent-text" : "text-ink"
              }`}
            >
              {formatTimerSeconds(secondsLeft)}
            </div>
            <p className="type-key text-ink-muted mt-2 tabular-nums">
              Target {formatTimerSeconds(duration)}
            </p>
          </div>
        </div>

        {/* Primary transport controls */}
        <div className="flex items-center justify-center gap-3 my-8">
          <button
            type="button"
            onClick={() => adjustSeconds(-15)}
            aria-label="Subtract 15 seconds"
            className="h-[44px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-key text-ink-soft hover:text-ink transition-colors tabular-nums"
          >
            -15s
          </button>

          <button
            type="button"
            onClick={toggle}
            aria-label={isRunning ? "Pause timer" : "Start timer"}
            className="h-[64px] w-[64px] rounded-2xl bg-primary text-on-primary inline-flex items-center justify-center hover:brightness-110 transition shadow-stuck"
          >
            {isRunning ? (
              <Pause size={26} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play size={26} strokeWidth={2} className="ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Reset timer"
            className="h-[48px] w-[48px] rounded-xl border border-hairline bg-canvas hover:bg-toggle text-ink-soft hover:text-ink inline-flex items-center justify-center transition-colors"
          >
            <RotateCcw size={18} strokeWidth={1.7} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => adjustSeconds(15)}
            aria-label="Add 15 seconds"
            className="h-[44px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-key text-ink-soft hover:text-ink transition-colors tabular-nums"
          >
            +15s
          </button>
        </div>

        {/* Duration Slider */}
        <div className="max-w-[440px] mx-auto mt-6">
          <div className="flex items-center justify-between mb-2.5">
            <span className="type-mono text-ink-eyebrow">Target duration</span>
            <span className="type-key text-accent-text tabular-nums">{formatTimerSeconds(duration)}</span>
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
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-7 max-w-[520px] mx-auto">
          {TIMER_PRESETS.map((preset) => {
            const active = duration === preset && !isRunning;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => selectPreset(preset)}
                className={`h-[42px] rounded-xl border type-tab tabular-nums transition-colors ${
                  active
                    ? "bg-primary text-on-primary border-primary"
                    : "border-hairline bg-canvas text-ink-inactive hover:text-ink hover:bg-toggle"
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
            className="h-[42px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-tab text-ink inline-flex items-center gap-2 transition-colors"
          >
            {soundEnabled ? (
              <Volume2 size={15} strokeWidth={1.7} className="text-accent-text" aria-hidden="true" />
            ) : (
              <VolumeX size={15} strokeWidth={1.7} className="text-ink-muted" aria-hidden="true" />
            )}
            Chime {soundEnabled ? "on" : "off"}
          </button>

          {notifStatus !== "unsupported" ? (
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={notifStatus === "granted"}
              className="h-[42px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-tab text-ink-soft hover:text-ink inline-flex items-center gap-2 transition-colors disabled:opacity-70"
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
        Configure auto-start on set completion, haptics, and default rest length inside{" "}
        <Link to="/settings" className="text-accent-text hover:underline">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
