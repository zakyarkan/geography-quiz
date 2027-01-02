/* Pemeriksa batas wilayah Taste / Emil / Impeccable (bagian 2 dokumen tugas).
   Gagal kalau:
   1. ada transition, animation, atau @keyframes di luar css/gerak.css
   2. css/gerak.css mengatur warna, latar, huruf, atau jarak
   3. ada kode warna di luar css/token.css
   4. warna di manifest dan <meta name="theme-color"> berbeda dari token
   5. warna cadangan untuk browser lama berbeda dari token */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const AKAR = resolve(import.meta.dirname, "..");
const baca = (f) => readFileSync(resolve(AKAR, f), "utf8");
const salah = [];
// komentar dikosongkan tanpa mengubah nomor baris
const kosong = (s) => s.replace(/[^\n]/g, " ");
const tanpaKomentar = (s, jenis) =>
  jenis === "html" ? s.replace(/<!--[\s\S]*?-->/g, kosong) : s.replace(/\/\*[\s\S]*?\*\//g, kosong).replace(jenis === "js" ? /(^|[\s;{}(,])\/\/[^\n]*/g : /$^/, kosong);
const baris = (s, i) => s.slice(0, i).split("\n").length;
const cari = (f, s, re, pesan, lewati = () => false) => {
  for (const m of s.matchAll(re)) if (!lewati(m, baris(s, m.index))) salah.push(`${f}:${baris(s, m.index)}  ${pesan}: ${m[0].trim().slice(0, 60)}`);
};

const css = existsSync(resolve(AKAR, "css")) ? readdirSync(resolve(AKAR, "css")).filter((f) => f.endsWith(".css")).map((f) => "css/" + f) : [];
if (!css.includes("css/token.css")) salah.push("css/token.css belum ada");
if (existsSync(resolve(AKAR, "style.css"))) salah.push("style.css lama masih ada, seharusnya sudah dipecah ke css/");
const html = tanpaKomentar(baca("index.html"), "html"),
  js = ["app.js", "globe.js", "sinkron.js", "sw.js"].filter((f) => existsSync(resolve(AKAR, f)));

// 1. gerak hanya di gerak.css
const GERAK = /(?:^|[;{\s"'])(?:transition|animation)(?:-[a-z-]+)?\s*:|@keyframes\b/g;
for (const f of css) if (f !== "css/gerak.css") cari(f, tanpaKomentar(baca(f), "css"), GERAK, "gerak di luar gerak.css");
cari("index.html", html, GERAK, "gerak di luar gerak.css");
for (const f of js) cari(f, tanpaKomentar(baca(f), "js"), /\.style\.(?:transition|animation)\b|style="[^"]*(?:transition|animation)\s*:/g, "gerak di luar gerak.css");

// 2. gerak.css tidak mengatur bentuk
if (css.includes("css/gerak.css"))
  cari("css/gerak.css", tanpaKomentar(baca("css/gerak.css"), "css"), /(?:^|[;{])\s*(?:color|background|font|margin|padding|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:/g, "bentuk di dalam gerak.css");

// 3. kode warna hanya di token.css
const WARNA = /(?<!&)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b(?:rgb|hsl)a?\(/gi;
for (const f of css) if (f !== "css/token.css") cari(f, tanpaKomentar(baca(f), "css"), WARNA, "kode warna di luar token.css");
cari("index.html", html.replace(/<meta name="theme-color"[^>]*>/g, kosong), WARNA, "kode warna di luar token.css");
// pesan galat di awal app.js muncul sebelum CSS siap, jadi dikecualikan
for (const f of js) cari(f, tanpaKomentar(baca(f), "js"), WARNA, "kode warna di luar token.css", (m, b) => f === "app.js" && b <= 20);

// 4. manifest dan theme-color sama dengan --bg di token
if (css.includes("css/token.css")) {
  const bg = /--bg:\s*light-dark\(\s*(#[0-9a-f]+)\s*,\s*(#[0-9a-f]+)\s*\)/i.exec(baca("css/token.css"));
  if (!bg) salah.push("css/token.css: --bg harus ditulis light-dark(#terang, #gelap)");
  else {
    const [, terang, gelap] = bg.map((x) => x.toLowerCase()),
      mf = JSON.parse(baca("manifest.webmanifest"));
    for (const k of ["background_color", "theme_color"]) if (mf[k].toLowerCase() !== terang) salah.push(`manifest.webmanifest: ${k} ${mf[k]} tidak sama dengan --bg ${terang}`);
    const meta = [...html.matchAll(/<meta name="theme-color"[^>]*>/g)].map((m) => m[0]);
    if (!meta.length) salah.push("index.html: theme-color tidak ada");
    for (const m of meta) {
      const mau = /dark/.test(m) ? gelap : terang,
        isi = /content="([^"]+)"/.exec(m)[1].toLowerCase();
      if (isi !== mau) salah.push(`index.html: theme-color ${isi} tidak sama dengan --bg ${mau}`);
    }
  }
}

// 5. cadangan untuk browser tanpa light-dark() sama dengan nilai terangnya
if (css.includes("css/token.css")) {
  const t = tanpaKomentar(baca("css/token.css"), "css"),
    utama = Object.fromEntries([...t.matchAll(/(--[\w-]+):\s*light-dark\(\s*((?:[^(),]|\([^)]*\))+?)\s*,/g)].map((m) => [m[1], m[2]])),
    blok = /@supports not \(color: light-dark[\s\S]*?\{([\s\S]*?)\n\}/.exec(t)?.[1] || "",
    cadangan = Object.fromEntries([...blok.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  for (const k of new Set([...Object.keys(utama), ...Object.keys(cadangan)])) if (utama[k] !== cadangan[k]) salah.push(`css/token.css: cadangan ${k} ${cadangan[k]} tidak sama dengan nilai terang ${utama[k]}`);
}

if (salah.length) {
  console.error(`batas.mjs: ${salah.length} pelanggaran\n  ` + salah.join("\n  "));
  process.exit(1);
}
console.log("batas.mjs: lolos");
