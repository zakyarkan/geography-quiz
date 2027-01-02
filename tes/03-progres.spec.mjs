import { test, expect } from "@playwright/test";
import { inflateRawSync } from "node:zlib";
import { byC, buka, daftar } from "./bantu.mjs";

/* progres seperti yang tersimpan di HP teman-teman sekarang */
function progresLama() {
  const eu = daftar("a-flags").filter((e) => e.r === "eu").map((e) => e.c),
    sa = daftar("a-map").filter((e) => e.r === "sa").map((e) => e.c),
    isi = (cs, n) => Object.fromEntries(cs.map((c, i) => [c, i < n ? (i % 5 === 4 ? "no" : "ok") : "q"]));
  const d = {
    "kgd:best2:a-map@all": { s: 181, n: 197, t: 1284.5 },
    "kgd:best2:a-capitals@eu": { s: 40, n: 46, t: 377.2 },
    "kgd:best2:b-flags@all": { s: 90, n: 247, t: 2400 },
    "kgd:save:a-flags@eu": { v: 2, n: eu.length, st: isi(eu, 20), typed: { [eu[0]]: "x" }, el: 95.4, order: eu, cur: eu[20], tries: 0 },
    "kgd:save:a-map@all": null,
    "kgd:save:a-map@sa": { v: 2, n: sa.length, st: isi(sa, 5), typed: {}, el: 31, order: null, cur: null, tries: 0 },
    "kgd:stats": {
      "a-map": { FR: [1, 4], ID: [0, 5], KI: [6, 7], NR: [5, 7], TV: [4, 4] },
      "a-capitals": { KI: [3, 3], BT: [2, 5] },
      "b-flags": { EH: [2, 2] },
    },
  };
  const ls = {};
  for (const k in d) if (d[k]) ls[k] = JSON.stringify(d[k]);
  ls["kgd:stsel"] = JSON.stringify("a-capitals");
  ls["kgd:reg:A"] = JSON.stringify("eu");
  ls["kgd:reg:B"] = JSON.stringify("all");
  ls["kgd:meta"] = JSON.stringify(Object.fromEntries(Object.keys(ls).filter((k) => /best2|save|stats/.test(k)).map((k, i) => [k, 1790000000000 + i])));
  return ls;
}
const pasang = (page, ls) =>
  page.addInitScript((ls) => {
    if (sessionStorage.getItem("sudah")) return;
    sessionStorage.setItem("sudah", "1");
    for (const k in ls) localStorage.setItem(k, ls[k]);
  }, ls);
const semua = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));

test("5. progres lama terbaca utuh: skor, Resume, Most missed, filter", async ({ page }) => {
  const ls = progresLama();
  await pasang(page, ls);
  await buka(page);
  expect(await semua(page)).toEqual(ls);
  // filter A tersimpan di Eropa: skor ibu kota Eropa dan Resume bendera Eropa tampil
  await expect(page.locator('a[href="#a-capitals@eu"]')).toContainText("40/46");
  await expect(page.locator('a[href="#a-flags@eu"]:visible').first()).toContainText(/Resume/);
  // Most missed: mode terakhir yang dipilih, urutannya sama
  await expect(page.locator("#stSel")).toHaveValue("a-capitals");
  await expect(page.locator("#stList li")).toHaveCount(2);
  await expect(page.locator("#stList li").first()).toContainText("Tarawa");
  await page.locator("#stSel").selectOption("a-map");
  await expect(page.locator("#stList li")).toHaveCount(4);
  await expect(page.locator("#stList li").first()).toContainText(byC.KI.n);
  await expect(page.locator("#stList li").first()).toContainText("6× of 7");
});

test("5. Resume melanjutkan soal yang sama", async ({ page }) => {
  const ls = progresLama(),
    sv = JSON.parse(ls["kgd:save:a-flags@eu"]);
  await pasang(page, ls);
  await page.goto("/#a-flags@eu");
  await expect(page.locator("#dlg")).toContainText("20 of 46");
  await page.locator('[data-act="resume"]').click();
  await expect(page.locator("#qScore")).toHaveText("16/46");
  expect(await page.locator(".tile.cur").getAttribute("data-c")).toBe(sv.cur);
  expect(await page.locator("#gGrid .tile").evaluateAll((t) => t.map((x) => x.dataset.c))).toEqual(sv.order);
  await expect(page.locator(".tile.no")).toHaveCount(4);
});

test("5. Practice these hanya berisi soal yang sering salah", async ({ page }) => {
  await pasang(page, progresLama());
  await buka(page);
  await page.locator("#stSel").selectOption("a-map");
  await page.locator("#stPlay").click();
  await expect(page.locator("#qScore")).toHaveText("0/4");
});

test("Most missed: lima teratas, sisanya lewat tombol, latihan tetap memakai semuanya @baru", async ({ page }) => {
  const cs = daftar("a-map").slice(0, 30).map((e) => e.c);
  await pasang(page, { "kgd:stats": JSON.stringify({ "a-map": Object.fromEntries(cs.map((c) => [c, [1, 1]])), "a-capitals": { KI: [1, 1] } }), "kgd:stsel": JSON.stringify("a-map") });
  await buka(page);
  const baris = page.locator("#stList li"),
    lagi = page.locator("#stMore");
  await expect(baris).toHaveCount(5);
  await lagi.click();
  await expect(baris).toHaveCount(20);
  await expect(lagi).toHaveText("Show fewer");
  await lagi.click();
  await expect(baris).toHaveCount(5);
  await expect(lagi).toHaveText("Show all 20");
  await page.locator("#stSel").selectOption("a-capitals");
  await expect(baris).toHaveCount(1);
  await expect(lagi).toBeHidden();
  await page.locator("#stSel").selectOption("a-map");
  await page.locator("#stPlay").click();
  await expect(page.locator("#qScore")).toHaveText("0/20");
});

test("5. kode progres berisi data yang sama, dan bisa digabung di perangkat lain", async ({ page, browser, baseURL }) => {
  const ls = progresLama(),
    meta = JSON.parse(ls["kgd:meta"]);
  await pasang(page, ls);
  await buka(page);
  await page.locator("#syCopy").click();
  const kode = await page.locator("#syCode").inputValue();
  expect(kode).toMatch(/^KGD1\./);
  const isi = JSON.parse(inflateRawSync(Buffer.from(kode.slice(5), "base64")).toString("utf8"));
  const mau = Object.fromEntries(Object.keys(meta).map((k) => [k, [ls[k], meta[k]]]));
  expect(isi.d).toEqual(mau);

  const lain = await (await browser.newContext({ baseURL, serviceWorkers: "block" })).newPage();
  await lain.addInitScript(() => {
    if (!localStorage.length) localStorage.setItem("kgd:best2:a-map@all", JSON.stringify({ s: 190, n: 197, t: 900 }));
  });
  await buka(lain);
  await lain.locator("#syPaste").click();
  await lain.locator("#syIn").fill(kode);
  await lain.locator("#syDoImport").click();
  await expect(lain.locator("#dlg")).toContainText("Progress merged");
  const hasil = await semua(lain);
  expect(JSON.parse(hasil["kgd:best2:a-map@all"]).s).toBe(190); // skor terbaik menang
  expect(hasil["kgd:save:a-flags@eu"]).toBe(ls["kgd:save:a-flags@eu"]);
  expect(JSON.parse(hasil["kgd:stats"])["a-map"].KI).toEqual([6, 7]);
});

test("5. kunci dari versi paling lama (bahasa Indonesia) ikut dipindahkan", async ({ page }) => {
  await pasang(page, {
    "kgd:best2:a-peta@all": JSON.stringify({ s: 100, n: 197, t: 900 }),
    "kgd:stats": JSON.stringify({ "a-ibukota": { KI: [1, 2] } }),
  });
  await buka(page);
  const ls = await semua(page);
  expect(JSON.parse(ls["kgd:best2:a-map@all"]).s).toBe(100);
  expect(ls["kgd:best2:a-peta@all"]).toBeUndefined();
  expect(JSON.parse(ls["kgd:stats"])["a-capitals"].KI).toEqual([1, 2]);
});

test("5. kuis yang sedang dikerjakan tersimpan dengan bentuk data yang sama", async ({ page }) => {
  await buka(page, "a-map@sa");
  await page.locator("#mIn").fill("zzzz");
  await page.keyboard.press("Enter");
  const sv = JSON.parse((await semua(page))["kgd:save:a-map@sa"]);
  expect(Object.keys(sv).sort()).toEqual(["cur", "el", "n", "order", "st", "tries", "typed", "v"]);
  expect([sv.v, sv.n, Object.values(sv.st).filter((x) => x === "no").length]).toEqual([2, 12, 1]);
});

test("hash lama tetap membuka mode yang benar", async ({ page }) => {
  for (const [h, judul] of [["a-map@eu", "Name the countries"], ["b-learn", "Learn the territories"], ["a-bendera@eu", "Country flags"]]) {
    await page.goto("/#" + h);
    await expect(page.locator("#qTitle")).toContainText(judul);
    await page.goto("about:blank");
  }
});
