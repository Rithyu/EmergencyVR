import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import "./index.css";
import { useSimulationStore } from "./stores/simulationStore";

// Dev/test-only hook so Playwright E2E can drive session completion
// deterministically instead of simulating pixel-perfect WASD pathing.
// Stripped from production builds since import.meta.env.DEV is false there.
if (import.meta.env.DEV) {
  (window as any).__simulationStore = useSimulationStore;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
