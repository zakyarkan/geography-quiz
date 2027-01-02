/* Alat bantu bersama untuk semua tes. Datanya dibaca langsung dari data/, tidak lewat app.js. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const LAMA = !!process.env.LAMA;
export const AKAR = resolve(import.meta.dirname, "..");
const baca = (f) => JSON.parse(readFileSync(resolve(AKAR, "data", f), "utf8"));
export const E = baca("entities.json");
export const MAP = baca("map.json");
export const FLAGS = baca("flags.json");
export const SHAPES = baca("shapes.json");
export const byC = Object.fromEntries(E.map((e) => [e.c, e]));
export const bagianA = (e) => e.g === "un" || e.g === "obs";

// angka kontrol dari dokumen tugas
export const SOAL = {
  "a-map": 197,
  "a-type": 197,
  "a-click": 197,
  "a-flags": 197,
  "a-capitals": 197,
  "a-shapes": 197,
  "b-map": 238,
  "b-type": 238,
  "b-click": 238,
  "b-flags": 247,
  "b-capitals": 204,
};
export const daftar = (k) =>
  E.filter(
    (e) =>
      bagianA(e) === (k[0] === "a") &&
      (/map|type|click|capitals/.test(k) ? e.m : true) &&
      (/capitals/.test(k) ? e.cap : true) &&
      (/flags/.test(k) ? e.f && !e.fs : true),
  );

/* pencocokan nama yang dipakai app.js, diambil langsung dari kodenya supaya tesnya tidak bisa berbeda sendiri */
export function pencocok() {
  const app = readFileSync(resolve(AKAR, "app.js"), "utf8"),
    kode = app.slice(app.indexOf("  const STOPW = new Set(["), app.indexOf("  const IDX = {"));
  return new Function("E", kode + "return { norm, ...buildIndex(nameList) };")(E);
}

/* buka satu mode dan tunggu sampai siap */
export async function buka(page, hash = "") {
  await page.goto("/" + (hash ? "#" + hash : ""));
  if (!hash) return page.locator("#menu").waitFor();
  if (/flags|shapes/.test(hash)) return page.locator("#gGrid .tile").first().waitFor();
  await page.locator("#mLoad").waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.querySelectorAll("#board .gu path").length > 1000);
}

/* kode tempat yang sedang dipilih di peta, dibaca dari warna statusnya */
export async function terpilih(page, sec) {
  const r = await page.evaluate(() => {
    const p = document.querySelector("#board .gu path.sel"),
      c = document.querySelector("#board .gc circle.sel");
    return { u: p ? +p.dataset.u : null, c: c ? c.dataset.c : null };
  });
  if (r.u != null) return MAP.units[r.u][sec === "A" ? 1 : 2];
  return r.c;
}

/* tetangga terdekat, dihitung ulang sendiri dari map.json */
const tengah = (c) => {
  const b = MAP.ent[c].bb;
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
};
export function jarak(a, b) {
  const p = tengah(a),
    q = tengah(b),
    vw = MAP.vb[2];
  let dx = Math.abs(p[0] - q[0]);
  dx = Math.min(dx, vw - dx);
  return dx * dx + (p[1] - q[1]) ** 2;
}

/* tunggu sampai peta berhenti bergerak: letaknya sama selama 200 ms */
const petaDiam = (page) =>
  page.evaluate(
    () =>
      new Promise((selesai) => {
        const svg = document.querySelector("#mapSvg"),
          letak = () => svg.getAttribute("viewBox") + svg.style.transform;
        let lalu = letak(),
          sejak = performance.now();
        const lihat = (t) => {
          if (letak() !== lalu) (lalu = letak()), (sejak = t);
          t - sejak > 200 ? selesai() : requestAnimationFrame(lihat);
        };
        requestAnimationFrame(lihat);
      }),
  );

/* cari satu titik layar yang tepat mengenai tempat c (path, bukan lingkaran) */
export const titikDi = async (page, c, sec) => {
  await petaDiam(page);
  return page.evaluate(
    ([us]) => {
      const r = document.querySelector("#board").getBoundingClientRect(),
        mau = new Set(us);
      for (let y = r.top + 6; y < r.bottom; y += 6)
        for (let x = r.left + 6; x < r.right; x += 6) {
          const el = document.elementFromPoint(x, y);
          if (el && el.tagName === "path" && el.dataset.u != null && mau.has(+el.dataset.u)) return { x, y };
        }
      return null;
    },
    [MAP.units.flatMap((u, i) => (u[sec === "A" ? 1 : 2] === c ? [i] : []))],
  );
};

/* kumpulkan galat konsol; permintaan huruf Google di versi lama diabaikan */
export function pantauGalat(page) {
  const g = [];
  page.on("pageerror", (e) => g.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const u = m.location().url || "";
    if (/fonts\.(googleapis|gstatic)\.com/.test(u + m.text())) return;
    g.push("console: " + m.text() + " " + u);
  });
  return g;
}
