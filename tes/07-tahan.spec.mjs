/* Tahap 4: yang ditemukan saat pemeriksaan, supaya tidak kembali. Penjelasannya di docs/QA.md. */
import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { byC, buka, pantauGalat, terpilih } from "./bantu.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const axe = async (page, apa) => {
  await page.waitForTimeout(400); // pudar masuknya selesai dulu, supaya kontrasnya yang sebenarnya
  await page.addScriptTag({ path: AXE });
  const v = await page.evaluate(() => window.axe.run({ resultTypes: ["violations"] }).then((r) => r.violations.map((x) => x.id + ": " + x.nodes.map((n) => n.target[0]).join(" "))));
  expect(v, apa).toEqual([]);
};

for (const [nama, isi] of Object.entries({
  "catatan kosong": { "kgd:stats": '{"a-map":{"ID":null,"FR":[0,2]}}' },
  "catatan teks": { "kgd:stats": '{"a-map":{"MY":"x"},"x-lama":{"ID":[1,2]}}' },
  "bukan JSON": { "kgd:stats": "{rusak", "kgd:best2:a-map@all": "x", "kgd:stsel": "@@", "kgd:reg:A": '"zz"' },
  "simpanan kosong": { "kgd:save:a-map@all": "{}", "kgd:best2:a-map@all": "null", "kgd:meta": "null" },
}))
  test(`progres rusak (${nama}): menu dan kuis tetap terbuka @baru`, async ({ page }) => {
    await page.addInitScript((d) => Object.entries(d).forEach(([k, v]) => localStorage.setItem(k, v)), isi);
    await buka(page);
    await expect(page.locator("#cardsA .card")).toHaveCount(6);
    await expect(page.locator("#utama")).toBeVisible();
    await buka(page, "a-map");
    await expect(page.locator("#qScore")).toHaveText("0/197");
    expect(byC[await terpilih(page, "A")]).toBeTruthy();
  });

test("penyimpanan penuh atau ditolak: kuis tetap jalan @baru", async ({ page }) => {
  const galat = pantauGalat(page);
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("penuh", "QuotaExceededError");
    };
  });
  await buka(page, "a-type");
  await page.locator("#mIn").fill("France");
  await page.keyboard.press("Enter");
  await expect(page.locator("#qScore")).toHaveText("1/197");
  expect(galat).toEqual([]);
});

for (const [apa, atur] of [
  ["memuat", () => {}],
  ["gagal dimuat", (r) => r.abort()],
])
  test(`peta ${apa}: kotak jawaban dan Give up tidak bisa dipakai, tombol kembali bisa @baru`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/data/map.json", atur);
    await page.goto("/#a-map");
    await expect(page.locator("#mLoad")).toContainText(apa === "memuat" ? "Loading" : "failed to load");
    for (const p of ["#mIn", "#mForm .pri", "#giveBtn"]) await expect(page.locator(p)).toBeHidden();
    await page.locator("#backBtn").click();
    await expect(page.locator("#menu")).toBeVisible();
  });

test("Learn di HP mendatar: nama dan ibu kota terlihat tanpa menggulir @baru", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await buka(page, "b-learn");
  await page.locator("#mIn").fill("British Antarctic Territory");
  await page.keyboard.press("Enter");
  const k = await page.locator("#lCard").boundingBox();
  for (const p of ["#lCard h3", "#lCard dl dd >> nth=0"]) {
    const b = await page.locator(p).boundingBox();
    expect(b.y + b.height, p).toBeLessThanOrEqual(k.y + k.height);
  }
});

test("kontras tinggi Windows: globe, peta, dan keterangannya tetap berwarna @baru", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.addInitScript(() => localStorage.setItem("kgd:stats", '{"a-map":{"AU":[0,5],"ID":[5,5]}}'));
  await buka(page);
  await page.locator("#globe canvas:not(#bannerCv)").waitFor({ timeout: 20_000 });
  const warna = (p) => page.locator(p).evaluateAll((a) => a.map((e) => getComputedStyle(e).backgroundColor));
  expect(new Set(await warna("#globeKet i")).size).toBe(3);
  await page.waitForTimeout(1800);
  const b = (await page.locator("#globe canvas:not(#bannerCv)").screenshot()).toString("base64");
  const ada = await page.evaluate(async (b) => {
    const im = await createImageBitmap(await (await fetch("data:image/png;base64," + b)).blob()),
      g = new OffscreenCanvas(im.width, im.height).getContext("2d");
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data,
      r = { hijau: 0, merah: 0 };
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 1] > d[i] + 60 && d[i + 1] > d[i + 2] + 40) r.hijau++;
      if (d[i] > d[i + 1] + 90) r.merah++;
    }
    return r;
  }, b);
  expect(ada.hijau).toBeGreaterThan(100);
  expect(ada.merah).toBeGreaterThan(100);
  await buka(page, "a-map");
  expect(new Set(await warna(".leg i")).size).toBe(3);
});

test("browser lama tanpa light-dark(): warnanya sama dengan mode terang @baru", async ({ page }) => {
  const ambil = async () => {
    await buka(page, "a-map");
    return page.evaluate(() => ["--bg", "--papan", "--ink", "--sea", "--q", "--ok", "--no", "--sel", "--kaca", "--kilau"].map((v) => { const p = document.createElement("i"); p.style.color = `var(${v})`; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }));
  };
  const biasa = await ambil();
  // tiru browser yang tidak mengenal light-dark(): fungsinya jadi tidak sah, dan @supports not menyala
  await page.route("**/css/token.css", async (r) => {
    const a = await r.fetch();
    await r.fulfill({ response: a, body: (await a.text()).replace("@supports not (color: light-dark(red, red))", "@supports (color: red)").replaceAll("light-dark(", "tidak-dikenal(") });
  });
  await page.goto("about:blank");
  expect(await ambil()).toEqual(biasa);
});

test("aksesibilitas di dialog, kartu Learn, dan hasil, terang dan gelap @baru", async ({ page }) => {
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    await buka(page, "b-learn");
    await page.locator("#mIn").fill("Crimea");
    await page.keyboard.press("Enter");
    await expect(page.locator("#lCard")).toBeVisible();
    await axe(page, colorScheme + " Learn");
    await page.goto("about:blank");
    await buka(page, "a-capitals@sa");
    for (const t of ["zzzz", byC[await terpilih(page, "A")].cap]) {
      await page.locator("#mIn").fill(t);
      await page.keyboard.press("Enter");
    }
    await page.locator("#giveBtn").click();
    await axe(page, colorScheme + " konfirmasi");
    await page.locator('[data-act="give"]').click();
    await axe(page, colorScheme + " hasil");
    await page.goto("about:blank");
    await buka(page);
    await page.locator("#syPaste").click();
    await page.locator("#syIn").fill("bukan kode");
    await page.locator("#syDoImport").click();
    await axe(page, colorScheme + " tempel kode");
    await page.goto("about:blank");
  }
});

test("menu tidak bergeser saat isinya datang, di jaringan lambat @baru", async ({ browser, baseURL }) => {
  for (const [width, isMobile] of [
    [360, true],
    [390, true],
    [768, false],
    [1440, false],
  ]) {
    const ctx = await browser.newContext({ baseURL, viewport: { width, height: 844 }, isMobile, hasTouch: isMobile, serviceWorkers: "block" }),
      page = await ctx.newPage(),
      cdp = await ctx.newCDPSession(page);
    await page.addInitScript(() => {
      window.GESER = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.GESER += e.value))).observe({ type: "layout-shift", buffered: true });
    });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    // daftar negara datang terlambat, jadi menu pasti sempat tampil tanpa isinya
    await page.route("**/data/entities.json", (r) => setTimeout(() => r.continue(), 600));
    await page.goto("/");
    await page.locator("#cardsA .card").first().waitFor();
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.GESER), width + " px").toBeLessThan(0.05);
    await expect(page.locator("#sySec")).toBeVisible();
    await ctx.close();
  }
});
