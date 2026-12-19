import { test, expect } from "@playwright/test";

test("starts the hello workflow and shows both steps done", async ({ page }) => {
  await page.goto("/");

  await page.selectOption("#workflow", "hello");
  await page.click("#start");

  await expect(page.locator("#current")).toContainText("hello");
  await expect(page.locator("#current")).toContainText("greet");
  await expect(page.locator("#current")).toContainText("shout");
  await expect(page.locator("#current")).toContainText('"HELLO"');
  await expect(page.locator("#current .badge.done")).toHaveCount(3);
});

test("starts the flaky workflow and shows the failure", async ({ page }) => {
  await page.goto("/");

  await page.selectOption("#workflow", "flaky");
  await page.click("#start");

  await expect(page.locator("#current")).toContainText("boom");
  await expect(page.locator("#current .badge.failed")).toHaveCount(2);
  await expect(page.locator("#current")).toContainText("intentional failure for demo");
});
