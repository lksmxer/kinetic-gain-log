import React from "react";
import { NavLink } from "react-router-dom";
import {
  CalendarDays,
  Cloud,
  CloudOff,
  Database,
  Dumbbell,
  Loader2,
  Moon,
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
  { to: "/data", label: "Data", icon: Database },
] as const;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, setTheme } = useTheme();
  const { isRunning, secondsLeft } = useRestTimer();
  const { status } = useDriveSync();

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      {/* Top Header: clean wordmark + theme on mobile; full pill nav on md+ */}
      <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md border-b border-hairline-bar pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-[56px] md:h-[62px] flex items-center justify-between gap-3">
          <NavLink
            to="/"
            className="inline-flex items-center gap-2.5 shrink-0 min-h-[40px]"
            aria-label="KineticLog home"
          >
            <BrandMark size={19} />
            <span className="type-subtitle font-medium text-ink tracking-[0.06em] uppercase">
              Kinetic
            </span>
          </NavLink>

          {/* Desktop Navigation Pills */}
          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map((item) => {
              const showTimerBadge = item.to === "/timer" && isRunning;
              const showDriveIndicator = item.to === "/data";
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `shrink-0 px-4 h-[38px] inline-flex items-center gap-1.5 rounded-full type-tab transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-primary text-on-primary"
                        : "text-ink-inactive hover:text-ink hover:bg-track"
                    }`
                  }
                >
                  <span>{item.label}</span>
                  {showTimerBadge ? (
                    <span className="type-key tabular-nums opacity-90">
                      {formatTimerSeconds(secondsLeft)}
                    </span>
                  ) : null}
                  {showDriveIndicator && status === "syncing" ? (
                    <Loader2 size={13} className="animate-spin opacity-80" aria-hidden="true" />
                  ) : null}
                  {showDriveIndicator && status === "connected" ? (
                    <Cloud size={13} aria-label="Google Drive connected" />
                  ) : null}
                  {showDriveIndicator && (status === "expired" || status === "error") ? (
                    <CloudOff size={13} className="text-danger" aria-label="Google Drive attention needed" />
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls: running timer chip on mobile + theme toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {isRunning ? (
              <NavLink
                to="/timer"
                className="md:hidden h-[36px] px-3 rounded-full bg-primary text-on-primary type-key tabular-nums inline-flex items-center gap-1.5"
                aria-label="Open active rest timer"
              >
                <Timer size={13} strokeWidth={1.8} aria-hidden="true" />
                {formatTimerSeconds(secondsLeft)}
              </NavLink>
            ) : null}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-[44px] w-[44px] md:h-[40px] md:w-[40px] rounded-full border border-hairline bg-track text-ink-inactive hover:text-ink hover:border-ink inline-flex items-center justify-center transition-colors shrink-0"
            >
              {theme === "dark" ? (
                <Sun size={17} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Moon size={17} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">{children}</main>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-canvas/95 backdrop-blur-md border-t border-hairline-bar pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[62px] px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const showTimerDot = item.to === "/timer" && isRunning;
            const showDriveConnected = item.to === "/data" && status === "connected";
            const showDriveAlert = item.to === "/data" && (status === "expired" || status === "error");

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 rounded-md my-1 transition-colors min-h-[48px] ${
                    isActive
                      ? "text-primary"
                      : "text-ink-inactive active:text-ink"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`relative flex items-center justify-center h-[28px] w-[46px] rounded-full transition-colors ${
                        isActive ? "bg-primary text-on-primary" : ""
                      }`}
                    >
                      <Icon size={18} strokeWidth={isActive ? 2 : 1.6} aria-hidden="true" />
                      {showTimerDot && !isActive ? (
                        <span
                          className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                      {showDriveConnected && !isActive ? (
                        <span
                          className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                      {showDriveAlert && !isActive ? (
                        <span
                          className="absolute top-0.5 right-2 h-2 w-2 rounded-full bg-danger"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <span className="text-[11px] font-medium leading-none tracking-[0.01em]">
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
