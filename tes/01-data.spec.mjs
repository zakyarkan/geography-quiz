import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { AKAR, E, MAP, FLAGS, SHAPES, SOAL, bagianA, buka, daftar } from "./bantu.mjs";

const hitung = (f) => E.filter(f).length;

test("1. berkas data dan CNAME tidak berubah dari main", () => {
  const beda = execFileSync("git", ["diff", "--name-only", "8d26804", "--", "data", "CNAME"], { cwd: AKAR, encoding: "utf8" })
    .split("\n")
    .filter((x) => x && x !== "data/extra.json");
  expect(beda).toEqual([]);
});

test("1. angka kontrol data", () => {
  expect(E.length).toBe(449);
  expect([hitung(bagianA), hitung((e) => !bagianA(e))]).toEqual([197, 252]);
  expect([hitung((e) => e.cap), hitung((e) => !e.cap)]).toEqual([406, 43]);
  expect([hitung((e) => e.o && !bagianA(e)), hitung((e) => e.o && bagianA(e))]).toEqual([252, 6]);
  expect(new Set(E.map((e) => e.r)).size).toBe(7);
  expect([FLAGS.length, FLAGS.filter((f) => f[2].startsWith("<")).length]).toEqual([446, 248]);
  expect(hitung((e) => !e.f)).toBe(3);
  expect(E.filter((e) => e.fs).map((e) => e.n)).toEqual(["Howland Island", "Jarvis Island"]);
  expect(SHAPES.length).toBe(197);
  expect(MAP.units.length).toBe(444);
  expect([hitung((e) => !e.m), hitung((e) => !e.m && e.hl)]).toEqual([14, 7]);
  const jum = (k) => E.reduce((s, e) => s + (e[k] || []).length, 0);
  expect([jum("al"), jum("ca")]).toEqual([871, 255]);
});

test("1. peta A berisi 1.341 path dan 174 lingkaran", async ({ page }) => {
  await buka(page, "a-type");
  expect(await page.locator("#board path").count()).toBe(1341);
  expect(await page.locator("#board circle").count()).toBe(174);
});

for (const [k, n] of Object.entries(SOAL))
  test(`2. jumlah soal ${k} = ${n}`, async ({ page }) => {
    expect(daftar(k).length).toBe(n);
    await buka(page);
    await expect(page.locator(`a[href^="#${k}@"]`).first()).toContainText(String(n));
    await buka(page, k);
    await expect(page.locator("#qScore")).toHaveText(`0/${n}`);
    if (/flags|shapes/.test(k)) await expect(page.locator("#gGrid .tile")).toHaveCount(n);
  });

for (const [k, n] of [["a-learn", 197], ["b-learn", 252]])
  test(`2. jumlah entitas ${k} = ${n}`, async ({ page }) => {
    await buka(page);
    await expect(page.locator(`a[href^="#${k}"]`).first()).toContainText(String(n));
    await buka(page, k);
    await expect(page.locator("#lList option:not([label])")).toHaveCount(n);
  });
