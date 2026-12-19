import React from "react";
import { NavLink } from "react-router-dom";
import { ArrowUpRight, Moon, Sun, Cloud, CloudOff, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { useTheme } from "@/hooks/use-theme";
import { formatTimerSeconds, useRestTimer } from "@/hooks/use-rest-timer";
import { useDriveSync } from "@/hooks/use-drive-sync";

const NAV_ITEMS = [
  { to: "/", label: "Log", end: true },
  { to: "/history", label: "History", end: false },
  { to: "/timer", label: "Timer", end: false },
  { to: "/progress", label: "Progress", end: false },
  { to: "/data", label: "Data", end: false },
] as const;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, setTheme } = useTheme();
  const { isRunning, secondsLeft } = useRestTimer();
  const { status } = useDriveSync();

  const zoneUrl = `${import.meta.env.BASE_URL}zone-os.html`;

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink flex flex-col">
      <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-md border-b border-hairline-bar">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-8 h-[60px] flex items-center justify-between gap-2 sm:gap-3">
          <NavLink
            to="/"
            className="inline-flex items-center gap-2.5 shrink-0"
            aria-label="KineticLog home"
          >
            <BrandMark size={18} />
            <span className="type-subtitle font-medium text-ink tracking-[0.06em] uppercase hidden sm:inline">
              Kinetic
            </span>
          </NavLink>

          <nav
            className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar min-w-0"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map((item) => {
              const showTimerBadge = item.to === "/timer" && isRunning;
              const showDriveIndicator = item.to === "/data";
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `shrink-0 px-2.5 sm:px-3.5 h-[32px] sm:h-[34px] inline-flex items-center gap-1 sm:gap-1.5 rounded-full text-[13px] sm:text-[14px] font-medium leading-none tracking-[-0.005em] transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-primary text-on-primary"
                        : "text-ink-inactive hover:text-ink hover:bg-track"
                    }`
                  }
                >
                  <span>{item.label}</span>
                  {showTimerBadge ? (
                    <>
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-current sm:hidden"
                        aria-hidden="true"
                      />
                      <span className="hidden sm:inline type-key tabular-nums opacity-90">
                        {formatTimerSeconds(secondsLeft)}
                      </span>
                    </>
                  ) : null}
                  {showDriveIndicator && status === "syncing" ? (
                    <Loader2 size={12} className="animate-spin opacity-80" aria-hidden="true" />
                  ) : null}
                  {showDriveIndicator && status === "connected" ? (
                    <Cloud size={12} aria-label="Google Drive connected" />
                  ) : null}
                  {showDriveIndicator && (status === "expired" || status === "error") ? (
                    <CloudOff size={12} className="text-danger" aria-label="Google Drive attention needed" />
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={zoneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 h-[34px] px-3 rounded-full border border-hairline bg-track text-ink-inactive hover:text-ink hover:border-ink type-key uppercase tracking-[0.08em] transition-colors whitespace-nowrap"
            >
              <span>ZONE_OS</span>
              <ArrowUpRight size={13} strokeWidth={1.6} aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-[34px] w-[34px] rounded-full border border-hairline bg-track text-ink-inactive hover:text-ink hover:border-ink inline-flex items-center justify-center transition-colors shrink-0"
            >
              {theme === "dark" ? (
                <Sun size={15} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Moon size={15} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">{children}</main>
    </div>
  );
};
