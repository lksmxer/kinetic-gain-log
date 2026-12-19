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
  Timer,
  TrendingUp,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { useWorkoutStore } from "@/lib/store";

const FAQ_ITEMS = [
  {
    q: "Where is my workout data stored?",
    a: "Everything lives on your device in localStorage (kinetic-gain-log-v2). There is no KineticLog backend, no mandatory account, and no analytics or tracking.",
  },
  {
    q: "How does optional Google Drive sync work?",
    a: "In Data → Google Drive, you can optionally connect your own Google account with least-privilege drive.file access. KineticLog stores KineticLog/kinetic-log-vault.json in your Drive and merges edits across devices using last-write-wins + 90-day deletion tombstones. OAuth tokens remain strictly in memory.",
  },
  {
    q: "How is estimated 1RM calculated?",
    a: "Estimated 1RM uses the Brzycki formula: weight × (36 / (37 − min(reps, 36))). Warm-up ramps scale from your heaviest logged weight at 40%×10, 60%×8, 80%×5, and 90%×3 rounded to the nearest 5.",
  },
  {
    q: "Is there an Android APK?",
    a: "Yes. Every version release builds a signed Capacitor Android APK automatically in GitHub Actions with SLSA build provenance, downloadable from the GitHub Releases page. Installed APKs open straight into the active workout logger.",
  },
  {
    q: "Can I export or move my workouts anytime?",
    a: "Anytime. Export single workouts (.txt/JSON), your full library backup (kinetic-log-vault.json), or an RFC-4180 CSV spreadsheet from the Data tab. Imports are checked with secure-json-parse and Zod schemas before saving.",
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
    lifts: ["Bench Press — 85×5, 85×5, 87.5×5", "Overhead Press — 52.5×6, 52.5×6, 50×7", "Incline DB Press — 32.5×10, 32.5×9"],
  },
  {
    id: "pull",
    name: "Pull A — Back & Hinge",
    date: "Yesterday",
    meta: "2 exercises · 6 sets",
    volume: "2,332.5 kg",
    highlight: "Weighted Pull-Up 22.5 × 5 · e1RM 25.3 kg",
    lifts: ["Weighted Pull-Up — 20×6, 20×6, 22.5×5", "Barbell Row — 82.5×8, 82.5×8, 82.5×8"],
  },
  {
    id: "legs",
    name: "Legs A — Squat Focus",
    date: "2 days ago",
    meta: "2 exercises · 5 sets",
    volume: "3,562.5 kg",
    highlight: "Back Squat 127.5 × 5 · e1RM 143.4 kg",
    lifts: ["Back Squat — 120×5, 125×5, 127.5×5", "Romanian Deadlift — 105×8, 107.5×8"],
  },
] as const;

const RELEASES_URL = "https://github.com/lksmxer/kinetic-gain-log/releases";
const REPO_URL = "https://github.com/lksmxer/kinetic-gain-log";

export default function LandingPage() {
  const navigate = useNavigate();
  const { loadDemoData, workouts } = useWorkoutStore();
  const [menuOpen, setMenuOpen] = useState(false);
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

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink overflow-x-hidden">
      {/* Landing Header */}
      <header className="sticky top-0 z-40 h-[72px] bg-canvas/90 backdrop-blur-md border-b border-hairline-bar">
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
            <BrandMark size={20} />
            <span className="type-subtitle font-medium tracking-[0.06em] uppercase text-ink">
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
            <Link
              to="/log"
              className="hidden sm:inline-flex items-center justify-center h-[42px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-95 transition whitespace-nowrap"
            >
              Open the log
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="md:hidden h-[44px] w-[44px] rounded-full border border-hairline bg-track text-ink inline-flex items-center justify-center"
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
                className="w-full h-[44px] px-3 rounded-md text-left type-body text-ink-soft hover:bg-track"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 flex flex-col gap-2">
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
        {/* Hero Section */}
        <section className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 pt-12 sm:pt-20 pb-16 sm:pb-24">
          <div className="max-w-[780px] mx-auto text-center">
            <span className="inline-flex items-center h-[32px] px-4 rounded-full border border-hairline bg-track type-mono text-ink-eyebrow">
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
                className="h-[48px] px-7 rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center gap-2 hover:brightness-95 transition"
              >
                Open the log
                <ArrowRight size={16} strokeWidth={1.8} />
              </Link>
              <button
                type="button"
                onClick={handleExploreDemo}
                className="h-[48px] px-7 rounded-full border border-hairline bg-track hover:border-ink text-ink type-button inline-flex items-center justify-center gap-2 transition-colors"
              >
                Explore demo data
              </button>
            </div>
          </div>

          {/* Signature APEX Atmospheric Painterly Window Frame */}
          <div
            className="mt-12 sm:mt-16 rounded-[20px] p-4 sm:p-8 lg:p-12 border border-hairline shadow-stuck"
            style={{
              background:
                "radial-gradient(120% 60% at 72% 115%, #4d5a26 0 42%, transparent 43%), radial-gradient(90% 50% at 10% 108%, #3d5129 0 44%, transparent 45%), radial-gradient(80% 42% at 58% 92%, #6f8090 0 42%, transparent 43%), linear-gradient(#3d5a7a, #7792a8 68%, #9fb0b8)",
            }}
          >
            <div className="rounded-[14px] overflow-hidden border border-white/15 bg-[#0f0f0f] text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
              <div className="h-[44px] px-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#141414]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex gap-1.5" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  </span>
                  <span className="type-key text-white/75 ml-2">
                    <strong className="font-medium text-white">KINETIC</strong> · Push A — Strength
                  </span>
                </div>
                <span className="hidden sm:inline type-key text-[#dafa9c]">
                  e1RM 98.4 kg
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[240px_1fr]">
                <div className="hidden md:flex flex-col border-r border-white/10 p-3 gap-1.5 bg-[#111111]">
                  {SESSION_PREVIEWS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSessionId(s.id)}
                      className={`text-left rounded-[10px] px-3 py-2.5 transition-colors ${
                        s.id === activePreview.id
                          ? "bg-[#dafa9c]/10 border border-[#dafa9c]/30"
                          : "border border-transparent hover:bg-white/5"
                      }`}
                    >
                      <p className="text-[13px] font-medium text-white truncate">{s.name}</p>
                      <p className="text-[11px] font-mono text-white/55 mt-0.5 tabular-nums">
                        {s.date} · {s.volume}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="p-5 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="type-mono text-white/55">Bench Press · Working sets</p>
                      <h2 className="type-heading-md text-white mt-1">87.5 kg × 5</h2>
                    </div>
                    <span className="inline-flex items-center h-[28px] px-3 rounded-full bg-[#dafa9c] text-[#0f0f0f] type-key font-medium">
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
                        className="rounded-[10px] border border-white/10 bg-white/[0.03] px-3 py-2.5"
                      >
                        <p className="type-mono text-white/50">{w.label}</p>
                        <p className="text-[15px] font-medium text-white tabular-nums mt-0.5">
                          {w.val}
                        </p>
                        <p className="type-key text-white/55">{w.reps}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-[10px] border border-[#dafa9c]/25 bg-[#dafa9c]/[0.07] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="type-body-sm text-white/90">
                      Session volume <strong className="font-medium text-[#dafa9c] tabular-nums">{activePreview.volume}</strong>
                    </span>
                    <span className="type-key text-white/60">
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
              <p className="type-mono text-ink-eyebrow mb-3">History &amp; analytics</p>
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

          <div className="mt-10 rounded-[16px] border border-hairline bg-track overflow-hidden grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="divide-y divide-hairline border-b lg:border-b-0 lg:border-r border-hairline">
              {SESSION_PREVIEWS.map((s) => {
                const selected = s.id === activePreview.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSessionId(s.id)}
                    className={`w-full text-left px-5 py-4 flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? "surface-accent-tint shadow-[inset_3px_0_0_var(--primary)]"
                        : "hover:bg-toggle"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="type-subtitle text-ink truncate">{s.name}</p>
                      <p className="type-key text-ink-muted mt-0.5 tabular-nums">{s.meta}</p>
                    </div>
                    <span className="type-key text-ink-inactive tabular-nums shrink-0">
                      {s.volume}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-6 sm:p-8 bg-canvas flex flex-col justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="type-mono text-ink-eyebrow">{activePreview.date}</p>
                  <span className="inline-flex items-center h-[26px] px-3 rounded-full bg-primary text-on-primary type-key font-medium tabular-nums">
                    {activePreview.volume}
                  </span>
                </div>
                <h3 className="type-heading-md text-ink mt-2">{activePreview.name}</h3>
                <p className="type-body-sm text-primary mt-2 tabular-nums">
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
                  <p className="type-title text-primary tabular-nums mt-0.5">3 days</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2x2 Feature Grid */}
        <section id="features" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-hairline">
          <div className="max-w-[660px]">
            <p className="type-mono text-ink-eyebrow mb-3">Built for real training</p>
            <h2 className="type-heading-lg text-ink">
              Fast between sets. Clear after the session.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <article className="rounded-[20px] border border-hairline bg-track p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="h-10 w-10 rounded-full border border-hairline bg-canvas inline-flex items-center justify-center text-primary">
                <Dumbbell size={18} strokeWidth={1.7} />
              </div>
              <div>
                <h3 className="type-title text-ink">Precision set logger</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Decimal weights, smart set carry-over, linked inverse RIR (0–5) ↔ RPE (5–10) sliders, exercise autocomplete, per-lift notes, and auto-computed 4-step warm-up ramps.
                </p>
              </div>
            </article>

            <article className="rounded-[20px] border border-hairline bg-track p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="h-10 w-10 rounded-full border border-hairline bg-canvas inline-flex items-center justify-center text-primary">
                <Timer size={18} strokeWidth={1.7} />
              </div>
              <div>
                <h3 className="type-title text-ink">Persistent rest timer</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Stays alive across tabs with a subtle dot in mobile navigation and live countdown on desktop. Web Audio chime, vibration, notifications, and wake lock included.
                </p>
              </div>
            </article>

            <article className="rounded-[20px] border border-hairline bg-track p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="h-10 w-10 rounded-full border border-hairline bg-canvas inline-flex items-center justify-center text-primary">
                <TrendingUp size={18} strokeWidth={1.7} />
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
              className="rounded-[20px] border border-hairline bg-track p-6 sm:p-7 flex flex-col justify-between gap-6"
            >
              <div className="h-10 w-10 rounded-full border border-hairline bg-canvas inline-flex items-center justify-center text-primary">
                <Cloud size={18} strokeWidth={1.7} />
              </div>
              <div>
                <h3 className="type-title text-ink">Optional Google Drive sync</h3>
                <p className="type-body-sm text-ink-muted mt-2">
                  Zero account required. Connect your own Google Drive with least-privilege <code className="font-mono text-xs text-ink">drive.file</code> scope to merge backups across phone and desktop — tokens stay in memory only.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 py-16 sm:py-24 border-t border-hairline">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <p className="type-mono text-ink-eyebrow mb-3">Questions</p>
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
                        className={`text-ink-inactive shrink-0 transition-transform ${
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

        {/* Inverted Closing Band */}
        <section className="max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-16 pb-16 sm:pb-24">
          <div className="rounded-[24px] bg-ink text-canvas p-8 sm:p-14 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-[540px]">
              <p className="type-mono text-canvas/60 mb-3">Web · PWA · Android APK</p>
              <h2 className="type-heading-lg text-canvas">Start logging in seconds.</h2>
              <p className="type-body text-canvas/75 mt-3">
                No sign-up wall, no cloud lock-in. Open in your browser or grab the latest signed Android APK release.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                to="/log"
                className="h-[48px] px-7 rounded-full bg-canvas text-ink type-button inline-flex items-center justify-center gap-2 hover:opacity-90 transition whitespace-nowrap"
              >
                Open the log
                <ArrowRight size={16} />
              </Link>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[48px] px-6 rounded-full border border-canvas/25 text-canvas type-button inline-flex items-center justify-center gap-2 hover:bg-canvas/10 transition whitespace-nowrap"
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
          <div className="inline-flex items-center gap-2">
            <BrandMark size={16} />
            <span className="text-ink font-medium">KineticLog</span>
            <span>· Dual-licensed MIT OR Apache-2.0</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/log" className="hover:text-ink transition-colors">
              App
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
    </div>
  );
}
