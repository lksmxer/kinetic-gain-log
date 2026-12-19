import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FolderOpen,
  Loader2,
  Moon,
  RefreshCw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { format } from "date-fns";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { useTheme } from "@/hooks/use-theme";
import {
  downloadBlob,
  downloadWorkout,
  exportVaultToText,
  importAnyWorkoutData,
} from "@/utils/fileUtils";
import { workoutsToCsv } from "@/utils/workoutCalculations";
import { SectionHeader } from "@/components/SectionHeader";
import { DriveBrowserDialog } from "@/components/DriveBrowserDialog";
import { useToast } from "@/hooks/use-toast";
import type { KineticVault, Workout } from "@/models/workout";

export default function DataPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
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

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const isConnected = status === "connected" || status === "syncing";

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
    "h-[44px] px-4 rounded-full border border-hairline bg-track hover:border-ink type-button-link text-ink inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-40";

  const statusBadge = () => {
    if (status === "syncing") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-track border border-hairline type-mono text-ink">
          <Loader2 size={11} className="animate-spin text-primary" aria-hidden="true" />
          Syncing
        </span>
      );
    }
    if (status === "connected") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-primary text-on-primary type-mono">
          Connected
        </span>
      );
    }
    if (status === "connecting") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-track border border-hairline type-mono text-ink">
          Connecting...
        </span>
      );
    }
    if (status === "expired" || status === "error") {
      return (
        <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-track border border-danger type-mono text-danger">
          {status === "expired" ? "Reconnect" : "Error"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-track border border-hairline type-mono text-ink-muted">
        Local only
      </span>
    );
  };

  return (
    <div className="max-w-[660px] mx-auto px-4 sm:px-8 pt-8 sm:pt-14 pb-[110px] md:pb-24">
      <SectionHeader
        eyebrow="Data & sync"
        title="Your data, your control."
        intro="Local-first by default. Connect Google Drive optionally to save and sync across devices."
      />

      {/* CARD 1: Optional Google Drive Account Save & Sync */}
      <section className="mt-10 rounded-md border border-hairline bg-canvas p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="type-mono text-ink-eyebrow">Optional cloud sync</p>
            <h2 className="type-title text-ink mt-1 flex items-center gap-2">
              {isConnected ? (
                <Cloud size={18} strokeWidth={1.6} className="text-primary shrink-0" aria-hidden="true" />
              ) : (
                <CloudOff size={18} strokeWidth={1.6} className="text-ink-inactive shrink-0" aria-hidden="true" />
              )}
              Google Drive
            </h2>
          </div>
          {statusBadge()}
        </div>

        <p className="type-body-sm text-ink-muted mt-3">
          Uses least-privilege <code className="font-mono text-ink text-xs">drive.file</code> access to store{" "}
          <span className="text-ink">KineticLog/kinetic-log-vault.json</span> in your own Google Drive.
          Tokens stay in memory only and are never saved to browser storage.
        </p>

        {errorMessage ? (
          <div className="mt-4 rounded-sm border border-danger/50 bg-track px-3.5 py-2.5 type-body-sm text-danger">
            {errorMessage}
          </div>
        ) : null}

        {isConnected && account ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-md border border-hairline bg-track px-4 py-3 flex items-center justify-between gap-3">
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
                className="h-[34px] px-3.5 rounded-full border border-hairline bg-canvas hover:border-ink type-tab text-ink-inactive hover:text-ink transition-colors shrink-0"
              >
                Disconnect
              </button>
            </div>

            {/* Auto-sync toggle */}
            <div className="flex items-center justify-between gap-4 py-2 border-b border-hairline">
              <div>
                <p className="type-body-sm font-medium text-ink">Auto-sync on save</p>
                <p className="type-body-sm text-ink-muted">
                  Merge changes with Drive shortly after saving or deleting a workout.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoSync}
                onClick={() => updateSettings({ autoSync: !settings.autoSync })}
                className={`relative h-[28px] w-[50px] rounded-full border transition-colors shrink-0 ${
                  settings.autoSync
                    ? "bg-primary border-primary"
                    : "bg-track border-hairline"
                }`}
              >
                <span
                  className={`block h-[20px] w-[20px] rounded-full transition-transform ${
                    settings.autoSync
                      ? "bg-on-primary translate-x-[24px]"
                      : "bg-ink-inactive translate-x-[3px]"
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={status === "syncing"}
                onClick={() => syncNow(false)}
                className="h-[42px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-95 transition disabled:opacity-50"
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
                <Save size={15} strokeWidth={1.6} aria-hidden="true" />
                Save active workout
              </button>

              <button
                type="button"
                onClick={() => setDriveBrowserOpen(true)}
                className={rowBtn}
              >
                <FolderOpen size={15} strokeWidth={1.6} aria-hidden="true" />
                Browse Drive files
              </button>
            </div>

            {/* Advanced Push/Pull override */}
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
                    <Upload size={14} strokeWidth={1.6} aria-hidden="true" />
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
                    className={`h-[44px] px-4 rounded-full border type-button-link inline-flex items-center gap-2 transition-colors ${
                      confirmPull
                        ? "bg-primary text-on-primary border-primary"
                        : "border-hairline bg-track hover:border-ink text-ink"
                    }`}
                  >
                    <Download size={14} strokeWidth={1.6} aria-hidden="true" />
                    {confirmPull ? "Click again to replace local" : "Pull Drive → local (replace)"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Client ID configuration (only shown prominently when no build-time env var is set, or toggled) */}
            {!isBuiltInClientId || showSetupGuide ? (
              <div className="rounded-md border border-hairline bg-track p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="google-client-id" className="type-mono text-ink-eyebrow">
                    Google OAuth Web Client ID
                  </label>
                  {isBuiltInClientId ? (
                    <span className="type-key text-primary">Build default available</span>
                  ) : null}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="google-client-id"
                    type="text"
                    value={clientIdDraft}
                    onChange={(e) => setClientIdDraft(e.target.value)}
                    placeholder="123456789-abc.apps.googleusercontent.com"
                    className="w-full sm:flex-1 h-[44px] shrink-0 px-3 rounded-sm border border-hairline bg-canvas type-body-sm font-mono text-ink placeholder:text-ink-muted"
                  />
                  <button
                    type="button"
                    onClick={handleSaveClientId}
                    className="h-[44px] px-5 rounded-full border border-hairline bg-canvas hover:border-ink type-button-link text-ink transition-colors shrink-0"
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
                        <code className="font-mono text-xs text-ink bg-canvas border border-hairline px-2.5 py-2 rounded-xs break-all">
                          {origin}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyOrigin}
                          aria-label="Copy origin URL"
                          className="h-[36px] px-3.5 rounded-full border border-hairline bg-canvas hover:border-ink inline-flex items-center gap-1.5 type-tab text-primary transition-colors"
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
                className="h-[44px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-95 transition disabled:opacity-40"
              >
                <Cloud size={16} strokeWidth={1.7} aria-hidden="true" />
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

      {/* CARD 2: Preferences */}
      <section className="mt-6 rounded-md border border-hairline bg-canvas px-5 sm:px-6 divide-y divide-hairline">
        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <p className="type-title text-ink">Weight unit</p>
            <p className="type-body-sm text-ink-muted">Default display unit for new sessions.</p>
          </div>
          <div className="inline-flex rounded-full bg-track border border-hairline p-1 shrink-0">
            {(["kg", "lb"] as const).map((unitOpt) => (
              <button
                key={unitOpt}
                type="button"
                onClick={() => updateSettings({ unit: unitOpt })}
                className={`h-[38px] px-4 rounded-full type-tab uppercase transition-colors ${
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

        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <p className="type-title text-ink">Appearance</p>
            <p className="type-body-sm text-ink-muted">Switch between dark soot and inverted light.</p>
          </div>
          <div className="inline-flex rounded-full bg-track border border-hairline p-1 shrink-0">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`h-[38px] px-3.5 rounded-full type-tab inline-flex items-center gap-1.5 transition-colors ${
                theme === "dark"
                  ? "bg-primary text-on-primary"
                  : "text-ink-inactive hover:text-ink"
              }`}
            >
              <Moon size={13} aria-hidden="true" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`h-[38px] px-3.5 rounded-full type-tab inline-flex items-center gap-1.5 transition-colors ${
                theme === "light"
                  ? "bg-primary text-on-primary"
                  : "text-ink-inactive hover:text-ink"
              }`}
            >
              <Sun size={13} aria-hidden="true" />
              Light
            </button>
          </div>
        </div>
      </section>

      {/* CARD 3: Local Data & Backup (exact APEX DataSettings layout) */}
      <section className="mt-6 rounded-md border border-hairline bg-canvas px-5 sm:px-6 divide-y divide-hairline">
        <div className="py-4 flex flex-wrap gap-x-6 gap-y-1 type-body-sm">
          <span className="text-ink-muted">
            Workouts: <span className="text-ink tabular-nums font-medium">{workouts.length}</span>
          </span>
          <span className="text-ink-muted">
            Active exercises:{" "}
            <span className="text-ink tabular-nums font-medium">
              {activeDraft.exercises.length}
            </span>
          </span>
          <span className="text-ink-muted">
            Storage: <span className="text-ink font-medium">localStorage</span>
          </span>
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="type-subtitle text-ink">Export active workout (.txt)</p>
          <button
            type="button"
            onClick={() => downloadWorkout(activeDraft)}
            className={rowBtn}
          >
            <Download size={15} strokeWidth={1.6} aria-hidden="true" />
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
            <Download size={15} strokeWidth={1.6} aria-hidden="true" />
            Export JSON
          </button>
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="type-subtitle text-ink">Export CSV</p>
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
            <Download size={15} strokeWidth={1.6} aria-hidden="true" />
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
              <Upload size={15} strokeWidth={1.6} aria-hidden="true" />
              Choose file
            </button>
          </div>
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="type-subtitle text-ink">Load demo workouts</p>
          <button
            type="button"
            onClick={handleLoadDemo}
            className={`h-[44px] px-4 rounded-full border type-button-link inline-flex items-center gap-2 transition-colors ${
              confirmDemo
                ? "bg-primary text-on-primary border-primary"
                : "border-hairline bg-track hover:border-ink text-ink"
            }`}
          >
            <Sparkles size={15} strokeWidth={1.6} aria-hidden="true" />
            {confirmDemo ? "Click again to replace" : "Load demo"}
          </button>
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="type-subtitle text-ink">Clear all local data</p>
          <button
            type="button"
            onClick={handleClear}
            className={`h-[44px] px-4 rounded-full border type-button-link inline-flex items-center gap-2 transition-colors ${
              confirmClear
                ? "bg-primary text-on-primary border-primary"
                : "border-hairline bg-track hover:border-danger text-ink-inactive hover:text-danger"
            }`}
          >
            <Trash2 size={15} strokeWidth={1.6} aria-hidden="true" />
            {confirmClear ? "Click again to confirm" : "Clear data"}
          </button>
        </div>
      </section>

      {pendingVault ? (
        <div className="mt-5 rounded-md border surface-accent-tint p-5 space-y-3">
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
              className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button"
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
        <div className="mt-5 rounded-md border surface-accent-tint p-5 space-y-3">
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
              className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button"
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
        <p className="type-body-sm text-ink-soft mt-4">{message}</p>
      ) : null}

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
