/* Sinkronisasi opsional lewat akun Google (Firebase), dan dialog Settings.
   Dimuat oleh app.js hanya kalau Settings dibuka atau pemain sudah pernah masuk di perangkat ini.
   Penggabungan datanya tetap di app.js (reconcile, onRemote, pushKey). Berkas ini hanya mengurus akun
   dan menyambungkan SYNC.col ke Firestore: pemain/<uid>/progres/<kunci localStorage> = { v, t }. */
import { CONFIG } from "./firebase-config.js";

const KUNCI = "kgd:google"; // { on, uid }: sedang masuk atau tidak, dan akun terakhir di perangkat ini
let A = null, // alat dari app.js
  fb = null, // janji berisi { F, auth, db }
  akun = null, // pemain yang sedang masuk
  calon = null, // sudah masuk, tetapi belum memilih nasib progres di perangkat ini
  henti = null,
  pesan = "";

export function siap(alat) {
  A = alat;
  return { mulai, buka };
}

const catatan = () => A.store.get(KUNCI, null) || {};

function firebase() {
  fb ||= import("./vendor/firebase.js")
    .then((F) => {
      const app = F.initializeApp(CONFIG);
      // jendela masuk baru disiapkan saat tombolnya ditekan, jadi skrip Google tidak dimuat sebelum itu
      const auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] });
      // keluar atau ganti akun di tab lain: tab ini ikut berhenti
      F.onAuthStateChanged(auth, (u) => {
        if (akun && (!u || u.uid !== akun.uid)) putus();
      });
      return { F, auth, db: F.getFirestore(app) };
    })
    .catch((e) => {
      fb = null; // boleh dicoba lagi
      throw e;
    });
  return fb;
}

/* halaman dibuka di perangkat yang sudah masuk */
async function mulai() {
  if (!CONFIG || akun) return;
  try {
    const { auth } = await firebase();
    await auth.authStateReady();
    if (akun || !catatan().on) return;
    const u = auth.currentUser;
    if (u && u.uid === catatan().uid) await sambung(u);
    else putus(); // sesi Google-nya sudah berakhir
  } catch (e) {
    A.SYNC.mode = "slow";
    A.syncUI();
    addEventListener("online", mulai, { once: true });
  }
}

async function sambung(u) {
  const { F, db } = await firebase(),
    { SYNC } = A,
    col = F.collection(db, "pemain", u.uid, "progres");
  lepas();
  akun = u;
  A.store.set(KUNCI, { on: true, uid: u.uid });
  SYNC.mode = "connecting";
  SYNC.col = {
    doc: (k) => ({
      set: (isi) =>
        F.setDoc(F.doc(col, k), isi).catch((e) => {
          throw { code: String(e.code || "").replace(/-/g, "_") };
        }),
    }),
  };
  SYNC.slowT = setTimeout(() => {
    if (SYNC.ready) return;
    SYNC.mode = "slow";
    A.syncUI();
  }, 10000);
  // includeMetadataChanges: tanpa ini, akun yang masih kosong tidak memberi kabar setelah jaringan kembali
  henti = F.onSnapshot(col, { includeMetadataChanges: true }, A.onRemote, () => {
    clearTimeout(SYNC.slowT);
    SYNC.mode = "err";
    A.syncUI();
  });
  segarkan();
  A.syncUI();
}

function lepas() {
  const { SYNC } = A;
  if (henti) henti();
  henti = akun = SYNC.col = null;
  for (const t of [SYNC.timer, SYNC.slowT, SYNC.retryT]) clearTimeout(t);
  SYNC.timer = SYNC.last = 0;
  SYNC.ready = SYNC.seen = false;
  for (const s of [SYNC.pend, SYNC.busy, SYNC.again]) s.clear();
}

/* berhenti menyinkronkan. Progres di perangkat ini tidak disentuh. */
function putus() {
  lepas();
  A.store.set(KUNCI, { on: false, uid: catatan().uid });
  A.SYNC.mode = "local";
  segarkan();
  A.syncUI();
}

const kunciProgres = () => Object.keys(localStorage).filter(A.SYNCK);

async function masuk() {
  tulis("Finish signing in in the Google window.");
  try {
    const { F, auth } = await firebase(),
      p = new F.GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    const { user } = await F.signInWithPopup(auth, p, F.browserPopupRedirectResolver),
      lama = catatan().uid;
    pesan = "";
    // perangkat ini terakhir dipakai akun lain: jangan campur progres dua orang tanpa bertanya
    if (lama && lama !== user.uid && kunciProgres().length) {
      calon = user;
      A.modal(`<header><h2>Use the progress on this device?</h2><p class="symsg">This device was last synced with a different Google account. You can add its progress to ${A.esc(user.email || "this account")}, or remove it from this device and load only what this account has saved.</p></header>
      <footer><button class="btn" type="button" id="setBatal" data-act="close">Cancel</button><button class="btn" type="button" id="setGanti">Remove it</button><button class="btn pri" type="button" id="setGabung">Add it</button></footer>`);
      return;
    }
    await sambung(user);
  } catch (e) {
    const k = String((e && e.code) || "");
    if (/cancelled-popup-request/.test(k)) return; // tombolnya ditekan lagi, jendela yang baru yang dipakai
    tulis(
      /popup-closed|user-cancelled/.test(k)
        ? ""
        : /popup-blocked/.test(k)
          ? "Your browser blocked the Google window. Allow pop-ups for this site, then try again."
          : /network/.test(k) || !navigator.onLine
            ? "No connection. Try again when you’re back online."
            : "Google sign-in didn’t work. Please try again later.",
      true,
    );
  }
}

async function pilih(hapus) {
  const u = calon;
  calon = null;
  if (!u) return;
  if (hapus) {
    for (const k of kunciProgres()) localStorage.removeItem(k);
    for (const k in A.META) delete A.META[k];
    A.afterRemote();
  }
  await sambung(u);
  buka();
}

async function keluar() {
  const { SYNC } = A,
    { F, auth } = await firebase();
  // kirim dulu yang belum terkirim, paling lama 3 detik
  A.syncFlush();
  for (let i = 0; i < 30 && SYNC.ready && SYNC.pend.size + SYNC.busy.size; i++) await new Promise((r) => setTimeout(r, 100));
  putus();
  await F.signOut(auth);
}

/* ---------- dialog Settings ---------- */
function tulis(t, salah) {
  pesan = t;
  const el = A.$("#setPesan");
  if (!el) return;
  el.textContent = t;
  el.classList.toggle("bad", !!salah);
}
function segarkan() {
  if (A.$("#setel") && !A.$("#modal").hidden) buka();
}
function buka() {
  const dialog = A.$("#dlg");
  if (!dialog.dataset.setel) {
    dialog.dataset.setel = "1";
    dialog.addEventListener("click", (e) => {
      const aksi = { setMasuk: masuk, setKeluar: keluar, setGabung: () => pilih(false), setGanti: () => pilih(true), setBatal: batal }[e.target.id];
      if (aksi) aksi();
    });
  }
  if (!A.$("#setel") || A.$("#modal").hidden) pesan = "";
  const aktif = catatan().on,
    isi = !CONFIG
      ? '<p class="sub">Google sync isn’t available yet.</p>'
      : aktif
        ? `<p class="sub">${akun && akun.email ? `Signed in as <b>${A.esc(akun.email)}</b>. ` : ""}Best scores, unfinished quizzes and statistics stay the same on every device where you sign in. Signing out keeps the progress on this device.</p>
          <p class="systat"><span class="sydot wait" aria-hidden="true"></span><span role="status"></span></p>
          <button class="btn" type="button" id="setKeluar">Sign out</button>`
        : `<p class="sub">Optional. Every quiz works without an account, and your progress stays on this device. Sign in to keep best scores, unfinished quizzes and statistics the same on your phone and PC. They are stored in Google Firebase, and other players can’t see them.</p>
          <button class="btn pri" type="button" id="setMasuk">Sign in with Google</button>`;
  A.modal(`<header><h2>Settings</h2></header><div class="setel" id="setel"><h3>Sync with Google</h3>${isi}<p class="symsg" id="setPesan" role="status"></p></div><footer><button class="btn" data-act="close">Close</button></footer>`);
  tulis(pesan);
  A.syncUI();
  if (CONFIG) firebase().catch(() => {}); // disiapkan dulu, supaya jendela Google langsung terbuka saat ditekan
}
async function batal() {
  calon = null;
  const { F, auth } = await firebase();
  await F.signOut(auth);
}
