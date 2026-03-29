const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.goto("/?test=1");
});

test("starts a run from the start screen", async ({ page }) => {
  await expect(page.getByTestId("start-screen")).toBeVisible();
  await page.getByTestId("start-button").click();
  await expect(page.getByTestId("hud")).toBeVisible();

  const state = await page.evaluate(() => window.__signalBloom.getState());
  expect(state.screen).toBe("playing");
  expect(state.timeLeft).toBeGreaterThan(76);
});

test("pulse activation changes score and combo", async ({ page }) => {
  await page.getByTestId("start-button").click();
  await page.evaluate(() => {
    window.__signalBloom.test.centerPlayer();
    window.__signalBloom.test.spawnBloomNearPlayer(60, 0);
    window.__signalBloom.test.spawnBloomNearPlayer(112, 0);
  });

  await page.keyboard.press("Space");
  await page.waitForTimeout(320);

  const state = await page.evaluate(() => window.__signalBloom.getState());
  expect(state.score).toBeGreaterThan(0);
  expect(state.combo).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId("score-value")).not.toHaveText("0");
});

test("hazards apply damage pressure", async ({ page }) => {
  await page.getByTestId("start-button").click();

  const startingHealth = await page.evaluate(() => window.__signalBloom.getState().health);
  await page.evaluate(() => {
    window.__signalBloom.test.centerPlayer();
    window.__signalBloom.test.spawnOrbNearPlayer(0, 0);
    window.__signalBloom.test.step(6);
  });

  const state = await page.evaluate(() => window.__signalBloom.getState());
  expect(state.health).toBeLessThan(startingHealth);
});

test("restart resets score, combo, and health after a loss", async ({ page }) => {
  await page.getByTestId("start-button").click();
  await page.evaluate(() => {
    window.__signalBloom.test.spawnBloomNearPlayer(60, 0);
  });
  await page.keyboard.press("Space");
  await page.waitForTimeout(220);

  await page.evaluate(() => {
    window.__signalBloom.test.forceLose();
  });

  await expect(page.getByTestId("end-screen")).toBeVisible();
  await page.getByTestId("restart-button").click();
  await expect(page.getByTestId("hud")).toBeVisible();

  const state = await page.evaluate(() => window.__signalBloom.getState());
  expect(state.screen).toBe("playing");
  expect(state.score).toBe(0);
  expect(state.combo).toBe(0);
  expect(state.health).toBe(100);
  expect(state.stability).toBe(0);
});
