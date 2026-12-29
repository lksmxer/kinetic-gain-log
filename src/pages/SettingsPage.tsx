import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  Dumbbell,
  ExternalLink,
  FolderOpen,
  Info,
  ListPlus,
  Loader2,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { format } from "date-fns";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { useAppUpdater } from "@/hooks/use-app-updater";
import { useTheme, type ThemePreference } from "@/hooks/use-theme";
import { formatTimerSeconds, TIMER_PRESETS, useRestTimerActions } from "@/hooks/use-rest-timer";
import {
  downloadBlob,
  downloadWorkout,
  exportVaultToText,
  importAnyWorkoutData,
} from "@/utils/fileUtils";
import { workoutsToCsv } from "@/utils/workoutCalculations";
import { getDefaultProgressionRule } from "@/utils/progressionEngine";
import { Slider } from "@/components/ui/slider";
import { SectionHeader } from "@/components/SectionHeader";
import { DriveBrowserDialog } from "@/components/DriveBrowserDialog";
import { BrandMark } from "@/components/BrandMark";
import { toast } from "@/hooks/use-toast";
import { OBTAINIUM_ADD_URL } from "@/lib/appUpdater";
import { HOSTED_AUTH_CALLBACK_URL, HOSTED_ORIGIN } from "@/lib/nativeOAuth";
import type { AccentTheme, KineticVault, Workout } from "@/models/workout";

type SettingsSection = "all" | "appearance" | "training" | "sync" | "data" | "about";

const RELEASES_URL = "https://github.com/lksmxer/kinetic-gain-log/releases";
const REPO_URL = "https://github.com/lksmxer/kinetic-gain-log";
const APP_VERSION = __APP_VERSION__;
const HOSTED_OAUTH_ORIGIN = HOSTED_ORIGIN;

const ACCENT_PRESETS: {
  id: AccentTheme;
  label: string;
  darkSwatch: string;
  lightSwatch: string;
  darkBg: string;
  lightBg: string;
}[] = [
  { id: "purple", label: "Purple", darkSwatch: "#d0bcff", lightSwatch: "#6750a4", darkBg: "#4f378b", lightBg: "#eaddff" },
  { id: "blue", label: "Pixel Blue", darkSwatch: "#aac7ff", lightSwatch: "#415f91", darkBg: "#284777", lightBg: "#d6e3ff" },
  { id: "sage", label: "Sage Green", darkSwatch: "#a3d398", lightSwatch: "#3c6939", darkBg: "#255025", lightBg: "#bef0b2" },
  { id: "terracotta", label: "Terracotta", darkSwatch: "#ffb5a0", lightSwatch: "#8f4c38", darkBg: "#723523", lightBg: "#ffdbd1" },
];

const SECTION_ITEMS: { id: SettingsSection; label: string; icon: typeof Palette }[] = [
  { id: "all", label: "All", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "training", label: "Training", icon: Dumbbell },
  { id: "sync", label: "Cloud Sync", icon: Cloud },
  { id: "data", label: "Data", icon: Database },
  { id: "about", label: "About", icon: Info },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { themePreference, setTheme } = useTheme();
  const { requestNotifications } = useRestTimerActions();
  const {
    workouts,
    activeDraft,
    exerciseTargets,
    settings,
    exportVault,
    updateSettings,
    importSingleWorkout,
    applyVaultImport,
    loadDemoData,
    clearAllData,
  } = useWorkoutStore();

  const {
    status,
    account,
    lastSyncedAt,
    errorMessage,
    hasClientId,
    isBuiltInClientId,
    connect,
    disconnect,
    syncNow,
    pushLocalToDrive,
    pullReplaceFromDrive,
    saveWorkoutToDrive,
  } = useDriveSync();
  const updater = useAppUpdater();

  const [section, setSection] = useState<SettingsSection>("all");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [clientIdDraft, setClientIdDraft] = useState(settings.driveClientId ?? "");
  const [showSetupGuide, setShowSetupGuide] = useState(!hasClientId);
  const [showAdvancedDrive, setShowAdvancedDrive] = useState(false);
  const [driveBrowserOpen, setDriveBrowserOpen] = useState(false);
  const [copiedOrigin, setCopiedOrigin] = useState(false);

  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [confirmPull, setConfirmPull] = useState(false);
  const [pendingVault, setPendingVault] = useState<KineticVault | null>(null);
  const [pendingWorkout, setPendingWorkout] = useState<Workout | null>(null);
  const [message, setMessage] = useState("");
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  const isNative = Capacitor.isNativePlatform();
  const rawOrigin = typeof window !== "undefined" ? window.location.origin : "";
  const origin = isNative ? HOSTED_OAUTH_ORIGIN : rawOrigin;
  const isConnected = status === "connected" || status === "syncing";
  const defaultRest = settings.defaultRestSeconds ?? 90;
  const autoStartTimer = settings.autoStartTimer ?? false;
  const timerSound = settings.timerSound ?? true;
  const timerHaptics = settings.timerHaptics ?? true;
  const warmupRounding = settings.warmupRounding ?? 5;
  const progDefaults = getDefaultProgressionRule(settings.unit, settings);
  const stepChoices = settings.unit === "lb" ? [2.5, 5, 10] : [1.25, 2.5, 5];

  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);
  const platformLabel = isNative ? "Android APK" : isStandalone ? "Installed PWA" : "Web App";

  const showSection = (id: Exclude<SettingsSection, "all">) =>
    section === "all" || section === id;

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(origin);
      setCopiedOrigin(true);
      window.setTimeout(() => setCopiedOrigin(false), 1800);
    } catch {
      toast({
        title: "Copy failed",
        description: `Origin: ${origin}`,
      });
    }
  };

  const handleSaveClientId = () => {
    const trimmed = clientIdDraft.trim();
    updateSettings({ driveClientId: trimmed || undefined });
    toast({
      title: trimmed ? "Google Client ID saved" : "Custom Client ID cleared",
      description: trimmed
        ? "You can now connect your Google account."
        : "Using environment default if available.",
    });
  };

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = importAnyWorkoutData(String(reader.result ?? ""));
      if (parsed.kind === "vault") {
        setPendingVault(parsed.vault);
        setPendingWorkout(null);
        setMessage("");
      } else if (parsed.kind === "workout") {
        setPendingWorkout(parsed.workout);
        setPendingVault(null);
        setMessage("");
      } else {
        setPendingVault(null);
        setPendingWorkout(null);
        setMessage(parsed.reason);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleLoadDemo = () => {
    if (workouts.length === 0 || confirmDemo) {
      loadDemoData();
      setConfirmDemo(false);
      setConfirmClear(false);
      const driveNote =
        status === "connected" || status === "syncing" ? " Google Drive was not modified." : "";
      setMessage(
        (workouts.length > 0
          ? "Demo workouts loaded. Previous local history was replaced."
          : "Demo workouts loaded.") + driveNote
      );
      toast({
        title: "Demo workouts loaded",
        description: `6 sample sessions added.${driveNote}`,
      });
    } else {
      setConfirmClear(false);
      setConfirmDemo(true);
    }
  };

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmDemo(false);
      setConfirmClear(true);
      return;
    }
    clearAllData();
    setConfirmClear(false);
    setConfirmDemo(false);
    const driveNote =
      status === "connected" || status === "syncing" ? " Google Drive was not modified." : "";
    setMessage(`All local workout data cleared.${driveNote}`);
    toast({
      title: "Local data cleared",
      description: driveNote ? "Google Drive was not modified." : undefined,
    });
  };

  const rowBtn =
    "h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-button-link inline-flex items-center gap-2 transition whitespace-nowrap disabled:opacity-40";

  // Authentic Material You (M3) Switch: 52x32 thick track inside a 44px touch target wrapper
  const renderM3Switch = (checked: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center shrink-0 rounded-full active:brightness-95"
    >
      <span
        className={`relative h-[32px] w-[52px] rounded-full border-2 transition-colors inline-flex items-center ${
          checked
            ? "bg-primary border-primary"
            : "bg-surface-highest border-key-border"
        }`}
      >
        <span
          className={`flex items-center justify-center rounded-full transition-all ${
            checked
              ? "h-[24px] w-[24px] bg-on-primary text-primary translate-x-[22px]"
              : "h-[16px] w-[16px] bg-ink-inactive translate-x-[6px]"
          }`}
        >
          {checked ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : null}
        </span>
      </span>
    </button>
  );

  const statusBadge = () => {
    if (status === "syncing") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-[10px] bg-surface-low border border-hairline type-mono text-ink">
          <Loader2 size={11} className="animate-spin text-accent-text" aria-hidden="true" />
          Syncing
        </span>
      );
    }
    if (status === "connected") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-[10px] bg-primary text-on-primary type-mono">
          Connected
        </span>
      );
    }
    if (status === "connecting") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-[10px] bg-surface-low border border-hairline type-mono text-ink">
          Connecting...
        </span>
      );
    }
    if (status === "expired" || status === "error") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-[10px] bg-surface-low border border-danger type-mono text-danger">
          {status === "expired" ? "Reconnect" : "Error"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-[10px] bg-surface-low border border-hairline type-mono text-ink-muted">
        Local only
      </span>
    );
  };

  const themeCards: {
    id: ThemePreference;
    title: string;
    subtitle: string;
    icon: typeof Moon;
    bgClass: string;
    surfaceClass: string;
    barClass: string;
    lineClass: string;
  }[] = [
    {
      id: "dark",
      title: "Dark",
      subtitle: "Tonal charcoal",
      icon: Moon,
      bgClass: "bg-[#141218]",
      surfaceClass: "bg-[#211f26]",
      barClass: "bg-primary",
      lineClass: "bg-[#cac4d0]",
    },
    {
      id: "light",
      title: "Light",
      subtitle: "Soft tonal white",
      icon: Sun,
      bgClass: "bg-[#fef7ff]",
      surfaceClass: "bg-[#ece6f0]",
      barClass: "bg-primary",
      lineClass: "bg-[#49454f]",
    },
    {
      id: "system",
      title: "System",
      subtitle: "Matches device",
      icon: Monitor,
      bgClass: "bg-gradient-to-br from-[#141218] from-50% to-[#fef7ff] to-50%",
      surfaceClass: "bg-primary-container",
      barClass: "bg-primary",
      lineClass: "bg-on-primary-container",
    },
  ];

  const activeAccent = settings.accentTheme ?? "purple";
  const effortScale = settings.effortScale ?? "rir";
  const smartPresets = settings.useSmartLiftPresets !== false;

  return (
    <div className="max-w-[760px] mx-auto px-4 sm:px-8 pt-6 sm:pt-12 pb-[128px] md:pb-24">
      <SectionHeader
        eyebrow="Settings"
        title="Your preferences, your data."
        intro="Material You color themes, effort slider scale, progression defaults, Drive sync, backups, and APK info."
      />

      <nav
        aria-label="Settings categories"
        className="mt-7 flex flex-wrap items-center gap-2 pb-1"
      >
        {SECTION_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              aria-pressed={active}
              className={`shrink-0 h-[44px] sm:h-[40px] px-4 sm:px-3.5 rounded-full type-tab inline-flex items-center gap-1.5 transition-colors whitespace-nowrap active:brightness-95 ${
                active
                  ? "bg-secondary-container text-on-secondary-container font-semibold"
                  : "bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
              }`}
            >
              {active ? (
                <Check size={14} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
              )}
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-7 space-y-5">
        {showSection("appearance") ? (
          <section className="m3-card p-5 sm:p-6 space-y-6">
            <div>
              <p className="type-mono text-ink-eyebrow">Appearance</p>
              <h2 className="type-title text-ink mt-1">Mode and Material You color</h2>
              <p className="type-body-sm text-ink-muted mt-1">
                Pick dark, light, or device mode and choose a tonal Material 3 accent palette.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {themeCards.map((card) => {
                const Icon = card.icon;
                const active = themePreference === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setTheme(card.id)}
                    aria-pressed={active}
                    className={`rounded-[20px] p-3.5 text-left transition-colors ${
                      active
                        ? "bg-primary-container text-on-primary-container"
                        : "bg-surface-low hover:bg-toggle text-ink"
                    }`}
                  >
                    <div
                      className={`h-[64px] w-full rounded-[14px] p-2 flex flex-col justify-between ${card.bgClass}`}
                      aria-hidden="true"
                    >
                      <div className="flex items-center justify-between">
                        <span className={`h-2 w-10 rounded-full opacity-75 ${card.lineClass}`} />
                        <span className={`h-3 w-3 rounded-full ${card.barClass}`} />
                      </div>
                      <div
                        className={`rounded-[10px] px-2 py-1.5 flex items-center justify-between ${card.surfaceClass}`}
                      >
                        <span className={`h-1.5 w-12 rounded-full opacity-80 ${card.lineClass}`} />
                        <span className={`h-2 w-5 rounded-full ${card.barClass}`} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3">
                      <div>
                        <p className="type-subtitle flex items-center gap-1.5">
                          <Icon size={14} aria-hidden="true" />
                          {card.title}
                        </p>
                        <p
                          className={`type-key mt-0.5 ${
                            active ? "text-on-primary-container opacity-85" : "text-ink-muted"
                          }`}
                        >
                          {card.subtitle}
                        </p>
                      </div>
                      {active ? (
                        <span className="w-6 h-6 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0">
                          <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-hairline space-y-3">
              <p className="type-subtitle text-ink">Color theme</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {ACCENT_PRESETS.map((preset) => {
                  const active = activeAccent === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateSettings({ accentTheme: preset.id })}
                      aria-pressed={active}
                      className={`h-[48px] px-3 rounded-[16px] inline-flex items-center gap-2.5 type-tab transition-colors ${
                        active
                          ? "bg-secondary-container text-on-secondary-container font-semibold"
                          : "bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${preset.darkSwatch} 50%, ${preset.lightSwatch} 50%)`,
                        }}
                        aria-hidden="true"
                      >
                        {active ? (
                          <Check size={11} strokeWidth={3} className="text-white drop-shadow" />
                        ) : null}
                      </span>
                      <span className="truncate">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {showSection("training") ? (
          <section className="m3-card px-5 sm:px-6 divide-y divide-hairline">
            <div className="py-5">
              <p className="type-mono text-ink-eyebrow">Training &amp; timer</p>
              <h2 className="type-title text-ink mt-1">Logging defaults</h2>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="type-subtitle text-ink">Weight unit</p>
                <p className="type-body-sm text-ink-muted">Default display unit for new sessions and charts.</p>
              </div>
              <div className="inline-flex rounded-full bg-surface-low p-1 shrink-0 self-start sm:self-auto">
                {(["kg", "lb"] as const).map((unitOpt) => (
                  <button
                    key={unitOpt}
                    type="button"
                    onClick={() => updateSettings({ unit: unitOpt })}
                    aria-pressed={settings.unit === unitOpt}
                    className={`h-[44px] sm:h-[40px] min-w-[44px] px-4 rounded-full type-tab transition-colors active:brightness-95 ${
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

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="type-subtitle text-ink">Effort slider scale</p>
                <p className="type-body-sm text-ink-muted">Choose RIR (0 to 5) or RPE (5 to 10) for the single slider per set.</p>
              </div>
              <div className="inline-flex rounded-full bg-surface-low p-1 shrink-0 self-start sm:self-auto">
                {(["rir", "rpe"] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => updateSettings({ effortScale: scale })}
                    aria-pressed={effortScale === scale}
                    className={`h-[44px] sm:h-[40px] px-4 rounded-full type-tab uppercase transition-colors active:brightness-95 ${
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

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="type-subtitle text-ink">Warm-up plate rounding</p>
                <p className="type-body-sm text-ink-muted">Round calculated 40/60/80/90% warm-up sets.</p>
              </div>
              <div className="inline-flex rounded-full bg-surface-low p-1 shrink-0 self-start sm:self-auto">
                {([2.5, 5] as const).map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => updateSettings({ warmupRounding: step })}
                    aria-pressed={warmupRounding === step}
                    className={`h-[44px] sm:h-[40px] px-4 rounded-full type-tab tabular-nums transition-colors active:brightness-95 ${
                      warmupRounding === step
                        ? "bg-primary text-on-primary font-semibold"
                        : "text-ink-inactive hover:text-ink"
                    }`}
                  >
                    {step} {settings.unit}
                  </button>
                ))}
              </div>
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="type-subtitle text-ink">Smart lift-type presets</p>
                <p className="type-body-sm text-ink-muted">
                  Use larger steps for lower compounds, smaller steps and higher reps for isolations, and 6 to 10 reps for dumbbells.
                </p>
              </div>
              {renderM3Switch(
                smartPresets,
                () => updateSettings({ useSmartLiftPresets: !smartPresets }),
                "Toggle smart lift-type presets"
              )}
            </div>

            <div className="py-5 space-y-4">
              <div>
                <p className="type-subtitle text-ink">Next-workout weight progression</p>
                <p className="type-body-sm text-ink-muted">
                  Fallback defaults used alongside automatic model selection (Linear, Double Progression, Top-Set RIR). Override any lift inside Log or Progress.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="type-body-sm text-ink-soft">Fallback weight step</span>
                <div className="inline-flex flex-wrap gap-1.5">
                  {stepChoices.map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => updateSettings({ progressionIncrement: step })}
                      className={`h-[44px] sm:h-[40px] px-4 rounded-full type-key tabular-nums transition-colors active:brightness-95 ${
                        progDefaults.increment === step
                          ? "bg-primary text-on-primary font-semibold"
                          : "bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                      }`}
                    >
                      {step} {settings.unit}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="space-y-1.5">
                  <span className="type-key text-ink-muted block">Min target reps</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={progDefaults.repRangeMin}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isFinite(v) || v < 1) return;
                      const safeMin = Math.min(50, v);
                      updateSettings({
                        defaultRepRangeMin: safeMin,
                        defaultRepRangeMax: Math.max(safeMin, progDefaults.repRangeMax),
                      });
                    }}
                    className="w-full h-[44px] px-3.5 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="type-key text-ink-muted block">Max target reps</span>
                  <input
                    type="number"
                    min={progDefaults.repRangeMin}
                    max={50}
                    value={progDefaults.repRangeMax}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isFinite(v) || v < 1) return;
                      updateSettings({
                        defaultRepRangeMax: Math.min(50, Math.max(progDefaults.repRangeMin, v)),
                      });
                    }}
                    className="w-full h-[44px] px-3.5 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                  />
                </label>

                <label className="space-y-1.5 col-span-2 sm:col-span-1">
                  <span className="type-key text-ink-muted block">Default target RIR</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={5}
                    value={progDefaults.targetRir}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isFinite(v)) return;
                      updateSettings({ defaultTargetRir: Math.max(0, Math.min(5, v)) });
                    }}
                    className="w-full h-[44px] px-3.5 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="py-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="type-subtitle text-ink">Default rest timer</p>
                  <p className="type-body-sm text-ink-muted">Starting countdown when idle or auto-started.</p>
                </div>
                <span className="type-subtitle text-accent-text tabular-nums shrink-0">
                  {formatTimerSeconds(defaultRest)}
                </span>
              </div>
              <Slider
                value={[defaultRest]}
                min={15}
                max={300}
                step={15}
                onValueChange={(values) => updateSettings({ defaultRestSeconds: values[0] })}
                aria-label="Default rest timer duration"
              />
              <div className="flex flex-wrap gap-1.5">
                {TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateSettings({ defaultRestSeconds: preset })}
                    className={`h-[44px] sm:h-[38px] px-3.5 rounded-full border type-key tabular-nums transition-colors active:brightness-95 ${
                      defaultRest === preset
                        ? "bg-primary text-on-primary border-primary"
                        : "border-key-border bg-surface-low text-ink-inactive hover:text-ink"
                    }`}
                  >
                    {formatTimerSeconds(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="type-subtitle text-ink">Auto-start timer on set complete</p>
                <p className="type-body-sm text-ink-muted">Begin rest countdown whenever you check off a set.</p>
              </div>
              {renderM3Switch(
                autoStartTimer,
                () => updateSettings({ autoStartTimer: !autoStartTimer }),
                "Auto-start rest timer on set complete"
              )}
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="type-subtitle text-ink">Completion sound chime</p>
                <p className="type-body-sm text-ink-muted">Play a dual-tone Web Audio chime when rest ends.</p>
              </div>
              {renderM3Switch(
                timerSound,
                () => updateSettings({ timerSound: !timerSound }),
                "Toggle rest timer chime"
              )}
            </div>

            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="type-subtitle text-ink">Haptic vibration</p>
                <p className="type-body-sm text-ink-muted">Vibrate on supported phones when rest finishes.</p>
              </div>
              {renderM3Switch(
                timerHaptics,
                () => updateSettings({ timerHaptics: !timerHaptics }),
                "Toggle rest timer vibration"
              )}
            </div>

            {notifStatus !== "unsupported" ? (
              <div className="py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="type-subtitle text-ink">Browser notifications</p>
                  <p className="type-body-sm text-ink-muted">Alert when a rest timer ends in another tab.</p>
                </div>
                <button
                  type="button"
                  onClick={handleEnableNotifications}
                  disabled={notifStatus === "granted"}
                  className={rowBtn}
                >
                  <Bell size={15} strokeWidth={1.7} aria-hidden="true" />
                  {notifStatus === "granted"
                    ? "Alerts enabled"
                    : notifStatus === "denied"
                    ? "Alerts blocked"
                    : "Enable alerts"}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* GOOGLE DRIVE SYNC */}
        {showSection("sync") ? (
          <section className="m3-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="type-mono text-ink-eyebrow">Optional cloud sync</p>
                <h2 className="type-title text-ink mt-1 flex items-center gap-2">
                  {isConnected ? (
                    <Cloud size={18} strokeWidth={1.7} className="text-accent-text shrink-0" aria-hidden="true" />
                  ) : (
                    <CloudOff size={18} strokeWidth={1.7} className="text-ink-inactive shrink-0" aria-hidden="true" />
                  )}
                  Google Drive
                </h2>
              </div>
              {statusBadge()}
            </div>

            <p className="type-body-sm text-ink-muted mt-3">
              Uses least-privilege <code className="font-medium text-accent-text text-xs">drive.file</code> access to store{" "}
              <span className="text-ink">KineticLog/kinetic-log-vault.json</span> (workouts, deletion records, and per-exercise weight target rules) in your own Google Drive. Short-lived sign-in tokens (about 1 hour) are cached locally so mobile reloads stay connected.{" "}
              <a
                href={isNative ? "https://lksmxer.github.io/kinetic-gain-log/privacy.html" : "./privacy.html"}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center text-accent-text underline underline-offset-4 hover:text-ink"
              >
                Privacy Policy
              </a>
            </p>

            {errorMessage ? (
              <div role="alert" className="mt-4 rounded-[14px] border border-danger bg-surface-low px-4 py-3 type-body-sm text-danger">
                {errorMessage}
              </div>
            ) : null}

            {isConnected && account ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-[16px] bg-surface-low px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="type-subtitle text-ink truncate">{account.displayName}</p>
                    <p className="type-body-sm text-ink-muted truncate">{account.emailAddress}</p>
                    {lastSyncedAt ? (
                      <p className="type-key text-ink-subtle mt-1 tabular-nums">
                        Last synced {format(new Date(lastSyncedAt), "MMM d, yyyy · HH:mm")}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={disconnect}
                    className="h-[44px] sm:h-[40px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 active:brightness-95 transition shrink-0"
                  >
                    Disconnect
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 border-b border-hairline">
                  <div>
                    <p className="type-body-sm font-medium text-ink">Auto-sync on save</p>
                    <p className="type-body-sm text-ink-muted">
                      Merge workouts and target rules with Drive shortly after saving or deleting.
                    </p>
                  </div>
                  {renderM3Switch(
                    settings.autoSync,
                    () => updateSettings({ autoSync: !settings.autoSync }),
                    "Auto-sync on save"
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={status === "syncing"}
                    onClick={() => syncNow(false)}
                    className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition disabled:opacity-50"
                  >
                    <RefreshCw
                      size={15}
                      className={status === "syncing" ? "animate-spin" : ""}
                      aria-hidden="true"
                    />
                    Sync now
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedDrive((prev) => !prev)}
                    aria-expanded={showAdvancedDrive}
                    className="min-h-[44px] px-3 inline-flex items-center gap-1.5 type-button-link text-ink-muted hover:text-ink transition-colors"
                  >
                    <span>Advanced</span>
                    {showAdvancedDrive ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                  </button>
                </div>

                {showAdvancedDrive ? (
                  <div className="rounded-[18px] bg-surface-low p-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={status === "syncing"}
                      onClick={() => saveWorkoutToDrive(activeDraft)}
                      className={rowBtn}
                    >
                      <Save size={15} strokeWidth={1.7} aria-hidden="true" />
                      Save active workout
                    </button>

                    <button
                      type="button"
                      onClick={() => setDriveBrowserOpen(true)}
                      className={rowBtn}
                    >
                      <FolderOpen size={15} strokeWidth={1.7} aria-hidden="true" />
                      Browse Drive files
                    </button>

                    <button
                      type="button"
                      disabled={status === "syncing"}
                      onClick={pushLocalToDrive}
                      className={rowBtn}
                    >
                      <Upload size={14} strokeWidth={1.7} aria-hidden="true" />
                      Push local to Drive
                    </button>

                    <button
                      type="button"
                      disabled={status === "syncing"}
                      onClick={() => {
                        if (!confirmPull) {
                          setConfirmPull(true);
                          return;
                        }
                        setConfirmPull(false);
                        pullReplaceFromDrive();
                      }}
                      className={`h-[44px] px-4 rounded-full type-button-link inline-flex items-center gap-2 transition active:brightness-95 ${
                        confirmPull
                          ? "bg-primary text-on-primary"
                          : "bg-secondary-container text-on-secondary-container hover:brightness-110"
                      }`}
                    >
                      <Download size={14} strokeWidth={1.7} aria-hidden="true" />
                      {confirmPull ? "Click again to replace local" : "Pull Drive to local (replace)"}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {status === "expired" && account?.emailAddress ? (
                  <p className="type-body-sm text-ink-muted">
                    Previously connected as <span className="text-ink font-medium">{account.emailAddress}</span>.
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={status === "connecting" || !hasClientId}
                    onClick={connect}
                    className="h-[44px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition disabled:opacity-40"
                  >
                    <Cloud size={16} strokeWidth={1.8} aria-hidden="true" />
                    {status === "connecting"
                      ? "Connecting..."
                      : status === "expired"
                      ? "Reconnect Google Drive"
                      : "Continue with Google"}
                  </button>

                  {isBuiltInClientId ? (
                    <button
                      type="button"
                      onClick={() => setShowSetupGuide((prev) => !prev)}
                      aria-expanded={showSetupGuide}
                      className="min-h-[44px] px-3 inline-flex items-center gap-1.5 type-button-link text-ink-muted hover:text-ink transition-colors"
                    >
                      <span>{showSetupGuide ? "Hide advanced setup" : "Advanced setup"}</span>
                      {showSetupGuide ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                    </button>
                  ) : null}
                </div>

                {!isBuiltInClientId || showSetupGuide ? (
                  <div className="rounded-[18px] bg-surface-low p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="google-client-id" className="type-mono text-ink-eyebrow">
                        Custom Google OAuth Web Client ID
                      </label>
                      {isBuiltInClientId ? (
                        <span className="type-key text-accent-text">Built-in ID active</span>
                      ) : null}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="google-client-id"
                        type="text"
                        value={clientIdDraft}
                        onChange={(e) => setClientIdDraft(e.target.value)}
                        placeholder="Your OAuth Web Client ID"
                        className="w-full sm:flex-1 h-[44px] shrink-0 px-4 rounded-[14px] border border-key-border bg-track type-body-sm font-medium text-ink placeholder:text-ink-muted focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={handleSaveClientId}
                        className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-button-link transition shrink-0"
                      >
                        Save ID
                      </button>
                    </div>

                    <div className="text-ink-muted type-body-sm space-y-2 pt-1">
                      <p className="type-mono text-ink-eyebrow">Self-hosting setup</p>
                      <ol className="list-decimal list-inside space-y-1.5">
                        <li>Enable the Google Drive API in Google Cloud Console.</li>
                        <li>Create an OAuth 2.0 Client ID (Web application).</li>
                        <li>
                          Add authorized JavaScript origin:
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <code className="font-medium text-xs text-ink bg-track px-3 py-2 rounded-[10px] break-all">
                              {origin}
                            </code>
                            <button
                              type="button"
                              onClick={handleCopyOrigin}
                              aria-label="Copy origin URL"
                              className="h-[44px] sm:h-[38px] px-3.5 rounded-full bg-primary-container text-on-primary-container hover:brightness-110 active:brightness-95 inline-flex items-center gap-1.5 type-tab transition"
                            >
                              {copiedOrigin ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                              {copiedOrigin ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </li>
                        <li>
                          For mobile browser and Android APK redirect sign-in, also add authorized redirect URI{" "}
                          <code className="font-medium text-xs text-ink break-all">
                            {HOSTED_AUTH_CALLBACK_URL}
                          </code>
                          .
                        </li>
                      </ol>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>
        ) : null}

        {/* DATA & BACKUPS */}
        {showSection("data") ? (
          <section className="m3-card px-5 sm:px-6 divide-y divide-hairline">
            <div className="py-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="type-mono text-ink-eyebrow">Data &amp; backups</p>
                <h2 className="type-title text-ink mt-1">Local library</h2>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 type-key text-ink-muted tabular-nums">
                <span>
                  Workouts: <strong className="text-ink">{workouts.length}</strong>
                </span>
                <span>
                  Target rules: <strong className="text-ink">{exerciseTargets.length}</strong>
                </span>
                <span>
                  Active: <strong className="text-ink">{activeDraft.exercises.length}</strong> lifts
                </span>
              </div>
            </div>

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="type-subtitle text-ink">Export active workout (.txt)</p>
              <button
                type="button"
                onClick={() => downloadWorkout(activeDraft)}
                className={rowBtn}
              >
                <Download size={15} strokeWidth={1.7} aria-hidden="true" />
                Export
              </button>
            </div>

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="type-subtitle text-ink">Export full library (.json)</p>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    "kinetic-log-vault.json",
                    exportVaultToText(exportVault()),
                    "application/json"
                  )
                }
                className={rowBtn}
              >
                <Download size={15} strokeWidth={1.7} aria-hidden="true" />
                Export JSON
              </button>
            </div>

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="type-subtitle text-ink">Export CSV spreadsheet</p>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    "kinetic-log-workouts.csv",
                    workoutsToCsv(workouts, settings.unit),
                    "text/csv;charset=utf-8"
                  )
                }
                className={rowBtn}
              >
                <Download size={15} strokeWidth={1.7} aria-hidden="true" />
                Export CSV
              </button>
            </div>

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="type-subtitle text-ink">Import JSON or workout file</p>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={rowBtn}
                >
                  <Upload size={15} strokeWidth={1.7} aria-hidden="true" />
                  Choose file
                </button>
              </div>
            </div>

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="type-subtitle text-ink">Load demo workouts</p>
              <button
                type="button"
                onClick={handleLoadDemo}
                className={`h-[44px] px-4 rounded-full type-button-link inline-flex items-center gap-2 transition active:brightness-95 ${
                  confirmDemo
                    ? "bg-primary text-on-primary"
                    : "bg-secondary-container text-on-secondary-container hover:brightness-110"
                }`}
              >
                <ListPlus size={15} strokeWidth={1.7} aria-hidden="true" />
                {confirmDemo ? "Click again to replace" : "Load demo"}
              </button>
            </div>

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="type-subtitle text-ink">Clear all local data</p>
              <button
                type="button"
                onClick={handleClear}
                className={`h-[44px] px-4 rounded-full border type-button-link inline-flex items-center gap-2 transition-colors active:brightness-95 ${
                  confirmClear
                    ? "bg-primary text-on-primary border-primary"
                    : "border-key-border bg-surface-low hover:border-danger text-ink-inactive hover:text-danger"
                }`}
              >
                <Trash2 size={15} strokeWidth={1.7} aria-hidden="true" />
                {confirmClear ? "Click again to confirm" : "Clear data"}
              </button>
            </div>
          </section>
        ) : null}

        {/* Import Previews */}
        {pendingVault ? (
          <div className="rounded-[24px] border bg-primary-container border-primary p-5 space-y-3 text-on-primary-container">
            <p className="type-title">Import vault preview</p>
            <p className="type-body-sm opacity-85 tabular-nums">
              Found {pendingVault.workouts.length} workout
              {pendingVault.workouts.length === 1 ? "" : "s"}
              {pendingVault.exerciseTargets && pendingVault.exerciseTargets.length > 0
                ? ` and ${pendingVault.exerciseTargets.length} target rule${
                    pendingVault.exerciseTargets.length === 1 ? "" : "s"
                  }`
                : ""}{" "}
              in backup v{pendingVault.schemaVersion}.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  applyVaultImport(pendingVault, "merge");
                  setPendingVault(null);
                  setMessage("Backup merged into your library.");
                }}
                className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button active:brightness-95"
              >
                Merge library
              </button>
              <button
                type="button"
                onClick={() => {
                  applyVaultImport(pendingVault, "replace");
                  setPendingVault(null);
                  setMessage("Library replaced from backup.");
                }}
                className={rowBtn}
              >
                Replace all
              </button>
              <button
                type="button"
                onClick={() => setPendingVault(null)}
                className={rowBtn}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {pendingWorkout ? (
          <div className="rounded-[24px] border bg-primary-container border-primary p-5 space-y-3 text-on-primary-container">
            <p className="type-title">Import workout preview</p>
            <p className="type-body-sm opacity-85">
              {pendingWorkout.name} · {pendingWorkout.date} · {pendingWorkout.exercises.length}{" "}
              exercise{pendingWorkout.exercises.length === 1 ? "" : "s"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  importSingleWorkout(pendingWorkout, "save");
                  setPendingWorkout(null);
                  setMessage(`Saved ${pendingWorkout.name} to history.`);
                }}
                className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button active:brightness-95"
              >
                Save to history
              </button>
              <button
                type="button"
                onClick={() => {
                  importSingleWorkout(pendingWorkout, "open");
                  setPendingWorkout(null);
                  navigate("/log");
                }}
                className={rowBtn}
              >
                Open in log
              </button>
              <button
                type="button"
                onClick={() => setPendingWorkout(null)}
                className={rowBtn}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {message ? (
          <p className="type-body-sm text-ink-soft text-center">{message}</p>
        ) : null}

        {/* ABOUT & ANDROID APK */}
        {showSection("about") ? (
          <section className="m3-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandMark size={38} />
                <div>
                  <h2 className="type-title text-ink">KineticLog v{APP_VERSION}</h2>
                  <p className="type-key text-ink-muted">{platformLabel} · MIT OR Apache-2.0</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-[10px] bg-primary-container text-on-primary-container type-key">
                <ShieldCheck size={13} aria-hidden="true" />
                Zero telemetry
              </span>
            </div>

            <p className="type-body-sm text-ink-muted">
              All workouts, target rules, drafts, and settings stay in this device&apos;s <code className="font-medium text-xs text-ink">localStorage</code> unless you connect Google Drive. Android APKs are built automatically with R8 resource shrinking, cleartext disabled, minimal <code className="font-medium text-xs text-ink">INTERNET</code> permission, and SLSA build provenance.
            </p>

            <p className="type-body-sm text-ink-muted">
              <strong className="text-ink font-medium">Play Protect note:</strong> Direct sideloaded APKs outside Google Play can display an informational scan prompt, especially when signed with a temporary debug certificate. Maintainers can configure persistent release keystore secrets in GitHub Actions for consistent signing and in-place upgrades.
            </p>

            {updater.supported ? (
              <div className="rounded-[20px] bg-track p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="type-subtitle text-ink">App updates</p>
                    <p className="type-key text-ink-muted tabular-nums">
                      {updater.status === "checking"
                        ? "Checking GitHub Pages for updates…"
                        : updater.status === "up-to-date"
                        ? "You are on the latest version."
                        : updater.status === "ready"
                        ? `v${updater.stagedVersion ?? updater.remote?.version ?? ""} downloaded and verified.`
                        : updater.status === "extracting"
                        ? `Preparing v${updater.remote?.version ?? ""}…`
                        : updater.status === "downloading"
                        ? `Downloading v${updater.remote?.version ?? ""} · ${updater.progress}%`
                        : updater.status === "available"
                        ? updater.updateKind === "apk"
                          ? `v${updater.remote?.version ?? ""} requires an APK update.`
                          : `v${updater.remote?.version ?? ""} is ready to download.`
                        : updater.status === "error"
                        ? updater.errorMessage ?? "Could not check for updates."
                        : "Checks once daily for UI and JS updates."}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={
                      updater.status === "checking" ||
                      updater.status === "downloading" ||
                      updater.status === "extracting"
                    }
                    onClick={() => void updater.checkForUpdates(true)}
                    className={rowBtn}
                  >
                    <RefreshCw
                      size={14}
                      className={updater.status === "checking" ? "animate-spin" : ""}
                      aria-hidden="true"
                    />
                    Check for updates
                  </button>
                </div>

                {updater.status === "downloading" || updater.status === "extracting" ? (
                  <div
                    role="progressbar"
                    aria-valuenow={updater.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Update download progress"
                    className="h-2 w-full rounded-full bg-surface-highest overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-150"
                      style={{ width: `${updater.progress}%` }}
                    />
                  </div>
                ) : null}

                {updater.status === "ready" ? (
                  <button
                    type="button"
                    onClick={() => void updater.restartToApply()}
                    className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
                  >
                    Restart now
                  </button>
                ) : updater.status === "available" ? (
                  <button
                    type="button"
                    onClick={() => void updater.startDownload()}
                    className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
                  >
                    <Download size={15} aria-hidden="true" />
                    {updater.updateKind === "apk"
                      ? `Download v${updater.remote?.version ?? ""} APK`
                      : `Download v${updater.remote?.version ?? ""}`}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
              >
                <Download size={15} aria-hidden="true" />
                Android APK Releases
              </a>
              <a
                href={OBTAINIUM_ADD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={rowBtn}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Track in Obtainium
              </a>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={rowBtn}
              >
                <ExternalLink size={14} aria-hidden="true" />
                GitHub Repository
              </a>
            </div>
          </section>
        ) : null}
      </div>

      <p className="type-body-sm text-ink-subtle mt-8 text-center">
        Everything stays on this device unless you choose to connect Google Drive. No analytics, no tracking.
      </p>

      <DriveBrowserDialog
        open={driveBrowserOpen}
        onOpenChange={setDriveBrowserOpen}
        onLoaded={() => navigate("/log")}
      />
    </div>
  );
}
