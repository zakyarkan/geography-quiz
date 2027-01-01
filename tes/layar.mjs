/* Tangkapan layar semua keadaan, disimpan di tes/layar/<nama>/.
   node layar.mjs [nama] [saringan]     LAMA=1 untuk versi lama */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { LAMA, byC, MAP, terpilih } from "./bantu.mjs";

const nama = process.argv[2] || (LAMA ? "lama" : "baru"),
  saring = new RegExp(process.argv[3] || "."),
  PORT = 4200 + (process.pid % 700), // beda tiap proses, supaya bisa dijalankan bersamaan
  KE = resolve(import.meta.dirname, "layar", nama);
mkdirSync(KE, { recursive: true });
const srv = spawn("node", [resolve(import.meta.dirname, "server.mjs")], { env: { ...process.env, PORT, REF: LAMA ? process.env.REF || "8d26804" : "" } });
await new Promise((r) => srv.stdout.once("data", r));

const UKURAN = { hp: { width: 390, height: 844 }, pc: { width: 1440, height: 900 } };
const PROGRES = {
  "kgd:best2:a-map@all": { s: 181, n: 197, t: 1284 },
  "kgd:best2:a-capitals@all": { s: 122, n: 197, t: 1810 },
  "kgd:best2:b-flags@all": { s: 90, n: 247, t: 2400 },
  "kgd:stats": { "a-map": {}, "a-capitals": { KI: [3, 3], BT: [2, 5], BF: [2, 3] } },
};
Object.values(byC).forEach((e, i) => {
  if (e.g !== "ter" && i % 5 !== 3) PROGRES["kgd:stats"]["a-map"][e.c] = i % 6 === 1 ? [3, 4] : [1, 5];
});
// satu kuis yang belum selesai, supaya tombol Resume ikut terlihat
const neg = Object.values(byC).filter((e) => e.g !== "ter").map((e) => e.c);
PROGRES["kgd:save:a-capitals@all"] = { v: 2, n: 197, st: Object.fromEntries(neg.map((c, i) => [c, i < 84 ? (i % 7 === 3 ? "no" : "ok") : "q"])), typed: {}, el: 640, order: null, cur: null, tries: 0 };
// pengacak dengan benih tetap, supaya soal di tiap tangkapan sama dan bisa dibandingkan
const BENIH = () => {
  let a = 7;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const jawab = async (p, n) => {
  for (let i = 0; i < n; i++) {
    const c = await terpilih(p, "A");
    await p.locator("#mIn").fill(i % 6 === 4 ? "zzzz" : byC[c].n);
    await p.keyboard.press("Enter");
  }
  await p.waitForTimeout(700);
};
const LAYAR = {
  "menu-baru": { isi: {}, hash: "", penuh: true },
  menu: { isi: PROGRES, hash: "" },
  "menu-penuh": { isi: PROGRES, hash: "", penuh: true },
  "peta-mulai": { hash: "a-map", lalu: (p) => p.waitForTimeout(700) },
  "peta-main": { hash: "a-map", lalu: (p) => jawab(p, 90) },
  "peta-dunia": { hash: "a-map", lalu: async (p) => (await jawab(p, 90), await p.locator("#zReset").click(), await p.waitForTimeout(1500)) },
  "peta-b": { hash: "b-map", lalu: (p) => p.waitForTimeout(700) },
  "kisi-bendera": { hash: "a-flags", kisi: 25 },
  "kisi-bentuk": { hash: "a-shapes", kisi: 9 },
  learn: { hash: "b-learn", lalu: async (p) => { await p.locator("#mIn").fill("Crimea"); await p.keyboard.press("Enter"); await p.waitForTimeout(900); } },
  hasil: { hash: "a-map@sa", lalu: async (p) => { await jawab(p, 9); await p.locator("#giveBtn").click(); await p.locator('[data-act="give"]').click(); await p.waitForTimeout(400); } },
};
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const kerja = [];
for (const [l, x] of Object.entries(LAYAR)) for (const u in UKURAN) for (const t of ["light", "dark"]) if (saring.test(`${l}-${u}-${t}`)) kerja.push([l, x, u, t]);
async function satu([l, x, u, t]) {
  const ctx = await br.newContext({ viewport: UKURAN[u], colorScheme: t, deviceScaleFactor: +(process.env.SKALA || 1), hasTouch: u === "hp", isMobile: u === "hp", serviceWorkers: "block" }),
    p = await ctx.newPage();
  await p.addInitScript(BENIH);
  if (x.isi) await p.addInitScript((d) => { for (const k in d) localStorage.setItem(k, JSON.stringify(d[k])); }, x.isi);
  await p.goto(`http://localhost:${PORT}/${x.hash ? "#" + x.hash : ""}`);
  if (process.env.GANTI) await p.addStyleTag({ content: process.env.GANTI });
  if (!x.hash) await p.waitForTimeout(1800);
  else if (x.kisi) {
    await p.locator(".tile").first().waitFor();
    for (let i = 0; i < x.kisi; i++) {
      const c = await p.locator(".tile.cur").getAttribute("data-c");
      await p.locator("#gIn").fill(i % 5 === 3 ? "zzzz" : byC[c].n);
      await p.keyboard.press("Enter");
    }
    await p.waitForTimeout(700);
  } else {
    await p.locator("#mLoad").waitFor({ state: "hidden" });
    await x.lalu(p);
  }
  await p.screenshot({ path: resolve(KE, `${l}-${u}-${t}.png`), fullPage: !!x.penuh });
  await ctx.close();
}
await Promise.all([0, 1, 2].map(async () => { for (let k; (k = kerja.shift()); ) await satu(k).catch((e) => console.error(k[0], k[2], k[3], e.message.split("\n")[0])); }));
await br.close();
srv.kill();
console.log("tersimpan di " + KE);
