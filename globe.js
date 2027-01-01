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

const AWAL = { bujur: 118, lintang: -2 }; // Indonesia
let S = null; // adegan yang sedang tampil

/* Menampilkan globe di dalam wadah, atau memperbarui warnanya kalau sudah tampil.
   Melempar galat kalau WebGL tidak ada, supaya app.js bisa memakai gambar cadangan. */
export function tampil({ wadah, MAP, warna, negara }) {
  const ciri = JSON.stringify([warna, negara]);
  if (!S) S = buat(wadah, MAP);
  if (S.ciri !== ciri) {
    S.ciri = ciri;
    S.mat.map?.dispose();
    S.mat.map = teksturPeta(MAP, warna, (c) => negara[c] || null, matchMedia("(max-width: 900px)").matches ? 2048 : 4096);
    S.mat.needsUpdate = true;
  }
  S.ukur();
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
  hadapkan(bola, AWAL.bujur, AWAL.lintang);
  wadah.append(ren.domElement);

  let minta = 0;
  const gambar = () => {
      // render hanya saat ada perubahan
      if (!minta) minta = requestAnimationFrame(() => ((minta = 0), ren.render(adegan, kamera)));
    },
    ukur = () => {
      const s = wadah.clientWidth;
      if (s) ren.setSize(s, s, false);
      gambar();
    },
    amatiUkuran = new ResizeObserver(ukur),
    // menu disembunyikan = kuis dibuka: buang semuanya
    menu = wadah.closest("#menu"),
    amatiMenu = new MutationObserver(() => menu.hidden && buang());
  amatiUkuran.observe(wadah);
  amatiMenu.observe(menu, { attributes: true, attributeFilter: ["hidden"] });

  function buang() {
    cancelAnimationFrame(minta);
    amatiUkuran.disconnect();
    amatiMenu.disconnect();
    mat.map?.dispose();
    mat.dispose();
    bola.geometry.dispose();
    ren.dispose();
    ren.forceContextLoss();
    ren.domElement.remove();
    S = null;
  }
  return { mat, ukur, ciri: "" };
}
