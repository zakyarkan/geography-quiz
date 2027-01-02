/* Tahap 3: gerak. Yang diuji lamanya, bisa disela, menghormati reduced motion, dan apa yang TIDAK bergerak. */
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AKAR, MAP, byC, buka, daftar, terpilih } from "./bantu.mjs";

const KANVAS = "#globe canvas:not(#bannerCv)";
const vb = (page) => page.locator("#mapSvg").getAttribute("viewBox");
/* catat setiap kali WebGL menggambar */
const catatGambar = (page) =>
  page.addInitScript(() => {
    window.GAMBAR = [];
    const P = WebGL2RenderingContext.prototype,
      asli = P.drawElements;
    P.drawElements = function (...a) {
      window.GAMBAR.push(performance.now());
      return asli.apply(this, a);
    };
  });
/* bagian piksel globe yang hijau dan yang tinta, dari tangkapan layar */
async function isiGlobe(page) {
  const b = (await page.locator(KANVAS).screenshot()).toString("base64");
  return page.evaluate(async (b) => {
    const im = await createImageBitmap(await (await fetch("data:image/png;base64," + b)).blob()),
      c = new OffscreenCanvas(im.width, im.height),
      g = c.getContext("2d");
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data;
    let hijau = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 50 && d[i + 1] > d[i + 2] + 40) hijau++;
    return { hijau: hijau / (d.length / 4), ciri: b };
  }, b);
}

test("flyTo: paling lama 300 ms @baru", async ({ page }) => {
  const js = readFileSync(resolve(AKAR, "app.js"), "utf8");
  expect(+/function flyTo[\s\S]*?\bD = (\d+)/.exec(js)[1]).toBeLessThanOrEqual(300);
  await buka(page, "a-map");
  await page.waitForTimeout(800);
  const lama = await page.evaluate(
    () =>
      new Promise((res) => {
        const svg = document.querySelector("#mapSvg"),
          t0 = performance.now();
        new MutationObserver(() => res(performance.now() - t0)).observe(svg, { attributes: true, attributeFilter: ["viewBox"] });
        document.querySelector("#mRand").click();
      }),
  );
  // batasnya longgar karena perender di mesin tes lambat
  expect(lama).toBeLessThan(450);
});

test("flyTo: reduced motion langsung pindah @baru", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await buka(page, "a-map");
  await page.waitForTimeout(300);
  const [a, b, geser] = await page.evaluate(() => {
    const svg = document.querySelector("#mapSvg"),
      a = svg.getAttribute("viewBox");
    document.querySelector("#mRand").click();
    return [a, svg.getAttribute("viewBox"), svg.style.transform];
  });
  expect(b).not.toBe(a);
  expect(geser).toBe("");
});

test("flyTo: bisa disela Enter dan roda mouse, kotak jawaban tetap siap @baru", async ({ page }) => {
  await buka(page, "a-map");
  // jawab lima kali tanpa menunggu kameranya sampai
  for (let i = 1; i <= 5; i++) {
    await page.keyboard.insertText(byC[await terpilih(page, "A")].n);
    await page.keyboard.press("Enter");
    await expect(page.locator("#mIn")).toBeFocused();
    await expect(page.locator("#mIn")).toHaveValue("");
  }
  await expect(page.locator("#qScore")).toHaveText("5/197");
  await page.waitForTimeout(600);
  // roda mouse di tengah perjalanan: hasil akhirnya milik roda, bukan flyTo
  const tinggi = async () => +(await vb(page)).split(" ")[3];
  const dunia = MAP.hv[1] + MAP.hv[3] - MAP.vb[1]; // tinggi seluruh peta A
  await page.locator("#zReset").click();
  await expect.poll(tinggi).toBeCloseTo(dunia, 0);
  await page.locator("#mRand").click();
  await expect.poll(tinggi).toBeLessThan(dunia * 0.9);
  await page.evaluate(async () => {
    document.querySelector("#zReset").click(); // menuju seluruh dunia
    await new Promise((r) => setTimeout(r, 60));
    document.querySelector("#board").dispatchEvent(new WheelEvent("wheel", { deltaY: -1500, clientX: 600, clientY: 300, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(1200);
  expect(await tinggi()).toBeLessThan(dunia * 0.9);
});

test("tidak ada gerak di peta, umpan balik, soal, dan kisi @baru", async ({ page }) => {
  // kilau yang diam hanya boleh di kotak jawaban dan di satu kotak yang sedang ditanyakan, tidak di peta atau kisi lainnya
  for (const [h, pilih] of [
    ["a-map", "#mapSvg path, #mapSvg circle, #mFb, #mPrompt, #mIn, #qScore, #qTime"],
    ["a-flags", ".tile, .tile *, #gBig, #gBig *, #gFb, #gPrompt, #gIn"],
  ]) {
    await buka(page, h);
    const bergerak = await page.evaluate((p) => {
      const r = new Set();
      for (const e of document.querySelectorAll(p)) {
        const c = getComputedStyle(e);
        if (c.transitionDuration.split(", ").some((x) => parseFloat(x)) || c.animationName !== "none" || c.filter !== "none" || (c.boxShadow !== "none" && !e.matches(".ans, .tile.cur"))) r.add(e.tagName + "#" + e.id);
      }
      return [...r];
    }, pilih);
    expect(bergerak, h).toEqual([]);
    await page.goto("about:blank");
  }
});

test("modal, kartu Learn, toast: masuk 200–250 ms, keluar lebih cepat @baru", async ({ page }) => {
  const ms = (pilih) => page.locator(pilih).evaluate((e) => Math.max(...getComputedStyle(e).transitionDuration.split(", ").map(parseFloat)) * 1000);
  await buka(page, "a-learn");
  for (const p of ["#modal", "#lCard", "#toast"]) {
    const keluar = await ms(p);
    await page.locator(p).evaluate((e) => (e.hidden = false));
    const masuk = await ms(p);
    expect(masuk, p).toBeGreaterThanOrEqual(200);
    expect(masuk, p).toBeLessThanOrEqual(250);
    expect(keluar, p).toBeLessThan(masuk);
    await page.locator(p).evaluate((e) => (e.hidden = true));
    await expect(page.locator(p)).toBeHidden();
  }
});

test("globe: diseret berputar, diketuk membuka Learn, diam berarti tidak menggambar @baru", async ({ page }) => {
  await catatGambar(page);
  await buka(page);
  await page.locator(KANVAS).waitFor({ timeout: 20_000 });
  await page.waitForTimeout(2500); // putaran perkenalan selesai
  const n = await page.evaluate(() => GAMBAR.length);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => GAMBAR.length), "globe diam tidak menggambar").toBe(n);
  const a = await isiGlobe(page),
    k = await page.locator("#globe").boundingBox(),
    x = k.x + k.width / 2,
    y = k.y + k.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x - 20 * i, y);
  await page.mouse.up();
  const lepas = await page.evaluate(() => GAMBAR.length);
  await page.waitForTimeout(1800);
  expect(await page.evaluate(() => GAMBAR.length), "inersia setelah dilepas").toBeGreaterThan(lepas);
  expect((await isiGlobe(page)).ciri).not.toBe(a.ciri);
  expect(new URL(page.url()).hash).toBe(""); // menyeret bukan mengetuk
  await page.mouse.click(x, y);
  await expect(page).toHaveURL(/#a-learn$/);
});

test("globe: seret yang terputus tidak membuatnya macet @baru", async ({ page }) => {
  await buka(page);
  await page.locator(KANVAS).waitFor({ timeout: 20_000 });
  await page.waitForTimeout(2200);
  const k = await page.locator("#globe").boundingBox(),
    y = k.y + k.height / 2,
    tepi = k.x + 2,
    tengah = k.x + k.width / 2;
  const diam = async (apa) => {
    await page.waitForTimeout(300);
    const a = await isiGlobe(page);
    await page.mouse.move(tengah + 40, y);
    await page.mouse.move(tengah - 60, y);
    await page.waitForTimeout(300);
    expect((await isiGlobe(page)).ciri, apa + ": tidak berputar tanpa ditekan").toBe(a.ciri);
  };
  // dilepas di luar globe sebelum sempat dianggap menyeret
  await page.mouse.move(tepi, y);
  await page.mouse.down();
  await page.mouse.move(tepi - 4, y);
  await page.mouse.up();
  await diam("dilepas di luar");
  // jendela kehilangan fokus di tengah seretan
  await page.mouse.move(tengah, y);
  await page.mouse.down();
  await page.mouse.move(tengah - 30, y);
  await page.evaluate(() => dispatchEvent(new Event("blur")));
  await diam("jendela ditinggalkan");
  await page.mouse.up();
  // sesudahnya tetap bisa diseret, dan jari kedua diabaikan
  const a = await isiGlobe(page);
  await page.mouse.move(tengah, y);
  await page.mouse.down();
  await page.evaluate(() => document.querySelector("#globe").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 99, clientX: 0, clientY: 0, buttons: 1, bubbles: true })));
  for (let i = 1; i <= 5; i++) await page.mouse.move(tengah - 20 * i, y);
  await page.mouse.up();
  await page.waitForTimeout(1200);
  expect((await isiGlobe(page)).ciri, "masih bisa diseret").not.toBe(a.ciri);
  expect(new URL(page.url()).hash).toBe("");
});

test("globe di HP: gulir halaman tidak tertahan, geser mendatar memutar @baru", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }),
    page = await ctx.newPage();
  await buka(page);
  await page.locator(KANVAS).waitFor({ timeout: 20_000 });
  await page.waitForTimeout(2000);
  const cdp = await ctx.newCDPSession(page),
    k = await page.locator("#globe").boundingBox(),
    x = Math.round(k.x + k.width / 2),
    y = Math.round(k.y + k.height / 2);
  const a = await isiGlobe(page);
  const usap = async (dx, dy) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(1500);
  };
  await usap(-120, 0);
  expect((await isiGlobe(page)).ciri, "geser mendatar memutar globe").not.toBe(a.ciri);
  expect(await page.evaluate(() => [scrollY, location.hash])).toEqual([0, ""]);
  await usap(0, -250);
  expect(await page.evaluate(() => scrollY), "gulir tegak tetap menggulir halaman").toBeGreaterThan(150);
  expect(await page.evaluate(() => location.hash)).toBe("");
  await ctx.close();
});

const HIJAU_SA = 0.08; // Amerika Selatan kira-kira 10% luas gambar globe
/* selesaikan kuis Amerika Selatan, lalu kembali ke menu */
async function tamat(page) {
  await page.goto("/#a-type@sa");
  await page.locator("#mLoad").waitFor({ state: "hidden" });
  for (const e of daftar("a-type").filter((e) => e.r === "sa")) {
    await page.locator("#mIn").fill(e.n);
    await page.keyboard.press("Enter");
  }
  await page.locator('#dlg [data-act="menu"]').click();
  await page.locator(KANVAS).waitFor({ timeout: 20_000 });
}
test("momen: selesai kuis, globe ke benuanya dan negaranya jadi hijau dalam 1,5 detik @baru", async ({ page }) => {
  await catatGambar(page);
  await tamat(page);
  await page.waitForTimeout(3000);
  const g = await page.evaluate(() => GAMBAR);
  expect(g.length).toBeGreaterThan(5);
  // geraknya berakhir di bingkai pertama setelah 1.400 ms, jadi mesin yang lambat boleh terlambat selama bingkainya
  const bingkai = Math.max(...g.slice(1).map((t, i) => t - g[i]));
  expect(g.at(-1) - g[0], "lama seluruhnya").toBeLessThan(1500 + 2 * bingkai);
  const gerak = readFileSync(resolve(AKAR, "globe.js"), "utf8"),
    ms = (k) => +new RegExp(`\\b${k}: (\\d+)`).exec(gerak)[1];
  expect(ms("keBenua") + ms("hijau")).toBeLessThanOrEqual(1500);
  const { hijau } = await isiGlobe(page);
  expect(hijau, "Amerika Selatan di tengah dan hijau").toBeGreaterThan(HIJAU_SA);
});
test("momen: satu tombol melewatinya, dan reduced motion langsung ke hasil @baru", async ({ page }) => {
  await catatGambar(page);
  await tamat(page);
  await page.waitForFunction(() => GAMBAR.length > 1);
  await page.keyboard.press("Shift");
  const t = await page.evaluate(() => performance.now());
  await page.waitForTimeout(800);
  expect((await page.evaluate(() => GAMBAR.at(-1))) - t, "berhenti begitu dilewati").toBeLessThan(250);
  expect((await isiGlobe(page)).hijau).toBeGreaterThan(HIJAU_SA);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => (localStorage.clear(), (GAMBAR.length = 0)));
  await page.reload();
  await tamat(page);
  await page.waitForTimeout(1000);
  const g = await page.evaluate(() => GAMBAR);
  expect(g.at(-1) - g[0]).toBeLessThan(400);
  expect((await isiGlobe(page)).hijau).toBeGreaterThan(HIJAU_SA);
});
