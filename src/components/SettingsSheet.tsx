import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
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
import type { AccentTheme } from "@/models/workout";
import { useTheme, type ThemePreference } from "@/hooks/use-theme";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const REST_QUICK_PRESETS = [60, 90, 120, 180] as const;

const ACCENT_OPTIONS: { id: AccentTheme; label: string; darkDot: string; lightDot: string }[] = [
  { id: "purple", label: "Purple", darkDot: "#d0bcff", lightDot: "#6750a4" },
  { id: "blue", label: "Blue", darkDot: "#aac7ff", lightDot: "#415f91" },
  { id: "sage", label: "Sage", darkDot: "#a3d398", lightDot: "#3c6939" },
  { id: "terracotta", label: "Terracotta", darkDot: "#ffb5a0", lightDot: "#8f4c38" },
];

export const SettingsSheet: React.FC<SettingsSheetProps> = ({ open, onOpenChange }) => {
  const navigate = useNavigate();
  const { theme, themePreference, setTheme } = useTheme();
  const { settings, updateSettings } = useWorkoutStore();
  const { status, account, hasClientId, connect } = useDriveSync();

  const defaultRest = settings.defaultRestSeconds ?? 90;
  const soundEnabled = settings.timerSound ?? true;
  const autoStart = settings.autoStartTimer ?? false;
  const effortScale = settings.effortScale ?? "rir";
  const accentTheme = settings.accentTheme ?? "purple";

  const themeOptions: { id: ThemePreference; label: string; icon: typeof Moon }[] = [
    { id: "dark", label: "Dark", icon: Moon },
    { id: "light", label: "Light", icon: Sun },
    { id: "system", label: "System", icon: Monitor },
  ];

  const handleOpenFull = () => {
    onOpenChange(false);
    navigate("/settings");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border-0 rounded-[28px] sm:rounded-[28px] max-w-[460px] text-ink p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="type-title text-ink flex items-center gap-2">
            <Settings size={18} strokeWidth={1.9} className="text-accent-text" aria-hidden="true" />
            Quick Settings
          </DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted">
            Adjust theme, Material You color, effort scale, and rest timer behavior.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-1">
          <div className="space-y-2">
            <p className="type-mono text-ink-muted">Mode</p>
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
                    className={`min-h-[44px] rounded-[16px] px-3 py-2.5 inline-flex items-center justify-center gap-1.5 type-tab transition-colors ${
                      active
                        ? "bg-primary-container text-on-primary-container font-semibold"
                        : "bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="type-mono text-ink-muted">Color theme</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const active = accentTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSettings({ accentTheme: opt.id })}
                    aria-pressed={active}
                    className={`h-[44px] px-2.5 rounded-full inline-flex items-center justify-center gap-1.5 type-key transition-colors ${
                      active
                        ? "bg-secondary-container text-on-secondary-container font-semibold"
                        : "bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: theme === "dark" ? opt.darkDot : opt.lightDot }}
                      aria-hidden="true"
                    >
                      {active ? (
                        <Check
                          size={9}
                          strokeWidth={3.5}
                          className={theme === "dark" ? "text-[#141218]" : "text-white"}
                        />
                      ) : null}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <p className="type-mono text-ink-muted">Weight unit</p>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-track p-1">
                {(["kg", "lb"] as const).map((unitOpt) => (
                  <button
                    key={unitOpt}
                    type="button"
                    onClick={() => updateSettings({ unit: unitOpt })}
                    aria-pressed={settings.unit === unitOpt}
                    className={`h-[40px] rounded-full type-tab transition-colors ${
                      settings.unit === unitOpt
                        ? "bg-primary text-on-primary font-semibold"
                        : "text-ink-inactive hover:text-ink"
                    }`}
                  >
                    {unitOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="type-mono text-ink-muted">Effort slider</p>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-track p-1">
                {(["rir", "rpe"] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => updateSettings({ effortScale: scale })}
                    aria-pressed={effortScale === scale}
                    className={`h-[40px] rounded-full type-tab uppercase transition-colors ${
                      effortScale === scale
                        ? "bg-primary text-on-primary font-semibold"
                        : "text-ink-inactive hover:text-ink"
                    }`}
                  >
                    {scale}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="type-mono text-ink-muted flex items-center gap-1.5">
              <Timer size={13} aria-hidden="true" />
              Default rest timer
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {REST_QUICK_PRESETS.map((secs) => (
                <button
                  key={secs}
                  type="button"
                  onClick={() => updateSettings({ defaultRestSeconds: secs })}
                  aria-pressed={defaultRest === secs}
                  className={`h-[44px] rounded-full type-key tabular-nums transition-colors ${
                    defaultRest === secs
                      ? "bg-primary text-on-primary font-semibold"
                      : "bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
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
                aria-pressed={autoStart}
                className={`h-[44px] px-3 rounded-full type-tab inline-flex items-center justify-center gap-1.5 transition-colors ${
                  autoStart
                    ? "bg-primary-container text-on-primary-container font-semibold"
                    : "bg-track text-ink-inactive hover:text-ink"
                }`}
              >
                Auto-start: {autoStart ? "On" : "Off"}
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ timerSound: !soundEnabled })}
                aria-pressed={soundEnabled}
                className={`h-[44px] px-3 rounded-full type-tab inline-flex items-center justify-center gap-1.5 transition-colors ${
                  soundEnabled
                    ? "bg-primary-container text-on-primary-container font-semibold"
                    : "bg-track text-ink-inactive hover:text-ink"
                }`}
              >
                {soundEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
                Chime: {soundEnabled ? "On" : "Off"}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2.5">
            {status === "connected" || status === "syncing" ? (
              <span className="inline-flex items-center gap-1.5 type-key text-ink-muted min-w-0 truncate">
                <Cloud size={14} className="text-accent-text shrink-0" aria-hidden="true" />
                <span className="truncate">{account?.emailAddress || "Drive connected"}</span>
              </span>
            ) : hasClientId ? (
              <button
                type="button"
                disabled={status === "connecting"}
                onClick={() => {
                  onOpenChange(false);
                  void connect();
                }}
                className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab inline-flex items-center gap-1.5 hover:brightness-110 active:brightness-95 transition whitespace-nowrap disabled:opacity-50"
              >
                <Cloud size={14} aria-hidden="true" />
                {status === "connecting"
                  ? "Connecting..."
                  : status === "expired"
                  ? "Reconnect Google"
                  : "Continue with Google"}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 type-key text-ink-muted">
                <CloudOff size={14} aria-hidden="true" />
                Local-only mode
              </span>
            )}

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
