import { test, expect } from "@playwright/test";
import { LAMA, pantauGalat } from "./bantu.mjs";

test.use({ serviceWorkers: "allow" });

test("6. menu dan satu kuis tetap jalan tanpa jaringan", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (LAMA) {
    // versi lama baru menyimpan peta pada kunjungan kedua
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.reload();
  }
  await page.waitForFunction(async () => {
    for (const k of await caches.keys()) if (await (await caches.open(k)).match("data/map.json")) return true;
    return false;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('a[href^="#a-map@"]').first()).toContainText("197");
  await page.goto("/#a-map");
  await page.reload();
  await expect(page.locator("#mLoad")).toBeHidden();
  await expect(page.locator("#board path.sel").first()).toBeAttached();
  await page.locator("#mIn").fill("zzzz");
  await page.keyboard.press("Enter");
  await expect(page.locator("#mFb")).toHaveClass(/no/);
});

test("6. huruf ikut tersimpan untuk offline @baru", async ({ page, context }) => {
  const galat = pantauGalat(page);
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const f = await page.evaluate(() => [...document.fonts].map((x) => x.status));
  expect(f).toContain("loaded");
  expect(galat.filter((g) => /woff2/.test(g))).toEqual([]);
});
