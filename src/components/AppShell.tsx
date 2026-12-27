import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Cloud,
  CloudOff,
  Dumbbell,
  Loader2,
  Moon,
  Settings,
  Sun,
  Timer,
  TrendingUp,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { useTheme } from "@/hooks/use-theme";
import { formatTimerSeconds, useRestTimer } from "@/hooks/use-rest-timer";
import { useDriveSync } from "@/hooks/use-drive-sync";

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
  const location = useLocation();
  const navigate = useNavigate();

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const isNavActive = (to: string) =>
    location.pathname === to || (to === "/settings" && location.pathname === "/data");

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
      ? "Google Drive synced"
      : status === "expired" || status === "error"
      ? "Reconnect Google Drive"
      : hasClientId
      ? "Sign in with Google to sync Drive"
      : "Open Google Drive sync settings";

  const cloudPillClass =
    status === "connected" || status === "syncing"
      ? "bg-secondary-container text-on-secondary-container hover:brightness-110"
      : status === "expired" || status === "error"
      ? "bg-track border border-danger text-danger hover:brightness-110"
      : "bg-primary-container text-on-primary-container hover:brightness-110";

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      <a href="#main-content" onClick={handleSkipToContent} className="skip-link">
        Skip to main content
      </a>

      {/* Single frosted surface layer per view (top header only). */}
      <header className="sticky top-0 z-40 kinetic-frosted-bar pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[64px] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center justify-center gap-2.5 shrink-0 min-h-[44px] min-w-[44px]"
            aria-label="KineticLog home"
          >
            <BrandMark size={28} />
            <span
              className={`type-subtitle font-semibold text-ink tracking-[-0.015em] ${
                isRunning ? "hidden sm:inline" : ""
              }`}
            >
              KineticLog
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = isNavActive(item.to);
              const showTimerBadge = item.to === "/timer" && isRunning;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  aria-current={isActive ? "page" : undefined}
                  className={`shrink-0 px-4 h-[40px] inline-flex items-center gap-1.5 rounded-full type-tab transition-colors whitespace-nowrap active:brightness-95 ${
                    isActive
                      ? "bg-secondary-container text-on-secondary-container font-semibold"
                      : "text-ink-inactive hover:text-ink hover:bg-track"
                  }`}
                >
                  <span>{item.label}</span>
                  {showTimerBadge ? (
                    <span className="type-key tabular-nums">{formatTimerSeconds(secondsLeft)}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isRunning ? (
              <button
                type="button"
                onClick={() => navigate("/timer")}
                className="md:hidden h-[44px] px-3.5 rounded-full bg-primary-container text-on-primary-container type-key tabular-nums inline-flex items-center gap-1.5 active:brightness-95"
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
                  ? account?.emailAddress || "Google Drive connected"
                  : cloudPillAria
              }
              className={`h-[44px] w-[44px] sm:w-auto px-0 sm:px-3.5 rounded-full type-tab inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap active:brightness-95 disabled:opacity-60 shrink-0 ${cloudPillClass}`}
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

      <main id="main-content" tabIndex={-1} className="flex-1 w-full focus-visible:outline-none">
        {children}
      </main>

      {/* Solid Material 3 Navigation Bar keeps backdrop blur capped at 1 element. */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 kinetic-solid-bar pb-[env(safe-area-inset-bottom)]"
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
                onClick={() => navigate(item.to)}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  isActive ? "text-ink" : "text-ink-inactive active:text-ink"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center h-[32px] w-[64px] rounded-full transition-colors ${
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
