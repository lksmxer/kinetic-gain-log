import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from "react";
import { MemoryRouter, Routes, Route, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { ToastAction } from "@/components/ui/toast";
import { toast } from "@/hooks/use-toast";
import { ThemeProvider } from "@/hooks/use-theme";
import { WorkoutStoreProvider } from "@/lib/store";
import { RestTimerProvider } from "@/hooks/use-rest-timer";
import { DriveSyncProvider } from "@/hooks/use-drive-sync";
import { AppUpdaterProvider } from "@/hooks/use-app-updater";
import { AppShell } from "@/components/AppShell";
import { persistActiveView, readStoredActiveView, resolveInitialRoute } from "@/lib/navigation";
import { isNativeApp } from "@/lib/nativeOAuth";
import { registerPwaServiceWorker } from "@/lib/pwa";
import LogPage from "@/pages/LogPage";

const LandingPage = lazy(() => import("@/pages/LandingPage"));
const AuthCallbackPage = lazy(() => import("@/pages/AuthCallbackPage"));
const HistoryPage = lazy(() => import("@/pages/HistoryPage"));
const TimerPage = lazy(() => import("@/pages/TimerPage"));
const ProgressPage = lazy(() => import("@/pages/ProgressPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));

function RouteSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading view"
      className="max-w-[960px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 min-h-[60vh] space-y-4"
    >
      <div className="h-5 w-28 rounded-full bg-track animate-pulse" />
      <div className="h-10 w-2/3 rounded-[14px] bg-track animate-pulse" />
      <div className="h-36 w-full rounded-[24px] bg-track animate-pulse mt-6" />
    </div>
  );
}

class RouteErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-8 pt-10 space-y-3">
        <p className="type-body-sm text-ink-muted">
          Could not load this view. A newer version may have been deployed.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 transition-colors"
        >
          Reload app
        </button>
      </div>
    );
  }
}

function isStandaloneOrNative(): boolean {
  if (isNativeApp()) return true;
  if (typeof window === "undefined") return false;
  return (
    Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches) ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function getInitialEntry(): string {
  if (typeof window === "undefined") return "/";
  const { initialEntry, shouldClearHash } = resolveInitialRoute(
    window.location.hash,
    readStoredActiveView(),
    isStandaloneOrNative()
  );
  if (shouldClearHash) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  return initialEntry;
}

const INITIAL_ENTRY = getInitialEntry();

function ShellRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const isLanding = location.pathname === "/";
  const stackDepthRef = useRef(0);

  useEffect(() => {
    if (navigationType === "PUSH") {
      stackDepthRef.current += 1;
    } else if (navigationType === "POP") {
      stackDepthRef.current = Math.max(0, stackDepthRef.current - 1);
    }
  }, [location.key, navigationType]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    persistActiveView(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefetch = () => {
      void import("@/pages/HistoryPage");
      void import("@/pages/TimerPage");
      void import("@/pages/ProgressPage");
      void import("@/pages/SettingsPage");
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(prefetch);
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isNativeApp()) return;
    let disposed = false;
    let removeListener: (() => void) | null = null;
    void import("@capacitor/app").then(({ App: CapApp }) => {
      if (disposed) return;
      void CapApp.addListener("backButton", () => {
        if (stackDepthRef.current > 0) {
          navigate(-1);
        } else {
          void CapApp.exitApp();
        }
      }).then((handle) => {
        removeListener = () => void handle.remove();
        if (disposed) removeListener();
      });
    });
    return () => {
      disposed = true;
      removeListener?.();
    };
  }, [navigate]);

  if (location.pathname === "/auth-callback") {
    return (
      <Suspense fallback={<div className="min-h-[100dvh] bg-canvas" />}>
        <Routes>
          <Route path="/auth-callback" element={<AuthCallbackPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (isLanding) {
    return (
      <Suspense fallback={<div className="min-h-[100dvh] bg-canvas" />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <AppShell>
      <RouteErrorBoundary>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
            <Route path="/log" element={<LogPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/timer" element={<TimerPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/data" element={<SettingsPage />} />
            <Route path="*" element={<LogPage />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </AppShell>
  );
}

const App = () => {
  useEffect(() => {
    return registerPwaServiceWorker((applyUpdate) => {
      toast({
        title: "Update available",
        description: "Reload to use the latest version of KineticLog.",
        duration: 60000,
        action: (
          <ToastAction altText="Reload app" onClick={applyUpdate}>
            Reload
          </ToastAction>
        ),
      });
    });
  }, []);

  return (
    <ThemeProvider defaultTheme="dark">
      <WorkoutStoreProvider>
        <RestTimerProvider>
          <DriveSyncProvider>
            <AppUpdaterProvider>
              <Toaster />
              <MemoryRouter initialEntries={[INITIAL_ENTRY]}>
                <ShellRoutes />
              </MemoryRouter>
            </AppUpdaterProvider>
          </DriveSyncProvider>
        </RestTimerProvider>
      </WorkoutStoreProvider>
    </ThemeProvider>
  );
};

export default App;
