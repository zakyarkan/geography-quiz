/* Globe di menu. Satu-satunya adegan 3D di situs ini, dan hanya dimuat dari menu.
   Warnanya data sungguhan: negara yang sudah dikuasai hijau, yang masih sering salah merah.

   map.json memakai proyeksi Miller yang digeser 11 derajat. Petanya digambar ke kanvas,
   lalu UV bola dihitung ulang supaya lintang dan bujurnya pas. */
import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  WebGLRenderer,
} from "./vendor/three.js";

const EQ = 36659.95,
  R = 100000 / (2 * Math.PI); // khatulistiwa dan jari-jari dalam satuan map.json
const mapY = (lat) => EQ - 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat)) * R; // lat dalam radian
const kotak = (MAP) => MAP.vbAll || MAP.vb; // app.js memotong MAP.vb di Bagian A, jadi pakai vbAll

// warna = { laut, darat, garis, lain, jala }, warnaNegara(kode) mengembalikan warna atau null
export function teksturPeta(MAP, warna, warnaNegara, lebar) {
  const [vx, vy, vw, vh] = kotak(MAP),
    k = lebar / vw;
  const cv = document.createElement("canvas");
  cv.width = lebar;
  cv.height = Math.round(vh * k);
  const g = cv.getContext("2d");
  g.fillStyle = warna.laut;
  g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(k, 0, 0, k, -vx * k, -vy * k);
  // jala lintang dan bujur tiap 30 derajat, di bawah daratan
  g.strokeStyle = warna.jala;
  g.lineWidth = 1.6 / k;
  g.beginPath();
  for (let b = 0; b < 12; b++) {
    const x = vx + ((((b * 30 + 169) % 360) + 360) % 360) * (vw / 360);
    g.moveTo(x, vy);
    g.lineTo(x, vy + vh);
  }
  for (let l = -60; l <= 60; l += 30) {
    const y = mapY((l * Math.PI) / 180);
    g.moveTo(vx, y);
    g.lineTo(vx + vw, y);
  }
  g.stroke();
  g.lineWidth = 0.8 / k;
  g.lineJoin = "round";
  g.strokeStyle = warna.garis;
  for (const u of MAP.units) {
    if (u[4]) continue; // lapisan khusus Bagian B
    g.fillStyle = u[1] ? warnaNegara(u[1]) || warna.darat : warna.lain;
    const p = new Path2D(u[3]);
    g.fill(p);
    g.stroke(p);
  }
  const t = new CanvasTexture(cv);
  t.userData.g = g; // dipakai lagi untuk mengubah warna satu negara
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function bolaPeta(MAP) {
  const SEG = 128,
    [, vy, , vh] = kotak(MAP);
  const geo = new SphereGeometry(1, SEG, 96),
    p = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const lat = Math.asin(Math.max(-1, Math.min(1, p.getY(i))));
    uv.setXY(i, (i % (SEG + 1)) / SEG, 1 - (mapY(lat) - vy) / vh);
  }
  return geo;
}

// menghadapkan titik (bujur, lintang) ke kamera di sumbu +z
export const hadapkan = (mesh, bujur, lintang) =>
  mesh.rotation.set((lintang * Math.PI) / 180, -Math.PI / 2 - ((bujur - 11) * Math.PI) / 180, 0);

/* =====================================================================
   GERAK. Semua gerak globe ada di blok ini dan di fungsi gerakkan().
   Angka waktu dalam milidetik, sudut dalam derajat.
   ===================================================================== */
const GERAK = {
  kenal: 1400, // putaran perkenalan, sekali saat menu pertama kali dibuka
  sudutKenal: 90, // dimulai sejauh ini di barat Indonesia
  keBenua: 600, // setelah kuis selesai: berputar ke benua yang baru dimainkan
  hijau: 800, // lalu semua negara baru berubah hijau dalam waktu ini (total 1,4 detik)
  jeda: 70, // paling lama antara dua negara
  redam: 380, // inersia setelah diseret: makin besar makin lama berputar
  miring: 70, // batas lintang saat diseret
};
const keluar = (k) => 1 - (1 - k) ** 4, // untuk yang datang: cepat lalu melambat
  pindah = (k) => (k < 0.5 ? 8 * k ** 4 : 1 - 8 * (1 - k) ** 4); // untuk yang berpindah di layar
const tenang = matchMedia("(prefers-reduced-motion: reduce)");
// titik pusat benua: [bujur, lintang]
const BENUA = { af: [20, 3], na: [-95, 32], sa: [-60, -18], as: [88, 28], eu: [15, 50], oc: [150, -18], an: [0, -70] };

const arah = { bujur: 118, lintang: -2 }; // Indonesia. Diingat selama halaman terbuka
let S = null, // adegan yang sedang tampil
  kenalan = false; // putaran perkenalan sudah dimainkan

/* Menampilkan globe di dalam wadah, atau memperbarui warnanya kalau sudah tampil.
   baru = { kode: warna sebelumnya } negara yang baru dikuasai, ke = benua yang baru dimainkan.
   Melempar galat kalau WebGL tidak ada, supaya app.js bisa memakai gambar cadangan. */
export function tampil({ wadah, MAP, warna, negara, baru = {}, ke = null }) {
  const ciri = JSON.stringify([warna, negara]),
    perdana = !S;
  if (!S) S = buat(wadah, MAP);
  const diam = tenang.matches;
  if (S.ciri !== ciri) {
    S.gerak.lewati();
    S.ciri = ciri;
    S.mat.map?.dispose();
    S.mat.map = teksturPeta(MAP, warna, (c) => (!diam && c in baru ? baru[c] : negara[c]) || null, matchMedia("(max-width: 900px)").matches ? 2048 : 4096);
    S.mat.needsUpdate = true;
    S.cat = (c) => {
      const t = S.mat.map,
        g = t.userData.g;
      g.fillStyle = negara[c];
      for (const u of MAP.units)
        if (u[1] === c && !u[4]) {
          const p = new Path2D(u[3]);
          g.fill(p);
          g.stroke(p);
        }
      t.needsUpdate = true;
    };
    // barat ke timur, seperti membaca peta
    const x = (c) => MAP.ent[c]?.bb[0] ?? 0;
    if (ke) S.gerak.rayakan(ke, diam ? [] : Object.keys(baru).sort((a, b) => x(a) - x(b)));
    else if (perdana && !kenalan) S.gerak.kenalkan();
  } else if (ke) S.gerak.rayakan(ke, []);
  kenalan = true;
  S.ukur();
}

/* seret, inersia, putaran perkenalan, dan momen setelah kuis selesai */
function gerakkan({ wadah, bola, gambar, cat, sinyal }) {
  let id = 0, // requestAnimationFrame yang sedang jalan
    sisa = [], // negara yang belum berubah hijau
    tuju = null, // arah akhir kalau geraknya dilewati
    jari = null,
    geser = false;
  const taruh = (b, l) => {
    arah.bujur = ((((b + 180) % 360) + 360) % 360) - 180;
    arah.lintang = Math.max(-GERAK.miring, Math.min(GERAK.miring, l));
    hadapkan(bola, arah.bujur, arah.lintang);
    gambar();
  };
  const jalan = (langkah) => {
    cancelAnimationFrame(id);
    let t0 = null,
      tadi = 0;
    const tik = (now) => {
      t0 ??= tadi = now;
      if (langkah(now - t0, Math.min(64, now - tadi))) id = requestAnimationFrame(tik);
      tadi = now;
    };
    id = requestAnimationFrame(tik);
  };
  // langsung ke keadaan akhir. diTempat = globe-nya disentuh, jadi jangan lompat di bawah jari
  function lewati(diTempat) {
    cancelAnimationFrame(id);
    sisa.splice(0).forEach(cat);
    if (tuju && !diTempat) taruh(...tuju);
    tuju = null;
    gambar();
  }
  function kenalkan() {
    taruh(arah.bujur, arah.lintang);
    if (tenang.matches) return;
    const { bujur, lintang } = arah;
    tuju = [bujur, lintang];
    taruh(bujur - GERAK.sudutKenal, lintang);
    jalan((t) => {
      const k = Math.min(1, t / GERAK.kenal);
      taruh(bujur - GERAK.sudutKenal * (1 - keluar(k)), lintang);
      if (k === 1) tuju = null;
      return k < 1;
    });
  }
  function rayakan(ke, kode) {
    lewati();
    const [b, l] = BENUA[ke],
      dari = { ...arah },
      db = ((((b - dari.bujur + 180) % 360) + 360) % 360) - 180; // jalan terpendek
    if (tenang.matches) return taruh(b, l);
    sisa = [...kode];
    tuju = [b, l];
    const jeda = Math.min(GERAK.jeda, GERAK.hijau / Math.max(1, kode.length));
    jalan((t) => {
      const k = Math.min(1, t / GERAK.keBenua);
      if (k < 1) {
        taruh(dari.bujur + db * pindah(k), dari.lintang + (l - dari.lintang) * pindah(k));
        return true;
      }
      if (tuju) taruh(b, l);
      tuju = null;
      const habis = kode.length - Math.floor((t - GERAK.keBenua) / jeda) - 1;
      if (sisa.length > habis) {
        sisa.splice(0, sisa.length - Math.max(0, habis)).forEach(cat);
        gambar();
      }
      return sisa.length > 0;
    });
  }

  const dengar = (el, ev, f, o) => el.addEventListener(ev, f, { signal: sinyal, ...o });
  // perayaan bisa dilewati dengan tombol, ketukan, atau gulir apa pun
  for (const ev of ["pointerdown", "keydown", "wheel"]) dengar(document, ev, (e) => (tuju || sisa.length) && lewati(wadah.contains(e.target)), { capture: true, passive: true });

  dengar(wadah, "dragstart", (e) => e.preventDefault()); // globe ini tautan, jangan ikut terseret
  dengar(wadah, "click", (e) => geser && e.detail && e.preventDefault()); // habis diseret bukan berarti diketuk
  dengar(wadah, "pointerdown", (e) => {
    if (jari || e.button) return; // jari kedua diabaikan
    cancelAnimationFrame(id);
    geser = false;
    jari = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, vb: 0, vl: 0 };
  });
  dengar(wadah, "pointermove", (e) => {
    if (!jari || e.pointerId !== jari.id) return;
    if (!e.buttons) return lepas(e); // tombolnya sudah dilepas di luar jendela
    if (!geser) {
      if (Math.hypot(e.clientX - jari.x0, e.clientY - jari.y0) < 6) return;
      geser = true;
      wadah.setPointerCapture(e.pointerId);
      Object.assign(jari, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      return;
    }
    // permukaan bola mengikuti jari satu banding satu di tengah globe
    const k = 360 / Math.PI / wadah.clientWidth,
      db = -(e.clientX - jari.x) * k,
      dl = (e.clientY - jari.y) * k,
      dt = Math.max(8, e.timeStamp - jari.t);
    Object.assign(jari, { x: e.clientX, y: e.clientY, t: e.timeStamp, vb: 0.6 * (db / dt) + 0.4 * jari.vb, vl: 0.6 * (dl / dt) + 0.4 * jari.vl });
    taruh(arah.bujur + db, arah.lintang + dl);
  });
  const lepas = (e) => {
    if (!jari || e.pointerId !== jari.id) return;
    let { vb, vl, t } = jari;
    jari = null;
    // jari yang sempat berhenti sebelum diangkat tidak melempar globe
    if (!geser || e.type !== "pointerup" || e.timeStamp - t > 60 || tenang.matches) return;
    jalan((_, dt) => {
      taruh(arah.bujur + vb * dt, arah.lintang + vl * dt);
      const r = Math.exp(-dt / GERAK.redam);
      vb *= r;
      vl *= r;
      return Math.hypot(vb, vl) > 0.004;
    });
  };
  // di document, karena sebelum 6 px pertama jarinya bisa diangkat di luar globe
  dengar(document, "pointerup", lepas);
  dengar(document, "pointercancel", lepas);
  // di layar sentuh, kanvas melepas tangkapannya saat wadah mengambil alih. Itu bukan akhir seretan.
  dengar(wadah, "lostpointercapture", (e) => e.target === wadah && lepas(e));
  dengar(window, "blur", () => (jari = null));
  dengar(wadah, "keydown", (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    taruh(arah.bujur + d * 15, arah.lintang);
  });
  return { kenalkan, rayakan, lewati, berhenti: () => cancelAnimationFrame(id) };
}

function buat(wadah, MAP) {
  const ren = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const adegan = new Scene(),
    // kamera ortografis: bolanya tampil seperti proyeksi ortografis di atlas
    kamera = new OrthographicCamera(-1.01, 1.01, 1.01, -1.01, 0.1, 10),
    mat = new MeshBasicMaterial(),
    bola = new Mesh(bolaPeta(MAP), mat);
  kamera.position.z = 3;
  adegan.add(bola);
  hadapkan(bola, arah.bujur, arah.lintang);
  wadah.append(ren.domElement);

  let minta = 0,
    tampak = true;
  const gambar = () => {
      // render hanya saat ada perubahan dan globe-nya terlihat
      if (!minta && tampak) minta = requestAnimationFrame(() => ((minta = 0), ren.render(adegan, kamera)));
    },
    ukur = () => {
      const s = wadah.clientWidth;
      if (s) ren.setSize(s, s, false);
      gambar();
    },
    henti = new AbortController(),
    amatiUkuran = new ResizeObserver(ukur),
    amatiLayar = new IntersectionObserver(([x]) => {
      tampak = x.isIntersecting;
      gambar();
    }),
    // menu disembunyikan = kuis dibuka: buang semuanya
    menu = wadah.closest("#menu"),
    amatiMenu = new MutationObserver(() => menu.hidden && buang());
  amatiUkuran.observe(wadah);
  amatiLayar.observe(wadah);
  amatiMenu.observe(menu, { attributes: true, attributeFilter: ["hidden"] });
  const adeganIni = { mat, ukur, ciri: "", cat: null };
  adeganIni.gerak = gerakkan({ wadah, bola, gambar, cat: (c) => adeganIni.cat(c), sinyal: henti.signal });

  function buang() {
    adeganIni.gerak.berhenti();
    henti.abort();
    cancelAnimationFrame(minta);
    amatiUkuran.disconnect();
    amatiLayar.disconnect();
    amatiMenu.disconnect();
    mat.map?.dispose();
    mat.dispose();
    bola.geometry.dispose();
    ren.dispose();
    ren.forceContextLoss();
    ren.domElement.remove();
    S = null;
  }
  return adeganIni;
}
