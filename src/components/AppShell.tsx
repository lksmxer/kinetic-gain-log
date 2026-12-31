import React, { startTransition } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Cloud,
  CloudOff,
  Download,
  Dumbbell,
  Loader2,
  Moon,
  Settings,
  Sun,
  Timer,
  TrendingUp,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { useTheme } from "@/hooks/use-theme";
import { formatTimerSeconds, useRestTimer } from "@/hooks/use-rest-timer";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { useAppUpdater } from "@/hooks/use-app-updater";

const NAV_ITEMS = [
  { to: "/log", label: "Log", icon: Dumbbell },
  { to: "/history", label: "History", icon: CalendarDays },
  { to: "/timer", label: "Timer", icon: Timer },
  { to: "/progress", label: "Progress", icon: TrendingUp },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, setTheme } = useTheme();
  const { isRunning, secondsLeft } = useRestTimer();
  const { status, account, hasClientId, connect } = useDriveSync();
  const updater = useAppUpdater();
  const location = useLocation();
  const navigate = useNavigate();

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const isNavActive = (to: string) =>
    location.pathname === to || (to === "/settings" && location.pathname === "/data");

  const go = (to: string) => {
    if (isNavActive(to)) return;
    startTransition(() => navigate(to));
  };

  const handleSkipToContent = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const el = document.getElementById("main-content");
    el?.focus();
    el?.scrollIntoView();
  };

  const handleCloudPillClick = () => {
    if ((status === "disconnected" || status === "expired" || status === "error") && hasClientId) {
      void connect();
      return;
    }
    navigate("/settings");
  };

  const cloudPillLabel =
    status === "connecting"
      ? "Signing in"
      : status === "syncing"
      ? "Syncing"
      : status === "connected"
      ? "Synced"
      : status === "expired" || status === "error"
      ? "Reconnect"
      : hasClientId
      ? "Sign in"
      : "Sync";

  const cloudPillAria =
    status === "connecting"
      ? "Signing in to Google Drive"
      : status === "syncing"
      ? "Syncing Google Drive"
      : status === "connected"
      ? "Google Drive synced — open sync settings"
      : status === "expired" || status === "error"
      ? "Reconnect Google Drive"
      : hasClientId
      ? "Sign in with Google to sync Drive"
      : "Set up Google Drive sync";

  const cloudPillClass =
    status === "connected" || status === "syncing"
      ? "bg-secondary-container text-on-secondary-container hover:brightness-110"
      : status === "expired" || status === "error"
      ? "bg-track border border-danger text-danger hover:brightness-110"
      : "bg-primary-container text-on-primary-container hover:brightness-110";

  const showMobileHeaderTimer =
    isRunning && location.pathname !== "/timer" && location.pathname !== "/log";
  const showHeaderTimer = isRunning && location.pathname !== "/timer";

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      <a href="#main-content" onClick={handleSkipToContent} className="skip-link">
        Skip to main content
      </a>

      {/* Single frosted surface layer per view (top header only). */}
      <header className="sticky top-0 z-40 kinetic-frosted-bar transform-gpu pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[64px] flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex md:justify-self-start items-center justify-center gap-2.5 shrink-0 min-h-[44px] min-w-[44px]"
            aria-label="KineticLog home"
          >
            <BrandMark size={28} />
            <span
              className={`type-subtitle font-semibold text-ink tracking-[-0.015em] ${
                showMobileHeaderTimer ? "hidden sm:inline" : ""
              }`}
            >
              KineticLog
            </span>
          </button>

          <nav
            className="hidden md:flex md:justify-self-center items-center gap-1"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = isNavActive(item.to);
              const showTimerBadge = item.to === "/timer" && isRunning;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => go(item.to)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative shrink-0 px-4 h-[40px] inline-flex items-center gap-1.5 rounded-full type-tab transition-colors whitespace-nowrap active:brightness-95 ${
                    isActive
                      ? "bg-secondary-container text-on-secondary-container font-semibold"
                      : "text-ink-inactive hover:text-ink hover:bg-track"
                  }`}
                >
                  <span>{item.label}</span>
                  {showTimerBadge && !isActive ? (
                    <span
                      className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="flex md:justify-self-end items-center gap-2 shrink-0">
            {showHeaderTimer ? (
              <button
                type="button"
                onClick={() => go("/timer")}
                className={`${
                  showMobileHeaderTimer ? "inline-flex" : "hidden md:inline-flex"
                } h-[44px] md:h-[40px] px-3.5 rounded-full bg-primary-container text-on-primary-container type-key tabular-nums items-center gap-1.5 active:brightness-95 transition-colors`}
                aria-label="Open active rest timer"
              >
                <Timer size={15} strokeWidth={1.9} aria-hidden="true" />
                {formatTimerSeconds(secondsLeft)}
              </button>
            ) : null}

            <button
              type="button"
              disabled={status === "connecting"}
              onClick={handleCloudPillClick}
              aria-label={cloudPillAria}
              title={
                status === "connected"
                  ? account?.emailAddress
                    ? `${account.emailAddress} · Open Drive settings`
                    : "Open Google Drive sync settings"
                  : cloudPillAria
              }
              className={`h-[44px] w-[44px] sm:w-auto px-0 sm:px-3.5 rounded-full type-tab inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap active:brightness-95 disabled:opacity-60 shrink-0 ${cloudPillClass}`}
            >
              {status === "connecting" || status === "syncing" ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : status === "expired" || status === "error" ? (
                <CloudOff size={15} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Cloud size={15} strokeWidth={1.8} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{cloudPillLabel}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="h-[44px] w-[44px] rounded-full bg-track text-ink-inactive hover:text-ink hover:bg-toggle active:brightness-95 inline-flex items-center justify-center transition-colors shrink-0"
            >
              {theme === "dark" ? (
                <Sun size={18} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Moon size={18} strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {updater.supported &&
      !updater.dismissed &&
      (updater.status === "available" ||
        updater.status === "downloading" ||
        updater.status === "extracting" ||
        updater.status === "ready") ? (
        <div
          role="status"
          className="bg-surface-low border-b border-hairline px-4 sm:px-8 py-2.5"
        >
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <Download size={15} className="text-accent-text shrink-0" aria-hidden="true" />
                <p className="type-tab text-ink truncate tabular-nums">
                  {updater.status === "ready"
                    ? `Update v${updater.stagedVersion ?? updater.remote?.version ?? ""} ready`
                    : updater.status === "extracting"
                    ? `Preparing v${updater.remote?.version ?? ""}…`
                    : updater.status === "downloading"
                    ? `Downloading v${updater.remote?.version ?? ""} · ${updater.progress}%`
                    : updater.updateKind === "apk"
                    ? `Update v${updater.remote?.version ?? ""} (APK)`
                    : `KineticLog v${updater.remote?.version ?? ""} available`}
                </p>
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
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {updater.status === "ready" ? (
                <button
                  type="button"
                  onClick={() => void updater.restartToApply()}
                  className="h-[44px] sm:h-[36px] px-4 rounded-full bg-primary text-on-primary type-tab hover:brightness-110 active:brightness-95 transition-colors whitespace-nowrap"
                >
                  Restart now
                </button>
              ) : updater.status === "available" ? (
                <button
                  type="button"
                  onClick={() => void updater.startDownload()}
                  className="h-[44px] sm:h-[36px] px-4 rounded-full bg-primary-container text-on-primary-container type-tab hover:brightness-110 active:brightness-95 transition-colors whitespace-nowrap"
                >
                  {updater.updateKind === "apk" ? "Download APK" : "Download"}
                </button>
              ) : null}
              {updater.status === "available" || updater.status === "ready" ? (
                <button
                  type="button"
                  onClick={updater.dismissBanner}
                  aria-label="Dismiss update notice"
                  className="h-[44px] w-[44px] sm:h-[36px] sm:w-[36px] rounded-full text-ink-muted hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <main id="main-content" tabIndex={-1} className="flex-1 w-full focus-visible:outline-none">
        {children}
      </main>

      {/* Solid Material 3 Navigation Bar keeps backdrop blur capped at 1 element. */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 kinetic-solid-bar transform-gpu select-none pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[76px] px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = isNavActive(item.to);
            const showTimerDot = item.to === "/timer" && isRunning;
            const showDriveConnected = item.to === "/settings" && status === "connected";
            const showDriveAlert =
              item.to === "/settings" && (status === "expired" || status === "error");

            return (
              <button
                key={item.to}
                type="button"
                onClick={() => go(item.to)}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] ${
                  isActive ? "text-ink" : "text-ink-inactive"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center h-[32px] w-[64px] rounded-full ${
                    isActive ? "bg-secondary-container text-on-secondary-container" : ""
                  }`}
                >
                  <Icon size={20} strokeWidth={isActive ? 2.2 : 1.7} aria-hidden="true" />
                  {showTimerDot && !isActive ? (
                    <span
                      className="absolute top-1 right-3.5 h-2 w-2 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                  {showDriveConnected && !isActive ? (
                    <span
                      className="absolute top-1 right-3.5 h-2 w-2 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                  {showDriveAlert && !isActive ? (
                    <span
                      className="absolute top-1 right-3.5 h-2 w-2 rounded-full bg-danger"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <span
                  className={`text-[12px] leading-none ${
                    isActive ? "font-semibold" : "font-medium"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
