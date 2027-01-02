/* Sinkronisasi opsional lewat akun Google. Firebase diganti tiruan di memori, jadi tes ini tidak butuh
   jaringan atau proyek Firebase. Aturan aksesnya sendiri ada di docs/firestore.rules. */
import { test, expect } from "@playwright/test";
import { buka, pantauGalat } from "./bantu.mjs";

const TIRUAN = `
  const S = () => JSON.parse(localStorage.getItem("tes:akun") || "null"), dengar = [];
  const auth = { get currentUser() { return S(); }, authStateReady: async () => {} };
  const kabari = () => dengar.forEach((f) => f(S()));
  export const initializeApp = (c) => c, initializeAuth = () => auth, getFirestore = () => ({});
  export const indexedDBLocalPersistence = 1, browserLocalPersistence = 2, browserPopupRedirectResolver = 3;
  export class GoogleAuthProvider { setCustomParameters() {} }
  export const onAuthStateChanged = (a, f) => dengar.push(f);
  export const signInWithPopup = async () => {
    const u = window.__pilih;
    if (typeof u === "string") throw { code: u };
    localStorage.setItem("tes:akun", JSON.stringify(u)); kabari(); return { user: u };
  };
  export const signOut = async () => { localStorage.removeItem("tes:akun"); kabari(); };
  export const collection = (db, ...p) => p.join("/"), doc = (c, k) => [c, k];
  export const setDoc = ([c, k], isi) => window.awan(c, k, isi);
  export const onSnapshot = (c, o, f) => {
    let lalu = null, mati = false;
    (async () => { while (!mati) {
      const kini = await window.awan(c), buat = (k) => ({ id: k, data: () => kini[k] });
      const beda = Object.keys(kini).filter((k) => !lalu || JSON.stringify(lalu[k]) !== JSON.stringify(kini[k]));
      if (!mati && (!lalu || beda.length)) f({ metadata: { fromCache: false }, docs: Object.keys(kini).map(buat), docChanges: () => beda.map((k) => ({ type: "modified", doc: buat(k) })) });
      lalu = kini; await new Promise((r) => setTimeout(r, 100));
    } })();
    return () => { mati = true; };
  };`;
const ANI = { uid: "ani", email: "ani@contoh.test" },
  BUDI = { uid: "budi", email: "budi@contoh.test" };
const skor = (s) => JSON.stringify({ s, n: 197, t: 900 });
const SKOR = "kgd:best2:a-map@all";

async function perangkat(browser, baseURL, awan, isi = {}) {
  const ctx = await browser.newContext({ baseURL, serviceWorkers: "block" });
  await ctx.exposeBinding("awan", (_, c, k, d) => {
    awan[c] ||= {};
    if (k) awan[c][k] = d;
    return awan[c];
  });
  await ctx.route("**/vendor/firebase.js", (r) => r.fulfill({ contentType: "text/javascript", body: TIRUAN }));
  await ctx.route("**/firebase-config.js", (r) => r.fulfill({ contentType: "text/javascript", body: 'export const CONFIG = { projectId: "tes" };' }));
  const page = await ctx.newPage();
  await page.addInitScript((d) => {
    if (!sessionStorage.sudah) for (const k in d) localStorage.setItem(k, d[k]);
    sessionStorage.sudah = 1;
  }, isi);
  await buka(page);
  return page;
}
const masuk = async (page, u) => {
  await page.evaluate((u) => (window.__pilih = u), u);
  if (!(await page.locator("#setMasuk").isVisible())) await page.locator("#setBtn").click();
  await page.locator("#setMasuk").click();
};
const ambil = (page, k) => page.evaluate((k) => localStorage.getItem(k), k);
const skorDi = async (page) => JSON.parse((await ambil(page, SKOR)) || "{}").s;

test("bawaannya tanpa akun: tidak ada Firebase, tidak ada permintaan keluar @baru", async ({ page, baseURL }) => {
  const minta = [];
  page.on("request", (r) => minta.push(r.url()));
  const galat = pantauGalat(page);
  await buka(page);
  await page.waitForTimeout(500);
  expect(minta.filter((u) => /firebase|sinkron/.test(u) || !/^(blob|data):/.test(u) && !u.startsWith(baseURL))).toEqual([]);
  expect(await ambil(page, "kgd:google")).toBeNull();
  await page.locator("#setBtn").click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#setBtn")).toBeFocused();
  expect(minta.filter((u) => !/^(blob|data):/.test(u) && !u.startsWith(baseURL))).toEqual([]);
  expect(galat).toEqual([]);
});

test("dua perangkat, satu akun: skor terbaik, Resume, dan statistik sama @baru", async ({ browser, baseURL }) => {
  const awan = {},
    hp = await perangkat(browser, baseURL, awan, { [SKOR]: skor(150), "kgd:stats": JSON.stringify({ "a-map": { KI: [3, 4] } }) }),
    pc = await perangkat(browser, baseURL, awan, { [SKOR]: skor(181) });
  await masuk(hp, ANI);
  await expect(hp.locator("#setel")).toContainText("ani@contoh.test");
  await expect(hp.locator("#setel .systat")).toContainText("Synced with your Google account");
  await masuk(pc, ANI);
  await expect.poll(() => skorDi(hp)).toBe(181);
  await expect.poll(() => ambil(pc, "kgd:stats")).toBe(JSON.stringify({ "a-map": { KI: [3, 4] } }));
  expect(Object.keys(awan)).toEqual(["pemain/ani/progres"]);

  // kuis yang dimulai di PC bisa dilanjutkan di HP
  await pc.keyboard.press("Escape");
  await pc.goto("/#a-type@sa");
  await pc.locator("#mLoad").waitFor({ state: "hidden" });
  await pc.locator("#mIn").fill("Peru");
  await pc.keyboard.press("Enter");
  await expect(pc.locator("#qScore")).toHaveText("1/12");
  await hp.keyboard.press("Escape");
  await expect(hp.locator("#utama")).toContainText("Resume Free typing", { timeout: 12_000 });

  // tetap tersambung setelah halaman dibuka lagi
  await pc.goto("/#");
  await pc.reload();
  await expect(pc.locator("#sySec .systat")).toContainText("Synced with your Google account");
});

test("keluar: progres tetap di perangkat dan tidak lagi dikirim @baru", async ({ browser, baseURL }) => {
  const awan = {},
    p = await perangkat(browser, baseURL, awan, { [SKOR]: skor(150) });
  await masuk(p, ANI);
  await expect.poll(() => Object.keys(awan["pemain/ani/progres"] || {})).toEqual([SKOR]);
  await p.locator("#setKeluar").click();
  await expect(p.locator("#setMasuk")).toBeVisible();
  expect(await skorDi(p)).toBe(150);
  const kirim = JSON.stringify(awan);
  await p.goto("/#a-type@sa");
  await p.locator("#mLoad").waitFor({ state: "hidden" });
  await p.locator("#mIn").fill("Peru");
  await p.keyboard.press("Enter");
  await p.goto("/#");
  await p.waitForTimeout(5500);
  expect(JSON.stringify(awan)).toBe(kirim);
});

for (const [tombol, harap] of [["#setGabung", 150], ["#setGanti", 90]])
  test(`ganti akun bertanya dulu soal progres di perangkat: ${tombol} @baru`, async ({ browser, baseURL }) => {
    const awan = { "pemain/budi/progres": { [SKOR]: { v: skor(90), t: 5 } } },
      p = await perangkat(browser, baseURL, awan, { [SKOR]: skor(150) });
    await masuk(p, ANI);
    await expect.poll(() => Object.keys(awan["pemain/ani/progres"] || {})).toEqual([SKOR]);
    await p.locator("#setKeluar").click();
    await masuk(p, BUDI);
    await expect(p.locator("#dlg")).toContainText("Use the progress on this device?");
    expect(JSON.parse(awan["pemain/budi/progres"][SKOR].v).s).toBe(90); // belum ada yang dikirim
    await p.locator(tombol).click();
    await expect(p.locator("#setel")).toContainText("budi@contoh.test");
    await expect.poll(() => skorDi(p)).toBe(harap);
    await expect.poll(() => JSON.parse(awan["pemain/budi/progres"][SKOR].v).s).toBe(harap);
    expect(JSON.parse(awan["pemain/ani/progres"][SKOR].v).s).toBe(150);
  });

test("jendela Google ditutup atau diblokir: pesan jelas, tetap bisa main @baru", async ({ browser, baseURL }) => {
  const p = await perangkat(browser, baseURL, {});
  await masuk(p, "auth/popup-blocked");
  await expect(p.locator("#setPesan")).toContainText("Allow pop-ups");
  await masuk(p, "auth/popup-closed-by-user");
  await expect(p.locator("#setPesan")).toHaveText("");
  await masuk(p, "auth/unauthorized-domain");
  await expect(p.locator("#setPesan")).toContainText("try again later");
  expect(await ambil(p, "kgd:google")).toBeNull();
});
