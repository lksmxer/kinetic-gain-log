import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/hooks/use-theme";
import { WorkoutStoreProvider } from "@/lib/store";
import { RestTimerProvider } from "@/hooks/use-rest-timer";
import { DriveSyncProvider } from "@/hooks/use-drive-sync";
import { AppShell } from "@/components/AppShell";
import LandingPage from "@/pages/LandingPage";
import LogPage from "@/pages/LogPage";
import HistoryPage from "@/pages/HistoryPage";
import TimerPage from "@/pages/TimerPage";
import ProgressPage from "@/pages/ProgressPage";
import SettingsPage from "@/pages/SettingsPage";
import AuthCallbackPage from "@/pages/AuthCallbackPage";

function ShellRoutes() {
  const location = useLocation();
  const isLanding = location.pathname === "/";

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
      <Routes>
        <Route path="/log" element={<LogPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/timer" element={<TimerPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/data" element={<SettingsPage />} />
        <Route path="*" element={<LogPage />} />
      </Routes>
    </AppShell>
  );
}

const App = () => (
  <ThemeProvider defaultTheme="dark">
    <WorkoutStoreProvider>
      <RestTimerProvider>
        <DriveSyncProvider>
          <Toaster />
          <HashRouter>
            <ShellRoutes />
          </HashRouter>
        </DriveSyncProvider>
      </RestTimerProvider>
    </WorkoutStoreProvider>
  </ThemeProvider>
);

export default App;
