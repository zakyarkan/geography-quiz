/* Kuis Geografi Dunia: logika kuis. Data negara ada di data/entities.json. */
(async () => {
  let E;
  try {
    const r = await fetch("data/entities.json");
    if (!r.ok) throw new Error(r.status);
    E = await r.json();
  } catch (err) {
    const msg =
      location.protocol === "file:"
        ? "This version can't be opened by double-clicking the file. Open it from your GitHub Pages site, or in VS Code with Live Server (see BACA-SAYA.txt)."
        : "The quiz data failed to load. Check your internet connection and reload the page.";
    document.body.insertAdjacentHTML(
      "afterbegin",
      '<p style="margin:0;padding:16px 20px;background:#e1473a;color:#fff;font:16px system-ui">' +
        msg +
        "</p>",
    );
    return;
  }
  const NONQ = {
    X_BJN: "Bajo Nuevo Bank (disputed)",
    X_BRT: "Bir Tawil (unclaimed)",
    X_PFA: "Paracel Islands (disputed)",
    X_PGA: "Spratly Islands (disputed)",
    X_SCR: "Scarborough Shoal (disputed)",
    X_SER: "Serranilla Bank (disputed)",
    X_SPI: "Southern Patagonian Ice Field (disputed)",
    X_ATC: "Ashmore and Cartier Islands (Australia)",
    X_CSI: "Coral Sea Islands (Australia)",
  };
  const byC = {};
  for (const e of E) byC[e.c] = e;
  // bendera dipakai bersama (Baker/Howland/Jarvis): FS[kode utama] = entitas lain yang ikut
  const FS = {};
  for (const e of E) if (e.fs) (FS[e.fs] = FS[e.fs] || []).push(e);
  // wilayah tanpa bentuk sendiri yang disorot di Belajar: ALSO[kode bentuk] = kode wilayah itu
  const ALSO = {};
  for (const e of E) for (const h of e.hl || []) if (h[0] !== "#") (ALSO[h] = ALSO[h] || []).push(e.c);
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  /* storage: localStorage + per-key timestamps (kgd:meta) so devices can be reconciled */
  const SYNCK = (k) =>
    typeof k === "string" && (/^kgd:(best2|save):[A-Za-z0-9_@-]+$/.test(k) || k === "kgd:stats");
  let META = {};
  try {
    META = JSON.parse(localStorage.getItem("kgd:meta")) || {};
  } catch (e) {}
  const saveMeta = () => {
    try {
      localStorage.setItem("kgd:meta", JSON.stringify(META));
    } catch (e) {}
  };
  const LEGACY = { peta: "map", ketik: "type", klik: "click", bendera: "flags", ibukota: "capitals", bentuk: "shapes", belajar: "learn" };
  const newKey = (k) =>
    String(k).replace(/^([ab])-(peta|ketik|klik|bendera|ibukota|bentuk|belajar)(?=@|$)/, (m, sec, x) => sec + "-" + LEGACY[x]);
  function migrateKeys() {
    try {
      const ks = [];
      for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i));
      for (const k of ks) {
        const m = /^(kgd:(?:best2|save):)(.+)$/.exec(k);
        if (!m) continue;
        const nk = m[1] + newKey(m[2]).replace(/@latih$/, "@practice");
        if (nk === k) continue;
        if (localStorage.getItem(nk) == null) localStorage.setItem(nk, localStorage.getItem(k));
        localStorage.removeItem(k);
        if (META[k]) META[nk] = Math.max(META[nk] || 0, META[k]);
        delete META[k];
      }
      const st = JSON.parse(localStorage.getItem("kgd:stats") || "null");
      if (st && typeof st === "object") {
        let ch = false;
        for (const k of Object.keys(st)) {
          const nk = newKey(k);
          if (nk !== k) {
            st[nk] = st[k];
            delete st[k];
            ch = true;
          }
        }
        if (ch) localStorage.setItem("kgd:stats", JSON.stringify(st));
      }
      const ss = JSON.parse(localStorage.getItem("kgd:stsel") || "null");
      if (typeof ss === "string" && newKey(ss) !== ss) localStorage.setItem("kgd:stsel", JSON.stringify(newKey(ss)));
      saveMeta();
    } catch (e) {}
  }
  migrateKeys();
  const SYNC = {
    mode: "init",
    col: null,
    ready: false,
    pend: new Set(),
    busy: new Set(),
    again: new Set(),
    timer: 0,
    last: 0,
    err: "",
  };
  function touch(k) {
    META[k] = Math.max(Date.now(), (META[k] || 0) + 1);
    saveMeta();
    syncQueue(k);
  }
  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem(k);
        return v == null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      const s = JSON.stringify(v);
      try {
        if (localStorage.getItem(k) === s) return;
        localStorage.setItem(k, s);
      } catch (e) {}
      if (SYNCK(k)) touch(k);
    },
    del(k) {
      try {
        if (localStorage.getItem(k) == null) return;
        localStorage.removeItem(k);
      } catch (e) {}
      if (SYNCK(k)) touch(k);
    },
  };
  const coarse = matchMedia("(pointer: coarse)").matches;
  const shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ---------- text matching ---------- */
  const STOPW = new Set([
    "the",
    "city",
    "kota",
    "islands",
    "island",
    "isles",
    "kepulauan",
    "pulau",
    "and",
    "dan",
    "et",
  ]);
  const SUB = { saint: "st", sainte: "st", ste: "st", sankt: "st" };
  function norm(s) {
    s = String(s)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ß/g, "ss")
      .replace(/ø/g, "o")
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/[đð]/g, "d")
      .replace(/ł/g, "l")
      .replace(/ı/g, "i")
      .replace(/['’‘ʻ`´]/g, "")
      .replace(/&/g, " and ");
    return s
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map((w) => SUB[w] || w)
      .filter((w) => !STOPW.has(w))
      .join("");
  }
  function dl(a, b, max) {
    const n = a.length,
      m = b.length;
    if (Math.abs(n - m) > max) return max + 1;
    let p2 = null,
      p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const c = [i];
      let lo = i;
      for (let j = 1; j <= m; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + cost);
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          v = Math.min(v, p2[j - 2] + 1);
        c[j] = v;
        if (v < lo) lo = v;
      }
      if (lo > max) return max + 1;
      p2 = p;
      p = c;
    }
    return p[m];
  }
  const forced = (p, al) => [
    p.concat(al.filter((a) => a[0] === "!").map((a) => a.slice(1))),
    al.filter((a) => a[0] !== "!"),
  ];
  const nameList = (e) => forced([e.n, e.e], e.al);
  const capList = (e) => (e.cap ? forced(e.cap.split(" / "), e.ca) : [[], []]);
  function buildIndex(fn) {
    const raw = {},
      prim = {},
      cnt = new Map();
    for (const e of E) {
      const [p, s] = fn(e);
      const ps = new Set(p.map(norm).filter(Boolean));
      const all = new Set([...ps, ...s.map(norm).filter(Boolean)]);
      if (!all.size) continue;
      raw[e.c] = all;
      prim[e.c] = ps;
      for (const n of all) {
        if (!cnt.has(n)) cnt.set(n, new Set());
        cnt.get(n).add(e.c);
      }
    }
    const sets = {},
      owner = new Map();
    for (const c in raw) {
      sets[c] = new Set([...raw[c]].filter((n) => prim[c].has(n) || cnt.get(n).size === 1));
      for (const n of sets[c]) {
        if (!owner.has(n)) owner.set(n, new Set());
        owner.get(n).add(c);
      }
    }
    return { sets, owner };
  }
  const IDX = { name: buildIndex(nameList), cap: buildIndex(capList) };
  function judge(input, code, kind) {
    const ix = IDX[kind],
      n = norm(input);
    if (!n) return null;
    const mine = ix.sets[code] || new Set();
    if (mine.has(n)) return { ok: true };
    if (ix.owner.has(n)) return { ok: false };
    let best = 9;
    for (const a of mine) {
      const t = a.length >= 12 ? 2 : a.length >= 5 ? 1 : 0;
      if (!t) continue;
      const d = dl(n, a, t);
      if (d <= t && d < best) best = d;
    }
    if (best === 9) return { ok: false };
    for (const [a, cs] of ix.owner) {
      if (cs.has(code) || Math.abs(a.length - n.length) > best) continue;
      if (dl(n, a, best) <= best) return { ok: false };
    }
    return { ok: true, fuzzy: true };
  }
  const label = (e) => (norm(e.e) === norm(e.n) ? e.n : e.n + " (" + e.e + ")");

  /* ---------- modes, regions ---------- */
  const MODES = {
    "a-map": {
      sec: "A",
      kind: "map",
      ask: "name",
      t: "Name the countries",
      d: "Click a country on the map, then type its name.",
      ic: "map",
    },
    "a-type": {
      sec: "A",
      kind: "map",
      ask: "name",
      free: 1,
      t: "Free typing",
      d: "Type any country name without clicking — correct answers turn green on the map.",
      ic: "type",
    },
    "a-click": {
      sec: "A",
      kind: "map",
      ask: "name",
      click: 1,
      t: "Find on the map",
      d: "A country name is shown — tap where it is. Three tries per question.",
      ic: "click",
    },
    "a-flags": {
      sec: "A",
      kind: "grid",
      item: "flag",
      ask: "name",
      t: "Country flags",
      d: "All the flags in random order — type the country names one by one.",
      ic: "flag",
    },
    "a-capitals": {
      sec: "A",
      kind: "map",
      ask: "cap",
      t: "Country capitals",
      d: "Click a country on the map and type its capital. Country names are not shown.",
      ic: "cap",
    },
    "a-shapes": {
      sec: "A",
      kind: "grid",
      item: "shape",
      ask: "name",
      t: "Country shapes",
      d: "Guess the country from the shape of its borders, in random order.",
      ic: "shape",
    },
    "b-map": {
      sec: "B",
      kind: "map",
      ask: "name",
      t: "Name the territories",
      d: "Small territories are circled — zoom in on the circle, then type the name.",
      ic: "map",
    },
    "b-type": {
      sec: "B",
      kind: "map",
      ask: "name",
      free: 1,
      t: "Free typing",
      d: "Type any territory name without clicking — correct answers turn green on the map.",
      ic: "type",
    },
    "b-click": {
      sec: "B",
      kind: "map",
      ask: "name",
      click: 1,
      t: "Find on the map",
      d: "A territory name is shown — tap where it is. Three tries per question.",
      ic: "click",
    },
    "b-flags": {
      sec: "B",
      kind: "grid",
      item: "flag",
      ask: "name",
      t: "Territory flags",
      d: "Flags of territories, autonomous regions, peoples and separatist movements — in random order.",
      ic: "flag",
    },
    "b-capitals": {
      sec: "B",
      kind: "map",
      ask: "cap",
      t: "Territory capitals",
      d: "Click a territory on the map and type its capital or seat of government.",
      ic: "cap",
    },
  };
  const LEARN = {
    "a-learn": {
      sec: "A",
      kind: "map",
      learn: 1,
      t: "Learn the countries",
      d: "Click a country on the map to see its flag, name and capital. You can also search by name.",
      ic: "learn",
    },
    "b-learn": {
      sec: "B",
      kind: "map",
      learn: 1,
      t: "Learn the territories",
      d: "Click a territory on the map to see its flag, name, capital and status.",
      ic: "learn",
    },
  };
  Object.assign(MODES, LEARN);
  const REG = [
    ["all", "All"],
    ["af", "Africa"],
    ["na", "North & Central America"],
    ["sa", "South America"],
    ["as", "Asia"],
    ["eu", "Europe"],
    ["oc", "Oceania"],
    ["an", "Antarctica"],
  ];
  const REGN = Object.fromEntries(REG);
  const SECN = { A: "A · Countries", B: "B · Territories" };
  const inSec = (e, sec) => (e.g === "un" || e.g === "obs" ? sec === "A" : sec === "B");
  const listFor = (k, reg) => {
    const m = MODES[k];
    return E.filter(
      (e) =>
        inSec(e, m.sec) &&
        (!reg || reg === "all" || e.r === reg) &&
        (m.kind !== "map" || e.m) &&
        (m.ask !== "cap" || e.cap) &&
        (m.item !== "flag" || (e.f && !e.fs)),
    ).map((e) => e.c);
  };
  const slot = (k, reg) => k + "@" + (reg || "all");
  const bestKey = (k, reg) => "kgd:best2:" + slot(k, reg);
  const saveKey = (k, reg) => "kgd:save:" + slot(k, reg);
  const fmt = (s) => {
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s / 3600),
      m = Math.floor(s / 60) % 60,
      x = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
  };
  // satu garis, satu warna. Ibu kota memakai simbol bintang dalam lingkaran seperti di peta cetak.
  const ICONS = {
    learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 7.75v.5"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s6.5-6.1 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 14.9 12 21 12 21z"/><circle cx="12" cy="9.75" r="2.25"/></svg>',
    type: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6.5" width="18" height="11" rx="1.5"/><path d="M7 10v4M10.5 14h6"/></svg>',
    click: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5.5"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4h12.5l-3 4.25 3 4.25H6"/></svg>',
    cap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m12 7.3 1.4 2.9 3.2.45-2.3 2.25.55 3.2L12 14.6l-2.85 1.5.55-3.2-2.3-2.25 3.2-.45z"/></svg>',
    tutup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/></svg>',
    shape: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 6.5 5-2 3.5 2L18 5l2 5.5-2.5 3L18 18l-5 2-3.5-2.5L5 18l-1.5-5L6 10z"/></svg>',
  };

  /* ---------- saved quizzes & statistics ---------- */
  function loadSave(k, reg, list) {
    const sv = store.get(saveKey(k, reg), null);
    if (!sv || sv.v !== 2 || !sv.st || sv.n !== list.length || !list.every((c) => c in sv.st)) return null;
    return sv;
  }
  let STATS = store.get("kgd:stats", {});
  function stat(code, ok) {
    if (!Q) return;
    const t = (STATS[Q.key] = STATS[Q.key] || {});
    const r = (t[code] = t[code] || [0, 0]);
    r[1]++;
    if (!ok) r[0]++;
    store.set("kgd:stats", STATS);
  }
  function topWrong(k) {
    const t = STATS[k] || {};
    const valid = new Set(listFor(k, "all"));
    return Object.entries(t)
      .filter(([c, r]) => r[0] > 0 && valid.has(c))
      .sort((a, b) => b[1][0] - a[1][0] || b[1][0] / b[1][1] - a[1][0] / a[1][1])
      .slice(0, 20);
  }
  function renderGlobe() {
    const mas = Object.values(mastery()),
      nOk = mas.filter((x) => x === "ok").length,
      nA = E.filter((e) => inSec(e, "A")).length;
    $("#globeKet").innerHTML = mas.length
      ? `<span><i class="ok"></i><strong>${nOk}</strong> known</span><span><i class="no"></i><strong>${mas.length - nOk}</strong> to practice</span><span><i></i><strong>${nA - mas.length}</strong> not played</span>`
      : "Countries you get right turn green here.";
    requestAnimationFrame(drawBanner);
  }
  function renderStats() {
    renderGlobe();
    const keys = Object.keys(MODES).filter((k) => !MODES[k].learn && topWrong(k).length);
    const sel = $("#stSel");
    if (!keys.length) {
      $("#stBar").hidden = true;
      $("#stList").innerHTML =
        '<li class="empty">Nothing here yet. Questions you get wrong or skip will show up after your first quiz.</li>';
      return;
    }
    $("#stBar").hidden = false;
    const cur = keys.includes(sel.value)
      ? sel.value
      : keys.includes(store.get("kgd:stsel", ""))
        ? store.get("kgd:stsel", "")
        : keys[0];
    sel.innerHTML = keys
      .map(
        (k) =>
          `<option value="${k}"${k === cur ? " selected" : ""}>${MODES[k].sec} · ${esc(MODES[k].t)}</option>`,
      )
      .join("");
    const m = MODES[cur];
    $("#stList").innerHTML = topWrong(cur)
      .map(([c, r]) => {
        const e = byC[c];
        const main = m.ask === "cap" ? `${esc(e.cap)} <small>— ${esc(e.n)}</small>` : esc(label(e));
        return `<li><div>${main}</div><span>wrong ${r[0]}× of ${r[1]}</span></li>`;
      })
      .join("");
  }
  $("#stSel").addEventListener("change", () => {
    store.set("kgd:stsel", $("#stSel").value);
    renderStats();
  });
  let PRACTICE = null;
  $("#stPlay").addEventListener("click", () => {
    const k = $("#stSel").value;
    if (!MODES[k]) return;
    PRACTICE = { key: k, codes: topWrong(k).map((x) => x[0]) };
    location.hash = slot(k, "practice");
  });
  $("#stReset").addEventListener("click", () => {
    modal(
      `<header><h2>Clear statistics?</h2><p style="color:var(--mute);margin:8px 0 0">All records of frequently missed questions will be deleted. Best scores and saved quizzes are not affected.</p></header><footer><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="stclear">Clear</button></footer>`,
    );
  });

  /* ---------- menu ---------- */
  const REGSEL = { A: store.get("kgd:reg:A", "all"), B: store.get("kgd:reg:B", "all") };
  const REGP = { na: "N. & C. America", sa: "S. America" }; // nama pendek untuk baris filter
  // satu kalimat per jenis kuis, tampil selama belum ada skor terbaik
  const KET = {
    map: "Select a place, type its name",
    type: "Type any name, in any order",
    click: "See a name, find the place",
    flag: "See a flag, type the name",
    cap: "Select a place, type its capital",
    shape: "See an outline, type the name",
  };
  let TAB = "A";
  function renderTabs() {
    for (const t of ["A", "B", "L"]) {
      const b = $("#tab" + t);
      b.setAttribute("aria-selected", t === TAB);
      b.tabIndex = t === TAB ? 0 : -1;
      $("#sec" + t).hidden = t !== TAB;
    }
  }
  $("#modes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    TAB = b.dataset.tab;
    renderTabs();
  });
  $("#modes").addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d || !e.target.closest("[data-tab]")) return;
    TAB = "ABL"["ABL".indexOf(TAB) + d] || TAB;
    renderTabs();
    $("#tab" + TAB).focus();
  });
  // kuis tersimpan yang terakhir dikerjakan, untuk tombol utama
  function lastSave() {
    let best = null;
    for (const k of Object.keys(MODES))
      for (const [reg] of REG) {
        const list = listFor(k, reg),
          sv = list.length && loadSave(k, reg, list),
          t = META[saveKey(k, reg)] || 0;
        if (sv && (!best || t > best.t)) best = { k, reg, sv, t, n: list.length };
      }
    return best;
  }
  /* penguasaan tiap negara: semua mode a-* dijumlahkan. Tepat ≥50% = ok, di bawahnya = no */
  function mastery() {
    const sum = {},
      res = {};
    for (const k in STATS)
      if (k.startsWith("a-"))
        for (const c in STATS[k]) {
          if (!Array.isArray(STATS[k][c])) continue; // satu catatan rusak tidak boleh mengosongkan menu
          const r = (sum[c] = sum[c] || [0, 0]);
          r[0] += STATS[k][c][0];
          r[1] += STATS[k][c][1];
        }
    for (const c in sum) if (sum[c][1] && byC[c]) res[c] = (sum[c][1] - sum[c][0]) / sum[c][1] >= 0.5 ? "ok" : "no";
    return res;
  }
  function renderMenu() {
    const fokus = document.activeElement && document.activeElement.closest(".chip"),
      kartu = document.activeElement && document.activeElement.closest(".card");
    for (const sec of ["A", "B"]) {
      const pool = E.filter((e) => inSec(e, sec));
      const regs = REG.filter(([r]) => r === "all" || pool.some((e) => e.r === r));
      if (!regs.some(([r]) => r === REGSEL[sec])) REGSEL[sec] = "all";
      const reg = REGSEL[sec];
      $("#chips" + sec).innerHTML = regs
        .map(
          ([r, t]) =>
            `<button type="button" class="chip" data-sec="${sec}" data-r="${r}"${REGP[r] ? ` title="${esc(t)}"` : ""} aria-pressed="${r === reg}">${esc(REGP[r] || t)}</button>`,
        )
        .join("");
      const keys = Object.keys(MODES).filter((k) => MODES[k].sec === sec && !MODES[k].learn);
      $("#cards" + sec).innerHTML = keys
        .map((k) => {
          const m = MODES[k],
            list = listFor(k, reg),
            n = list.length;
          if (!n) return "";
          const b = store.get(bestKey(k, reg), null),
            sv = loadSave(k, reg, list);
          const ok = sv ? Object.values(sv.st).filter((v) => v === "ok").length : 0;
          return `<a class="card" href="#${slot(k, reg)}">${ICONS[m.ic]}<div><h3>${m.t}</h3><p>${b ? `Best ${b.s}/${b.n} in ${fmt(b.t)}` : KET[m.ic]}</p></div><div class="meta"><span><strong>${n}</strong> ${n === 1 ? "question" : "questions"}</span>${sv ? `<span class="res">Resume ${ok}/${n}</span>` : ""}</div></a>`;
        })
        .join("");
    }
    if (fokus) $(`.chip[data-sec="${fokus.dataset.sec}"][data-r="${fokus.dataset.r}"]`).focus();
    $("#cardsL").innerHTML = Object.keys(LEARN)
      .map((k) => {
        const m = MODES[k],
          n = E.filter((e) => inSec(e, m.sec)).length;
        return `<a class="card" href="#${k}">${ICONS.learn}<div><h3>${m.t}</h3><p>${m.sec === "A" ? "Flag, capital and region of each one" : "Flag, capital, region and status of each one"}</p></div><div class="meta"><span><strong>${n}</strong> ${m.sec === "A" ? "countries" : "territories"}</span></div></a>`;
      })
      .join("");
    const kartuBaru = kartu && $(`.card[href="${kartu.getAttribute("href")}"]`);
    if (kartuBaru) kartuBaru.focus({ preventScroll: true }); // daftarnya digambar ulang, fokusnya tetap
    $("#subA").textContent = "All UN members, plus Vatican City, Palestine, Taiwan and Kosovo.";
    $("#subB").textContent = "Dependencies, autonomous regions, peoples, separatist movements and remote islands.";
    renderTabs();

    const sv = lastSave(),
      utama = $("#utama");
    utama.href = "#" + (sv ? slot(sv.k, sv.reg) : "a-map");
    utama.innerHTML = sv
      ? `Resume ${esc(MODES[sv.k].t)} <small>${Object.values(sv.sv.st).filter((v) => v === "ok").length}/${sv.n}</small>`
      : "Name the countries";
    $("#luring").hidden = navigator.onLine;
    renderStats();
    syncUI();
  }
  for (const ev of ["online", "offline"]) addEventListener(ev, () => ($("#luring").hidden = navigator.onLine));
  document.addEventListener("click", (e) => {
    const ch = e.target.closest(".chip");
    if (!ch) return;
    REGSEL[ch.dataset.sec] = ch.dataset.r;
    store.set("kgd:reg:" + ch.dataset.sec, ch.dataset.r);
    renderMenu();
  });

  /* ---------- sync between devices ---------- */
  function mergeRaw(k, a, b) {
    try {
      const x = JSON.parse(a),
        y = JSON.parse(b);
      if (k.startsWith("kgd:best2:")) {
        const xs = +x.s || 0,
          ys = +y.s || 0,
          xt = +x.t || 0,
          yt = +y.t || 0;
        return xs > ys || (xs === ys && (xt < yt || (xt === yt && a > b))) ? a : b;
      }
      if (k === "kgd:stats") {
        const rx = +x._r || 0,
          ry = +y._r || 0;
        if (rx !== ry) return rx > ry ? a : b;
        const o = {};
        if (rx) o._r = rx;
        const ms = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((m) => m !== "_r").sort();
        for (const m of ms) {
          const p = x[m] || {},
            q = y[m] || {},
            t = (o[m] = {});
          for (const c of [...new Set([...Object.keys(p), ...Object.keys(q)])].sort()) {
            const u = Array.isArray(p[c]) ? p[c] : [0, 0],
              v = Array.isArray(q[c]) ? q[c] : [0, 0];
            t[c] = [Math.max(+u[0] || 0, +v[0] || 0), Math.max(+u[1] || 0, +v[1] || 0)];
          }
        }
        return JSON.stringify(o);
      }
    } catch (e) {}
    return null;
  }
  /* bring one key in line with another copy (rRaw = JSON text or null for "deleted", rt = its timestamp) */
  function reconcile(k, rRaw, rt) {
    const lRaw = localStorage.getItem(k),
      lt = META[k] || (lRaw != null ? 1 : 0);
    let res = lRaw,
      t = Math.max(lt, rt);
    if (rRaw !== lRaw) {
      const m = lRaw != null && rRaw != null ? mergeRaw(k, lRaw, rRaw) : null;
      if (m != null) {
        res = m;
        if (m !== lRaw && m !== rRaw) t = Math.max(Date.now(), t + 1);
      } else if (rt > lt || (rt === lt && (rRaw || "") > (lRaw || ""))) res = rRaw;
      else t = lt;
    }
    const changed = res !== lRaw;
    if (changed) {
      try {
        if (res == null) localStorage.removeItem(k);
        else localStorage.setItem(k, res);
      } catch (e) {}
    }
    if (META[k] !== t && (t || res != null)) META[k] = t;
    return { changed, res, t };
  }
  function afterRemote() {
    saveMeta();
    STATS = store.get("kgd:stats", {});
    if (!$("#menu").hidden) renderMenu();
    else syncUI();
  }
  function syncQueue(k) {
    if (!SYNC.col || !SYNC.ready) return;
    SYNC.pend.add(k);
    clearTimeout(SYNC.timer);
    SYNC.timer = setTimeout(syncFlush, 1500);
    syncUI();
  }
  function syncFlush() {
    clearTimeout(SYNC.timer);
    if (!SYNC.col || !SYNC.ready) return;
    const ks = [...SYNC.pend];
    SYNC.pend.clear();
    ks.forEach((k) => pushKey(k, 0));
  }
  async function pushKey(k, tries) {
    if (SYNC.busy.has(k)) {
      SYNC.again.add(k);
      return;
    }
    SYNC.busy.add(k);
    syncUI();
    let ok = false,
      code = "";
    try {
      await SYNC.col.doc(k).set({ v: localStorage.getItem(k), t: META[k] || Date.now() });
      ok = true;
    } catch (e) {
      code = (e && e.code) || "unavailable";
    }
    SYNC.busy.delete(k);
    if (ok) {
      SYNC.last = Date.now();
      if (SYNC.mode !== "ok" && SYNC.mode !== "err") SYNC.mode = "ok";
    } else if (tries < 2 && (code === "unavailable" || code === "resource_exhausted")) {
      setTimeout(() => pushKey(k, tries + 1), 1200 + Math.random() * 2500 * (tries + 1));
      return;
    } else if (
      code === "quota_exceeded" ||
      code === "invalid_argument" ||
      code === "revoked" ||
      code === "not_granted" ||
      code === "capability_disabled" ||
      code === "capability_removed"
    ) {
      SYNC.mode = "err";
      SYNC.err = code;
    } else {
      SYNC.pend.add(k);
      SYNC.mode = "slow";
      clearTimeout(SYNC.retryT);
      SYNC.retryT = setTimeout(syncFlush, 20000);
    }
    if (SYNC.again.delete(k)) pushKey(k, 0);
    else syncUI();
  }
  function onRemote(snap) {
    let any = false;
    const first = !SYNC.seen;
    SYNC.seen = true;
    const docs = first
      ? snap.docs
      : snap
          .docChanges()
          .filter((c) => c.type !== "removed")
          .map((c) => c.doc);
    for (const d of docs) {
      const k = d.id;
      if (!SYNCK(k)) continue;
      const b = d.data() || {};
      const rRaw = typeof b.v === "string" ? b.v : null,
        rt = typeof b.t === "number" ? b.t : 0;
      if (rRaw != null) {
        try {
          JSON.parse(rRaw);
        } catch (e) {
          continue;
        }
      }
      const r = reconcile(k, rRaw, rt);
      if (r.changed) any = true;
      if (r.res !== rRaw) SYNC.pend.add(k);
    }
    if (!snap.metadata.fromCache && !SYNC.ready) {
      SYNC.ready = true;
      const have = new Set(snap.docs.map((d) => d.id));
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (SYNCK(k) && !have.has(k)) SYNC.pend.add(k);
      }
    }
    if (!snap.metadata.fromCache) {
      clearTimeout(SYNC.slowT);
      SYNC.last = Date.now();
      if (SYNC.mode !== "err") SYNC.mode = "ok";
    }
    if (any) afterRemote();
    else {
      saveMeta();
      syncUI();
    }
    if (SYNC.ready && SYNC.pend.size) syncFlush();
  }
  async function syncInit() {
    let c = window.claude;
    for (let i = 0; i < 20 && !window.__KGD_STANDALONE && !(c && typeof c.use === "function"); i++) {
      await new Promise((r) => setTimeout(r, 250));
      c = window.claude;
    }
    if (!(c && typeof c.use === "function")) {
      SYNC.mode = "local";
      syncUI();
      return;
    }
    SYNC.mode = "connecting";
    syncUI();
    let db = null,
      uid = null;
    try {
      const [d, u] = await Promise.all([c.use("db"), c.use("user")]);
      db = d;
      uid = u && typeof u.id === "function" ? await u.id() : null;
    } catch (e) {}
    if (!db || !uid) {
      SYNC.mode = "off";
      syncUI();
      return;
    }
    try {
      SYNC.col = db.collection("data/users/" + uid);
    } catch (e) {
      SYNC.mode = "off";
      syncUI();
      return;
    }
    SYNC.slowT = setTimeout(() => {
      if (!SYNC.ready) {
        SYNC.mode = "slow";
        syncUI();
      }
    }, 10000);
    SYNC.col.onSnapshot(onRemote, (e) => {
      clearTimeout(SYNC.slowT);
      SYNC.mode = "err";
      SYNC.err = (e && e.code) || "";
      syncUI();
    });
  }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    return s < 60
      ? "just now"
      : s < 3600
        ? Math.floor(s / 60) + " min ago"
        : s < 86400
          ? Math.floor(s / 3600) + " h ago"
          : new Date(t).toLocaleDateString("en-US");
  }
  function syncUI() {
    const dot = $("#syDot"),
      txt = $("#syTxt");
    if (!dot) return;
    const busy = SYNC.pend.size + SYNC.busy.size;
    const M = {
      init: ["wait", "Checking…"],
      connecting: ["wait", "Connecting to your Claude account…"],
      ok: [
        "ok",
        busy
          ? "Synced with your Claude account · saving…"
          : "Synced with your Claude account" + (SYNC.last ? " · updated " + ago(SYNC.last) : ""),
      ],
      slow: [
        "warn",
        "Not connected yet. Progress is still saved on this device and will be sent once the connection is back.",
      ],
      off: [
        "warn",
        "Automatic sync isn't available here (make sure you're signed in to Claude). Progress is still saved on this device.",
      ],
      err: [
        "bad",
        "Sync stopped" +
          (SYNC.err === "quota_exceeded" ? " because storage is full" : "") +
          ". Progress is still saved on this device — reload the page to try again.",
      ],
      local: ["off", "Progress is saved in this device's browser."],
    }[SYNC.mode] || ["off", ""];
    dot.className = "sydot " + M[0];
    txt.textContent = M[1];
    const standalone = SYNC.mode === "local";
    $("#sySub").textContent = standalone
      ? "Progress is saved in each device's browser. To move it to another phone or PC, copy the code (or download the file) and paste it on the other device. Data is merged — the best scores and the most recent records are kept."
      : "Open this quiz on your phone and PC with the same Claude account: best scores, unfinished quizzes and statistics sync automatically. The progress code below moves data to the standalone version (ZIP file) or back.";
    $("#syDl").hidden = $("#syUp").hidden = !standalone;
  }
  setInterval(() => {
    if (!$("#menu").hidden) syncUI();
  }, 30000);
  addEventListener("pagehide", () => syncFlush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") syncFlush();
  });

  /* manual transfer: code or file */
  const b64e = (u8) => {
    let s = "";
    for (let i = 0; i < u8.length; i += 0x8000)
      s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const b64d = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  function packJSON() {
    saveQ();
    const d = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (SYNCK(k)) d[k] = [localStorage.getItem(k), META[k] || 1];
    }
    for (const k in META) if (SYNCK(k) && !(k in d) && k.startsWith("kgd:save:")) d[k] = [null, META[k]];
    return JSON.stringify({ app: "kgd", v: 1, at: Date.now(), d });
  }
  async function toCode(json) {
    const bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === "function") {
      try {
        const buf = await new Response(
          new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw")),
        ).arrayBuffer();
        return "KGD1." + b64e(new Uint8Array(buf));
      } catch (e) {}
    }
    return "KGD0." + b64e(bytes);
  }
  async function fromText(text) {
    text = String(text).trim();
    if (text.startsWith("{")) return text;
    const m = /^KGD([01])\.([A-Za-z0-9+/=]+)$/.exec(text.replace(/\s+/g, ""));
    if (!m) throw new Error("format");
    let bytes = b64d(m[2]);
    if (m[1] === "1") {
      if (typeof DecompressionStream !== "function") throw new Error("browser");
      bytes = new Uint8Array(
        await new Response(
          new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")),
        ).arrayBuffer(),
      );
    }
    return new TextDecoder().decode(bytes);
  }
  function importJSON(json) {
    const o = JSON.parse(json);
    if (!o || o.app !== "kgd" || !o.d || typeof o.d !== "object") throw new Error("format");
    let n = 0;
    for (const [k, val] of Object.entries(o.d)) {
      if (!SYNCK(k) || !Array.isArray(val)) continue;
      const raw = val[0],
        t = val[1];
      if ((raw !== null && typeof raw !== "string") || typeof t !== "number") continue;
      if (raw != null) {
        try {
          JSON.parse(raw);
        } catch (e) {
          continue;
        }
      }
      const r = reconcile(k, raw, t);
      if (r.changed) {
        n++;
        syncQueue(k);
      }
    }
    migrateKeys();
    afterRemote();
    return n;
  }
  $("#syCopy").addEventListener("click", async () => {
    const code = await toCode(packJSON());
    modal(`<header><h2>Progress code</h2><p style="color:var(--mute);margin:8px 0 0">Send this code to your other device (for example by messaging it to yourself), then open the Sync section there and choose <b>Paste code</b>.</p></header>
    <div class="lst"><textarea class="sycode" id="syCode" readonly rows="6" spellcheck="false"></textarea><p class="symsg" id="syMsg">${code.length.toLocaleString("en-US")} characters</p></div>
    <footer><button class="btn" data-act="close">Close</button><button class="btn pri" type="button" id="syDoCopy">Copy</button></footer>`);
    $("#syCode").value = code;
  });
  $("#syPaste").addEventListener("click", () => {
    modal(`<header><h2>Paste progress code</h2><p style="color:var(--mute);margin:8px 0 0">The data is merged with the progress on this device: the best scores and the most recent records are kept, so nothing is lost.</p></header>
    <div class="lst"><textarea class="sycode" id="syIn" rows="6" spellcheck="false" placeholder="Paste the code that starts with KGD1. here"></textarea><p class="symsg" id="syMsg"></p></div>
    <footer><button class="btn" data-act="close">Cancel</button><button class="btn pri" type="button" id="syDoImport">Merge</button></footer>`);
    $("#syIn").focus();
  });
  async function runImport(text, msgEl) {
    try {
      const n = importJSON(await fromText(text));
      modal(
        `<header><h2>Progress merged</h2><p style="color:var(--mute);margin:8px 0 0">${n ? n + (n === 1 ? " record" : " records") + " updated from the pasted data." : "Nothing changed — the data on this device is already up to date."}</p></header><footer><button class="btn pri" data-act="close">OK</button></footer>`,
      );
    } catch (e) {
      const msg =
        e && e.message === "browser"
          ? "This browser doesn't support compressed codes yet. Try the latest version of Chrome."
          : "Code not recognized. Make sure the whole code was copied, from KGD1. to the last character.";
      if (msgEl) {
        msgEl.textContent = msg;
        msgEl.classList.add("bad");
      } else
        modal(
          `<header><h2>Couldn't load</h2><p style="color:var(--mute);margin:8px 0 0">${esc(msg)}</p></header><footer><button class="btn pri" data-act="close">OK</button></footer>`,
        );
    }
  }
  $("#dlg").addEventListener("click", async (e) => {
    if (e.target.id === "syDoCopy") {
      const ta = $("#syCode"),
        msg = $("#syMsg");
      let ok = false;
      try {
        await navigator.clipboard.writeText(ta.value);
        ok = true;
      } catch (err) {}
      if (!ok) {
        ta.focus();
        ta.select();
        try {
          ok = document.execCommand("copy");
        } catch (err) {}
      }
      msg.textContent = ok
        ? "Copied ✓"
        : "Couldn't copy automatically — long-press the text above, select all, then copy.";
      msg.classList.toggle("good", ok);
    }
    if (e.target.id === "syDoImport") {
      const v = $("#syIn").value;
      if (v.trim()) runImport(v, $("#syMsg"));
    }
  });
  $("#syDl").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([packJSON()], { type: "application/json" }));
    a.download = "geography-quiz-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $("#syFile").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    runImport(await f.text(), null);
  });
  syncInit();

  /* ---------- data ---------- */
  const cache = {};
  function getJSON(name) {
    const inl = document.getElementById("d-" + name);
    if (!cache[name] && inl) {
      try {
        cache[name] = Promise.resolve(JSON.parse(inl.textContent));
        inl.remove();
      } catch (e) {}
    }
    if (!cache[name])
      cache[name] = fetch("data/" + name + ".json")
        .then((r) => {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .catch((err) => {
          delete cache[name];
          throw err;
        });
    return cache[name];
  }
  function cssColor(v) {
    const p = $("#cprobe");
    p.style.color = "var(" + v + ")";
    p.hidden = false;
    const c = getComputedStyle(p).color;
    p.hidden = true;
    return c;
  }

  /* globe di menu. Three.js dan map.json baru diambil setelah menu tampil.
     Kalau WebGL tidak ada atau gagal, peta datar di #bannerCv yang dipakai. */
  let MAP = null,
    noGlobe = false,
    TADI = null, // kuis yang baru ditinggalkan: [mode, wilayah]
    masLama = mastery(); // penguasaan saat globe terakhir digambar
  addEventListener("hashchange", (e) => {
    const [k, r] = decodeURIComponent(new URL(e.oldURL).hash.slice(1)).split("@");
    TADI = MODES[k] && !MODES[k].learn ? [k, r || "all"] : null;
  });
  // kuis yang baru selesai (tidak menyisakan simpanan): benua tujuan globe dan negara yang baru dikuasai
  function barusan(mas, col) {
    const res = { baru: {}, ke: null },
      per = {};
    if (TADI && !store.get(saveKey(...TADI), null)) {
      for (const c in mas)
        if (mas[c] === "ok" && masLama[c] !== "ok") {
          res.baru[c] = col[masLama[c]] || null;
          per[byC[c].r] = (per[byC[c].r] || 0) + 1;
        }
      res.ke = TADI[1] !== "practice" && TADI[1] !== "all" ? TADI[1] : Object.keys(per).sort((a, b) => per[b] - per[a])[0] || null;
    }
    TADI = null;
    masLama = mas;
    return res;
  }
  async function drawBanner() {
    if ($("#menu").hidden) return;
    const cv = $("#bannerCv");
    try {
      MAP = MAP || (await getJSON("map"));
    } catch (e) {
      return;
    }
    const mas = mastery(),
      col = { ok: cssColor("--ok"), no: cssColor("--no") };
    const warna = { laut: cssColor("--sea"), darat: cssColor("--darat"), garis: cssColor("--bord"), lain: cssColor("--lain"), jala: cssColor("--jala") };
    if (!noGlobe)
      try {
        const globe = await import("./globe.js");
        if ($("#menu").hidden) return;
        globe.tampil({ wadah: $("#globe"), MAP, warna, negara: Object.fromEntries(Object.entries(mas).map(([c, s]) => [c, col[s]])), ...barusan(mas, col) });
        cv.hidden = true;
        return;
      } catch (e) {
        noGlobe = true;
      }
    cv.hidden = false;
    const r = cv.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = r.width * dpr;
    cv.height = r.height * dpr;
    const g = cv.getContext("2d");
    const [vx, vy, vw, vh] = MAP.hv || MAP.vb;
    const k = Math.min(cv.width / vw, cv.height / vh) * 0.98;
    g.setTransform(k, 0, 0, k, (cv.width - vw * k) / 2 - vx * k, (cv.height - vh * k) / 2 - vy * k);
    g.lineWidth = (0.5 / k) * dpr;
    g.strokeStyle = warna.garis;
    g.lineJoin = "round";
    MAP.p2d = MAP.p2d || [];
    MAP.units.forEach((u, i) => {
      if (u[4]) return;
      g.fillStyle = u[1] ? col[mas[u[1]]] || warna.darat : warna.lain;
      const p = MAP.p2d[i] || (MAP.p2d[i] = new Path2D(u[3]));
      g.fill(p);
      g.stroke(p);
    });
  }
  let bT;
  addEventListener("resize", () => {
    clearTimeout(bT);
    bT = setTimeout(drawBanner, 150);
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawBanner);

  /* ---------- quiz shell ---------- */
  let Q = null;
  const views = ["#menu", "#vMap", "#vGrid"];
  function show(v) {
    for (const x of views) $(x).hidden = x !== v;
    $("#top").hidden = v === "#menu";
    document.body.classList.toggle("mapmode", v === "#vMap");
    if (v === "#vGrid") $(".stage").style.top = $("#top").offsetHeight + "px";
  }
  function newQuiz(key, reg, list, sv) {
    stopTimer();
    const st = {};
    for (const c of list) st[c] = MODES[key].learn ? "l" : "q";
    document.body.classList.toggle("learnmode", !!MODES[key].learn);
    Q = {
      key,
      reg,
      m: MODES[key],
      list,
      set: new Set(list),
      st,
      typed: {},
      sel: null,
      t0: 0,
      el0: 0,
      done: false,
      timer: null,
      order: null,
      cur: null,
      tries: 0,
      practice: reg === "practice",
    };
    if (sv) {
      Object.assign(Q.st, sv.st);
      Q.typed = sv.typed || {};
      Q.el0 = sv.el || 0;
      Q.order = sv.order || null;
      Q.cur = sv.cur || null;
      Q.tries = sv.tries || 0;
    }
    const sub = Q.m.learn
      ? Q.m.sec === "A"
        ? "Click a country to see its info"
        : "Click a territory to see its info"
      : Q.practice
      ? "Practice: most missed questions"
      : SECN[Q.m.sec] + (reg && reg !== "all" ? " · " + REGN[reg] : "");
    $("#qTitle").innerHTML = esc(Q.m.t) + "<small>" + esc(sub) + "</small>";
    updScore();
    $("#qTime").textContent = fmt(Q.el0);
    return Q;
  }
  function startTimer() {
    Q.t0 = Date.now() - Q.el0 * 1000;
    Q.timer = setInterval(() => {
      if (!Q.done) $("#qTime").textContent = fmt((Date.now() - Q.t0) / 1000);
    }, 1000);
  }
  function stopTimer() {
    if (Q && Q.timer) {
      clearInterval(Q.timer);
      Q.timer = null;
    }
  }
  function counts() {
    let ok = 0,
      no = 0,
      q = 0;
    for (const c of Q.list) {
      const s = Q.st[c];
      if (s === "ok") ok++;
      else if (s === "q") q++;
      else no++;
    }
    return { ok, no, q };
  }
  function updScore() {
    const k = counts();
    $("#qScore").innerHTML = `<b>${k.ok}</b>/${Q.list.length}`;
    $("#qScore").title = `${k.ok} correct, ${k.no} wrong, ${k.q} left`;
  }
  function saveQ() {
    if (!Q || Q.practice || Q.done || !Q.t0) return;
    if (!Q.list.some((c) => Q.st[c] !== "q")) return;
    store.set(saveKey(Q.key, Q.reg), {
      v: 2,
      n: Q.list.length,
      st: Q.st,
      typed: Q.typed,
      el: (Date.now() - Q.t0) / 1000,
      order: Q.order,
      cur: Q.cur,
      tries: Q.tries,
    });
  }
  addEventListener("pagehide", saveQ);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveQ();
  });
  function feedback(el, cls, html) {
    el.className = "fb " + cls;
    el.innerHTML = html;
  }
  // label jawaban: untuk bendera bersama, sebut semua wilayah pemiliknya
  const lbl = (c) =>
    Q && Q.m.item === "flag" && FS[c] ? [byC[c], ...FS[c]].map((x) => x.n).join(" / ") : label(byC[c]);
  function judgeQ(input, code) {
    const r = judge(input, code, Q.m.ask);
    if (!r || r.ok || Q.m.item !== "flag" || !FS[code]) return r;
    for (const x of FS[code]) {
      const r2 = judge(input, x.c, "name");
      if (r2 && r2.ok) return r2;
    }
    return r;
  }
  function submit(code, input, fbEl) {
    const e = byC[code],
      r = judgeQ(input, code);
    if (!r) return null;
    Q.st[code] = r.ok ? "ok" : "no";
    Q.typed[code] = input.trim();
    stat(code, r.ok);
    if (Q.m.ask === "cap")
      feedback(
        fbEl,
        r.ok ? "ok" : "no",
        r.ok
          ? `✓ Correct — <b>${esc(e.cap)}</b>, capital of ${esc(e.n)}`
          : `✗ Wrong — the capital of ${esc(e.n)} is <b>${esc(e.cap)}</b>`,
      );
    else
      feedback(
        fbEl,
        r.ok ? "ok" : "no",
        r.ok
          ? `✓ Correct — <b>${esc(lbl(code))}</b>` +
              (r.fuzzy ? ' <span style="color:var(--mute)">(spelling forgiven)</span>' : "")
          : `✗ Wrong — the answer is <b>${esc(lbl(code))}</b>`,
      );
    updScore();
    saveQ();
    if (!counts().q) setTimeout(() => finish(false), 450);
    return r.ok;
  }
  function finish(gaveUp) {
    if (Q.done) return;
    Q.done = true;
    stopTimer();
    Q.el = (Date.now() - Q.t0) / 1000;
    for (const c of Q.list)
      if (Q.st[c] === "q") {
        Q.st[c] = "miss";
        stat(c, false);
      }
    store.del(saveKey(Q.key, Q.reg));
    if (Q.m.kind === "map") {
      deselect();
      for (const c of Q.list) paint(c);
      if (Q.m.click) {
        Q.cur = null;
        $("#mPrompt").textContent = "Quiz finished. Tap any place to see its name.";
      }
    } else {
      gridPaintAll();
    }
    const k = counts();
    updScore();
    const prev = Q.practice ? null : store.get(bestKey(Q.key, Q.reg), null);
    const isBest = !Q.practice && (!prev || k.ok > prev.s || (k.ok === prev.s && Q.el < prev.t));
    if (isBest && k.ok > 0) store.set(bestKey(Q.key, Q.reg), { s: k.ok, n: Q.list.length, t: Q.el });
    const wrong = Q.list.filter((c) => Q.st[c] === "no"),
      miss = Q.list.filter((c) => Q.st[c] === "miss");
    const li = (c) => {
      const e = byC[c];
      const ans = Q.m.ask === "cap" ? `<b>${esc(e.cap)}</b> <span>${esc(e.n)}</span>` : `<b>${esc(lbl(c))}</b>`;
      return `<li><div>${ans}</div>${Q.typed[c] ? `<span class="ketik">You typed “${esc(Q.typed[c])}”</span>` : ""}</li>`;
    };
    const daftar = (judul, kls, cs) => (cs.length ? `<h3>${judul} (${cs.length})</h3><ul class="${kls}">${cs.map(li).join("")}</ul>` : "");
    const pct = Math.round((k.ok / Q.list.length) * 100);
    modal(`<header class="hasil"><h2>${gaveUp ? "Gave up" : "Finished!"}</h2>
    <p class="big-sc">${k.ok}<small>/${Q.list.length}</small></p>
    <p class="rinci"><span><b>${pct}%</b> correct</span><span><b>${fmt(Q.el)}</b> time</span>${isBest && k.ok ? `<span class="rekor">${ICONS.cap}New best</span>` : prev ? `<span>Best <b>${prev.s}/${prev.n}</b> in <b>${fmt(prev.t)}</b></span>` : ""}</p></header>
    ${wrong.length || miss.length ? `<div class="lst">${daftar(Q.m.click ? "Not found" : "Wrong", "", wrong)}${daftar("Unanswered", "rapat", miss)}</div>` : `<p class="penuh">Every answer correct. Nothing left to practice here.</p>`}
    <footer><button class="btn" data-act="menu">Menu</button><button class="btn" data-act="close">View ${Q.m.kind === "map" ? "map" : "answers"}</button><button class="btn pri" data-act="again">Play again</button></footer>`);
  }
  let PENDING = null;
  let ASAL = null; // elemen yang fokus sebelum dialog dibuka
  function modal(html) {
    if ($("#modal").hidden) ASAL = document.activeElement;
    $("#dlg").innerHTML = html;
    $("#dlg").setAttribute("aria-label", $("#dlg h2").textContent);
    $("#modal").hidden = false;
    const b = $("#dlg .pri") || $("#dlg button"),
      l = $("#dlg .lst");
    if (l && l.scrollHeight > l.clientHeight) l.tabIndex = 0; // daftar panjang bisa digulir lewat keyboard
    if (b) b.focus();
  }
  function closeModal() {
    if ($("#modal").hidden) return;
    $("#modal").hidden = true;
    // di layar sentuh, kotak isian tidak difokuskan lagi supaya keyboard tidak muncul sendiri
    if (ASAL && !(coarse && ASAL.matches("input, textarea"))) ASAL.focus({ preventScroll: true });
    ASAL = null;
  }
  // Tab berputar di dalam dialog selama dialognya terbuka
  addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || $("#modal").hidden) return;
    const isi = [...$("#dlg").querySelectorAll('button, textarea, [tabindex="0"]')],
      kini = isi.indexOf(document.activeElement);
    if (kini < 0 || kini === (e.shiftKey ? 0 : isi.length - 1)) {
      e.preventDefault();
      isi[e.shiftKey ? isi.length - 1 : 0].focus();
    }
  });
  $("#modal").addEventListener("click", (e) => {
    const a = e.target.closest("[data-act]");
    if (!a) {
      if (e.target.id === "modal") {
        closeModal();
        if (PENDING) {
          PENDING = null;
          location.hash = "";
        }
      }
      return;
    }
    const act = a.dataset.act;
    closeModal();
    if (act === "menu") location.hash = "";
    if (act === "again") {
      if (Q.practice) {
        PRACTICE = { key: Q.key, codes: Q.list };
      }
      begin(Q.key, Q.reg, Q.list, null);
    }
    if (act === "give") finish(true);
    if (act === "resume" && PENDING) {
      const p = PENDING;
      PENDING = null;
      begin(p.key, p.reg, p.list, p.sv);
    }
    if (act === "fresh" && PENDING) {
      const p = PENDING;
      PENDING = null;
      store.del(saveKey(p.key, p.reg));
      begin(p.key, p.reg, p.list, null);
    }
    if (act === "stclear") {
      STATS = { _r: Date.now() };
      store.set("kgd:stats", STATS);
      renderStats();
    }
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!$("#modal").hidden) {
        closeModal();
        if (PENDING) {
          PENDING = null;
          location.hash = "";
        }
      } else if (Q && Q.m.kind === "map") deselect();
    }
  });
  $("#backBtn").addEventListener("click", () => {
    location.hash = "";
  });
  $("#giveBtn").addEventListener("click", () => {
    if (!Q || Q.done) return;
    modal(
      `<header><h2>Give up now?</h2><p style="color:var(--mute);margin:8px 0 0">Unanswered questions will be marked and their answers shown.</p></header><footer><button class="btn" data-act="close">Keep playing</button><button class="btn pri" data-act="give">Yes, give up</button></footer>`,
    );
  });

  /* ---------- map: infinite horizontal wrap (3 copies), min zoom = whole height ---------- */
  const svg = $("#mapSvg"),
    board = $("#board");
  const COPIES = [-1, 0, 1];
  let unitEls = [],
    circG = [],
    unitOwner = [],
    entPaths = {},
    entCirc = {},
    hlEls = {},
    built = false;
  const cam = { cx: 0, cy: 0, z: 1 };
  let com = { cx: 0, cy: 0, z: 1 };
  function buildMap() {
    if (built) return;
    built = true;
    const vw = MAP.vb[2],
      html = MAP.units.map((u, i) => `<path data-u="${i}" d="${u[3]}"/>`).join("");
    const hl = Object.entries(MAP.hl || {})
      .map(([k, d]) => `<path data-h="${k}" class="sel" style="display:none" d="${d}"/>`)
      .join("");
    svg.innerHTML = COPIES.map(
      (k) =>
        `<g transform="translate(${k * vw} 0)"><g class="gu">${html}</g><g class="ghl">${hl}</g><g class="gc"></g></g>`,
    ).join("");
    unitEls = [...svg.querySelectorAll(".gu")].map((g) => [...g.children]);
    circG = [...svg.querySelectorAll(".gc")];
    hlEls = {};
    for (const p of svg.querySelectorAll(".ghl path")) (hlEls[p.dataset.h] = hlEls[p.dataset.h] || []).push(p);
  }
  function dims() {
    const r = board.getBoundingClientRect();
    return { W: r.width || 1, H: r.height || 1, L: r.left, T: r.top };
  }
  function base(W, H) {
    return H / MAP.vb[3];
  }
  function viewOf(c, W, H) {
    const s = base(W, H) * c.z;
    return { s, x: c.cx - W / 2 / s, y: c.cy - H / 2 / s, w: W / s, h: H / s };
  }
  function clampCam() {
    cam.z = Math.min(500, Math.max(1, cam.z));
    const [, vy, , vh] = MAP.vb,
      half = vh / cam.z / 2;
    cam.cy = Math.min(vy + vh - half, Math.max(vy + half, cam.cy));
  }
  const wrapX = (x) => {
    const [vx, , vw] = MAP.vb;
    return vx + ((((x - vx) % vw) + vw) % vw);
  };
  function commit() {
    if (!MAP) return;
    clampCam();
    cam.cx = wrapX(cam.cx);
    const { W, H } = dims(),
      v = viewOf(cam, W, H);
    svg.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.h}`);
    svg.style.transform = "";
    com = { ...cam };
    const R = (coarse ? 11 : 8) / v.s;
    for (const c in entCirc)
      for (const el of entCirc[c]) {
        el.setAttribute("r", R);
        el.style.display = +el.dataset.s * v.s > 16 ? "none" : "";
      }
  }
  let raf = 0;
  function preview() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      clampCam();
      if (Math.abs(cam.cx - com.cx) > MAP.vb[2] * 0.3) {
        commit();
        return;
      }
      const { W, H } = dims(),
        a = viewOf(com, W, H),
        b = viewOf(cam, W, H);
      svg.style.transform = `translate(${(a.x - b.x) * b.s}px,${(a.y - b.y) * b.s}px) scale(${b.s / a.s})`;
    });
  }
  function zoomAt(px, py, f) {
    const { W, H } = dims(),
      v = viewOf(cam, W, H);
    const mx = v.x + px / v.s,
      my = v.y + py / v.s;
    cam.z *= f;
    clampCam();
    const s = base(W, H) * cam.z;
    cam.cx = mx - px / s + W / 2 / s;
    cam.cy = my - py / s + H / 2 / s;
  }
  function regionHome(list) {
    const { W, H } = dims();
    const [vx, vy, vw, vh] = MAP.vb;
    const b = base(W, H);
    const bbs = list.map((c) => MAP.ent[c] && MAP.ent[c].bb).filter(Boolean);
    if (!bbs.length) return null;
    const cs = bbs.map((bb) => (bb[0] + bb[2]) / 2).sort((p, q) => p - q);
    let gi = cs.length - 1,
      gap = cs[0] + vw - cs[cs.length - 1];
    for (let i = 0; i < cs.length - 1; i++)
      if (cs[i + 1] - cs[i] > gap) {
        gap = cs[i + 1] - cs[i];
        gi = i;
      }
    const start = gi === cs.length - 1 ? cs[0] : cs[gi + 1];
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    for (const bb of bbs) {
      const sh = (bb[0] + bb[2]) / 2 < start ? vw : 0;
      x0 = Math.min(x0, bb[0] + sh);
      x1 = Math.max(x1, bb[2] + sh);
      y0 = Math.min(y0, bb[1]);
      y1 = Math.max(y1, bb[3]);
    }
    const w = Math.max(x1 - x0, vw * 0.02),
      h = Math.max(y1 - y0, vh * 0.02);
    const z = Math.max(1, Math.min(40, Math.min(W / (w * b), H / (h * b)) * 0.86));
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, z };
  }
  function homeView() {
    const [vx, vy, vw, vh] = MAP.vb;
    const h = Q && Q.reg && Q.reg !== "all" ? regionHome(Q.list) : null;
    Object.assign(cam, h || { cx: vx + vw / 2, cy: vy + vh / 2, z: 1 });
    clampCam();
  }
  let anim = 0;
  function flyTo(t) {
    cancelAnimationFrame(anim);
    const vw = MAP.vb[2];
    t = { ...t, cx: t.cx + vw * Math.round((cam.cx - t.cx) / vw) }; // shortest way round
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Object.assign(cam, t);
      commit();
      return;
    }
    const f = { ...cam },
      t0 = performance.now(),
      D = 260; // ms. Tanda arah pindahnya saja, jadi sesingkat mungkin
    let last = f;
    const step = (now) => {
      // kameranya digeser pihak lain di tengah jalan (roda mouse): berhenti, jangan berebut
      const dx = (cam.cx - last.cx) / vw;
      if (cam.z !== last.z || cam.cy !== last.cy || Math.abs(dx - Math.round(dx)) > 1e-9) return;
      const k = Math.min(1, Math.max(0, (now - t0) / D)),
        e = 1 - (1 - k) ** 4; // cepat di awal: Enter langsung terasa dijawab
      const lz = Math.log(f.z) + (Math.log(t.z) - Math.log(f.z)) * e;
      cam.z = Math.exp(lz);
      cam.cx = f.cx + (t.cx - f.cx) * e;
      cam.cy = f.cy + (t.cy - f.cy) * e;
      if (k < 1) {
        clampCam();
        last = { ...cam };
        preview();
        anim = requestAnimationFrame(step);
      } else commit();
    };
    anim = requestAnimationFrame(step);
  }
  function inView(c) {
    const info = MAP.ent[c];
    if (!info) return true;
    const [x0, y0, x1, y1] = info.bb;
    const { W, H } = dims(),
      v = viewOf(cam, W, H),
      vw = MAP.vb[2];
    const cx = (x0 + x1) / 2 + vw * Math.round((cam.cx - (x0 + x1) / 2) / vw),
      cy = (y0 + y1) / 2;
    return cx > v.x && cx < v.x + v.w && cy > v.y && cy < v.y + v.h && (x1 - x0) * v.s > 3;
  }
  // kotak batas wilayah; untuk wilayah sorotan = gabungan bentuk yang disorot
  function bbOf(c) {
    if (MAP.ent[c]) return MAP.ent[c].bb;
    const e = byC[c];
    const bbs = ((e && e.hl) || []).map((k) => MAP.ent[k.replace("#", "")]).filter(Boolean).map((i) => i.bb);
    if (!bbs.length) return null;
    return [
      Math.min(...bbs.map((b) => b[0])),
      Math.min(...bbs.map((b) => b[1])),
      Math.max(...bbs.map((b) => b[2])),
      Math.max(...bbs.map((b) => b[3])),
    ];
  }
  function focusEnt(c) {
    const bb = bbOf(c);
    if (!bb) return;
    const [x0, y0, x1, y1] = bb;
    const { W, H } = dims();
    const b = base(W, H);
    const w = Math.max(x1 - x0, 1),
      h = Math.max(y1 - y0, 1);
    const z = Math.min(
      30,
      Math.max(cam.z > 3 ? 3 : 1.5, Math.min((W * 0.16) / (w * b), (H * 0.16) / (h * b))),
    );
    flyTo({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, z });
  }
  new ResizeObserver(() => {
    if (MAP && !$("#vMap").hidden) commit();
  }).observe(board);

  // pointer gestures
  const pts = new Map();
  let g = null;
  board.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".zoom, .lcard")) return;
    e.preventDefault();
    cancelAnimationFrame(anim);
    board.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) g = { sx: e.clientX, sy: e.clientY, moved: false, multi: false };
    else if (pts.size === 2) {
      g.multi = true;
      startPinch();
    }
    hideTip();
  });
  function startPinch() {
    const [a, b] = [...pts.values()];
    const { W, H, L, T } = dims(),
      v = viewOf(cam, W, H);
    const mx = (a.x + b.x) / 2 - L,
      my = (a.y + b.y) / 2 - T;
    g.pinch = {
      d0: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      z0: cam.z,
      mx: v.x + mx / v.s,
      my: v.y + my / v.s,
    };
  }
  board.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) {
      if (e.pointerType === "mouse") hover(e);
      return;
    }
    const p = pts.get(e.pointerId),
      dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!g) return;
    if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 7) {
      g.moved = true;
      board.classList.add("drag");
    }
    const { W, H, L, T } = dims();
    if (pts.size === 1 && g.moved && !g.pinch) {
      const s = base(W, H) * cam.z;
      cam.cx -= dx / s;
      cam.cy -= dy / s;
      preview();
    } else if (pts.size === 2 && g.pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      cam.z = Math.min(500, Math.max(1, (g.pinch.z0 * d) / g.pinch.d0));
      const s = base(W, H) * cam.z,
        mx = (a.x + b.x) / 2 - L,
        my = (a.y + b.y) / 2 - T;
      cam.cx = g.pinch.mx - mx / s + W / 2 / s;
      cam.cy = g.pinch.my - my / s + H / 2 / s;
      preview();
    }
  });
  function endPtr(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 1 && g) {
      g.pinch = null;
    }
    if (pts.size === 0 && g) {
      board.classList.remove("drag");
      const tap = !g.moved && !g.multi && e.type === "pointerup";
      g = null;
      cancelAnimationFrame(raf);
      raf = 0;
      commit();
      if (tap) tapAt(e.clientX, e.clientY);
    }
  }
  board.addEventListener("pointerup", endPtr);
  board.addEventListener("pointercancel", endPtr);
  let wT;
  board.addEventListener(
    "wheel",
    (e) => {
      if (e.target.closest(".lcard")) return;
      e.preventDefault();
      const { L, T } = dims();
      const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      zoomAt(e.clientX - L, e.clientY - T, Math.exp(-d * 0.0016));
      preview();
      clearTimeout(wT);
      wT = setTimeout(() => {
        cancelAnimationFrame(raf);
        raf = 0;
        commit();
      }, 160);
    },
    { passive: false },
  );
  const zbtn = (id, f) =>
    $(id).addEventListener("click", () => {
      const { W, H } = dims();
      const save = { ...cam };
      zoomAt(W / 2, H / 2, f);
      const tt = { ...cam };
      Object.assign(cam, save);
      flyTo(tt);
    });
  zbtn("#zIn", 2);
  zbtn("#zOut", 0.5);
  $("#zReset").addEventListener("click", () => {
    const save = { ...cam };
    homeView();
    const t = { ...cam };
    Object.assign(cam, save);
    flyTo(t);
  });
  for (const b of document.querySelectorAll(".zoom button, #mCancel, #mRand, #mSkip, #gSkip"))
    b.addEventListener("pointerdown", (e) => e.preventDefault());

  function entAt(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    if (el.tagName === "circle") return { c: el.dataset.c, quiz: true };
    if (el.tagName === "path" && el.dataset.u != null) {
      const i = +el.dataset.u;
      return unitOwner[i] ? { c: unitOwner[i], quiz: true } : { c: MAP.units[i][0], quiz: false };
    }
    return null;
  }
  function nonQuizName(k) {
    const e = byC[k];
    if (NONQ[k]) return NONQ[k];
    if (!e) return "Other area";
    if (inSec(e, Q.m.sec)) return e.n + " — not part of this quiz";
    if (Q.m.learn) return e.n + (Q.m.sec === "A" ? " — see Learn the territories (B)" : " — see Learn the countries (A)");
    return e.n + (Q.m.sec === "A" ? " — territory (section B)" : " — country (section A)");
  }
  function revealText(c) {
    const e = byC[c];
    const mark = Q.st[c] === "ok" ? "✓ " : "✗ ";
    return Q.m.ask === "cap"
      ? mark + e.cap + " — " + e.n
      : mark + label(e) + (e.o && e.g === "ter" ? " · " + e.o : "");
  }
  let toastT;
  function toast(t) {
    const el = $("#toast");
    el.textContent = t;
    el.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => (el.hidden = true), 2600);
  }
  function tapAt(x, y) {
    if (!Q || !MAP) return;
    const cs = new Set(
      document
        .elementsFromPoint(x, y)
        .filter((el) => el.tagName === "circle")
        .map((el) => el.dataset.c),
    );
    if (cs.size > 1) {
      const { W, H, L, T } = dims(),
        v = viewOf(cam, W, H);
      flyTo({ cx: v.x + (x - L) / v.s, cy: v.y + (y - T) / v.s, z: Math.min(500, cam.z * 3) });
      toast("Several places overlap here — zoomed in, tap again.");
      return;
    }
    const h = entAt(x, y);
    if (!h) {
      deselect();
      return;
    }
    if (!h.quiz) {
      toast(nonQuizName(h.c));
      return;
    }
    if (Q.m.learn) {
      learnShow(h.c, false);
      return;
    }
    if (Q.st[h.c] !== "q") {
      toast(revealText(h.c));
      return;
    }
    if (Q.done) return;
    if (Q.m.free) {
      toast("Not answered yet — type its name below.");
      return;
    }
    if (Q.m.click) {
      clickAnswer(h.c);
      return;
    }
    select(h.c);
  }
  let tipRaf = 0;
  function hover(e) {
    if (tipRaf || !Q) return;
    tipRaf = requestAnimationFrame(() => {
      tipRaf = 0;
      const h = entAt(e.clientX, e.clientY);
      const tip = $("#tip");
      let t = "";
      if (h && h.quiz && Q.m.learn) t = byC[h.c].n;
      else if (h && h.quiz && Q.st[h.c] !== "q") t = revealText(h.c);
      else if (h && !h.quiz) t = nonQuizName(h.c);
      if (!t) {
        tip.hidden = true;
        return;
      }
      tip.textContent = t;
      tip.style.left = e.clientX + "px";
      tip.style.top = e.clientY + "px";
      tip.hidden = false;
    });
  }
  function hideTip() {
    $("#tip").hidden = true;
  }
  board.addEventListener("pointerleave", hideTip);
  const flashT = {};
  function paint(c) {
    clearTimeout(flashT[c]);
    if (!Q) return;
    const cls = Q.sel === c ? "sel" : Q.st[c];
    for (const p of entPaths[c] || []) p.setAttribute("class", cls);
    for (const el of entCirc[c] || []) el.setAttribute("class", cls);
  }
  function flash(c, cls, ms) {
    for (const p of entPaths[c] || []) p.setAttribute("class", cls);
    for (const el of entCirc[c] || []) el.setAttribute("class", cls);
    clearTimeout(flashT[c]);
    flashT[c] = setTimeout(() => paint(c), ms);
  }
  function select(c, noFocus) {
    const prev = Q.sel;
    Q.sel = c;
    if (prev) paint(prev);
    paint(c);
    $("#toast").hidden = true;
    for (const el of entCirc[c] || []) el.parentNode.appendChild(el);
    $("#mPrompt").innerHTML =
      Q.m.ask === "cap"
        ? `<b>Selected.</b> What is its capital?`
        : `<b>Selected.</b> What is it called?`;
    const inp = $("#mIn");
    if (!noFocus) inp.focus({ preventScroll: true });
  }
    /* auto-pilih: setelah menjawab, lanjut ke wilayah terdekat yang belum dijawab */
  const autoOn = () => !!Q && !Q.done && Q.m.kind === "map" && !Q.m.free && !Q.m.click && !Q.m.learn;
  function centerOf(c) {
    const bb = bbOf(c);
    return bb ? [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2] : null;
  }
  function nearestOpen(from) {
    const left = Q.list.filter((c) => Q.st[c] === "q" && c !== from);
    if (!left.length) return null;
    const a = centerOf(from);
    if (!a) return left[Math.floor(Math.random() * left.length)];
    const vw = MAP.vb[2];
    let best = null,
      bd = Infinity;
    for (const c of left) {
      const b = centerOf(c);
      if (!b) continue;
      let dx = Math.abs(a[0] - b[0]);
      dx = Math.min(dx, vw - dx);
      const d = dx * dx + (a[1] - b[1]) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best || left[0];
  }
  function autoGo(c, noFocus) {
    select(c, noFocus);
    focusEnt(c);
  }
  function autoStart() {
    const left = Q.list.filter((c) => Q.st[c] === "q");
    if (left.length) autoGo(left[Math.floor(Math.random() * left.length)], coarse);
  }
  function deselect() {
    $("#lCard").hidden = true;
    hlClear();
    if (!Q || !Q.sel) return;
    const c = Q.sel;
    Q.sel = null;
    paint(c);
    setPrompt();
  }
  function setPrompt() {
    if (Q.done) return;
    if (Q.m.learn) {
      $("#mPrompt").textContent =
        Q.m.sec === "A"
          ? "Select a country on the map to see its flag and capital, or search for it below."
          : "Select a territory (or its circle) on the map to see its info, or search for it below.";
      return;
    }
    if (Q.m.free) {
      $("#mPrompt").textContent =
        "Type any " +
        (Q.m.sec === "A" ? "country" : "territory") +
        " name — correct answers are accepted without pressing Enter.";
      return;
    }
    if (Q.m.click) {
      const e = byC[Q.cur];
      $("#mPrompt").innerHTML = e
        ? `<span class="soal">Find on the map: <b>${esc(label(e))}</b></span>` +
          (Q.tries ? ` <span class="salah">${Q.tries} of 3 tries used</span>` : "")
        : "";
      return;
    }
    $("#mPrompt").textContent =
      Q.m.ask === "cap"
        ? "Select a place on the map, then type its capital."
        : Q.m.sec === "A"
          ? "Select a country on the map, then type its name."
          : "Select a territory (or its circle) on the map, then type its name.";
  }
  // standard mode: select then type
  $("#mForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!Q || Q.done) return;
    if (Q.m.learn) {
      learnSearch(true);
      return;
    }
    if (Q.m.free) {
      freeCheck(true);
      return;
    }
    const inp = $("#mIn");
    if (!Q.sel) {
      feedback($("#mFb"), "info", "Select a place on the map first.");
      return;
    }
    if (!inp.value.trim()) return;
    const c = Q.sel;
    const r = submit(c, inp.value, $("#mFb"));
    if (r === null) return;
    inp.value = "";
        Q.sel = null;
    paint(c);
    if (autoOn()) {
      const n = nearestOpen(c);
      if (n) {
        autoGo(n);
        return;
      }
    }
    setPrompt();
  });
  $("#mCancel").addEventListener("click", () => {
    deselect();
    $("#mIn").value = "";
  });
  $("#mRand").addEventListener("click", () => {
    if (!Q || Q.done) return;
    const left = Q.list.filter((c) => Q.st[c] === "q");
    if (!left.length) return;
    const c = left[Math.floor(Math.random() * left.length)];
    select(c);
    focusEnt(c);
  });
  // free typing mode
  let freeT = 0;
  function prefixPending(n) {
    for (const c of Q.list)
      if (Q.st[c] === "q")
        for (const a of IDX.name.sets[c] || []) if (a.length > n.length && a.startsWith(n)) return true;
    return false;
  }
  function freeCheck(force) {
    clearTimeout(freeT);
    if (!Q || Q.done) return;
    const inp = $("#mIn"),
      n = norm(inp.value);
    if (!n) return;
    const own = IDX.name.owner.get(n),
      hits = own ? [...own].filter((c) => Q.set.has(c) && Q.st[c] === "q") : [];
    if (!hits.length) {
      if (force) {
        const done = own && [...own].some((c) => Q.set.has(c));
        feedback(
          $("#mFb"),
          "info",
          done
            ? "Already answered."
            : "Doesn't match any " + (Q.m.sec === "A" ? "country" : "territory") + " in this quiz.",
        );
      }
      return;
    }
    if (!force && prefixPending(n)) {
      freeT = setTimeout(() => freeCheck(true), 900);
      return;
    }
    for (const c of hits) {
      Q.st[c] = "ok";
      Q.typed[c] = inp.value.trim();
      stat(c, true);
      flash(c, "ok hint", 1900);
    }
    inp.value = "";
    feedback(
      $("#mFb"),
      "ok",
      "✓ " +
        hits.map((c) => "<b>" + esc(label(byC[c])) + "</b>").join(", ") +
        (hits.some((c) => !inView(c)) ? ' <span style="color:var(--mute)">(off screen)</span>' : ""),
    );
    updScore();
    saveQ();
    if (!counts().q) setTimeout(() => finish(false), 450);
  }
  $("#mIn").addEventListener("input", () => {
    if (Q && Q.m.free) freeCheck(false);
    else if (Q && Q.m.learn) learnSearch(false);
  });
  // click-on-map mode
  function nextClick(from) {
    const o = Q.order,
      i = from ? o.indexOf(from) : -1;
    for (let k = 1; k <= o.length; k++) {
      const c = o[(i + k + o.length) % o.length];
      if (Q.st[c] === "q" && c !== from) return c;
    }
    return from && Q.st[from] === "q" ? from : null;
  }
  function clickAnswer(c) {
    const t = Q.cur;
    if (!t) return;
    if (c === t) {
      Q.st[t] = "ok";
      stat(t, true);
      paint(t);
      feedback($("#mFb"), "ok", `✓ Correct — <b>${esc(label(byC[t]))}</b>`);
      Q.tries = 0;
      Q.cur = nextClick(t);
    } else {
      Q.tries++;
      flash(c, "bad", 700);
      toast("✗ That's " + label(byC[c]));
      if (Q.tries >= 3) {
        Q.st[t] = "no";
        stat(t, false);
        flash(t, "no hint", 1900);
        feedback(
          $("#mFb"),
          "no",
          `✗ Three wrong tries — <b>${esc(label(byC[t]))}</b> is here (marked in red).`,
        );
        if (!inView(t)) focusEnt(t);
        Q.tries = 0;
        Q.cur = nextClick(t);
      }
    }
    updScore();
    setPrompt();
    saveQ();
    if (!counts().q) setTimeout(() => finish(false), 700);
  }
  $("#mSkip").addEventListener("click", () => {
    if (!Q || Q.done || !Q.m.click) return;
    Q.tries = 0;
    Q.cur = nextClick(Q.cur);
    setPrompt();
    saveQ();
  });

  async function startMap(key) {
    show("#vMap");
    $("#mLoad").hidden = false;
    $("#mLoad").textContent = "Loading map…";
    const m = Q.m;
    $("#mIn").hidden = !!m.click;
    $("#mForm .pri").hidden = !!m.click;
    $("#mForm .pri").textContent = m.learn ? "Search" : "Answer";
    $("#mCancel").hidden = !!(m.free || m.click || m.learn);
    $("#mRand").hidden = !!(m.free || m.click || m.learn);
    $("#mSkip").hidden = !m.click;
    $("#mIn").placeholder = m.free
      ? "Type a name here…"
      : m.learn
        ? m.sec === "A"
          ? "Search for a country or capital…"
          : "Search for a territory or capital…"
        : "";
    $("#lCard").hidden = true;
    if (m.learn) learnPrepare();
    else $("#mIn").removeAttribute("list");
    if (m.click) {
      if (!Q.order) Q.order = shuffle(Q.list);
      if (!Q.cur || Q.st[Q.cur] !== "q") Q.cur = nextClick(null);
    }
    setPrompt();
    feedback($("#mFb"), "info", "");
    $("#mIn").value = "";
    try {
      MAP = MAP || (await getJSON("map"));
      // Bagian A tanpa Antartika: potong peta di bawah ±58° LS. Bagian B memakai peta penuh.
      if (!MAP.vbAll) MAP.vbAll = MAP.vb;
      MAP.vb =
        m.sec === "A"
          ? [MAP.vbAll[0], MAP.vbAll[1], MAP.vbAll[2], MAP.hv[1] + MAP.hv[3] - MAP.vbAll[1]]
          : MAP.vbAll;
      if (!MAP.p2d) MAP.p2d = [];
    } catch (err) {
      $("#mLoad").textContent = "The map failed to load. Reload the page.";
      return;
    }
    if (!Q || Q.key !== key) return;
    buildMap();
    const oi = m.sec === "A" ? 1 : 2;
    unitOwner = MAP.units.map((u) => (Q.set.has(u[oi]) ? u[oi] : null));
    entPaths = {};
    for (const els of unitEls)
      els.forEach((p, i) => {
        const c = unitOwner[i];
        p.setAttribute("class", c ? Q.st[c] : "x");
        p.style.display = MAP.units[i][4] && m.sec === "A" ? "none" : "";
        if (c) (entPaths[c] = entPaths[c] || []).push(p);
      });
    const circ = [];
    for (const c of Q.list) {
      const ci = MAP.ent[c] && MAP.ent[c].ci;
      if (ci) for (const k of ci) circ.push([c, ...k]);
    }
    circ.sort((a, b) => b[3] - a[3]);
    const ch = circ
      .map(
        (k) =>
          `<circle class="${Q.st[k[0]]}" data-c="${k[0]}" data-s="${k[3]}" cx="${k[1]}" cy="${k[2]}" r="1"/>`,
      )
      .join("");
    for (const gc of circG) gc.innerHTML = ch;
    entCirc = {};
    for (const gc of circG)
      for (const el of gc.children) (entCirc[el.dataset.c] = entCirc[el.dataset.c] || []).push(el);
    homeView();
    commit();
    $("#mLoad").hidden = true;
    if (!m.learn) startTimer();
    if (autoOn() && !Q.sel) autoStart();
    if (!coarse && !m.click) $("#mIn").focus({ preventScroll: true });
  }

  /* ---------- grid quiz (flags, shapes) ---------- */
  let FLAGS = null,
    SHAPES = null,
    G = null;
  async function loadFlags() {
    if (FLAGS) return;
    const a = await getJSON("flags");
    if (FLAGS) return;
    FLAGS = {};
    for (const [c, r, s] of a)
      FLAGS[c] = {
        r,
        url: s.startsWith("<")
          ? URL.createObjectURL(new Blob([s], { type: "image/svg+xml" }))
          : s.startsWith("data:")
            ? s
            : "data/" + s,
      };
  }
  function itemHTML(c, big) {
    if (Q.m.item === "flag") {
      const f = FLAGS[c];
      return `<img src="${f.url}" alt="" draggable="false"${big ? "" : ' loading="lazy"'}>`;
    }
    return `<svg viewBox="0 0 1000 1000" aria-hidden="true"><path d="${SHAPES[c]}"/></svg>`;
  }
  function gridPaint(c) {
    const t = G.tiles[c];
    if (!t) return;
    t.className = "tile " + Q.st[c] + (G.cur === c && !Q.done ? " cur" : "");
    if (Q.st[c] === "q") return;
    t.querySelector(".nm").textContent = lbl(c);
    t.setAttribute("aria-label", `${lbl(c)}, ${{ ok: "correct", no: "wrong", miss: "unanswered" }[Q.st[c]]}`);
  }
  function gridPaintAll() {
    for (const c of Q.list) gridPaint(c);
    if (Q.done) {
      $("#gBig").innerHTML = "";
      $("#gPrompt").textContent = "Quiz finished. Tap any tile to see its answer.";
    }
  }
  function setCur(c, scroll) {
    const prev = G.cur;
    G.cur = c;
    Q.cur = c;
    if (prev) gridPaint(prev);
    if (!c) return;
    gridPaint(c);
    $("#gBig").innerHTML = itemHTML(c, true);
    $("#gPrompt").innerHTML =
      `Question <b>${G.order.indexOf(c) + 1}</b> of ${G.order.length}: which ${Q.m.sec === "A" ? "country" : "territory"} ${Q.m.item === "flag" ? "has this flag" : "has this shape"}?`;
    if (scroll) G.tiles[c].scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  function nextOpen(from) {
    const o = G.order,
      i = o.indexOf(from);
    for (let k = 1; k <= o.length; k++) {
      const c = o[(i + k) % o.length];
      if (Q.st[c] === "q") return c;
    }
    return null;
  }
  async function startGrid(key) {
    show("#vGrid");
    $("#gGrid").innerHTML = '<p class="fb info">Loading…</p>';
    $("#gBig").innerHTML = "";
    feedback($("#gFb"), "info", "");
    $("#gIn").value = "";
    $("#gPrompt").textContent = "";
    try {
      if (Q.m.item === "flag") await loadFlags();
      if (Q.m.item === "shape" && !SHAPES) {
        const a = await getJSON("shapes");
        SHAPES = {};
        for (const [c, d] of a) SHAPES[c] = d;
      }
    } catch (err) {
      $("#gGrid").innerHTML = '<p class="fb no">The data failed to load. Reload the page.</p>';
      return;
    }
    if (!Q || Q.key !== key) return;
    const order = Q.order && Q.order.length === Q.list.length ? Q.order : shuffle(Q.list);
    Q.order = order;
    G = { order, tiles: {}, cur: null };
    $("#gGrid").innerHTML = order
      .map(
        (c, i) =>
          `<button type="button" class="tile q" data-c="${c}" aria-label="Question ${i + 1}"><span class="th">${itemHTML(c, false)}</span><span class="nm"></span></button>`,
      )
      .join("");
    for (const t of $("#gGrid").children) {
      G.tiles[t.dataset.c] = t;
      t.addEventListener("pointerdown", (e) => e.preventDefault());
    }
    for (const c of order) if (Q.st[c] !== "q") gridPaint(c);
    const first =
      Q.cur && Q.st[Q.cur] === "q" ? Q.cur : Q.st[order[0]] === "q" ? order[0] : nextOpen(order[0]);
    setCur(first, !!Q.el0);
    startTimer();
    if (!Q.el0) scrollTo(0, 0);
    if (!coarse) $("#gIn").focus({ preventScroll: true });
  }
  $("#gGrid").addEventListener("click", (e) => {
    const t = e.target.closest(".tile");
    if (!t || !Q || !G) return;
    const c = t.dataset.c;
    if (Q.st[c] !== "q") {
      feedback(
        $("#gFb"),
        "info",
        (Q.st[c] === "ok" ? "✓ " : "✗ ") +
          esc(lbl(c)) +
          (Q.typed[c] ? ` · you: “${esc(Q.typed[c])}”` : ""),
      );
      return;
    }
    if (Q.done) return;
    setCur(c, false);
    $("#gIn").focus({ preventScroll: true });
  });
  $("#gForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!Q || Q.done || !G || !G.cur) return;
    const inp = $("#gIn");
    if (!inp.value.trim()) return;
    const c = G.cur;
    const r = submit(c, inp.value, $("#gFb"));
    if (r === null) return;
    inp.value = "";
    gridPaint(c);
    const n = nextOpen(c);
    if (n) setCur(n, true);
  });
  $("#gSkip").addEventListener("click", () => {
    if (!Q || Q.done || !G) return;
    const n = nextOpen(G.cur);
    if (n && n !== G.cur) {
      setCur(n, true);
      saveQ();
    }
  });


  /* ---------- mode Belajar: klik peta atau cari, tampilkan kartu info ---------- */
  function learnPrepare() {
    const sec = Q.m.sec,
      pool = E.filter((e) => inSec(e, sec)).sort((a, b) => a.n.localeCompare(b.n, "en"));
    const caps = new Map();
    for (const e of pool)
      for (const c of e.cap ? e.cap.split(" / ") : []) caps.set(c, (caps.has(c) ? caps.get(c) + ", " : "") + e.n);
    $("#lList").innerHTML =
      pool.map((e) => `<option value="${esc(e.n)}"></option>`).join("") +
      [...caps]
        .sort((a, b) => a[0].localeCompare(b[0], "en"))
        .map(([c, n]) => `<option value="${esc(c)}" label="Capital of ${esc(n)}"></option>`)
        .join("");
    $("#mIn").setAttribute("list", "lList");
    loadFlags().catch(() => {});
  }
  function hlClear() {
    if (!Q || !Q.hl) return;
    for (const k of Q.hl) {
      if (k[0] === "#") for (const p of hlEls[k.slice(1)] || []) p.style.display = "none";
      else paint(k);
    }
    Q.hl = null;
  }
  // sorot wilayah yang tidak punya bentuk sendiri (Balearic Islands, Crimean Tatars, klaim Antartika, ...)
  function hlShow(c) {
    const e = byC[c];
    if (!e || !e.hl) return false;
    Q.hl = e.hl;
    for (const k of e.hl) {
      if (k[0] === "#") for (const p of hlEls[k.slice(1)] || []) p.style.display = "";
      else {
        for (const p of entPaths[k] || []) p.setAttribute("class", "sel");
        for (const el of entCirc[k] || []) {
          el.setAttribute("class", "sel");
          el.parentNode.appendChild(el);
        }
      }
    }
    return true;
  }
  const onMapOf = (c) =>
    (entPaths[c] && entPaths[c].length) || (entCirc[c] && entCirc[c].length) || !!(byC[c] && byC[c].hl);
  function learnShow(c, fly) {
    hlClear();
    const prev = Q.sel;
    Q.sel = c;
    if (prev && prev !== c) paint(prev);
    paint(c);
    for (const el of entCirc[c] || []) el.parentNode.appendChild(el);
    hlShow(c);
    $("#toast").hidden = true;
    learnCard(c);
    const onMap = onMapOf(c);
    if (fly && onMap) focusEnt(c);
    if (!onMap) toast(byC[c].n + " isn't drawn on the map.");
  }
  async function learnCard(c) {
    const e = byC[c],
      card = $("#lCard");
    // keterangan wilayah adalah statusnya; keterangan negara (6 negara) tampil sebagai catatan
    const ket = e.o ? `<dt>${e.g === "ter" ? "Status" : "Note"}</dt><dd>${esc(e.o)}</dd>` : "";
    const also = (ALSO[c] || []).filter((x) => byC[x] && inSec(byC[x], Q.m.sec));
    card.innerHTML =
      `<button class="lx" type="button" aria-label="Close">${ICONS.tutup}</button>` +
      `<div class="lflag" id="lFlag">${e.f ? "" : "<span>No flag</span>"}</div>` +
      `<div class="linfo"><h3>${esc(e.n)}</h3>` +
      `<dl><dt>Capital</dt><dd>${e.cap ? esc(e.cap) : '<span class="lmu">None</span>'}</dd><dt>Region</dt><dd>${esc(REGN[e.r])}</dd>${ket}</dl>` +
      (also.length
        ? `<p class="lalso">Also here: ${also.map((x) => `<button type="button" data-c="${x}">${esc(byC[x].n)}</button>`).join(", ")}</p>`
        : "") +
      (onMapOf(c) ? `<button class="btn lzoom" type="button">Zoom in on the map</button>` : `<p class="lket">Not drawn on the map.</p>`) +
      `</div>`;
    card.hidden = false;
    if (!e.f) return;
    try {
      await loadFlags();
    } catch (err) {
      return;
    }
    const f = FLAGS[c],
      box = $("#lFlag");
    if (!Q || Q.sel !== c || !box) return;
    box.innerHTML = f ? `<img src="${f.url}" alt="Flag of ${esc(e.n)}">` : "<span>No flag</span>";
  }
  $("#lCard").addEventListener("click", (ev) => {
    const al = ev.target.closest(".lalso button");
    if (ev.target.closest(".lx")) deselect();
    else if (ev.target.closest(".lzoom") && Q && Q.sel) focusEnt(Q.sel);
    else if (al && Q && Q.m.learn) {
      feedback($("#mFb"), "ok", `<b>${esc(byC[al.dataset.c].n)}</b>`);
      learnShow(al.dataset.c, true);
    }
  });
  // cari: nama atau ibu kota, persis dulu, lalu salah ketik kecil, lalu awalan
  function learnFind(text, exactOnly) {
    const n = norm(text);
    if (!n) return null;
    const mine = (c) => byC[c] && inSec(byC[c], Q.m.sec);
    let other = null;
    for (const kind of ["name", "cap"]) {
      const own = IDX[kind].owner.get(n);
      if (!own) continue;
      const hit = [...own].find(mine);
      if (hit) return { c: hit, kind };
      if (!other && kind === "name") other = [...own][0];
    }
    if (other) return { other };
    if (exactOnly) return null;
    const pool = E.filter((e) => inSec(e, Q.m.sec));
    for (const kind of ["name", "cap"])
      for (const e of pool) {
        const r = judge(text, e.c, kind);
        if (r && r.ok) return { c: e.c, kind };
      }
    if (n.length >= 3) {
      const hits = pool.filter((e) =>
        [...(IDX.name.sets[e.c] || []), ...(IDX.cap.sets[e.c] || [])].some((a) => a.startsWith(n)),
      );
      if (hits.length === 1) return { c: hits[0].c, kind: "name" };
      if (hits.length > 1) return { many: hits.map((e) => e.n) };
    }
    return null;
  }
  let learnT = 0;
  function learnGo(r) {
    const inp = $("#mIn");
    inp.value = "";
    feedback(
      $("#mFb"),
      "ok",
      r.kind === "cap"
        ? `<b>${esc(byC[r.c].cap)}</b> is the capital of <b>${esc(byC[r.c].n)}</b>`
        : `<b>${esc(byC[r.c].n)}</b>`,
    );
    if (coarse) inp.blur();
    learnShow(r.c, true);
  }
  function learnSearch(force) {
    clearTimeout(learnT);
    if (!Q || !Q.m.learn || !MAP) return;
    const text = $("#mIn").value;
    const r = learnFind(text, !force);
    if (r && r.c) {
      const n = norm(text);
      const longer =
        !force &&
        E.some(
          (e) =>
            inSec(e, Q.m.sec) &&
            [...(IDX.name.sets[e.c] || []), ...(IDX.cap.sets[e.c] || [])].some(
              (a) => a.length > n.length && a.startsWith(n),
            ),
        );
      if (longer) learnT = setTimeout(() => learnSearch(true), 900);
      else learnGo(r);
      return;
    }
    if (!force) return;
    if (!text.trim()) return;
    if (r && r.other) {
      const o = byC[r.other];
      const u = Q.m.sec === "A" && MAP.units.find((x) => x[0] === r.other && x[1] && Q.set.has(x[1]));
      if (u) {
        learnGo({ c: u[1], kind: "name" });
        feedback($("#mFb"), "info", `<b>${esc(o.n)}</b> belongs to <b>${esc(byC[u[1]].n)}</b>. Its own info is in Learn the territories (B).`);
      } else
        feedback(
          $("#mFb"),
          "info",
          `<b>${esc(o.n)}</b> is in ${Q.m.sec === "A" ? "Learn the territories (B)" : "Learn the countries (A)"}.`,
        );
      return;
    }
    if (r && r.many) {
      feedback(
        $("#mFb"),
        "info",
        "Several matches: " +
          r.many.slice(0, 6).map(esc).join(", ") +
          (r.many.length > 6 ? ", …" : "") +
          " — type more of the name.",
      );
      return;
    }
    feedback($("#mFb"), "info", "Not found. Try another spelling.");
  }

  /* ---------- routing ---------- */
  function begin(key, reg, list, sv) {
    closeModal();
    hideTip();
    newQuiz(key, reg, list, sv);
    if (MODES[key].kind === "map") startMap(key);
    else startGrid(key);
  }
  function start(key, reg) {
    closeModal();
    hideTip();
    saveQ();
    stopTimer();
    let list;
    if (reg === "practice") {
      if (!PRACTICE || PRACTICE.key !== key || !PRACTICE.codes.length) {
        location.hash = "";
        return;
      }
      list = PRACTICE.codes.slice();
    } else list = listFor(key, reg);
    if (!list.length) {
      location.hash = "";
      return;
    }
    const sv = reg === "practice" || MODES[key].learn ? null : loadSave(key, reg, list);
    if (sv) {
      if (!Q) {
        show("#menu");
        renderMenu();
      }
      PENDING = { key, reg, list, sv };
      const ok = Object.values(sv.st).filter((v) => v === "ok").length,
        done = Object.values(sv.st).filter((v) => v !== "q").length;
      modal(
        `<header><h2>Resume quiz?</h2><p style="color:var(--mute);margin:8px 0 0">${esc(MODES[key].t)} · ${esc(SECN[MODES[key].sec])}${reg !== "all" ? " · " + esc(REGN[reg]) : ""}<br>Saved: ${done} of ${list.length} answered (${ok} correct), time ${fmt(sv.el)}.</p></header><footer><button class="btn" data-act="fresh">Start over</button><button class="btn pri" data-act="resume">Resume</button></footer>`,
      );
      return;
    }
    begin(key, reg, list, null);
  }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    const [k, r] = h.split("@");
    if (!MODES[k] && MODES[newKey(k)]) {
      location.replace("#" + newKey(k) + (r && REGN[r] ? "@" + r : ""));
      return;
    }
    if (MODES[k]) start(k, r && (REGN[r] || r === "practice") ? r : "all");
    else {
      saveQ();
      stopTimer();
      Q = null;
      PENDING = null;
      closeModal();
      hideTip();
      show("#menu");
      renderMenu();
      requestAnimationFrame(drawBanner);
    }
  }
  addEventListener("hashchange", route);
  route();
})();
