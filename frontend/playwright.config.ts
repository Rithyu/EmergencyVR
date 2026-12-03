import { defineConfig, devices } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, "..", "backend");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:5190",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `"${path.join(backendDir, ".venv", "Scripts", "python.exe")}" -m uvicorn app.main:app --port 8010`,
      cwd: backendDir,
      url: "http://localhost:8010/api/health",
      reuseExistingServer: false,
      timeout: 30_000,
      env: { EMERGENCYVR_DATABASE_URL: `sqlite:///${path.join(backendDir, "emergencyvr_e2e.db")}` },
    },
    {
      command: "npm run dev",
      url: "http://localhost:5190",
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
