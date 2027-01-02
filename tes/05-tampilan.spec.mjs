import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { AKAR, buka, byC, pantauGalat, terpilih } from "./bantu.mjs";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const LAYAR = ["", "a-map", "a-click", "a-flags", "a-shapes", "a-learn", "b-map"];

/* ---------- 7. globe ---------- */
const KANVAS = "#globe canvas:not(#bannerCv)";
const PROGRES = { "a-map": { FR: [1, 4], ID: [0, 5], KI: [6, 7] } };

test("7. globe tampil di menu dan berisi kanvas WebGL @baru", async ({ page }) => {
  const galat = pantauGalat(page);
  await page.addInitScript((s) => localStorage.setItem("kgd:stats", JSON.stringify(s)), PROGRES);
  await buka(page);
  await expect(page.locator(KANVAS)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#bannerCv")).toBeHidden();
  expect(galat).toEqual([]);
});

test("7. Three.js tidak dimuat saat membuka kuis langsung @baru", async ({ page }) => {
  const minta = [];
  page.on("request", (r) => minta.push(new URL(r.url()).pathname));
  await buka(page, "a-map");
  await page.waitForTimeout(1500);
  expect(minta.filter((u) => /globe\.js|vendor\//.test(u))).toEqual([]);
});

test("7. tanpa WebGL, gambar peta cadangan muncul @baru", async ({ page }) => {
  await page.addInitScript(() => {
    const asli = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (j, ...a) {
      return /webgl/.test(j) ? null : asli.call(this, j, ...a);
    };
  });
  await buka(page);
  await page.waitForTimeout(1500);
  await expect(page.locator("#bannerCv")).toBeVisible();
  const ada = await page.evaluate(() => {
    const c = document.querySelector("#bannerCv"),
      d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 400) if (d[i]) n++;
    return n;
  });
  expect(ada).toBeGreaterThan(50);
});

test("7. globe dibuang saat masuk kuis dan muncul lagi di menu @baru", async ({ page }) => {
  await buka(page);
  await expect(page.locator(KANVAS)).toBeVisible({ timeout: 20_000 });
  await page.locator('a[href^="#a-type@"]').first().click();
  await expect(page.locator(KANVAS)).toHaveCount(0);
  await page.locator("#backBtn").click();
  await expect(page.locator(KANVAS)).toBeVisible({ timeout: 20_000 });
});

test("7. tombol kembali bisa diklik di panah, judul, dan ujung kanannya @baru", async ({ page }) => {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    await page.setViewportSize({ width, height });
    for (const h of ["a-click@as", "a-flags@eu", "b-learn"])
      for (const di of [0.03, 0.5, 0.97]) {
        await buka(page, h);
        const k = await page.locator(".kiri").boundingBox();
        await page.mouse.click(k.x + k.width * di, k.y + k.height / 2);
        await expect(page.locator("#menu"), `${h} di ${di}, lebar ${width}`).toBeVisible();
      }
  }
});

/* ---------- 8. ukuran layar ---------- */
for (const w of [360, 390, 768, 1440])
  test(`8. tidak ada geser horizontal di ${w} px @baru`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: w < 700 ? 780 : 900 });
    for (const h of LAYAR) {
      await buka(page, h);
      const lebih = await page.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const keluar = [...document.querySelectorAll("body *")].filter((e) => {
          if (e.closest("svg, .chips, canvas, [hidden]")) return false;
          const r = e.getBoundingClientRect();
          return r.width && (r.right > W + 1 || r.left < -1);
        });
        return { geser: document.documentElement.scrollWidth - W, keluar: keluar.map((e) => e.id || e.className) };
      });
      expect(lebih, h || "menu").toEqual({ geser: 0, keluar: [] });
      await page.goto("about:blank");
    }
  });

test("8. di 390 px kotak jawaban ≥60% lebar, dan tetap terlihat saat keyboard terbuka @baru", async ({ page }) => {
  for (const h of ["a-map", "b-capitals", "a-type", "a-flags", "a-learn"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await buka(page, h);
    const kotak = page.locator(/flags/.test(h) ? "#gIn" : "#mIn");
    expect((await kotak.boundingBox()).width, h).toBeGreaterThanOrEqual(390 * 0.6);
    // Android Chrome mengecilkan halaman saat keyboard terbuka (interactive-widget=resizes-content)
    await page.setViewportSize({ width: 390, height: 430 });
    await kotak.focus();
    const b = await kotak.boundingBox();
    expect(b.y, h).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, h).toBeLessThanOrEqual(430);
    await page.goto("about:blank");
  }
});

test("8. di HP semua mode terlihat paling lama setelah satu kali gulir @baru", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await buka(page);
  const bawah = await page.locator('#modes a:visible').evaluateAll((a) => Math.max(...a.map((x) => x.getBoundingClientRect().bottom + scrollY)));
  expect(bawah).toBeLessThanOrEqual(844 * 2);
});

/* ---------- 9. aksesibilitas ---------- */
for (const t of ["light", "dark"])
  test(`9. axe: kontras dan struktur, mode ${t} @baru`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: t });
    for (const h of LAYAR) {
      await buka(page, h);
      if (h === "a-learn") {
        await page.locator("#mIn").fill("Jakarta");
        await page.keyboard.press("Enter");
      }
      await page.addScriptTag({ path: AXE });
      const v = await page.evaluate(async () =>
        (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target + " " + (n.any[0]?.message || "")).join(" | ")}`),
      );
      expect(v, h || "menu").toEqual([]);
      await page.goto("about:blank");
    }
  });

test("9. target sentuh ≥44 px di HP @baru", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const h of LAYAR) {
    await buka(page, h);
    const kecil = await page.locator("button:visible, a:visible, select:visible, label.btn:visible, input:visible:not([type=file])").evaluateAll((els) =>
      els.map((e) => [e.id || e.textContent.trim().slice(0, 30), e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(([n, r]) => `${n} ${Math.round(r.width)}×${Math.round(r.height)}`),
    );
    expect(kecil, h || "menu").toEqual([]);
    await page.goto("about:blank");
  }
});

test("9. alur utama lewat keyboard saja, fokus terlihat @baru", async ({ page }) => {
  await buka(page);
  let sampai = false;
  for (let i = 0; i < 40 && !sampai; i++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => {
      const e = document.activeElement,
        c = getComputedStyle(e);
      return { href: e.getAttribute("href") || "", garis: c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2, nama: e.id || e.textContent.trim().slice(0, 20) };
    });
    expect(s.garis, "fokus terlihat di " + s.nama).toBe(true);
    sampai = s.href.startsWith("#a-type@");
  }
  expect(sampai).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator("#mIn")).toBeFocused();
  await page.keyboard.type("Japan");
  await expect(page.locator("#qScore")).toHaveText("1/197");
});

test("9. modal: fokus masuk, terkurung, Esc menutup, fokus kembali @baru", async ({ page }) => {
  await buka(page, "a-type");
  await page.locator("#giveBtn").focus();
  await page.keyboard.press("Enter");
  for (let i = 0; i < 6; i++) {
    expect(await page.evaluate(() => !!document.activeElement.closest("#dlg"))).toBe(true);
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#modal")).toBeHidden();
  expect(await page.evaluate(() => document.activeElement.id)).toBe("giveBtn");
  // setelah ditutup, Tab kembali biasa: keluar dari tombol asalnya
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement.id)).not.toBe("giveBtn");
});

const diDlg = (page) =>
  page.evaluate(() => {
    const e = document.activeElement;
    return e.closest("#dlg") ? e.dataset.act || e.id || e.className : "DI LUAR: " + (e.id || e.tagName);
  });
test("9. modal: Tab berputar dua arah, juga setelah tulisannya diklik @baru", async ({ page }) => {
  await buka(page, "a-type");
  await page.locator("#mIn").fill("Japan");
  await page.keyboard.press("Enter");
  await page.locator("#giveBtn").click();
  await expect(page.getByRole("dialog", { name: "Give up now?" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Gave up" })).toBeVisible();
  // daftar 196 negara yang terlewat bisa dicapai dan digulir tanpa mouse
  const urut = [await diDlg(page)];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    urut.push(await diDlg(page));
  }
  expect(urut).toEqual(["again", "lst", "menu", "close", "again"]);
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+Tab");
  expect(await diDlg(page)).toBe("lst");
  await page.keyboard.press("End");
  await expect.poll(() => page.evaluate(() => document.querySelector("#dlg .lst").scrollTop)).toBeGreaterThan(500);
  await page.keyboard.press("Shift+Tab");
  expect(await diDlg(page)).toBe("again");
  await page.locator("#dlg h2").click();
  await page.keyboard.press("Tab");
  expect(await diDlg(page)).toBe("lst");
});

test("9. modal: fokus kembali ke kartu, tombol, dan kotak isian asalnya @baru", async ({ page }) => {
  const kini = () => page.evaluate(() => document.activeElement.id || document.activeElement.getAttribute("href") || document.activeElement.tagName);
  await buka(page, "a-type@sa");
  for (const n of ["Brazil", "Peru"]) {
    await page.locator("#mIn").fill(n);
    await page.keyboard.press("Enter");
  }
  await page.locator("#backBtn").click();
  // dialog Resume: menu digambar ulang saat dibuka dan saat ditutup
  await page.locator('.chip[data-sec="A"][data-r="sa"]').click();
  await page.locator('#cardsA .card[href="#a-type@sa"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Resume quiz?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#$|\/$/);
  await expect.poll(kini).toBe("#a-type@sa");
  // dialog yang digantikan dialog lain: kembali ke tombol yang pertama
  await page.evaluate(() => (document.querySelector("#sySec").open = true));
  await page.locator("#syPaste").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#syIn")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  expect(await diDlg(page)).toBe("syDoImport");
  await page.keyboard.press("Escape");
  expect(await kini()).toBe("syPaste");
  // kuis selesai dari kotak jawaban
  await page.goto("/#a-type@sa");
  await page.locator('[data-act="resume"]').click();
  await expect(page.locator("#mIn")).toBeFocused();
  for (const n of ["Argentina", "Bolivia", "Chile", "Colombia", "Ecuador", "Guyana", "Paraguay", "Suriname", "Uruguay", "Venezuela"]) {
    await page.locator("#mIn").fill(n);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("dialog", { name: "Finished!" })).toBeVisible();
  await page.locator('#dlg [data-act="close"]').click();
  expect(await kini()).toBe("mIn");
});

test("9. modal di HP: keyboard tidak muncul sendiri setelah dialog ditutup @baru", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" }),
    page = await ctx.newPage();
  await buka(page, "a-type@sa");
  await page.locator("#mIn").tap();
  for (const n of ["Argentina", "Bolivia", "Brazil", "Chile", "Colombia", "Ecuador", "Guyana", "Paraguay", "Peru", "Suriname", "Uruguay", "Venezuela"]) {
    await page.locator("#mIn").fill(n);
    await page.keyboard.press("Enter");
  }
  await page.locator('#dlg [data-act="close"]').tap();
  await expect(page.locator("#modal")).toBeHidden();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.activeElement.matches("input, textarea"))).toBe(false);
  await ctx.close();
});

/* ---------- 10. performa ---------- */
/* Versi lama, diukur dengan server dan cara yang sama (gzip), ditambah huruf Rubik dari Google:
   css 872 B + woff2 latin 35.348 B. Peta (map.json) dihitung di kedua versi, walaupun di versi
   baru peta baru diminta bersama globe. */
const LAMA_BYTE = { semua: 448_138, tanpaPeta: 86_518 };
// daftar nama yang diterima boleh bertambah: yang dibatasi di sini berat tampilannya
const padat = (s) => gzipSync(s).length;
const TAMBAHAN_NAMA =
  padat(readFileSync(resolve(AKAR, "data/entities.json"))) - padat(execFileSync("git", ["show", "8d26804:data/entities.json"], { cwd: AKAR, maxBuffer: 1e7 }));
test("10. sebelum globe, berkas awal menu tidak lebih berat dari versi lama @baru", async ({ page }) => {
  const berat = {};
  page.on("response", (r) => (berat[new URL(r.url()).pathname] = +(r.headers()["content-length"] || 0)));
  await buka(page);
  await page.locator(KANVAS).waitFor({ timeout: 20_000 });
  const jumlah = (re) => Object.entries(berat).reduce((s, [u, n]) => s + (re.test(u) ? 0 : n), 0);
  const semua = jumlah(/globe\.js|vendor\/|icon-|webmanifest/),
    tanpaPeta = jumlah(/globe\.js|vendor\/|icon-|webmanifest|map\.json/);
  console.log(`berkas awal: ${semua} B, ${TAMBAHAN_NAMA} B di antaranya nama tambahan (tanpa peta ${tanpaPeta} B), globe ${berat["/globe.js"] + berat["/vendor/three.js"]} B`);
  expect(semua).toBeLessThanOrEqual(LAMA_BYTE.semua + TAMBAHAN_NAMA);
  expect(tanpaPeta).toBeLessThanOrEqual(LAMA_BYTE.tanpaPeta + TAMBAHAN_NAMA);
});

test("10. tidak ada galat di konsol di semua layar @baru", async ({ page }) => {
  const galat = pantauGalat(page);
  for (const h of LAYAR) {
    await buka(page, h);
    await page.waitForTimeout(400);
  }
  expect(galat).toEqual([]);
});

/* ---------- keadaan lain ---------- */
test("offline: menu memberi tahu apa yang masih bisa dimainkan @baru", async ({ page, context }) => {
  await buka(page);
  await expect(page.locator("#luring")).toBeHidden();
  await context.setOffline(true);
  await expect(page.locator("#luring")).toBeVisible();
  await context.setOffline(false);
  await expect(page.locator("#luring")).toBeHidden();
});

test("status benar, salah, dan terlewat berbeda tanpa melihat warna @baru", async ({ page }) => {
  await buka(page, "a-flags@sa");
  const isi = (k) => page.locator(`.tile.${k} .th`).first().evaluate((e) => getComputedStyle(e, "::after").content);
  const c = await page.locator(".tile.cur").getAttribute("data-c");
  await page.locator("#gIn").fill(byC[c].n);
  await page.keyboard.press("Enter");
  await page.locator("#gIn").fill("zzzz");
  await page.keyboard.press("Enter");
  await page.locator("#giveBtn").click();
  await page.locator('[data-act="give"]').click();
  const tanda = [await isi("ok"), await isi("no"), await isi("miss")];
  expect(new Set(tanda).size).toBe(3);
  expect(tanda).not.toContain("none");
  await expect(page.locator(`.tile[data-c="${c}"]`)).toHaveAttribute("aria-label", `${byC[c].n}, correct`);
  await page.goto("about:blank");
  await buka(page, "a-type");
  const garis = await page.evaluate(() => {
    const p = document.querySelector("#mapSvg path");
    return ["ok", "no", "miss"].map((k) => (p.setAttribute("class", k), getComputedStyle(p).strokeDasharray));
  });
  expect(new Set(garis).size).toBe(3);
});

test("kaca: teks di atasnya terbaca di atas warna peta mana pun @baru", () => {
  const css = readFileSync(resolve(AKAR, "css/token.css"), "utf8"),
    ui = readFileSync(resolve(AKAR, "css/ui.css"), "utf8"),
    jenuh = Math.max(...[...ui.matchAll(/saturate\(([\d.]+)\)/g)].map((m) => +m[1]));
  const warna = (nama, i) => {
    const m = new RegExp(`--${nama}: light-dark\\((#\\w+|rgb\\([^)]*\\)), (#\\w+|rgb\\([^)]*\\))\\)`).exec(css)[i + 1];
    if (m[0] === "#") return [1, 3, 5].map((k) => parseInt(m.slice(k, k + 2), 16)).concat(1);
    return m.match(/[\d.]+/g).map(Number);
  };
  const tumpuk = (atas, bawah) => bawah.map((v, i) => atas[i] * atas[3] + v * (1 - atas[3]));
  const jenuhkan = (c) => {
    const abu = 0.213 * c[0] + 0.715 * c[1] + 0.072 * c[2];
    return c.slice(0, 3).map((v) => Math.min(255, Math.max(0, abu + (v - abu) * jenuh)));
  };
  const terang = (c) => c.slice(0, 3).reduce((t, v, i) => t + [0.2126, 0.7152, 0.0722][i] * ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
  const kontras = (a, b) => (Math.max(terang(a), terang(b)) + 0.05) / (Math.min(terang(a), terang(b)) + 0.05);
  const buruk = [];
  for (const mode of [0, 1])
    for (const kaca of ["kaca", "kaca-bg", "kaca-dlg"])
      for (const alas of ["sea", "q", "lain", "ok", "no", "miss", "sel"])
        for (const teks of ["ink", "mute-kaca", "ok-kaca", "no-kaca"]) {
          const belakang = jenuhkan(warna(alas, mode)),
            k = kontras(warna(teks, mode), tumpuk(warna(kaca, mode), kaca === "kaca-dlg" ? tumpuk(warna("tirai", mode), belakang) : belakang));
          if (k < 4.5) buruk.push(`${mode ? "gelap" : "terang"} ${teks} di ${kaca} di atas ${alas}: ${k.toFixed(2)}`);
        }
  expect(buruk).toEqual([]);
});

test("kaca dan kilau: ada di semua panel, hijau atau merah setelah menjawab, padam kalau diminta @baru", async ({ page }) => {
  const gaya = (s) => page.locator(s).evaluate((e) => ((e = getComputedStyle(e)), { kabur: e.backdropFilter, alas: e.backgroundColor, kilau: e.boxShadow }));
  const token = (n) => page.evaluate((n) => { const e = document.body.appendChild(document.createElement("i")); e.style.color = `var(${n})`; const c = getComputedStyle(e).color; e.remove(); return c; }, n);
  const jawab = (t) => page.locator("#mIn").fill(t).then(() => page.keyboard.press("Enter"));
  await buka(page, "a-map");
  const panel = [".kiri", ".kanan", ".zoom", ".mleg", "#vMap .bar"];
  for (const s of panel) {
    const g = await gaya(s);
    expect(g.kabur, s).toMatch(/blur/);
    expect(g.alas, s).toMatch(/0\.\d+\)$/);
    expect(g.kilau, s).toContain(await token("--kilau"));
  }
  await jawab(byC[await terpilih(page, "A")].n);
  expect((await gaya("#vMap .bar")).kilau).toContain(await token("--kilau-ok"));
  await jawab("zzzz");
  expect((await gaya("#vMap .bar")).kilau).toContain(await token("--kilau-no"));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
  for (const s of panel) {
    const g = await gaya(s);
    expect(g.kabur, s).toBe("none");
    expect(g.alas, s).toBe(await token("--papan"));
  }
});
