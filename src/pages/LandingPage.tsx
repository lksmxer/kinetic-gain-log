import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import {
  ChevronDown,
  Download,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SettingsSheet } from "@/components/SettingsSheet";
import { useTheme } from "@/hooks/use-theme";
import { useWorkoutStore } from "@/lib/store";

const FAQ_ITEMS = [
  {
    q: "How does KineticLog pick my weight for the next workout?",
    a: "It picks between Linear, Double Progression, and Top-Set RIR per lift based on your logged sets, lift category, and recent trend. It automatically excludes explicit warm-ups and light feeder sets, applies smart plate steps per movement pattern, holds weight after one off-target day before deloading on two, and eases load gently after 14+ days away.",
  },
  {
    q: "Where are my workouts and target rules stored?",
    a: "Everything saves locally in this device's localStorage (kinetic-gain-log-v2). There is no KineticLog backend, no required account, and no analytics. Full JSON backups include your workouts, deletion records, training defaults, accent preferences, and per-exercise target rules.",
  },
  {
    q: "How does optional Google Drive sync work on web and Android?",
    a: "Sign in with Google from the top bar, Quick Settings, or Settings > Cloud Sync using least-privilege drive.file access. KineticLog stores KineticLog/kinetic-log-vault.json in your Drive and merges workouts, tombstones, and target rules using last-write-wins timestamps. On mobile browsers and the Android APK, sign-in opens Google directly and returns through auth-callback.html (and the com.lksmxer.kineticlog://oauth deep link on APK). Short-lived access tokens (about 1 hour) are cached locally so mobile reloads keep your session.",
  },
  {
    q: "What can I change in Settings?",
    a: "Pick Dark, Light, or System mode plus four Material You palettes (Purple, Pixel Blue, Sage Green, Terracotta), choose RIR or RPE for the single effort slider per set, toggle smart lift-type presets, set progression fallbacks, adjust rest timer defaults (15 to 300s), and manage JSON/CSV backups or Drive sync.",
  },
  {
    q: "How do Android APK releases and Play Protect work?",
    a: "Every version bump builds a Capacitor Android APK automatically in GitHub Actions with R8 resource shrinking, cleartext traffic disabled, minimal INTERNET permission, and SLSA build provenance. Installed APKs open directly into the workout logger. Sideloaded APKs outside Google Play may still trigger a Play Protect warning unless signed with a persistent release key or distributed through Google Play.",
  },
] as const;

const SESSION_PREVIEWS = [
  {
    id: "push",
    name: "Push A: Strength",
    date: "Today",
    meta: "3 exercises · 8 working sets",
    volume: "2,885 kg",
    mainLift: "Bench Press",
    modelLabel: "Auto · Double Progression",
    topSet: "87.5 kg x 5",
    effort: "RIR 1 · RPE 9",
    e1rm: "e1RM 98.4 kg",
    nextTarget: "87.5 kg x 6 reps (Hold and add reps)",
    nextReason: "Working sets hit 5 reps at avg RIR 1.5. Aim for 6 reps before adding 2.5 kg.",
    warmups: [
      { label: "40%", val: "35 kg", reps: "10 reps" },
      { label: "60%", val: "55 kg", reps: "8 reps" },
      { label: "80%", val: "70 kg", reps: "5 reps" },
      { label: "90%", val: "80 kg", reps: "3 reps" },
    ],
    lifts: [
      "Bench Press: 85x5, 85x5, 87.5x5",
      "Overhead Press: 52.5x6, 52.5x6, 50x7",
      "Incline DB Press: 32.5x10, 32.5x9",
    ],
  },
  {
    id: "pull",
    name: "Pull A: Back & Hinge",
    date: "Yesterday",
    meta: "2 exercises · 6 working sets",
    volume: "2,332.5 kg",
    mainLift: "Barbell Row",
    modelLabel: "Auto · Linear",
    topSet: "82.5 kg x 8",
    effort: "RIR 1.5 · RPE 8.5",
    e1rm: "e1RM 102.4 kg",
    nextTarget: "85 kg x 5 reps (+2.5 kg Increase)",
    nextReason: "All working sets hit 8 reps with comfortable RIR. Add 2.5 kg next session.",
    warmups: [
      { label: "40%", val: "35 kg", reps: "10 reps" },
      { label: "60%", val: "50 kg", reps: "8 reps" },
      { label: "80%", val: "65 kg", reps: "5 reps" },
      { label: "90%", val: "75 kg", reps: "3 reps" },
    ],
    lifts: [
      "Weighted Pull-Up: 20x6, 20x6, 22.5x5",
      "Barbell Row: 82.5x8, 82.5x8, 82.5x8",
    ],
  },
  {
    id: "legs",
    name: "Legs A: Squat Focus",
    date: "2 days ago",
    meta: "2 exercises · 5 working sets",
    volume: "3,562.5 kg",
    mainLift: "Back Squat",
    modelLabel: "Auto · Top-Set RIR",
    topSet: "127.5 kg x 5",
    effort: "RIR 1 · RPE 9",
    e1rm: "e1RM 143.4 kg",
    nextTarget: "127.5 kg x 6 reps (Hold and add reps)",
    nextReason: "Heavy low-rep compound with RIR logged. Hold 127.5 kg at target RIR 2.",
    warmups: [
      { label: "40%", val: "50 kg", reps: "10 reps" },
      { label: "60%", val: "75 kg", reps: "8 reps" },
      { label: "80%", val: "100 kg", reps: "5 reps" },
      { label: "90%", val: "115 kg", reps: "3 reps" },
    ],
    lifts: [
      "Back Squat: 120x5, 125x5, 127.5x5",
      "Romanian Deadlift: 105x8, 107.5x8",
    ],
  },
] as const;

const RELEASES_URL = "https://github.com/lksmxer/kinetic-gain-log/releases";
const REPO_URL = "https://github.com/lksmxer/kinetic-gain-log";

export default function LandingPage() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { loadDemoData, workouts } = useWorkoutStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string>("push");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Installed PWA / Capacitor Android APK launches directly into the workout logger
  useEffect(() => {
    const isNative = Capacitor.isNativePlatform();
    const isStandalone =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(display-mode: standalone)").matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);

    if (isNative || isStandalone) {
      navigate("/log", { replace: true });
    }
  }, [navigate]);

  const activePreview =
    SESSION_PREVIEWS.find((s) => s.id === activeSessionId) ?? SESSION_PREVIEWS[0];

  const handleLoadSampleSessions = () => {
    if (workouts.length === 0) {
      loadDemoData();
    }
    navigate("/progress");
  };

  const scrollToSection = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink overflow-x-hidden">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const el = document.getElementById("main-content");
          el?.focus();
          el?.scrollIntoView();
        }}
        className="skip-link"
      >
        Skip to main content
      </a>

      {/* Landing Header (single blurred layer per view, R-10) */}
      <header className="sticky top-0 z-40 h-[68px] kinetic-frosted-bar">
        <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-10 lg:px-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-2.5 shrink-0 min-h-[44px]"
            aria-label="KineticLog home"
          >
            <BrandMark size={28} />
            <span className="type-subtitle font-semibold tracking-[-0.015em] text-ink">
              KineticLog
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Landing sections">
            {[
              { id: "preview", label: "Overview" },
              { id: "features", label: "Progression" },
              { id: "faq", label: "Questions" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="h-[44px] px-4 rounded-full type-tab text-ink-inactive hover:text-ink hover:bg-track active:brightness-95 transition-colors"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="h-[44px] w-[44px] rounded-full bg-track text-ink-inactive hover:text-ink hover:bg-toggle active:brightness-95 inline-flex items-center justify-center transition-colors"
            >
              {theme === "dark" ? (
                <Sun size={18} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Moon size={18} strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open website settings"
              className="hidden sm:inline-flex items-center gap-1.5 h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 active:brightness-95 transition whitespace-nowrap"
            >
              <Settings size={15} strokeWidth={1.8} aria-hidden="true" />
              Settings
            </button>

            <button
              type="button"
              onClick={() => navigate("/log")}
              className="hidden sm:inline-flex items-center justify-center h-[44px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition whitespace-nowrap"
            >
              Open workout log
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              className="md:hidden h-[44px] px-3.5 rounded-full border border-key-border bg-track text-ink type-tab inline-flex items-center gap-1.5 active:brightness-95"
            >
              {menuOpen ? (
                <X size={17} aria-hidden="true" />
              ) : (
                <Menu size={17} aria-hidden="true" />
              )}
              <span>{menuOpen ? "Close" : "Menu"}</span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen ? (
          <div className="md:hidden border-b border-hairline bg-canvas px-5 py-4 space-y-2 shadow-stuck">
            {[
              { id: "preview", label: "Overview" },
              { id: "features", label: "Progression" },
              { id: "faq", label: "Questions" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full h-[44px] px-4 rounded-full text-left type-body text-ink-soft hover:bg-track active:brightness-95"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full h-[44px] rounded-full bg-secondary-container text-on-secondary-container type-button-link inline-flex items-center justify-center gap-2"
              >
                <Settings size={15} aria-hidden="true" />
                Website settings &amp; theme
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate("/log");
                }}
                className="w-full h-[46px] rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center"
              >
                Open workout log
              </button>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-[46px] rounded-full border border-key-border bg-track text-ink type-button-link inline-flex items-center justify-center gap-2"
              >
                <Download size={15} aria-hidden="true" />
                Android APK releases
              </a>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Centered Editorial Hero (no eyebrow pill above H1, R-09) */}
        <section className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 pt-10 sm:pt-16 lg:pt-20 pb-14 sm:pb-20">
          <div className="max-w-[780px] mx-auto text-center">
            <h1 className="type-display text-ink">
              Strength log that tracks your sets and next-session weights.
            </h1>
            <p className="type-lead text-ink-muted mt-5 max-w-[640px] mx-auto">
              Record loads, reps, RIR/RPE, and warm-up ramps locally in your browser or Android APK. KineticLog calculates your next target weight from saved history, with optional Google Drive sync.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 mt-8">
              <button
                type="button"
                onClick={() => navigate("/log")}
                className="h-[48px] px-7 rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center hover:brightness-110 active:brightness-95 transition"
              >
                Open workout log
              </button>
              <button
                type="button"
                onClick={handleLoadSampleSessions}
                className="h-[48px] px-7 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-button inline-flex items-center justify-center transition"
              >
                Load sample sessions
              </button>
            </div>
          </div>

          {/* Tonal Interactive Session Preview Frame */}
          <div className="mt-10 sm:mt-14 rounded-[28px] p-3 sm:p-6 lg:p-8 bg-primary-container">
            <div className="rounded-[22px] overflow-hidden bg-canvas text-ink">
              <div className="min-h-[50px] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-surface-low">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandMark size={20} />
                  <span className="type-key text-ink truncate">
                    Sample block · {activePreview.name}
                  </span>
                </div>
                <span className="inline-flex items-center h-[26px] px-2.5 rounded-[10px] bg-secondary-container text-on-secondary-container type-key shrink-0">
                  {activePreview.modelLabel}
                </span>
              </div>

              <div
                className="flex md:hidden items-center gap-1.5 overflow-x-auto no-scrollbar p-3 bg-surface-low"
                aria-label="Preview sessions"
              >
                {SESSION_PREVIEWS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSessionId(s.id)}
                    aria-pressed={s.id === activePreview.id}
                    className={`shrink-0 h-[44px] px-4 rounded-full type-tab whitespace-nowrap transition-colors ${
                      s.id === activePreview.id
                        ? "bg-primary text-on-primary font-semibold"
                        : "bg-track text-ink-soft"
                    }`}
                  >
                    {s.name.split(":")[0]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[240px_1fr]">
                <div className="hidden md:flex flex-col p-3 gap-1.5 bg-surface-low">
                  {SESSION_PREVIEWS.map((s) => {
                    const selected = s.id === activePreview.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveSessionId(s.id)}
                        aria-pressed={selected}
                        className={`text-left rounded-[16px] px-3.5 py-3 min-h-[56px] transition-colors ${
                          selected
                            ? "bg-secondary-container text-on-secondary-container"
                            : "hover:bg-track text-ink"
                        }`}
                      >
                        <p className="text-[13.5px] font-semibold truncate">{s.name}</p>
                        <p
                          className={`text-[12px] mt-0.5 tabular-nums ${
                            selected ? "text-on-secondary-container opacity-85" : "text-ink-muted"
                          }`}
                        >
                          {s.date} · {s.volume}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="p-5 sm:p-7 space-y-5 bg-canvas">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="type-mono text-ink-eyebrow">
                        {activePreview.mainLift} · Top working set
                      </p>
                      <h2 className="type-heading-md text-ink mt-1 tabular-nums">
                        {activePreview.topSet}
                      </h2>
                    </div>
                    <span className="inline-flex items-center h-[28px] px-3 rounded-[10px] bg-primary-container text-on-primary-container type-key font-medium tabular-nums">
                      {activePreview.effort}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {activePreview.warmups.map((w) => (
                      <div
                        key={w.label}
                        className="rounded-[16px] bg-track px-3.5 py-3"
                      >
                        <p className="type-key text-ink-eyebrow">{w.label}</p>
                        <p className="type-subtitle text-ink tabular-nums mt-0.5">
                          {w.val}
                        </p>
                        <p className="type-key text-ink-subtle tabular-nums">{w.reps}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-[18px] bg-surface-low px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="type-mono text-ink-eyebrow">Next workout target</p>
                      <p className="type-body-sm font-semibold text-ink tabular-nums">
                        {activePreview.nextTarget}
                      </p>
                      <p className="type-key text-ink-muted">{activePreview.nextReason}</p>
                    </div>
                    <span className="type-key text-ink-subtle tabular-nums shrink-0">
                      Vol {activePreview.volume}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="preview"
          className="max-w-[1200px] mx-auto px-5 sm:px-10 lg:px-14 py-12 sm:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-5">
              <p className="type-mono text-accent-text mb-2">History and analytics</p>
              <h2 className="type-heading-lg text-ink">
                Every session in one searchable list.
              </h2>
            </div>
            <div className="lg:col-span-6 lg:col-start-7">
              <p className="type-body-lg text-ink-muted">
                Reopen past training blocks, repeat your last session in one tap, and inspect estimated 1RM curves and tonnage from the built-in 6-session sample or your own logs.
              </p>
            </div>
          </div>

          <div className="mt-10 rounded-[28px] bg-track overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="divide-y divide-hairline">
              {SESSION_PREVIEWS.map((s) => {
                const selected = s.id === activePreview.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSessionId(s.id)}
                    aria-pressed={selected}
                    className={`w-full text-left px-6 py-5 min-h-[72px] flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? "bg-primary-container text-on-primary-container"
                        : "hover:bg-toggle text-ink"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="type-subtitle truncate">{s.name}</p>
                      <p
                        className={`type-key mt-0.5 tabular-nums ${
                          selected ? "text-on-primary-container opacity-85" : "text-ink-muted"
                        }`}
                      >
                        {s.meta}
                      </p>
                    </div>
                    <span
                      className={`type-key tabular-nums shrink-0 ${
                        selected ? "text-on-primary-container" : "text-ink-inactive"
                      }`}
                    >
                      {s.volume}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-6 sm:p-8 bg-surface-low flex flex-col justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="type-mono text-ink-eyebrow">
                    Sample 6-session block · {activePreview.date}
                  </p>
                  <span className="inline-flex items-center h-[26px] px-3 rounded-[10px] bg-secondary-container text-on-secondary-container type-key font-medium tabular-nums">
                    {activePreview.volume}
                  </span>
                </div>
                <h3 className="type-heading-md text-ink mt-2">{activePreview.name}</h3>
                <p className="type-body-sm text-accent-text mt-2 tabular-nums">
                  {activePreview.topSet} · {activePreview.e1rm}
                </p>

                <ul className="mt-5 space-y-2">
                  {activePreview.lifts.map((lift) => (
                    <li
                      key={lift}
                      className="type-body-sm text-ink-soft pl-4 relative before:content-[''] before:w-1.5 before:h-1.5 before:rounded-full before:bg-primary before:absolute before:left-0 before:top-[8px]"
                    >
                      {lift}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-hairline">
                <div>
                  <p className="type-key text-ink-muted">Sample peak e1RM</p>
                  <p className="type-title text-ink tabular-nums mt-0.5">143.4 kg</p>
                </div>
                <div>
                  <p className="type-key text-ink-muted">Sample block vol</p>
                  <p className="type-title text-ink tabular-nums mt-0.5">16,313 kg</p>
                </div>
                <div>
                  <p className="type-key text-ink-muted">Sample streak</p>
                  <p className="type-title text-accent-text tabular-nums mt-0.5">3 days</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="max-w-[1200px] mx-auto px-5 sm:px-10 lg:px-14 py-12 sm:py-20"
        >
          <div className="m3-card p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="type-mono text-accent-text">Next-workout weight progression</p>
              <h2 className="type-heading-lg text-ink">
                Know what weight goes on the bar before you walk in.
              </h2>
              <p className="type-body text-ink-muted max-w-[580px]">
                KineticLog chooses Linear, Double Progression, or Top-Set RIR automatically for each lift, ignores warm-ups and light feeders, buffers one rough session before deloading, and adjusts gently after two or more weeks away.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/progress")}
                  className="h-[46px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center hover:brightness-110 active:brightness-95 transition"
                >
                  Inspect Next Targets
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/settings")}
                  className="h-[46px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-tab inline-flex items-center hover:brightness-110 active:brightness-95 transition"
                >
                  Configure defaults
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-[22px] bg-surface-low p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="type-title text-ink">Barbell Row</span>
                <span className="inline-flex items-center h-[26px] px-2.5 rounded-[10px] text-positive bg-track type-key tabular-nums">
                  +2.5 kg Increase
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center h-[24px] px-2.5 rounded-[8px] bg-secondary-container text-on-secondary-container type-key">
                  Auto · Linear
                </span>
                <span className="type-key text-ink-subtle tabular-nums">
                  3 working sets · 2 warm-ups excluded
                </span>
              </div>
              <p className="type-key text-ink-muted tabular-nums">
                Last session: 82.5x8, 82.5x8, 82.5x8 · avg RIR 1.5
              </p>
              <div className="pt-3 border-t border-hairline flex items-baseline justify-between gap-3">
                <span className="type-body-sm text-ink-soft">Recommended next load</span>
                <span className="type-heading-md text-accent-text tabular-nums">85 kg x 5</span>
              </div>
              <p className="type-body-sm text-ink-muted">
                All working sets hit target reps with comfortable RIR. Add 2.5 kg next session.
              </p>
            </div>
          </div>

          <div className="mt-10 pt-10 border-t border-hairline grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            <div className="space-y-2">
              <h3 className="type-title text-ink">Fast one-thumb logging</h3>
              <p className="type-body-sm text-ink-muted">
                Single RIR or RPE slider per set, inline plus/minus plate steppers, explicit warm-up toggles, searchable exercise picker, and an inline rest timer bar while you lift.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="type-title text-ink">Strength and volume charts</h3>
              <p className="type-body-sm text-ink-muted">
                Plot Brzycki estimated 1RM and top weight by session, compare working tonnage across lifts, and expand load tables from 95% down to 70%.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="type-title text-ink">Optional Google Drive sync</h3>
              <p className="type-body-sm text-ink-muted">
                Works offline with zero account. When connected in{" "}
                <button
                  type="button"
                  onClick={() => navigate("/settings")}
                  className="text-accent-text underline"
                >
                  Settings
                </button>, KineticLog merges workouts and target rules in drive.file scope and caches the ~1-hour token locally so mobile reloads stay connected.
              </p>
            </div>
          </div>
        </section>

        <section
          id="faq"
          className="max-w-[1200px] mx-auto px-5 sm:px-10 lg:px-14 py-12 sm:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <p className="type-mono text-accent-text mb-2">Questions</p>
              <h2 className="type-heading-lg text-ink">Before your first set.</h2>
            </div>

            <div className="lg:col-span-8 divide-y divide-hairline border-t border-b border-hairline">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full min-h-[56px] py-5 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="type-title text-ink">{item.q}</span>
                      <ChevronDown
                        size={18}
                        className={`text-accent-text shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen ? (
                      <p className="type-body-sm text-ink-muted pb-5 max-w-[660px]">
                        {item.a}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="max-w-[1200px] mx-auto px-5 sm:px-10 lg:px-14 pb-14 sm:pb-20">
          <div className="rounded-[28px] bg-primary-container text-on-primary-container p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-[540px]">
              <p className="type-mono opacity-85 mb-2">Web · PWA · Android APK</p>
              <h2 className="type-heading-lg">
                Open the log without creating an account.
              </h2>
              <p className="type-body opacity-90 mt-3">
                Run it in your browser or install the latest Android APK release from GitHub. Export JSON backups or connect Google Drive whenever you want sync.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate("/log")}
                className="h-[48px] px-7 rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center hover:brightness-110 active:brightness-95 transition whitespace-nowrap"
              >
                Open workout log
              </button>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[48px] px-6 rounded-full bg-surface-low text-ink type-button inline-flex items-center justify-center gap-2 hover:bg-toggle active:brightness-95 transition whitespace-nowrap"
              >
                <Download size={16} aria-hidden="true" />
                Android APK
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 type-body-sm text-ink-muted">
          <div className="inline-flex items-center gap-2.5">
            <BrandMark size={20} />
            <span className="text-ink font-medium">KineticLog</span>
            <span>· Dual-licensed MIT OR Apache-2.0</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => navigate("/log")}
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors"
            >
              App
            </button>
            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors"
            >
              Settings
            </button>
            <a
              href="./privacy.html"
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors"
            >
              Privacy
            </a>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors"
            >
              Releases
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
