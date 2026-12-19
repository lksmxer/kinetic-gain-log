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
  Loader2,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { format } from "date-fns";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { useTheme, type ThemePreference } from "@/hooks/use-theme";
import { formatTimerSeconds, TIMER_PRESETS, useRestTimer } from "@/hooks/use-rest-timer";
import {
  downloadBlob,
  downloadWorkout,
  exportVaultToText,
  importAnyWorkoutData,
} from "@/utils/fileUtils";
import { workoutsToCsv } from "@/utils/workoutCalculations";
import { Slider } from "@/components/ui/slider";
import { SectionHeader } from "@/components/SectionHeader";
import { DriveBrowserDialog } from "@/components/DriveBrowserDialog";
import { BrandMark } from "@/components/BrandMark";
import { useToast } from "@/hooks/use-toast";
import type { KineticVault, Workout } from "@/models/workout";

type SettingsSection = "all" | "appearance" | "training" | "sync" | "data" | "about";

const RELEASES_URL = "https://github.com/lksmxer/kinetic-gain-log/releases";
const REPO_URL = "https://github.com/lksmxer/kinetic-gain-log";
const APP_VERSION = "2.1.0";

const SECTION_ITEMS: { id: SettingsSection; label: string; icon: typeof Palette }[] = [
  { id: "all", label: "All", icon: SlidersHorizontal },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "training", label: "Training", icon: Dumbbell },
  { id: "sync", label: "Cloud Sync", icon: Cloud },
  { id: "data", label: "Data & Backup", icon: Database },
  { id: "about", label: "About", icon: Info },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { themePreference, setTheme } = useTheme();
  const { requestNotifications } = useRestTimer();
  const {
    workouts,
    activeDraft,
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

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const isConnected = status === "connected" || status === "syncing";
  const defaultRest = settings.defaultRestSeconds ?? 90;
  const autoStartTimer = settings.autoStartTimer ?? false;
  const timerSound = settings.timerSound ?? true;
  const timerHaptics = settings.timerHaptics ?? true;
  const warmupRounding = settings.warmupRounding ?? 5;

  const isNative = Capacitor.isNativePlatform();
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
      setMessage(
        workouts.length > 0
          ? "Demo workouts loaded. Previous history was replaced."
          : "Demo workouts loaded."
      );
      toast({ title: "Demo workouts loaded", description: "6 sample sessions added." });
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
    setMessage("All local workout data cleared.");
    toast({ title: "Local data cleared" });
  };

  const rowBtn =
    "h-[42px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-button-link text-ink inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-40";

  const renderToggle = (checked: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative h-[28px] w-[50px] rounded-full border transition-colors shrink-0 ${
        checked ? "bg-primary border-primary" : "bg-canvas border-key-border"
      }`}
    >
      <span
        className={`block h-[20px] w-[20px] rounded-full transition-transform ${
          checked
            ? "bg-white translate-x-[24px]"
            : "bg-ink-inactive translate-x-[3px]"
        }`}
      />
    </button>
  );

  const statusBadge = () => {
    if (status === "syncing") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-lg bg-canvas border border-hairline type-mono text-ink">
          <Loader2 size={11} className="animate-spin text-accent-text" aria-hidden="true" />
          Syncing
        </span>
      );
    }
    if (status === "connected") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-lg bg-primary text-on-primary type-mono">
          Connected
        </span>
      );
    }
    if (status === "connecting") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-lg bg-canvas border border-hairline type-mono text-ink">
          Connecting...
        </span>
      );
    }
    if (status === "expired" || status === "error") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-lg bg-canvas border border-danger type-mono text-danger">
          {status === "expired" ? "Reconnect" : "Error"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-lg bg-canvas border border-hairline type-mono text-ink-muted">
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
      subtitle: "Purple & black",
      icon: Moon,
      bgClass: "bg-[#08070c]",
      surfaceClass: "bg-[#151221] border-[#2e2447]",
      barClass: "bg-[#9333ea]",
      lineClass: "bg-[#c084fc]/60",
    },
    {
      id: "light",
      title: "Light",
      subtitle: "Purple & white",
      icon: Sun,
      bgClass: "bg-[#ffffff]",
      surfaceClass: "bg-[#f3effc] border-[#dfd6f5]",
      barClass: "bg-[#6d28d9]",
      lineClass: "bg-[#7c3aed]/55",
    },
    {
      id: "system",
      title: "System",
      subtitle: "Matches device",
      icon: Monitor,
      bgClass: "bg-gradient-to-br from-[#08070c] from-50% to-[#ffffff] to-50%",
      surfaceClass: "bg-[#7c3aed]/15 border-[#7c3aed]/40",
      barClass: "bg-[#7c3aed]",
      lineClass: "bg-[#a855f7]/65",
    },
  ];

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-[110px] md:pb-20">
      <SectionHeader
        eyebrow="Settings"
        title="App & workspace preferences."
        intro="Configure themes, units, rest timer defaults, optional Google Drive sync, local backups, and APK info."
      />

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-6 items-start">
        {/* Category Navigation (horizontal pills on mobile, vertical sticky sidebar on lg+) */}
        <nav
          aria-label="Settings categories"
          className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0 lg:sticky lg:top-[84px]"
        >
          {SECTION_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`shrink-0 h-[40px] px-3.5 rounded-xl border type-tab inline-flex items-center gap-2.5 transition-colors whitespace-nowrap text-left ${
                  active
                    ? "bg-primary text-on-primary border-primary"
                    : "border-hairline bg-track text-ink-inactive hover:text-ink hover:bg-toggle lg:border-transparent lg:bg-transparent"
                }`}
              >
                <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Settings Cards Column */}
        <div className="space-y-6 min-w-0">
          {/* APPEARANCE */}
          {showSection("appearance") ? (
            <section className="kinetic-card p-5 sm:p-6">
              <div className="mb-5">
                <p className="type-mono text-ink-eyebrow">Appearance</p>
                <h2 className="type-title text-ink mt-1">Theme palette</h2>
                <p className="type-body-sm text-ink-muted mt-1">
                  Choose between deep obsidian purple-black, crisp purple-white light mode, or follow your device setting.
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
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? "surface-accent-tint ring-1 ring-primary"
                          : "border-hairline bg-canvas hover:bg-toggle"
                      }`}
                    >
                      {/* Miniature live theme preview swatch */}
                      <div
                        className={`h-[68px] w-full rounded-lg border border-hairline p-2 flex flex-col justify-between ${card.bgClass}`}
                        aria-hidden="true"
                      >
                        <div className="flex items-center justify-between">
                          <span className={`h-2 w-10 rounded-full ${card.lineClass}`} />
                          <span className={`h-3 w-3 rounded-md ${card.barClass}`} />
                        </div>
                        <div
                          className={`rounded-md border px-2 py-1.5 flex items-center justify-between ${card.surfaceClass}`}
                        >
                          <span className={`h-1.5 w-12 rounded-full ${card.lineClass}`} />
                          <span className={`h-2 w-5 rounded-sm ${card.barClass}`} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-3">
                        <div>
                          <p className="type-subtitle text-ink flex items-center gap-1.5">
                            <Icon
                              size={14}
                              className={active ? "text-accent-text" : "text-ink-muted"}
                              aria-hidden="true"
                            />
                            {card.title}
                          </p>
                          <p className="type-key text-ink-muted mt-0.5">{card.subtitle}</p>
                        </div>
                        {active ? (
                          <span className="w-6 h-6 rounded-lg bg-primary text-on-primary inline-flex items-center justify-center shrink-0">
                            <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* TRAINING & TIMER PREFERENCES */}
          {showSection("training") ? (
            <section className="kinetic-card px-5 sm:px-6 divide-y divide-hairline">
              <div className="py-5">
                <p className="type-mono text-ink-eyebrow">Training &amp; timer</p>
                <h2 className="type-title text-ink mt-1">Logging defaults</h2>
              </div>

              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="type-subtitle text-ink">Weight unit</p>
                  <p className="type-body-sm text-ink-muted">Default display unit for new sessions and charts.</p>
                </div>
                <div className="inline-flex rounded-xl bg-canvas border border-hairline p-1 shrink-0 self-start sm:self-auto">
                  {(["kg", "lb"] as const).map((unitOpt) => (
                    <button
                      key={unitOpt}
                      type="button"
                      onClick={() => updateSettings({ unit: unitOpt })}
                      className={`h-[38px] px-4 rounded-lg type-tab uppercase transition-colors ${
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

              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="type-subtitle text-ink">Warm-up plate rounding</p>
                  <p className="type-body-sm text-ink-muted">Round calculated 40/60/80/90% warm-up sets to nearest increment.</p>
                </div>
                <div className="inline-flex rounded-xl bg-canvas border border-hairline p-1 shrink-0 self-start sm:self-auto">
                  {([2.5, 5] as const).map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => updateSettings({ warmupRounding: step })}
                      className={`h-[38px] px-4 rounded-lg type-tab tabular-nums transition-colors ${
                        warmupRounding === step
                          ? "bg-primary text-on-primary"
                          : "text-ink-inactive hover:text-ink"
                      }`}
                    >
                      {step} {settings.unit}
                    </button>
                  ))}
                </div>
              </div>

              <div className="py-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="type-subtitle text-ink">Default rest timer</p>
                    <p className="type-body-sm text-ink-muted">Starting countdown duration when idle or auto-started.</p>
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
                      className={`h-[34px] px-3 rounded-lg border type-key tabular-nums transition-colors ${
                        defaultRest === preset
                          ? "bg-primary text-on-primary border-primary"
                          : "border-hairline bg-canvas text-ink-inactive hover:text-ink"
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
                  <p className="type-body-sm text-ink-muted">Immediately begin rest countdown whenever you check off a set.</p>
                </div>
                {renderToggle(
                  autoStartTimer,
                  () => updateSettings({ autoStartTimer: !autoStartTimer }),
                  "Auto-start rest timer on set complete"
                )}
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="type-subtitle text-ink">Completion sound chime</p>
                  <p className="type-body-sm text-ink-muted">Play a dual-tone Web Audio chime when rest reaches 00:00.</p>
                </div>
                {renderToggle(
                  timerSound,
                  () => updateSettings({ timerSound: !timerSound }),
                  "Toggle rest timer chime"
                )}
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="type-subtitle text-ink">Haptic vibration</p>
                  <p className="type-body-sm text-ink-muted">Vibrate on supported phones when rest ends.</p>
                </div>
                {renderToggle(
                  timerHaptics,
                  () => updateSettings({ timerHaptics: !timerHaptics }),
                  "Toggle rest timer vibration"
                )}
              </div>

              {notifStatus !== "unsupported" ? (
                <div className="py-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="type-subtitle text-ink">Browser notifications</p>
                    <p className="type-body-sm text-ink-muted">Get notified when a rest countdown ends in another tab.</p>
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
            <section className="kinetic-card p-5 sm:p-6">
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
                Uses least-privilege <code className="font-mono text-accent-text text-xs">drive.file</code> access to store{" "}
                <span className="text-ink">KineticLog/kinetic-log-vault.json</span> in your own Google Drive.
                Tokens stay in memory only and are never saved to browser storage.
              </p>

              {errorMessage ? (
                <div className="mt-4 rounded-xl border border-danger bg-canvas px-3.5 py-2.5 type-body-sm text-danger">
                  {errorMessage}
                </div>
              ) : null}

              {isConnected && account ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-xl border border-hairline bg-canvas px-4 py-3 flex items-center justify-between gap-3">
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
                      className="h-[36px] px-3.5 rounded-xl border border-hairline bg-track hover:bg-toggle type-tab text-ink-inactive hover:text-ink transition-colors shrink-0"
                    >
                      Disconnect
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2 border-b border-hairline">
                    <div>
                      <p className="type-body-sm font-medium text-ink">Auto-sync on save</p>
                      <p className="type-body-sm text-ink-muted">
                        Merge changes with Drive shortly after saving or deleting a workout.
                      </p>
                    </div>
                    {renderToggle(
                      settings.autoSync,
                      () => updateSettings({ autoSync: !settings.autoSync }),
                      "Auto-sync on save"
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={status === "syncing"}
                      onClick={() => syncNow(false)}
                      className="h-[42px] px-5 rounded-xl bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition disabled:opacity-50"
                    >
                      <RefreshCw
                        size={15}
                        className={status === "syncing" ? "animate-spin" : ""}
                        aria-hidden="true"
                      />
                      Sync now (merge)
                    </button>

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
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedDrive((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 type-mono text-ink-muted hover:text-ink transition-colors"
                    >
                      <span>Manual override</span>
                      {showAdvancedDrive ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                    {showAdvancedDrive ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={status === "syncing"}
                          onClick={pushLocalToDrive}
                          className={rowBtn}
                        >
                          <Upload size={14} strokeWidth={1.7} aria-hidden="true" />
                          Push local → Drive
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
                          className={`h-[42px] px-4 rounded-xl border type-button-link inline-flex items-center gap-2 transition-colors ${
                            confirmPull
                              ? "bg-primary text-on-primary border-primary"
                              : "border-hairline bg-canvas hover:bg-toggle text-ink"
                          }`}
                        >
                          <Download size={14} strokeWidth={1.7} aria-hidden="true" />
                          {confirmPull ? "Click again to replace local" : "Pull Drive → local (replace)"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {!isBuiltInClientId || showSetupGuide ? (
                    <div className="rounded-xl border border-hairline bg-canvas p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="google-client-id" className="type-mono text-ink-eyebrow">
                          Google OAuth Web Client ID
                        </label>
                        {isBuiltInClientId ? (
                          <span className="type-key text-accent-text">Build default available</span>
                        ) : null}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="google-client-id"
                          type="text"
                          value={clientIdDraft}
                          onChange={(e) => setClientIdDraft(e.target.value)}
                          placeholder="123456789-abc.apps.googleusercontent.com"
                          className="w-full sm:flex-1 h-[44px] shrink-0 px-3 rounded-xl border border-hairline bg-track type-body-sm font-mono text-ink placeholder:text-ink-muted"
                        />
                        <button
                          type="button"
                          onClick={handleSaveClientId}
                          className="h-[44px] px-5 rounded-xl border border-hairline bg-track hover:bg-toggle type-button-link text-ink transition-colors shrink-0"
                        >
                          Save ID
                        </button>
                      </div>

                      <div className="text-ink-muted type-body-sm space-y-2 pt-1">
                        <p className="type-mono text-ink-eyebrow">Quick setup (3 steps)</p>
                        <ol className="list-decimal list-inside space-y-1.5">
                          <li>Enable the Google Drive API in Google Cloud Console.</li>
                          <li>Create an OAuth 2.0 Client ID (Web application).</li>
                          <li>
                            Add authorized JavaScript origin:
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <code className="font-mono text-xs text-ink bg-track border border-hairline px-2.5 py-2 rounded-lg break-all">
                                {origin}
                              </code>
                              <button
                                type="button"
                                onClick={handleCopyOrigin}
                                aria-label="Copy origin URL"
                                className="h-[36px] px-3.5 rounded-xl border border-hairline bg-track hover:bg-toggle inline-flex items-center gap-1.5 type-tab text-accent-text transition-colors"
                              >
                                {copiedOrigin ? <Check size={13} /> : <Copy size={13} />}
                                {copiedOrigin ? "Copied" : "Copy"}
                              </button>
                            </div>
                          </li>
                        </ol>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={status === "connecting" || !hasClientId}
                      onClick={connect}
                      className="h-[44px] px-5 rounded-xl bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition disabled:opacity-40"
                    >
                      <Cloud size={16} strokeWidth={1.8} aria-hidden="true" />
                      {status === "connecting"
                        ? "Connecting..."
                        : status === "expired"
                        ? "Reconnect Google Drive"
                        : "Connect Google Drive"}
                    </button>

                    {isBuiltInClientId ? (
                      <button
                        type="button"
                        onClick={() => setShowSetupGuide((prev) => !prev)}
                        className={rowBtn}
                      >
                        {showSetupGuide ? "Hide Client ID" : "Custom Client ID"}
                      </button>
                    ) : null}
                  </div>
                </div>
              )}
            </section>
          ) : null}

          {/* DATA & BACKUPS */}
          {showSection("data") ? (
            <section className="kinetic-card px-5 sm:px-6 divide-y divide-hairline">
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
                  className={`h-[42px] px-4 rounded-xl border type-button-link inline-flex items-center gap-2 transition-colors ${
                    confirmDemo
                      ? "bg-primary text-on-primary border-primary"
                      : "border-hairline bg-canvas hover:bg-toggle text-ink"
                  }`}
                >
                  <Sparkles size={15} strokeWidth={1.7} aria-hidden="true" />
                  {confirmDemo ? "Click again to replace" : "Load demo"}
                </button>
              </div>

              <div className="py-4 flex flex-wrap items-center justify-between gap-3">
                <p className="type-subtitle text-ink">Clear all local data</p>
                <button
                  type="button"
                  onClick={handleClear}
                  className={`h-[42px] px-4 rounded-xl border type-button-link inline-flex items-center gap-2 transition-colors ${
                    confirmClear
                      ? "bg-primary text-on-primary border-primary"
                      : "border-hairline bg-canvas hover:border-danger text-ink-inactive hover:text-danger"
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
            <div className="kinetic-card border surface-accent-tint p-5 space-y-3">
              <p className="type-title text-ink">Import vault preview</p>
              <p className="type-body-sm text-ink-muted tabular-nums">
                Found {pendingVault.workouts.length} workout
                {pendingVault.workouts.length === 1 ? "" : "s"} in backup v{pendingVault.schemaVersion}.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    applyVaultImport(pendingVault, "merge");
                    setPendingVault(null);
                    setMessage("Backup merged into your library.");
                  }}
                  className="h-[42px] px-5 rounded-xl bg-primary text-on-primary type-button"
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
            <div className="kinetic-card border surface-accent-tint p-5 space-y-3">
              <p className="type-title text-ink">Import workout preview</p>
              <p className="type-body-sm text-ink-muted">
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
                  className="h-[42px] px-5 rounded-xl bg-primary text-on-primary type-button"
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
            <p className="type-body-sm text-ink-soft">{message}</p>
          ) : null}

          {/* ABOUT & ANDROID APK */}
          {showSection("about") ? (
            <section className="kinetic-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BrandMark size={38} />
                  <div>
                    <h2 className="type-title text-ink">KineticLog v{APP_VERSION}</h2>
                    <p className="type-key text-ink-muted">{platformLabel} · MIT OR Apache-2.0</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-lg surface-accent-tint border type-key text-accent-text">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Zero telemetry
                </span>
              </div>

              <p className="type-body-sm text-ink-muted">
                All workouts, drafts, and settings stay in this device&apos;s <code className="font-mono text-xs text-ink">localStorage</code> unless you connect Google Drive. Android APKs are built automatically with R8 resource shrinking, cleartext disabled, minimal <code className="font-mono text-xs text-ink">INTERNET</code> permission, and SLSA build provenance.
              </p>

              <p className="type-body-sm text-ink-muted">
                <strong className="text-ink font-medium">Play Protect note:</strong> Direct sideloaded APKs outside Google Play can display an informational scan prompt, especially when signed with a temporary debug certificate. Maintainers can configure persistent release keystore secrets in GitHub Actions for consistent signing and in-place upgrades.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-[42px] px-4 rounded-xl bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition"
                >
                  <Download size={15} aria-hidden="true" />
                  Android APK Releases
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
      </div>

      <DriveBrowserDialog
        open={driveBrowserOpen}
        onOpenChange={setDriveBrowserOpen}
        onLoaded={() => navigate("/log")}
      />
    </div>
  );
}
