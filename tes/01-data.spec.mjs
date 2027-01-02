import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AKAR, byC, E, MAP, FLAGS, SHAPES, SOAL, bagianA, buka, daftar, pencocok } from "./bantu.mjs";

const hitung = (f) => E.filter(f).length;

test("1. berkas data dan CNAME tidak berubah dari versi lama, kecuali nama lain di entities.json", () => {
  const beda = execFileSync("git", ["diff", "--name-only", "8d26804", "--", "data", "CNAME"], { cwd: AKAR, encoding: "utf8" })
    .split("\n")
    .filter((x) => x && x !== "data/extra.json" && x !== "data/entities.json");
  expect(beda).toEqual([]);
  // di entities.json hanya daftar "al" yang boleh bertambah, dan tidak ada nama lama yang hilang
  const lama = JSON.parse(execFileSync("git", ["show", "8d26804:data/entities.json"], { cwd: AKAR, encoding: "utf8", maxBuffer: 1e7 })),
    tanpaAl = (x) => x.map(({ al, ...sisa }) => sisa);
  expect(tanpaAl(E)).toEqual(tanpaAl(lama));
  E.forEach((e, i) => expect(e.al.slice(0, lama[i].al.length), e.n).toEqual(lama[i].al));
});

test("3. setiap nama lain diterima, hanya untuk satu tempat, dan tidak memperlambat nama yang benar", () => {
  const { norm, sets, owner } = pencocok();
  const masalah = [];
  for (const e of E)
    for (const a of e.al) {
      const n = norm(a.replace(/^!/, ""));
      if (!sets[e.c].has(n)) masalah.push(`${e.n}: "${a}" kosong atau juga dipakai tempat lain, jadi tidak pernah diterima`);
      else if (a[0] !== "!" && owner.get(n).size > 1) masalah.push(`${e.n}: "${a}" juga berarti ${[...owner.get(n)]}`);
      if (e.al.indexOf(a) !== e.al.lastIndexOf(a)) masalah.push(`${e.n}: "${a}" tertulis dua kali`);
    }
  /* Free typing menunggu 0,9 detik kalau yang diketik masih bisa jadi awalan nama lain.
     Nama resmi yang dulu langsung diterima harus tetap langsung diterima. Kecuali tiga yang terakhir:
     "marshallislands", "solomonislands", dan "vaticancity" tanpa spasi lebih baik diterima daripada dinilai salah. */
  const TUNGGU = new Set("BY BN DM FI GN NE PL RU WS SD US MH SB VA".split(" "));
  for (const e of E.filter(bagianA)) {
    const n = norm(e.n),
      lanjut = E.filter(bagianA).flatMap((x) => [...sets[x.c]]).filter((m) => m.length > n.length && m.startsWith(n));
    if (lanjut.length && !TUNGGU.has(e.c)) masalah.push(`"${e.n}" jadi tertunda karena ${lanjut}`);
  }
  // nama resmi boleh ditulis tanpa spasi, juga "Saint" dan "St"
  for (const e of E.filter(bagianA)) {
    const s = e.n.replace(/[\s-]+/g, "");
    for (const x of [s, s.replace(/^Saint/, "St")]) if (!sets[e.c].has(norm(x))) masalah.push(`${e.n}: "${x}" tanpa spasi ditolak`);
  }
  expect(masalah).toEqual([]);
  // tidak ada nama yang berarti dua negara. "Congo" saja berarti Republic of the Congo.
  expect([...owner].filter(([, c]) => [...c].filter((x) => bagianA(byC[x])).length > 1).map(([n, c]) => n + ":" + [...c])).toEqual([]);
  for (const [n, c] of Object.entries({ congo: "CG", kongo: "CG", drcongo: "CD", drc: "CD", congodr: "CD" })) expect([...owner.get(n)], n).toEqual([c]);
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
  expect(jum("ca")).toBe(255);
});

test("1. peta A berisi 1.341 path dan 174 lingkaran", async ({ page }) => {
  await buka(page, "a-type");
  expect(await page.locator("#mapSvg path").count()).toBe(1341);
  expect(await page.locator("#mapSvg circle").count()).toBe(174);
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
    await expect(page.locator(`.cards a[href="#${k}"]`)).toContainText(String(n));
    await buka(page, k);
    await expect(page.locator("#lList option:not([label])")).toHaveCount(n);
  });

/* ---------- bagian 4: setiap entitas lengkap di kartu Learn ---------- */
const REGION = { af: "Africa", na: "North & Central America", sa: "South America", as: "Asia", eu: "Europe", oc: "Oceania", an: "Antarctica" };
for (const sec of ["A", "B"])
  test(`Learn ${sec}: semua entitas tampil dengan bendera, ibu kota, benua, dan keterangannya @baru`, async ({ page }) => {
    await buka(page, sec === "A" ? "a-learn" : "b-learn");
    const pool = E.filter((e) => bagianA(e) === (sec === "A"));
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName(new URL("data/flags.json", location.href).href).length)).toBeGreaterThan(0);
    const kartu = await page.evaluate(async (nama) => {
      const inp = document.querySelector("#mIn"),
        form = document.querySelector("#mForm"),
        kotak = document.querySelector("#lCard"),
        hasil = [];
      for (const n of nama) {
        inp.value = n;
        form.requestSubmit();
        for (let i = 0; i < 200 && !document.querySelector("#lFlag")?.firstElementChild; i++) await new Promise((r) => setTimeout(r, 5));
        const dd = {};
        for (const dt of kotak.querySelectorAll("dt")) dd[dt.textContent] = dt.nextElementSibling.textContent;
        hasil.push({
          n: kotak.querySelector("h3").textContent,
          dd,
          gambar: !!kotak.querySelector("#lFlag img"),
          tulisan: kotak.querySelector("#lFlag").textContent,
          digambar: !kotak.textContent.includes("Not drawn on the map."),
          sorot: document.querySelectorAll('#mapSvg .sel:not([style*="display:none"]):not([style*="display: none"])').length > 0,
          juga: [...kotak.querySelectorAll(".lalso button")].map((b) => b.textContent),
        });
      }
      return hasil;
    }, pool.map((e) => e.n));
    const punya = new Set(FLAGS.map((f) => f[0]));
    for (const [i, e] of pool.entries()) {
      const dd = { Capital: e.cap || "None", Region: REGION[e.r] };
      if (e.o) dd[sec === "A" ? "Note" : "Status"] = e.o;
      const diPeta = !!(e.m || e.hl);
      expect(kartu[i], e.c).toMatchObject({ n: e.n, dd, gambar: punya.has(e.c), tulisan: punya.has(e.c) ? "" : "No flag", digambar: diPeta, sorot: diPeta });
      expect(Object.keys(kartu[i].dd).sort(), e.c).toEqual(Object.keys(dd).sort());
    }
    // wilayah yang menumpang di bentuk tempat lain disebut di kartu tempat itu
    for (const e of pool)
      for (const h of e.hl || [])
        if (h[0] !== "#" && pool.some((x) => x.c === h)) expect(kartu[pool.findIndex((x) => x.c === h)].juga, h).toContain(e.n);
    // alias berisi nama Indonesia, jadi tidak boleh tampil
    console.log(`Learn ${sec}: ${kartu.length} kartu, ${kartu.filter((k) => k.gambar).length} bendera, ${kartu.filter((k) => k.dd.Capital === "None").length} tanpa ibu kota, ${kartu.filter((k) => k.dd.Note).length} catatan, ${kartu.filter((k) => !k.digambar).length} tidak digambar`);
  });

/* ---------- bagian 1: app.js, yang dilarang diubah harus sama persis dengan versi lama ----------
   modal() dan closeModal() tidak ada di daftar: pemilik situs mengizinkan keduanya diubah untuk fokus keyboard. */
test("logika kuis, simpanan, kamera, dan gestur tidak berubah", () => {
  const lama = execFileSync("git", ["show", "8d26804:app.js"], { cwd: AKAR, encoding: "utf8", maxBuffer: 1e7 }),
    baru = readFileSync(resolve(AKAR, "app.js"), "utf8");
  const ambil = (s, n) => (new RegExp(`^  (?:async )?function ${n}\\([\\s\\S]*?^  \\}\\n`, "m").exec(s) || new RegExp(`^  const ${n} = [\\s\\S]*?;\\n`, "m").exec(s) || [])[0];
  const daftar_ = `norm dl buildIndex judge judgeQ submit listFor nearestOpen loadSave saveQ reconcile mergeRaw migrateKeys importJSON
    SYNCK slot bestKey saveKey packJSON toCode fromText stat topWrong counts
    dims base viewOf clampCam wrapX commit preview zoomAt regionHome homeView inView bbOf focusEnt zbtn
    startPinch endPtr entAt tapAt hover paint flash select autoOn centerOf autoGo autoStart deselect freeCheck prefixPending nextClick clickAnswer
    startMap startGrid nextOpen newQuiz startTimer stopTimer updScore learnFind learnGo learnSearch learnShow begin start route`.split(/\s+/);
  // satu perbedaan yang diminta: di Free typing, tempat yang baru dijawab langsung hijau tanpa garis tebal sesaat
  const harap = (n) => (n === "freeCheck" ? ambil(lama, n).replace('flash(c, "ok hint", 1900);', "paint(c);") : ambil(lama, n));
  for (const n of daftar_) {
    expect(ambil(lama, n), n + " ada di versi lama").toBeTruthy();
    expect(ambil(baru, n), n).toBe(harap(n));
  }
  // penangan gestur di peta: dari "pointer gestures" sampai tombol zoom
  const gestur = (s) => s.slice(s.indexOf("  // pointer gestures"), s.indexOf("  function entAt("));
  expect(gestur(baru)).toBe(gestur(lama));
  // kunci penyimpanan dan alamat mode
  const kunci = (s) => [...new Set(s.match(/kgd:[a-z0-9]+/g))].sort();
  // satu kunci tambahan yang diminta: penanda akun Google. Kunci progresnya tetap.
  expect(kunci(baru).filter((k) => k !== "kgd:google")).toEqual(kunci(lama));
  const mode = (s) => s.match(/^    "[ab]-[a-z]+": \{/gm);
  expect(mode(baru)).toEqual(mode(lama));
});
