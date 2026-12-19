import React from "react";
import { NavLink } from "react-router-dom";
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

const DESKTOP_TABS = [
  { to: "/log", label: "Log", icon: Dumbbell },
  { to: "/history", label: "History", icon: CalendarDays },
  { to: "/timer", label: "Timer", icon: Timer },
  { to: "/progress", label: "Progress", icon: TrendingUp },
] as const;

const MOBILE_TABS = [
  ...DESKTOP_TABS,
  { to: "/settings", label: "Settings", icon: Settings },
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
      {/* Top Header: architectural workspace dock on md+, wordmark + quick controls on mobile */}
      <header className="sticky top-0 z-40 kinetic-frosted-bar border-b border-hairline-bar pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[60px] md:h-[66px] flex items-center justify-between gap-3">
          <NavLink
            to="/"
            className="inline-flex items-center gap-2.5 shrink-0 min-h-[40px]"
            aria-label="KineticLog home"
          >
            <BrandMark size={28} />
            <span className="font-display font-bold text-[17px] tracking-[-0.02em] text-ink">
              Kinetic<span className="text-accent-text">Log</span>
            </span>
          </NavLink>

          {/* Desktop Centered Segmented Workspace Dock */}
          <nav
            className="hidden md:flex items-center gap-1 rounded-xl border border-hairline bg-track p-1"
            aria-label="Main navigation"
          >
            {DESKTOP_TABS.map((item) => {
              const Icon = item.icon;
              const showTimerBadge = item.to === "/timer" && isRunning;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `shrink-0 px-3.5 h-[36px] inline-flex items-center gap-2 rounded-lg type-tab transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-primary text-on-primary shadow-sm"
                        : "text-ink-inactive hover:text-ink hover:bg-toggle"
                    }`
                  }
                >
                  <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                  <span>{item.label}</span>
                  {showTimerBadge ? (
                    <span className="type-key tabular-nums opacity-95">
                      {formatTimerSeconds(secondsLeft)}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Controls: mobile timer chip, quick theme toggle, dedicated Settings button */}
          <div className="flex items-center gap-2 shrink-0">
            {isRunning ? (
              <NavLink
                to="/timer"
                className="md:hidden h-[38px] px-3 rounded-xl bg-primary text-on-primary type-key tabular-nums inline-flex items-center gap-1.5"
                aria-label="Open active rest timer"
              >
                <Timer size={13} strokeWidth={2} aria-hidden="true" />
                {formatTimerSeconds(secondsLeft)}
              </NavLink>
            ) : null}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="h-[40px] w-[40px] rounded-xl border border-hairline bg-track text-ink-inactive hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors shrink-0"
            >
              {theme === "dark" ? (
                <Sun size={17} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Moon size={17} strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>

            <NavLink
              to="/settings"
              aria-label="Settings"
              className={({ isActive }) =>
                `hidden md:inline-flex items-center gap-2 h-[40px] px-3.5 rounded-xl border type-tab transition-colors shrink-0 ${
                  isActive
                    ? "bg-primary text-on-primary border-primary"
                    : "border-hairline bg-track text-ink-soft hover:text-ink hover:bg-toggle"
                }`
              }
            >
              <Settings size={16} strokeWidth={1.8} aria-hidden="true" />
              <span className="hidden lg:inline">Settings</span>
              {status === "syncing" ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : null}
              {status === "connected" ? (
                <Cloud size={13} aria-label="Google Drive connected" />
              ) : null}
              {status === "expired" || status === "error" ? (
                <CloudOff size={13} className="text-danger" aria-label="Google Drive attention needed" />
              ) : null}
            </NavLink>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full kinetic-canvas-aura">{children}</main>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 kinetic-frosted-bar border-t border-hairline-bar pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[64px] px-1.5">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const showTimerDot = item.to === "/timer" && isRunning;
            const showDriveConnected = item.to === "/settings" && status === "connected";
            const showDriveAlert =
              item.to === "/settings" && (status === "expired" || status === "error");

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-colors min-h-[48px] ${
                    isActive
                      ? "text-accent-text"
                      : "text-ink-inactive active:text-ink"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`relative flex items-center justify-center h-[30px] w-[46px] rounded-xl transition-colors ${
                        isActive ? "bg-primary text-on-primary" : ""
                      }`}
                    >
                      <Icon size={18} strokeWidth={isActive ? 2 : 1.7} aria-hidden="true" />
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
