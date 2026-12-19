import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import {
  ArrowRight,
  ChevronDown,
  Cloud,
  Download,
  Dumbbell,
  Menu,
  Moon,
  Settings,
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
    a: "Everything lives on your device in localStorage (kinetic-gain-log-v2). There is no KineticLog backend, no mandatory account, and no analytics or tracking.",
  },
  {
    q: "How does optional Google Drive sync work?",
    a: "In Settings → Cloud Sync, you can optionally connect your own Google account with least-privilege drive.file access. KineticLog stores KineticLog/kinetic-log-vault.json in your Drive and merges edits across devices using last-write-wins + 90-day deletion tombstones. OAuth tokens remain strictly in memory.",
  },
  {
    q: "What can I customize in the Settings menu?",
    a: "Switch between Dark (purple & black), Light (purple & white), or System theme, pick kg/lb, choose default rest timer length, toggle auto-start timer on set completion, toggle chime/haptics, set 2.5 or 5 warm-up rounding steps, and manage backups or Drive sync.",
  },
  {
    q: "How is estimated 1RM calculated?",
    a: "Estimated 1RM uses the Brzycki formula: weight × (36 / (37 − min(reps, 36))). Warm-up ramps scale from your heaviest logged weight at 40%×10, 60%×8, 80%×5, and 90%×3 rounded to your configured step (5 or 2.5).",
  },
  {
    q: "How do Android APK releases and Play Protect work?",
    a: "Every version bump builds a hardened Capacitor Android APK automatically in GitHub Actions with R8 resource shrinking and SLSA build provenance, downloadable from GitHub Releases. Installed APKs open straight into the active workout logger. Sideloaded APKs outside Google Play may show an informational Play Protect prompt unless signed with a persistent release key or distributed through Play.",
  },
] as const;

const SESSION_PREVIEWS = [
  {
    id: "push",
    name: "Push A — Strength",
    date: "Today",
    meta: "3 exercises · 8 sets",
    volume: "2,885 kg",
    highlight: "Bench Press 87.5 × 5 · e1RM 98.4 kg",
    lifts: [
      "Bench Press — 85×5, 85×5, 87.5×5",
      "Overhead Press — 52.5×6, 52.5×6, 50×7",
      "Incline DB Press — 32.5×10, 32.5×9",
    ],
  },
  {
    id: "pull",
    name: "Pull A — Back & Hinge",
    date: "Yesterday",
    meta: "2 exercises · 6 sets",
    volume: "2,332.5 kg",
    highlight: "Weighted Pull-Up 22.5 × 5 · e1RM 25.3 kg",
    lifts: [
      "Weighted Pull-Up — 20×6, 20×6, 22.5×5",
      "Barbell Row — 82.5×8, 82.5×8, 82.5×8",
    ],
  },
  {
    id: "legs",
    name: "Legs A — Squat Focus",
    date: "2 days ago",
    meta: "2 exercises · 5 sets",
    volume: "3,562.5 kg",
    highlight: "Back Squat 127.5 × 5 · e1RM 143.4 kg",
    lifts: [
      "Back Squat — 120×5, 125×5, 127.5×5",
      "Romanian Deadlift — 105×8, 107.5×8",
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
      {/* Landing Header */}
      <header className="sticky top-0 z-40 h-[72px] kinetic-frosted-bar border-b border-hairline-bar">
        <div className="max-w-[1280px] mx-auto h-full px-5 sm:px-10 lg:px-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-2.5 shrink-0"
            aria-label="KineticLog home"
          >
            <BrandMark size={26} />
            <span className="type-subtitle font-semibold tracking-[0.06em] uppercase text-ink">
              Kinetic
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-1" aria-label="Landing sections">
            {[
              { id: "preview", label: "Overview" },
              { id: "features", label: "Features" },
              { id: "sync", label: "Sync" },
              { id: "faq", label: "Questions" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="h-[38px] px-4 rounded-full type-tab text-ink-inactive hover:text-ink hover:bg-track transition-colors"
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
              className="h-[42px] w-[42px] rounded-full border border-hairline bg-track text-ink-inactive hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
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
              className="hidden sm:inline-flex items-center gap-1.5 h-[42px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 transition whitespace-nowrap"
            >
              <Settings size={15} strokeWidth={1.8} aria-hidden="true" />
              Settings
            </button>

            <Link
              to="/log"
              className="hidden sm:inline-flex items-center justify-center h-[42px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 transition whitespace-nowrap"
            >
              Open the log
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="md:hidden h-[42px] w-[42px] rounded-full border border-hairline bg-track text-ink inline-flex items-center justify-center"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {menuOpen ? (
          <div className="md:hidden border-b border-hairline bg-canvas px-5 py-4 space-y-2 shadow-stuck">
            {[
              { id: "preview", label: "Overview" },
              { id: "features", label: "Features" },
              { id: "sync", label: "Sync" },
              { id: "faq", label: "Questions" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full h-[44px] px-4 rounded-full text-left type-body text-ink-soft hover:bg-track"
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
                <Settings size={15} />
                Website Settings &amp; Theme
              </button>
              <Link
                to="/log"
                className="w-full h-[46px] rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center gap-2"
              >
                Open the log
                <ArrowRight size={16} />
              </Link>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-[46px] rounded-full border border-hairline bg-track text-ink type-button-link inline-flex items-center justify-center gap-2"
              >
                <Download size={15} />
                Android APK releases
              </a>
            </div>
          </div>
        ) : null}
      </header>

      <main id="top">
        {/* Centered Editorial Hero */}
        <section className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 pt-12 sm:pt-20 pb-16 sm:pb-24">
          <div className="max-w-[780px] mx-auto text-center">
            <span className="inline-flex items-center h-[34px] px-4 rounded-full bg-primary-container text-on-primary-container type-mono">
              Local-first · Optional Google Drive sync
            </span>
            <h1 className="type-display text-ink mt-6">
              Strength log for lifters who track what matters.
            </h1>
            <p className="type-lead text-ink-muted mt-5 max-w-[600px] mx-auto">
              Log sets, decimal loads, linked RIR/RPE, and warm-up ramps in seconds. Runs straight in your browser or Android APK — your numbers stay yours.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 mt-8">
              <Link
                to="/log"
                className="h-[48px] px-7 rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center gap-2 hover:brightness-110 transition"
              >
                Open the log
                <ArrowRight size={16} strokeWidth={1.8} />
              </Link>
              <button
                type="button"
                onClick={handleExploreDemo}
                className="h-[48px] px-7 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-button inline-flex items-center justify-center gap-2 transition"
              >
                Explore demo data
              </button>
            </div>
          </div>

          {/* Signature Atmospheric Window Frame — Material You Purple Wallpaper */}
          <div
            className="mt-12 sm:mt-16 rounded-[28px] p-4 sm:p-8 lg:p-12 border border-hairline shadow-stuck"
            style={{
              background:
                "radial-gradient(120% 60% at 72% 115%, #5b21b6 0 42%, transparent 43%), radial-gradient(90% 50% at 10% 108%, #3b0764 0 44%, transparent 45%), radial-gradient(80% 42% at 58% 92%, #7e22ce 0 42%, transparent 43%), linear-gradient(135deg, #2e1065 0%, #4c1d95 55%, #6d28d9 100%)",
            }}
          >
            <div className="rounded-[20px] overflow-hidden border border-white/15 bg-[#08070c] text-[#f8f7fc] shadow-[0_24px_60px_-24px_rgba(8,7,12,0.9)]">
              <div className="h-[46px] px-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#100d18]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex gap-1.5" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  </span>
                  <span className="type-key text-white/75 ml-2">
                    <strong className="font-medium text-white">KINETIC</strong> · {activePreview.name}
                  </span>
                </div>
                <span className="hidden sm:inline type-key text-[#c084fc]">
                  {activePreview.highlight.split("·")[1]?.trim() ?? "e1RM 98.4 kg"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[240px_1fr]">
                <div className="hidden md:flex flex-col border-r border-white/10 p-3 gap-1.5 bg-[#0d0a14]">
                  {SESSION_PREVIEWS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSessionId(s.id)}
                      className={`text-left rounded-[16px] px-3.5 py-2.5 transition-colors ${
                        s.id === activePreview.id
                          ? "bg-[#321f5e] border border-[#7c3aed]/60"
                          : "border border-transparent hover:bg-white/5"
                      }`}
                    >
                      <p className="text-[13px] font-medium text-white truncate">{s.name}</p>
                      <p className="text-[11px] font-mono text-white/60 mt-0.5 tabular-nums">
                        {s.date} · {s.volume}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="p-5 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="type-mono text-[#c4b5fd]">Bench Press · Working sets</p>
                      <h2 className="type-heading-md text-white mt-1">87.5 kg × 5</h2>
                    </div>
                    <span className="inline-flex items-center h-[30px] px-3.5 rounded-full bg-[#7c3aed] text-white type-key font-medium">
                      RIR 1 · RPE 9
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { label: "40%", val: "35 kg", reps: "10 reps" },
                      { label: "60%", val: "55 kg", reps: "8 reps" },
                      { label: "80%", val: "70 kg", reps: "5 reps" },
                      { label: "90%", val: "80 kg", reps: "3 reps" },
                    ].map((w) => (
                      <div
                        key={w.label}
                        className="rounded-[16px] border border-white/10 bg-[#151122] px-3 py-2.5"
                      >
                        <p className="type-mono text-[#c4b5fd]">{w.label}</p>
                        <p className="text-[15px] font-medium text-white tabular-nums mt-0.5">
                          {w.val}
                        </p>
                        <p className="type-key text-white/60">{w.reps}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-[16px] border border-[#7c3aed]/40 bg-[#321f5e]/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="type-body-sm text-white/95">
                      Session volume{" "}
                      <strong className="font-medium text-[#e9d5ff] tabular-nums">
                        {activePreview.volume}
                      </strong>
                    </span>
                    <span className="type-key text-white/70">
                      Auto-saved locally · Drive optional
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Split App Frame */}
        <section id="preview" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-hairline">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-5">
              <p className="type-mono text-accent-text mb-3">History &amp; analytics</p>
              <h2 className="type-heading-lg text-ink">
                Every session in one clean list.
              </h2>
            </div>
            <div className="lg:col-span-6 lg:col-start-7">
              <p className="type-body-lg text-ink-muted">
                Reopen past blocks, repeat your last workout in one tap, and read estimated 1RM progression and tonnage without spreadsheets.
              </p>
            </div>
          </div>

          <div className="mt-10 rounded-[28px] border border-hairline bg-track overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="divide-y divide-hairline border-b lg:border-b-0 lg:border-r border-hairline">
              {SESSION_PREVIEWS.map((s) => {
                const selected = s.id === activePreview.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSessionId(s.id)}
                    className={`w-full text-left px-6 py-5 flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? "bg-primary-container text-on-primary-container shadow-[inset_4px_0_0_var(--primary)]"
                        : "hover:bg-toggle text-ink"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="type-subtitle truncate">{s.name}</p>
                      <p
                        className={`type-key mt-0.5 tabular-nums ${
                          selected ? "text-on-primary-container opacity-80" : "text-ink-muted"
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
                  <p className="type-mono text-ink-eyebrow">{activePreview.date}</p>
                  <span className="inline-flex items-center h-[28px] px-3.5 rounded-full bg-primary text-on-primary type-key font-medium tabular-nums">
                    {activePreview.volume}
                  </span>
                </div>
                <h3 className="type-heading-md text-ink mt-2">{activePreview.name}</h3>
                <p className="type-body-sm text-accent-text mt-2 tabular-nums">
                  {activePreview.highlight}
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

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-hairline">
                <div>
                  <p className="type-mono text-ink-muted">Best e1RM</p>
                  <p className="type-title text-ink tabular-nums mt-0.5">143.4 kg</p>
                </div>
                <div>
                  <p className="type-mono text-ink-muted">Total vol</p>
                  <p className="type-title text-ink tabular-nums mt-0.5">16,313 kg</p>
                </div>
                <div>
                  <p className="type-mono text-ink-muted">Streak</p>
                  <p className="type-title text-accent-text tabular-nums mt-0.5">3 days</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2x2 Feature Grid */}
        <section id="features" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-hairline">
          <div className="max-w-[660px]">
            <p className="type-mono text-accent-text mb-3">Built for real training</p>
            <h2 className="type-heading-lg text-ink">
              Fast between sets. Clear after the session.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <article className="m3-card p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="h-12 w-12 rounded-[16px] bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                <Dumbbell size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h3 className="type-title text-ink">Precision set logger</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Decimal weights, smart set carry-over, linked inverse RIR (0–5) ↔ RPE (5–10) sliders, exercise autocomplete, per-lift notes, and auto-computed 4-step warm-up ramps.
                </p>
              </div>
            </article>

            <article className="m3-card p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="h-12 w-12 rounded-[16px] bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                <Timer size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h3 className="type-title text-ink">Persistent rest timer</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Stays alive across tabs with a Material You indicator dot in mobile navigation and live countdown on desktop. Web Audio chime, vibration, notifications, and wake lock included.
                </p>
              </div>
            </article>

            <article className="m3-card p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="h-12 w-12 rounded-[16px] bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                <TrendingUp size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h3 className="type-title text-ink">PR &amp; volume analytics</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Estimated 1RM line curves per lift, session or all-time volume bar charts, and expandable Brzycki load percentage tables from 95% down to 70%.
                </p>
              </div>
            </article>

            <article
              id="sync"
              className="m3-card p-6 sm:p-7 flex flex-col justify-between gap-6"
            >
              <div className="h-12 w-12 rounded-[16px] bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                <Cloud size={20} strokeWidth={1.8} />
              </div>
              <div>
                <h3 className="type-title text-ink">Optional Google Drive sync</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Zero account required. Connect your own Google Drive inside{" "}
                  <Link to="/settings" className="text-accent-text hover:underline">
                    Settings
                  </Link>{" "}
                  with least-privilege <code className="font-mono text-xs text-ink">drive.file</code> scope — tokens stay in memory only.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-hairline">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <p className="type-mono text-accent-text mb-3">Questions</p>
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
                      className="w-full py-5 flex items-center justify-between gap-4 text-left"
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

        {/* Closing Band */}
        <section className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 pb-16 sm:pb-24">
          <div className="rounded-[28px] bg-gradient-to-br from-[#3b1578] via-[#5b21b6] to-[#1e1038] text-white p-8 sm:p-14 flex flex-col md:flex-row md:items-center justify-between gap-8 shadow-stuck">
            <div className="max-w-[540px]">
              <p className="type-mono text-[#e9d5ff] mb-3">Web · PWA · Android APK</p>
              <h2 className="type-heading-lg text-white">Start logging in seconds.</h2>
              <p className="type-body text-[#ede9fe]/85 mt-3">
                No sign-up wall, no cloud lock-in. Open in your browser or grab the latest hardened Android APK release.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                to="/log"
                className="h-[48px] px-7 rounded-full bg-white text-[#2e1065] type-button inline-flex items-center justify-center gap-2 hover:bg-[#f5f3ff] transition whitespace-nowrap"
              >
                Open the log
                <ArrowRight size={16} />
              </Link>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[48px] px-6 rounded-full border border-white/30 bg-white/10 text-white type-button inline-flex items-center justify-center gap-2 hover:bg-white/20 transition whitespace-nowrap"
              >
                <Download size={16} />
                Android APK
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 type-body-sm text-ink-muted">
          <div className="inline-flex items-center gap-2.5">
            <BrandMark size={20} />
            <span className="text-ink font-medium">KineticLog</span>
            <span>· Dual-licensed MIT OR Apache-2.0</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/log" className="hover:text-ink transition-colors">
              App
            </Link>
            <Link to="/settings" className="hover:text-ink transition-colors">
              Settings
            </Link>
            <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">
              Releases
            </a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">
              GitHub
            </a>
          </div>
        </div>
      </footer>

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
