import { Navigate, Route, Routes } from "react-router-dom";

import NavBar from "@/components/layout/NavBar";
import Dashboard from "@/pages/Dashboard";
import MyBuildings from "@/pages/MyBuildings";
import PerformanceAnalysis from "@/pages/PerformanceAnalysis";
import ReplayHeatmap from "@/pages/ReplayHeatmap";
import ResearchComparison from "@/pages/ResearchComparison";
import ScenarioSelect from "@/pages/ScenarioSelect";
import Settings from "@/pages/Settings";
import Simulation from "@/pages/Simulation";
import TraineeGate from "@/pages/TraineeGate";
import { useTraineeStore } from "@/stores/traineeStore";

function RequireTrainee({ children }: { children: React.ReactNode }) {
  const traineeId = useTraineeStore((s) => s.traineeId);
  if (!traineeId) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  const traineeId = useTraineeStore((s) => s.traineeId);

  return (
    <div className="flex h-screen flex-col bg-ink text-gray-100">
      {traineeId && <NavBar />}
      <main className="flex-1 overflow-y-auto">
        <Routes>
          <Route path="/" element={traineeId ? <Navigate to="/dashboard" replace /> : <TraineeGate />} />
          <Route
            path="/dashboard"
            element={
              <RequireTrainee>
                <Dashboard />
              </RequireTrainee>
            }
          />
          <Route
            path="/scenarios"
            element={
              <RequireTrainee>
                <ScenarioSelect />
              </RequireTrainee>
            }
          />
          <Route
            path="/simulation/:scenarioId"
            element={
              <RequireTrainee>
                <Simulation />
              </RequireTrainee>
            }
          />
          <Route
            path="/my-buildings"
            element={
              <RequireTrainee>
                <MyBuildings />
              </RequireTrainee>
            }
          />
          <Route
            path="/analysis/:sessionId"
            element={
              <RequireTrainee>
                <PerformanceAnalysis />
              </RequireTrainee>
            }
          />
          <Route
            path="/replay/:sessionId"
            element={
              <RequireTrainee>
                <ReplayHeatmap />
              </RequireTrainee>
            }
          />
          <Route
            path="/research"
            element={
              <RequireTrainee>
                <ResearchComparison />
              </RequireTrainee>
            }
          />
          <Route
            path="/settings"
            element={
              <RequireTrainee>
                <Settings />
              </RequireTrainee>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
