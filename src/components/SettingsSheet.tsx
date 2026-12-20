import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Cloud,
  CloudOff,
  Monitor,
  Moon,
  Settings,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTheme, type ThemePreference } from "@/hooks/use-theme";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const REST_QUICK_PRESETS = [60, 90, 120, 180] as const;

export const SettingsSheet: React.FC<SettingsSheetProps> = ({ open, onOpenChange }) => {
  const navigate = useNavigate();
  const { themePreference, setTheme } = useTheme();
  const { settings, updateSettings } = useWorkoutStore();
  const { status } = useDriveSync();

  const defaultRest = settings.defaultRestSeconds ?? 90;
  const soundEnabled = settings.timerSound ?? true;
  const autoStart = settings.autoStartTimer ?? false;
  const rounding = settings.warmupRounding ?? 5;

  const themeOptions: { id: ThemePreference; label: string; icon: typeof Moon; hint: string }[] = [
    { id: "dark", label: "Dark", icon: Moon, hint: "Purple & black" },
    { id: "light", label: "Light", icon: Sun, hint: "Purple & white" },
    { id: "system", label: "System", icon: Monitor, hint: "Match device" },
  ];

  const handleOpenFull = () => {
    onOpenChange(false);
    navigate("/settings");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border border-hairline rounded-[28px] sm:rounded-[28px] max-w-[460px] text-ink p-6">
        <DialogHeader>
          <DialogTitle className="type-title text-ink flex items-center gap-2">
            <Settings size={18} strokeWidth={1.8} className="text-accent-text" aria-hidden="true" />
            Quick Settings
          </DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted">
            Adjust theme, units, and timer behavior across the website and app.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Theme selector */}
          <div className="space-y-2.5">
            <p className="type-mono text-ink-eyebrow">Appearance</p>
            <div className="grid grid-cols-3 gap-2">
              {themeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = themePreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-[16px] border px-3 py-3 text-left transition-colors active:brightness-95 ${
                      active
                        ? "bg-primary-container border-primary text-on-primary-container"
                        : "border-key-border bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <Icon
                        size={15}
                        className={active ? "text-on-primary-container" : "text-ink-muted"}
                        aria-hidden="true"
                      />
                      <span className="flex items-center gap-0.5" aria-hidden="true">
                        {opt.id === "dark" ? (
                          <>
                            <span className="w-2.5 h-2.5 rounded-full bg-[#08070c] border border-white/25" />
                            <span className="w-2.5 h-2.5 rounded-full bg-[#9333ea]" />
                          </>
                        ) : opt.id === "light" ? (
                          <>
                            <span className="w-2.5 h-2.5 rounded-full bg-white border border-black/20" />
                            <span className="w-2.5 h-2.5 rounded-full bg-[#6d28d9]" />
                          </>
                        ) : (
                          <>
                            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#08070c] to-white border border-hairline" />
                            <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" />
                          </>
                        )}
                      </span>
                    </div>
                    <p className="type-tab font-medium">{opt.label}</p>
                    <p
                      className={`text-[11px] leading-tight mt-0.5 ${
                        active ? "text-on-primary-container opacity-85" : "text-ink-muted"
                      }`}
                    >
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit & Warm-up Rounding */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <p className="type-mono text-ink-eyebrow">Weight unit</p>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-track border border-hairline p-1">
                {(["kg", "lb"] as const).map((unitOpt) => (
                  <button
                    key={unitOpt}
                    type="button"
                    onClick={() => updateSettings({ unit: unitOpt })}
                    className={`h-[44px] rounded-full type-tab uppercase transition-colors active:brightness-95 ${
                      settings.unit === unitOpt
                        ? "bg-primary text-on-primary"
                        : "text-ink-inactive hover:text-ink"
                    }`}
                  >
                    {unitOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="type-mono text-ink-eyebrow">Warm-up step</p>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-track border border-hairline p-1">
                {([2.5, 5] as const).map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => updateSettings({ warmupRounding: step })}
                    className={`h-[44px] rounded-full type-tab tabular-nums transition-colors active:brightness-95 ${
                      rounding === step
                        ? "bg-primary text-on-primary"
                        : "text-ink-inactive hover:text-ink"
                    }`}
                  >
                    {step}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Default Rest Timer & Toggles */}
          <div className="space-y-2.5">
            <p className="type-mono text-ink-eyebrow flex items-center gap-1.5">
              <Timer size={12} aria-hidden="true" />
              Default rest timer
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {REST_QUICK_PRESETS.map((secs) => (
                <button
                  key={secs}
                  type="button"
                  onClick={() => updateSettings({ defaultRestSeconds: secs })}
                  className={`h-[44px] rounded-full border type-key tabular-nums transition-colors active:brightness-95 ${
                    defaultRest === secs
                      ? "bg-primary text-on-primary border-primary"
                      : "border-key-border bg-track text-ink-inactive hover:text-ink"
                  }`}
                >
                  {secs}s
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => updateSettings({ autoStartTimer: !autoStart })}
                className={`h-[44px] px-3 rounded-full border type-tab inline-flex items-center justify-center gap-1.5 transition-colors active:brightness-95 ${
                  autoStart
                    ? "bg-primary-container border-primary text-on-primary-container"
                    : "border-key-border bg-track text-ink-inactive hover:text-ink"
                }`}
              >
                Auto-start: {autoStart ? "On" : "Off"}
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ timerSound: !soundEnabled })}
                className={`h-[44px] px-3 rounded-full border type-tab inline-flex items-center justify-center gap-1.5 transition-colors active:brightness-95 ${
                  soundEnabled
                    ? "bg-primary-container border-primary text-on-primary-container"
                    : "border-key-border bg-track text-ink-inactive hover:text-ink"
                }`}
              >
                {soundEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
                Chime: {soundEnabled ? "On" : "Off"}
              </button>
            </div>
          </div>

          {/* Sync Status + Full Settings CTA */}
          <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 type-key text-ink-muted">
              {status === "connected" ? (
                <>
                  <Cloud size={13} className="text-accent-text" aria-hidden="true" />
                  Drive connected
                </>
              ) : (
                <>
                  <CloudOff size={13} aria-hidden="true" />
                  Local-only mode
                </>
              )}
            </span>

            <button
              type="button"
              onClick={handleOpenFull}
              className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-1.5 hover:brightness-110 active:brightness-95 transition whitespace-nowrap"
            >
              All Settings &amp; Data
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
