import { HashRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/use-theme";
import { WorkoutStoreProvider } from "@/lib/store";
import { RestTimerProvider } from "@/hooks/use-rest-timer";
import { DriveSyncProvider } from "@/hooks/use-drive-sync";
import { AppShell } from "@/components/AppShell";
import LogPage from "@/pages/LogPage";
import HistoryPage from "@/pages/HistoryPage";
import TimerPage from "@/pages/TimerPage";
import ProgressPage from "@/pages/ProgressPage";
import DataPage from "@/pages/DataPage";

const App = () => (
  <ThemeProvider defaultTheme="dark">
    <WorkoutStoreProvider>
      <RestTimerProvider>
        <DriveSyncProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <HashRouter>
              <AppShell>
                <Routes>
                  <Route path="/" element={<LogPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/timer" element={<TimerPage />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route path="/data" element={<DataPage />} />
                  <Route path="*" element={<LogPage />} />
                </Routes>
              </AppShell>
            </HashRouter>
          </TooltipProvider>
        </DriveSyncProvider>
      </RestTimerProvider>
    </WorkoutStoreProvider>
  </ThemeProvider>
);

export default App;
