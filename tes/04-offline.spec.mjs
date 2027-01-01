import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { AKAR, LAMA, pantauGalat } from "./bantu.mjs";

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

test("6. sw.js menyimpan semua berkas yang dipakai halaman @baru", () => {
  const sw = readFileSync(resolve(AKAR, "sw.js"), "utf8"),
    daftar = (n) => [...new RegExp(`const ${n} = \\[([\\s\\S]*?)\\]`).exec(sw)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]),
    simpan = [...daftar("INTI"), ...daftar("SEKALIAN")],
    html = readFileSync(resolve(AKAR, "index.html"), "utf8"),
    pakai = [...html.matchAll(/(?:href|src)="(?!#|https?:)([^"]+)"/g)].map((m) => m[1].split("?")[0]);
  pakai.push(...readdirSync(resolve(AKAR, "css")).map((f) => "css/" + f), "globe.js", ...[...readFileSync(resolve(AKAR, "globe.js"), "utf8").matchAll(/from "\.\/([^"]+)"/g)].map((m) => m[1]), ...readdirSync(resolve(AKAR, "fonts")).filter((f) => f.endsWith(".woff2")).map((f) => "fonts/" + f));
  for (const f of new Set(pakai)) expect(simpan, f).toContain(f);
  for (const f of simpan) expect(f === "./" || existsSync(resolve(AKAR, f)), f).toBe(true);
  const versi = +/"kgd-split-(\d+)"/.exec(sw)[1];
  expect(versi).toBeGreaterThan(7);
  expect(+/app\.js\?v=(\d+)/.exec(html)[1], "angka di index.html sama dengan VERSI").toBe(versi);
});

test("6. globe ikut jalan tanpa jaringan @baru", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.waitForFunction(async () => {
    for (const k of await caches.keys()) if (await (await caches.open(k)).match("vendor/three.js")) return true;
    return false;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#globe canvas:not(#bannerCv)")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#luring")).toBeVisible();
});

let srv = null;
test.afterEach(() => srv?.kill()); // juga kalau tesnya gagal di tengah jalan
test("pemain lama yang situsnya diperbarui: tampilan baru, progres utuh, cache lama dibuang @baru", async ({ browser }, info) => {
  const PORT = 4400 + info.workerIndex;
  const jalankan = async (REF) => {
    srv = spawn(process.execPath, [resolve(AKAR, "tes/server.mjs")], { env: { ...process.env, PORT, REF } });
    await new Promise((r, gagal) => (srv.stdout.once("data", r), srv.once("exit", () => gagal(new Error(`port ${PORT} sedang dipakai`)))));
    return () => new Promise((r) => (srv.once("exit", r), srv.kill()));
  };
  const ctx = await browser.newContext({ serviceWorkers: "allow" }),
    page = await ctx.newPage(),
    url = `http://localhost:${PORT}/`,
    galat = pantauGalat(page);
  // versi yang sedang tayang: service worker-nya terpasang, satu kuis separuh jalan
  let henti = await jalankan("8d26804");
  await page.goto(url + "#a-type@sa");
  await page.evaluate(() => navigator.serviceWorker.ready);
  for (const n of ["Brazil", "Peru", "Chile"]) {
    await page.locator("#mIn").fill(n);
    await page.keyboard.press("Enter");
  }
  await expect(page.locator("#qScore")).toHaveText("3/12");
  await page.goto(url + "#");
  await page.reload();
  const isi = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /^kgd:(save|best2|stats)/.test(k)).map((k) => [k, localStorage[k]])));
  const lama = await isi();
  expect(Object.keys(lama)).toContain("kgd:save:a-type@sa");
  expect(await page.evaluate(() => caches.keys())).toEqual(["kgd-split-7"]);
  await henti();

  // alamat yang sama, sekarang versi baru
  henti = await jalankan("");
  galat.length = 0;
  await page.reload();
  await expect(page.locator("#utama")).toContainText("Resume Free typing");
  await expect(page.locator("#utama")).toContainText("3/12");
  expect(await isi()).toEqual(lama);
  await expect.poll(() => page.evaluate(() => caches.keys()), { timeout: 20_000 }).toEqual([expect.stringMatching(/^kgd-split-(8|9|\d\d)$/)]);
  expect(galat).toEqual([]);
  // setelah itu servernya boleh mati
  await page.waitForFunction(async () => !!(await caches.match("vendor/three.js")) && !!(await caches.match("data/map.json")));
  await henti();
  await page.reload();
  await expect(page.locator("#cardsA .card")).toHaveCount(6);
  await page.goto(url + "#a-type@sa");
  await page.locator('[data-act="resume"]').click();
  await expect(page.locator("#qScore")).toHaveText("3/12");
  await ctx.close();
});
