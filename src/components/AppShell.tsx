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
  const { status } = useDriveSync();

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Top Header: clean inline pill nav, custom K icon, and single blurred chrome layer */}
      <header className="sticky top-0 z-40 kinetic-frosted-bar border-b border-hairline-bar pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-[60px] md:h-[64px] flex items-center justify-between gap-3">
          <NavLink
            to="/"
            className="inline-flex items-center gap-2.5 shrink-0 min-h-[44px]"
            aria-label="KineticLog home"
          >
            <BrandMark size={26} />
            <span className="type-subtitle font-semibold text-ink tracking-[0.04em] uppercase">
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
              const showDriveIndicator = item.to === "/settings";
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `shrink-0 px-4 h-[40px] inline-flex items-center gap-1.5 rounded-full type-tab transition-colors whitespace-nowrap active:brightness-95 ${
                      isActive
                        ? "bg-primary-container text-on-primary-container font-semibold"
                        : "text-ink-inactive hover:text-ink hover:bg-track"
                    }`
                  }
                >
                  <span>{item.label}</span>
                  {showTimerBadge ? (
                    <span className="type-key tabular-nums opacity-95">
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

          {/* Right Controls: running timer chip on mobile + circular theme toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {isRunning ? (
              <NavLink
                to="/timer"
                className="md:hidden h-[44px] px-3.5 rounded-full bg-primary text-on-primary type-key tabular-nums inline-flex items-center gap-1.5 active:brightness-95"
                aria-label="Open active rest timer"
              >
                <Timer size={14} strokeWidth={1.9} aria-hidden="true" />
                {formatTimerSeconds(secondsLeft)}
              </NavLink>
            ) : null}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="h-[44px] w-[44px] rounded-full border border-hairline bg-track text-ink-inactive hover:text-ink hover:bg-toggle active:brightness-95 inline-flex items-center justify-center transition-colors shrink-0"
            >
              {theme === "dark" ? (
                <Sun size={17} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Moon size={17} strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 w-full focus:outline-none">
        {children}
      </main>

      {/* Mobile Fixed 5-Tab Material 3 Navigation Bar (solid surface to keep blur cap at 1 element) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 kinetic-solid-bar border-t border-hairline-bar pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[68px] px-1">
          {NAV_ITEMS.map((item) => {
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
                  `relative flex flex-col items-center justify-center gap-1 rounded-full my-1 transition-colors min-h-[48px] ${
                    isActive
                      ? "text-accent-text"
                      : "text-ink-inactive active:text-ink"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`relative flex items-center justify-center h-[32px] w-[56px] rounded-full transition-colors ${
                        isActive ? "bg-primary-container text-on-primary-container" : ""
                      }`}
                    >
                      <Icon size={19} strokeWidth={isActive ? 2.1 : 1.7} aria-hidden="true" />
                      {showTimerDot && !isActive ? (
                        <span
                          className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                      {showDriveConnected && !isActive ? (
                        <span
                          className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                      {showDriveAlert && !isActive ? (
                        <span
                          className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-danger"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <span
                      className={`text-[11px] leading-none tracking-[0.01em] ${
                        isActive ? "font-semibold" : "font-medium"
                      }`}
                    >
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
