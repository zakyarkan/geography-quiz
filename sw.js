/* Service worker: agar kuis bisa dipasang sebagai aplikasi dan tetap jalan tanpa internet.
   - File inti (index.html, css/, app.js, entities.json) selalu dicek ke server dulu,
     jadi hasil editanmu langsung terpakai. Cache hanya dipakai saat offline.
   - Data besar (peta, bentuk, bendera) diambil dari cache supaya cepat,
     lalu diperbarui diam-diam di latar belakang.
   Biasanya file ini tidak perlu diubah. Kalau ingin membuang semua cache lama di
   perangkat pengguna, ganti angka VERSI. */
const VERSI = "kgd-split-7";
const INTI = [
  "./",
  "index.html",
  "css/token.css",
  "css/ui.css",
  "fonts/archivo.woff2",
  "app.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "data/entities.json",
];

// peta ikut disimpan sejak kunjungan pertama. Biasanya sudah ada di cache browser, jadi tidak diunduh dua kali.
// Kalau gagal, pemasangan tetap lanjut dan peta disimpan saat dipakai.
const SEKALIAN = ["data/map.json"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSI).then(async (c) => {
      await c.addAll(INTI.map((u) => new Request(u, { cache: "reload" })));
      await Promise.all(SEKALIAN.map((u) => c.add(u).catch(() => {})));
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const besar = (p) => /\/data\/(map|shapes|flags)\.json$/.test(p) || /\/data\/flags\//.test(p);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // huruf Google Fonts: cache dulu
  if (url.origin !== location.origin) {
    if (!/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
    e.respondWith(
      caches.open(VERSI).then(
        async (c) =>
          (await c.match(req)) ||
          fetch(req).then((res) => {
            c.put(req, res.clone());
            return res;
          }),
      ),
    );
    return;
  }

  // data besar: cache dulu, perbarui di latar belakang
  if (besar(url.pathname)) {
    e.respondWith(
      caches.open(VERSI).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true });
        const net = fetch(req, { cache: "no-cache" }).then((res) => {
          if (res.ok) c.put(req, res.clone());
          return res;
        });
        if (hit) {
          e.waitUntil(net.catch(() => {}));
          return hit;
        }
        return net;
      }),
    );
    return;
  }

  // file inti & halaman: server dulu, cache kalau offline
  const key = req.mode === "navigate" ? "index.html" : req;
  e.respondWith(
    caches.open(VERSI).then((c) =>
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (res.ok) c.put(key, res.clone());
          return res;
        })
        .catch(async () => (await c.match(key, { ignoreSearch: true })) || Response.error()),
    ),
  );
});
