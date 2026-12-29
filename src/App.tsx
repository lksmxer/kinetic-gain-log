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
import LandingPage from "@/pages/LandingPage";
import LogPage from "@/pages/LogPage";
import AuthCallbackPage from "@/pages/AuthCallbackPage";

const HistoryPage = lazy(() => import("@/pages/HistoryPage"));
const TimerPage = lazy(() => import("@/pages/TimerPage"));
const ProgressPage = lazy(() => import("@/pages/ProgressPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));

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
          className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 transition"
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
    window.scrollTo(0, 0);
    persistActiveView(location.pathname);
  }, [location.pathname]);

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
      <Routes>
        <Route path="/auth-callback" element={<AuthCallbackPage />} />
      </Routes>
    );
  }

  if (isLanding) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
      </Routes>
    );
  }

  return (
    <AppShell>
      <RouteErrorBoundary>
        <Suspense
          fallback={
            <div className="max-w-[960px] mx-auto px-4 sm:px-8 pt-10 type-body-sm text-ink-muted">
              Loading view...
            </div>
          }
        >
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
