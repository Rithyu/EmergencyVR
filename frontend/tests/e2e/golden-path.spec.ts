import { expect, test } from "@playwright/test";

// Drives the full spec section-22 golden path: launch -> profile -> scenario
// select -> start simulation -> (session completion is driven through the
// same store method the real "reach assembly" trigger calls, since simulating
// pixel-perfect WASD pathing through doors in a headless browser is not a
// meaningful correctness signal) -> assessment -> replay -> benchmark ->
// settings persistence.

test("full training flow", async ({ page }) => {
  const traineeName = `E2E Trainee ${Date.now()}`;

  await page.goto("/");
  await page.getByPlaceholder("Trainee name").fill(traineeName);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText(`Welcome, ${traineeName}`)).toBeVisible({ timeout: 10_000 });

  await page.getByRole("link", { name: "Scenarios", exact: true }).click();
  await expect(page.getByText("Training Scenarios")).toBeVisible();
  const startButtons = page.getByRole("link", { name: "Start Scenario" });
  await expect(startButtons).toHaveCount(6);

  await page.getByTestId("start-basic_evacuation").click();
  await page.waitForURL(/\/simulation\/basic_evacuation/);

  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Basic Evacuation", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Objectives")).toBeVisible();

  await page.waitForFunction(() => (window as any).__simulationStore?.getState().sessionId != null, null, { timeout: 10_000 });

  const assessment = await page.evaluate(async () => {
    const store = (window as any).__simulationStore;
    return store.getState().completeSession("evacuated");
  });

  expect(assessment.session_id).toBeGreaterThan(0);
  expect(assessment.overall_score).toBeGreaterThanOrEqual(0);
  expect(assessment.categories).toHaveProperty("route_selection");

  await page.goto(`/analysis/${assessment.session_id}`);
  await expect(page.getByText("Performance Analysis")).toBeVisible();
  await expect(page.getByText("Overall Score (out of 100)")).toBeVisible();

  await page.getByRole("link", { name: /View Replay/ }).click();
  await page.waitForURL(/\/replay\//);
  await expect(page.getByText("Replay & Hazard Heatmap")).toBeVisible();
  await expect(page.locator("canvas").first()).toBeVisible();

  await page.getByRole("link", { name: "Research" }).click();
  await expect(page.getByText("Research & Comparison")).toBeVisible();
  await page.getByRole("button", { name: "Run Benchmark Suite" }).click();
  await expect(page.getByText("Baseline reachable")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "high", exact: true }).click();
  await page.getByRole("button", { name: "Save Preferences" }).click();
  await expect(page.getByText("Saved")).toBeVisible();
});

test("scenario list shows all six scenarios with objectives", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("Trainee name").fill(`E2E Scenario Check ${Date.now()}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("link", { name: "Scenarios", exact: true }).click();

  for (const name of [
    "Basic Evacuation",
    "Electrical Fire",
    "Blocked Emergency Exit",
    "Smoke-Filled Corridor",
    "Multiple Fire Sources",
    "Adaptive Emergency Challenge",
  ]) {
    await expect(page.getByText(name)).toBeVisible();
  }
});
