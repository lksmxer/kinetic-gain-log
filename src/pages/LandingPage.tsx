import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cloud,
  Download,
  Dumbbell,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Timer,
  TrendingUp,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SettingsSheet } from "@/components/SettingsSheet";
import { useTheme } from "@/hooks/use-theme";
import { useWorkoutStore } from "@/lib/store";

const FAQ_ITEMS = [
  {
    q: "Where is my workout data stored?",
    a: "Everything lives locally on your device inside localStorage (kinetic-gain-log-v2). There is no KineticLog backend, no mandatory sign-in, and zero analytics or tracking.",
  },
  {
    q: "How does optional Google Drive sync work?",
    a: "Open Settings → Cloud Sync to optionally connect your own Google account with least-privilege drive.file access. KineticLog stores KineticLog/kinetic-log-vault.json in your Drive and merges edits with last-write-wins + 90-day deletion tombstones. OAuth tokens remain in memory only.",
  },
  {
    q: "What can I customize in the Settings menu?",
    a: "Switch between Dark (purple & black), Light (purple & white), or System theme, pick kg/lb, set default rest timer length, enable auto-start timer on set completion, toggle chime/haptics, choose 2.5 or 5 warm-up rounding steps, and manage backups or Drive sync.",
  },
  {
    q: "How is estimated 1RM calculated?",
    a: "Estimated 1RM uses the Brzycki formula: weight × (36 / (37 − min(reps, 36))). Warm-up ramps scale from your heaviest logged weight at 40%×10, 60%×8, 80%×5, and 90%×3 rounded to your configured step (5 or 2.5).",
  },
  {
    q: "How do Android APK releases and Play Protect work?",
    a: "Every version bump builds an R8-shrunk Capacitor Android APK automatically in GitHub Actions with SLSA build provenance, downloadable from GitHub Releases. Sideloaded APKs outside Google Play may show an informational Play Protect prompt unless signed with a persistent release key or distributed through Play.",
  },
] as const;

const SESSION_PREVIEWS = [
  {
    id: "push",
    label: "Push A",
    name: "Push A — Strength",
    date: "Today",
    volume: "2,885 kg",
    lift: "Bench Press",
    topSet: "87.5 × 5",
    e1rm: "98.4 kg",
    effort: "RIR 1 · RPE 9",
    sets: [
      { n: 1, load: "85 kg", reps: "5", rir: "2", done: true },
      { n: 2, load: "85 kg", reps: "5", rir: "1.5", done: true },
      { n: 3, load: "87.5 kg", reps: "5", rir: "1", done: true },
    ],
    warmup: [
      { pct: "40%", w: "35 kg", r: "10" },
      { pct: "60%", w: "52.5 kg", r: "8" },
      { pct: "80%", w: "70 kg", r: "5" },
      { pct: "90%", w: "80 kg", r: "3" },
    ],
  },
  {
    id: "pull",
    label: "Pull A",
    name: "Pull A — Back & Hinge",
    date: "Yesterday",
    volume: "2,332.5 kg",
    lift: "Weighted Pull-Up",
    topSet: "22.5 × 5",
    e1rm: "25.3 kg",
    effort: "RIR 1.5 · RPE 8.5",
    sets: [
      { n: 1, load: "20 kg", reps: "6", rir: "2", done: true },
      { n: 2, load: "20 kg", reps: "6", rir: "2", done: true },
      { n: 3, load: "22.5 kg", reps: "5", rir: "1.5", done: true },
    ],
    warmup: [
      { pct: "40%", w: "10 kg", r: "10" },
      { pct: "60%", w: "12.5 kg", r: "8" },
      { pct: "80%", w: "17.5 kg", r: "5" },
      { pct: "90%", w: "20 kg", r: "3" },
    ],
  },
  {
    id: "legs",
    label: "Legs A",
    name: "Legs A — Squat Focus",
    date: "2 days ago",
    volume: "3,562.5 kg",
    lift: "Back Squat",
    topSet: "127.5 × 5",
    e1rm: "143.4 kg",
    effort: "RIR 1 · RPE 9",
    sets: [
      { n: 1, load: "120 kg", reps: "5", rir: "2", done: true },
      { n: 2, load: "125 kg", reps: "5", rir: "1.5", done: true },
      { n: 3, load: "127.5 kg", reps: "5", rir: "1", done: true },
    ],
    warmup: [
      { pct: "40%", w: "50 kg", r: "10" },
      { pct: "60%", w: "77.5 kg", r: "8" },
      { pct: "80%", w: "102.5 kg", r: "5" },
      { pct: "90%", w: "115 kg", r: "3" },
    ],
  },
] as const;

const CAPABILITIES = [
  {
    icon: Dumbbell,
    title: "Precision set logger",
    body: "Decimal loads, smart set carry-over, linked inverse RIR ↔ RPE sliders, lift autocomplete, per-exercise notes, and customizable 4-step warm-up ramps.",
  },
  {
    icon: Timer,
    title: "Persistent rest timer",
    body: "Ticks across every tab with an optional auto-start on completed sets, Web Audio chime, vibration haptics, notifications, and screen wake lock.",
  },
  {
    icon: TrendingUp,
    title: "PR & volume analytics",
    body: "Brzycki estimated 1RM line curves per exercise, session or all-time tonnage bar charts, and expandable 95%–70% training load reference grids.",
  },
  {
    icon: SlidersHorizontal,
    title: "Dedicated Settings hub",
    body: "Customize purple-black dark, purple-white light, or system theme, units, default rest presets, rounding increment, alerts, and backups from one place.",
  },
  {
    icon: Cloud,
    title: "Optional Google Drive sync",
    body: "Zero account required. Connect your own Drive via least-privilege drive.file scope to merge workouts across phone and desktop — tokens stay in memory only.",
  },
  {
    icon: Smartphone,
    title: "Web, PWA & Android APK",
    body: "Install as a standalone PWA or grab the automated R8-shrunk Capacitor Android APK with SLSA provenance attestations on every version release.",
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

  const handleExploreDemo = () => {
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
      {/* Header */}
      <header className="sticky top-0 z-40 h-[70px] kinetic-frosted-bar border-b border-hairline-bar">
        <div className="max-w-[1240px] mx-auto h-full px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-2.5 shrink-0"
            aria-label="KineticLog home"
          >
            <BrandMark size={30} />
            <span className="font-display font-bold text-[18px] tracking-[-0.025em] text-ink">
              Kinetic<span className="text-accent-text">Log</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-1" aria-label="Landing sections">
            {[
              { id: "features", label: "Features" },
              { id: "sync", label: "Sync & APK" },
              { id: "faq", label: "FAQ" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="h-[38px] px-3.5 rounded-xl type-tab text-ink-inactive hover:text-ink hover:bg-track transition-colors"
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
              className="h-[40px] w-[40px] rounded-xl border border-hairline bg-track text-ink-inactive hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
            >
              {theme === "dark" ? (
                <Sun size={17} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Moon size={17} strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open website settings"
              className="h-[40px] px-3 rounded-xl border border-hairline bg-track text-ink-soft hover:text-ink hover:bg-toggle inline-flex items-center gap-1.5 type-tab transition-colors"
            >
              <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <Link
              to="/log"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-[40px] px-4 rounded-xl bg-primary text-on-primary type-button hover:brightness-110 transition whitespace-nowrap"
            >
              Open App
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="md:hidden h-[40px] w-[40px] rounded-xl border border-hairline bg-track text-ink inline-flex items-center justify-center"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen ? (
          <div className="md:hidden border-b border-hairline bg-canvas px-5 py-4 space-y-2 shadow-stuck">
            {[
              { id: "features", label: "Features" },
              { id: "sync", label: "Sync & APK" },
              { id: "faq", label: "FAQ" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full h-[44px] px-3 rounded-xl text-left type-body text-ink-soft hover:bg-track"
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
                className="w-full h-[44px] rounded-xl border border-hairline bg-track text-ink type-button-link inline-flex items-center justify-center gap-2"
              >
                <Settings size={15} />
                Website Settings &amp; Theme
              </button>
              <Link
                to="/log"
                className="w-full h-[46px] rounded-xl bg-primary text-on-primary type-button inline-flex items-center justify-center gap-2"
              >
                Open KineticLog
                <ArrowRight size={16} />
              </Link>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-[44px] rounded-xl border border-hairline bg-canvas text-ink-soft type-button-link inline-flex items-center justify-center gap-2"
              >
                <Download size={15} />
                Download Android APK
              </a>
            </div>
          </div>
        ) : null}
      </header>

      <main id="top" className="kinetic-canvas-aura">
        {/* Asymmetric Split Hero */}
        <section className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 pt-12 sm:pt-16 lg:pt-20 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy & Actions */}
            <div className="lg:col-span-6 space-y-6">
              <p className="type-mono text-accent-text">
                Strength Tracker · Web, PWA &amp; Android
              </p>
              <h1 className="type-display text-ink">
                Train heavy.
                <br />
                Track clean.
              </h1>
              <p className="type-lead text-ink-muted max-w-[520px]">
                A fast, local-first workout log with decimal weights, linked RIR/RPE sliders, warm-up ramps, rest timer, and full customization — no account or cloud lock-in.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to="/log"
                  className="h-[48px] px-6 rounded-xl bg-primary text-on-primary type-button inline-flex items-center justify-center gap-2 hover:brightness-110 transition whitespace-nowrap"
                >
                  Open KineticLog
                  <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleExploreDemo}
                  className="h-[48px] px-6 rounded-xl border border-hairline bg-track hover:bg-toggle text-ink type-button inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  Try Demo Block
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-ink-muted type-body-sm">
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-accent-text transition-colors font-medium"
                >
                  <Download size={14} aria-hidden="true" />
                  Android APK v2.1.0
                </a>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex items-center gap-1.5 hover:text-accent-text transition-colors"
                >
                  <Settings size={14} aria-hidden="true" />
                  Dark / Light Theme
                </button>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-accent-text" aria-hidden="true" />
                  MIT / Apache-2.0
                </span>
              </div>

              {/* Architectural spec strip */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-hairline">
                <div>
                  <p className="type-mono text-ink-muted">Storage</p>
                  <p className="type-subtitle text-ink mt-1">Local-first</p>
                </div>
                <div>
                  <p className="type-mono text-ink-muted">Formula</p>
                  <p className="type-subtitle text-ink mt-1">Brzycki 1RM</p>
                </div>
                <div>
                  <p className="type-mono text-ink-muted">Cloud Sync</p>
                  <p className="type-subtitle text-accent-text mt-1">Optional Drive</p>
                </div>
              </div>
            </div>

            {/* Right Interactive Workout Workspace Showcase */}
            <div className="lg:col-span-6">
              <div className="kinetic-card overflow-hidden shadow-stuck">
                {/* Workspace card bar */}
                <div className="px-5 py-4 border-b border-hairline bg-canvas flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandMark size={22} />
                    <div className="min-w-0">
                      <p className="type-subtitle text-ink truncate">{activePreview.name}</p>
                      <p className="type-key text-ink-muted tabular-nums">
                        {activePreview.date} · {activePreview.volume}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl border border-hairline bg-track p-1 shrink-0">
                    {SESSION_PREVIEWS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveSessionId(s.id)}
                        className={`h-[30px] px-2.5 rounded-lg type-key transition-colors ${
                          s.id === activePreview.id
                            ? "bg-primary text-on-primary"
                            : "text-ink-inactive hover:text-ink"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  {/* Lift header + e1RM pill */}
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="type-mono text-ink-eyebrow">{activePreview.lift}</p>
                      <p className="type-heading-md text-ink tabular-nums mt-1">
                        {activePreview.topSet}{" "}
                        <span className="type-body-sm font-normal text-ink-muted">top set</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="inline-flex items-center h-[26px] px-2.5 rounded-lg surface-accent-tint border type-key text-accent-text tabular-nums">
                        e1RM {activePreview.e1rm}
                      </span>
                      <span className="type-key text-ink-muted">{activePreview.effort}</span>
                    </div>
                  </div>

                  {/* Logged Set Rows */}
                  <div className="space-y-2">
                    <div className="grid grid-cols-[28px_1fr_1fr_56px_32px] gap-2 px-3 type-mono text-ink-muted">
                      <span>#</span>
                      <span>Weight</span>
                      <span>Reps</span>
                      <span>RIR</span>
                      <span className="text-right">OK</span>
                    </div>
                    {activePreview.sets.map((row) => (
                      <div
                        key={row.n}
                        className="grid grid-cols-[28px_1fr_1fr_56px_32px] gap-2 items-center px-3 py-2.5 rounded-xl border surface-accent-tint"
                      >
                        <span className="type-key text-ink-muted tabular-nums">{row.n}</span>
                        <span className="type-body-sm font-semibold text-ink tabular-nums">
                          {row.load}
                        </span>
                        <span className="type-body-sm font-medium text-ink-soft tabular-nums">
                          {row.reps}
                        </span>
                        <span className="type-key text-accent-text tabular-nums">{row.rir}</span>
                        <span className="flex justify-end">
                          <span className="w-6 h-6 rounded-md bg-primary text-on-primary inline-flex items-center justify-center">
                            <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Warm-up strip */}
                  <div className="pt-4 border-t border-hairline">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="type-mono text-ink-muted">Warm-up ramp</span>
                      <span className="type-key text-accent-text">Auto-computed</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {activePreview.warmup.map((w) => (
                        <div
                          key={w.pct}
                          className="rounded-xl border border-hairline bg-canvas px-2.5 py-2 text-center"
                        >
                          <p className="type-mono text-ink-muted">{w.pct}</p>
                          <p className="type-body-sm font-semibold text-ink tabular-nums mt-0.5">
                            {w.w}
                          </p>
                          <p className="type-key text-ink-subtle tabular-nums">{w.r} reps</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section
          id="features"
          className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-22 border-t border-hairline"
        >
          <div className="max-w-[640px]">
            <p className="type-mono text-accent-text mb-2.5">Built for lifting</p>
            <h2 className="type-heading-lg text-ink">
              Fast between sets. Clear after the session.
            </h2>
            <p className="type-body text-ink-muted mt-3">
              Designed from the ground up with its own high-contrast obsidian-violet and porcelain-violet workspace, customizable straight from the Settings menu.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <article key={cap.title} className="kinetic-card p-6 flex flex-col gap-4">
                  <div className="h-11 w-11 rounded-xl surface-accent-tint border inline-flex items-center justify-center text-accent-text">
                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="type-title text-ink">{cap.title}</h3>
                    <p className="type-body-sm text-ink-muted mt-2">{cap.body}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Sync & Portability Split */}
        <section
          id="sync"
          className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-22 border-t border-hairline"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="kinetic-card p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <p className="type-mono text-accent-text mb-2">Privacy &amp; Sync</p>
                <h2 className="type-heading-md text-ink">Local vault first. Drive when you want.</h2>
                <p className="type-body-sm text-ink-muted mt-3">
                  Every workout saves straight to this device. Turn on optional Google Drive sync in{" "}
                  <strong className="text-ink font-medium">Settings → Cloud Sync</strong> using least-privilege{" "}
                  <code className="font-mono text-xs text-accent-text">drive.file</code> scope — access tokens stay in memory only and edits merge deterministically across devices.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/settings"
                  className="h-[42px] px-4 rounded-xl bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition"
                >
                  Open Settings
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="h-[42px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-button-link text-ink inline-flex items-center gap-2 transition-colors"
                >
                  Quick Theme Preview
                </button>
              </div>
            </div>

            <div className="kinetic-card p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <p className="type-mono text-accent-text mb-2">Releases &amp; Portability</p>
                <h2 className="type-heading-md text-ink">Portable data &amp; automated APK builds.</h2>
                <p className="type-body-sm text-ink-muted mt-3">
                  Export full JSON backups, single workouts, or RFC-4180 CSV spreadsheets anytime. Android releases are automatically built with R8 shrinking, minimal permissions, and SLSA provenance attestations on GitHub Releases.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-[42px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-button text-ink inline-flex items-center gap-2 transition-colors"
                >
                  <Download size={15} aria-hidden="true" />
                  Latest APK Release
                </a>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-[42px] px-4 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-button-link text-ink-soft hover:text-ink inline-flex items-center gap-2 transition-colors"
                >
                  View Source
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-22 border-t border-hairline"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <p className="type-mono text-accent-text mb-2">FAQ</p>
              <h2 className="type-heading-lg text-ink">Common questions.</h2>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="kinetic-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="type-subtitle text-ink">{item.q}</span>
                      <ChevronDown
                        size={18}
                        className={`text-accent-text shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen ? (
                      <p className="type-body-sm text-ink-muted px-5 pb-5 border-t border-hairline pt-3">
                        {item.a}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Rich Deep-Violet Closing Banner */}
        <section className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 pb-16 sm:pb-24">
          <div className="rounded-2xl border border-[#7c3aed]/40 bg-gradient-to-br from-[#2e1065] via-[#4c1d95] to-[#130a24] text-white p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8 shadow-stuck">
            <div className="max-w-[540px]">
              <p className="type-mono text-[#e9d5ff] mb-2">Web · PWA · Android APK</p>
              <h2 className="type-heading-lg text-white">Start logging in seconds.</h2>
              <p className="type-body text-[#e9d5ff]/85 mt-3">
                No sign-up wall, no tracking. Switch themes in Settings, log offline, and grab the Android APK whenever you want it on your phone.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                to="/log"
                className="h-[48px] px-6 rounded-xl bg-white text-[#2e1065] type-button inline-flex items-center justify-center gap-2 hover:bg-[#f5f3ff] transition whitespace-nowrap"
              >
                Open KineticLog
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[48px] px-5 rounded-xl border border-white/30 bg-white/10 text-white type-button inline-flex items-center justify-center gap-2 hover:bg-white/20 transition whitespace-nowrap"
              >
                <Download size={16} aria-hidden="true" />
                Android APK
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-12 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 type-body-sm text-ink-muted">
          <div className="inline-flex items-center gap-2.5">
            <BrandMark size={22} />
            <span className="font-display font-semibold text-ink">KineticLog</span>
            <span>· Dual-licensed MIT OR Apache-2.0</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/log" className="hover:text-ink transition-colors">
              App
            </Link>
            <Link to="/settings" className="hover:text-ink transition-colors">
              Settings
            </Link>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink transition-colors"
            >
              Releases
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink transition-colors"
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
