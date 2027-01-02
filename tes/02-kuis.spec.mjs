import { test, expect } from "@playwright/test";
import { E, MAP, bagianA, byC, buka, daftar, jarak, pencocok, terpilih, titikDi, pantauGalat } from "./bantu.mjs";

const jawab = async (page, teks, kotak = "#mIn") => {
  await page.locator(kotak).fill(teks);
  await page.keyboard.press("Enter");
};

test("3. a-type: 197 nama menghasilkan 197/197", async ({ page }) => {
  const galat = pantauGalat(page);
  await buka(page, "a-type");
  let n = 0;
  for (const e of daftar("a-type")) {
    await jawab(page, e.n);
    await expect(page.locator("#qScore"), e.n).toHaveText(`${++n}/197`);
  }
  await expect(page.locator("#dlg")).toContainText("197");
  await expect(page.locator("#dlg")).toContainText("100%");
  expect(galat).toEqual([]);
});

test("3. alias dan salah ketik kecil diterima", async ({ page }) => {
  await buka(page, "a-type");
  const skor = page.locator("#qScore");
  await jawab(page, "Burma");
  await expect(skor).toHaveText("1/197");
  await jawab(page, "Ivory Coast");
  await expect(skor).toHaveText("2/197");
  await jawab(page, "bukan negara");
  await expect(page.locator("#mFb")).toContainText("Doesn't match");
  await expect(skor).toHaveText("2/197");

  // salah ketik satu huruf di kuis peta: satu huruf di tengah nama panjang diganti
  const { norm, sets } = pencocok();
  await buka(page, "a-map@sa");
  for (let i = 0; i < 12; i++) {
    const c = await terpilih(page, "A"),
      nama = byC[c].n;
    // yang dipakai salah ketik yang belum ada di daftar, karena yang ada di daftar diterima sebagai nama biasa
    const salah = [3, 4, 5].map((j) => nama.slice(0, j) + "x" + nama.slice(j + 1)).find((x) => !sets[c].has(norm(x)));
    if (nama.length >= 7 && !/ /.test(nama) && salah) {
      await jawab(page, salah);
      await expect(page.locator("#mFb")).toHaveClass(/ok/);
      await expect(page.locator("#mFb")).toContainText("spelling forgiven");
      return;
    }
    await jawab(page, nama);
  }
  throw new Error("tidak ada nama yang cocok untuk dites");
});

test("3. Free typing: singkatan dan salah eja umum langsung diterima tanpa Enter @baru", async ({ page }) => {
  await buka(page, "a-type");
  const kata = {
    Phillippines: "PH", KSA: "SA", ROK: "KR", DPRK: "KP", UAE: "AE", PNG: "PG", PRC: "CN", ROC: "TW", NZ: "NZ", US: "US", DRC: "CD", CAR: "CF", FYROM: "MK", BiH: "BA",
    Columbia: "CO", Equador: "EC", Morroco: "MA", Isreal: "IL", Kyrgystan: "KG", Kazakhistan: "KZ", Lichtenstein: "LI", "Domenican Republic": "DO", "guinnea bissau": "GW",
  };
  let n = 0;
  for (const [k, c] of Object.entries(kata)) {
    await page.locator("#mIn").pressSequentially(k);
    await expect(page.locator("#mFb"), k).toContainText(byC[c].n);
    await expect(page.locator("#qScore"), k).toHaveText(`${++n}/197`);
    await expect(page.locator("#mIn"), k).toHaveValue("");
  }
});

for (const urut of [["Congo", "DR Congo"], ["dr congo", "congo"], ["DRC", "Congo"]])
  test(`3. Congo dan DR Congo dibedakan: ${urut.join(" lalu ")} @baru`, async ({ page }) => {
    await buka(page, "a-type@af");
    for (const [i, t] of urut.entries()) {
      await page.locator("#mIn").pressSequentially(t);
      await expect(page.locator("#mFb"), t).toHaveText(/d/i.test(t) ? /^✓ Democratic Republic of the Congo/ : /^✓ Republic of the Congo/);
      await expect(page.locator("#qScore"), t).toHaveText(`${i + 1}/54`);
      await expect(page.locator("#mIn"), t).toHaveValue("");
    }
  });

test("3. kuis peta: Congo hanya benar untuk Republic of the Congo @baru", async ({ page }) => {
  await buka(page, "a-map@af");
  const hasil = {};
  for (let i = 0; i < 54 && Object.keys(hasil).length < 2; i++) {
    const c = await terpilih(page, "A");
    await jawab(page, /^C[GD]$/.test(c) ? "Congo" : byC[c].n);
    if (/^C[GD]$/.test(c)) hasil[c] = /ok/.test(await page.locator("#mFb").getAttribute("class"));
  }
  expect(hasil).toEqual({ CG: true, CD: false });
});

test("Free typing: yang baru dijawab langsung hijau, tanpa garis tebal sesaat @baru", async ({ page }) => {
  await buka(page, "a-type");
  const gaya = (c) => page.evaluate((us) => us.map((i) => { const e = document.querySelector(`#mapSvg path[data-u="${i}"]`), g = getComputedStyle(e); return [e.getAttribute("class"), g.strokeWidth, g.stroke].join(" "); }), MAP.units.flatMap((u, i) => (u[1] === c ? [i] : [])));
  for (const c of ["BR", "MY"]) {
    await jawab(page, byC[c].n);
    const seketika = await gaya(c);
    expect(seketika.join(), c).not.toMatch(/hint/);
    await page.waitForTimeout(2100);
    expect(await gaya(c), c).toEqual(seketika);
  }
});

test("3. nama pendek dan tanpa spasi diterima @baru", async ({ page }) => {
  await buka(page, "a-type");
  const kata = {
    saintkitts: "KN", stlucia: "LC", "St. Vincent": "VC", czechia: "CZ", bosniaandherzegovina: "BA", costarica: "CR", elsalvador: "SV", trinidad: "TT", guineabissau: "GW",
    ceylon: "LK", macedonia: "MK", kazakstan: "KZ", kyrgystan: "KG", moroco: "MA", philipines: "PH", azerbijan: "AZ", vaticancity: "VA", solomonislands: "SB",
  };
  let n = 0;
  for (const [k, c] of Object.entries(kata)) {
    await page.locator("#mIn").pressSequentially(k);
    await expect(page.locator("#mFb"), k).toContainText(byC[c].n);
    await expect(page.locator("#qScore"), k).toHaveText(`${++n}/197`);
    await expect(page.locator("#mIn"), k).toHaveValue("");
  }
});

test("3. Free typing: satu tambahan dari setiap negara diterima @baru", async ({ page }) => {
  await buka(page, "a-type");
  let n = 0;
  for (const e of E.filter(bagianA)) {
    await jawab(page, (e.al.at(-1) || e.n).replace(/^!/, ""));
    await expect(page.locator("#qScore"), `${e.n}: ${e.al.at(-1)}`).toHaveText(`${++n}/197`);
  }
});

test("3. kuis peta: singkatan diterima, salah eja milik negara lain tetap salah @baru", async ({ page }) => {
  await buka(page, "a-map");
  const c = await terpilih(page, "A");
  await jawab(page, c === "PH" ? "Equador" : "Phillippines");
  await expect(page.locator("#mFb")).toHaveClass(/no/);
  const d = await terpilih(page, "A");
  await jawab(page, byC[d].al.at(-1)?.replace(/^!/, "") || byC[d].n);
  await expect(page.locator("#mFb")).toHaveClass(/ok/);
});

for (const k of ["a-map", "a-capitals", "b-map", "b-capitals"])
  test(`4. ${k}: pindah otomatis ke tempat terdekat sampai habis`, async ({ page }) => {
    test.setTimeout(240_000);
    const sec = k[0].toUpperCase();
    await buka(page, k);
    const buka_ = new Set(daftar(k).map((e) => e.c));
    const n = buka_.size;
    let c = await terpilih(page, sec);
    expect(buka_.has(c), "satu tempat langsung terpilih saat mulai").toBe(true);
    await expect(page.locator("#mIn")).toBeFocused();
    for (let i = 1; i <= n; i++) {
      await page.keyboard.insertText(/capitals/.test(k) ? byC[c].cap.split(" / ")[0] : byC[c].n);
      await page.keyboard.press("Enter");
      await expect(page.locator("#qScore"), byC[c].n).toHaveText(`${i}/${n}`);
      buka_.delete(c);
      if (!buka_.size) break;
      const baru = await terpilih(page, sec);
      expect(buka_.has(baru), `setelah ${c} pindah ke ${baru}`).toBe(true);
      const min = Math.min(...[...buka_].map((x) => jarak(c, x)));
      expect(jarak(c, baru), `${c} → ${baru} harus yang terdekat`).toBeCloseTo(min, 3);
      expect(await page.evaluate(() => document.activeElement.id)).toBe("mIn");
      c = baru;
    }
    await expect(page.locator("#dlg")).toContainText("100%");
  });

test("4. klik manual, Cancel, Random, dan Esc tetap jalan", async ({ page }) => {
  await buka(page, "a-map");
  await page.waitForTimeout(600);
  await page.locator("#zReset").click();
  await page.waitForTimeout(600);
  const t = await titikDi(page, "BR", "A");
  await page.mouse.click(t.x, t.y);
  expect(await terpilih(page, "A")).toBe("BR");
  await expect(page.locator("#mIn")).toBeFocused();
  await page.locator("#mCancel").click();
  expect(await terpilih(page, "A")).toBe(null);
  await page.locator("#mRand").click();
  expect(await terpilih(page, "A")).not.toBe(null);
  await page.keyboard.press("Escape");
  expect(await terpilih(page, "A")).toBe(null);
});

test("jawaban salah memindahkan soal dan tercatat merah", async ({ page }) => {
  await buka(page, "a-map@eu");
  const c = await terpilih(page, "A");
  await jawab(page, "zzzz");
  await expect(page.locator("#mFb")).toHaveClass(/no/);
  await expect(page.locator("#mFb")).toContainText(byC[c].n);
  expect(await terpilih(page, "A")).not.toBe(c);
  await expect(page.locator("#qScore")).toHaveText("0/46");
});

test("a-click: tebakan benar, lalu tiga kali salah", async ({ page }) => {
  await buka(page, "a-click");
  const nama = async () => (await page.locator("#mPrompt b").first().textContent()).trim();
  const cari = (t) => daftar("a-click").find((e) => t === e.n || t.startsWith(e.n + " ("));
  for (let i = 0; i < 60; i++) {
    const e = cari(await nama()),
      t = await titikDi(page, e.c, "A");
    if (t) {
      await page.mouse.click(t.x, t.y);
      await expect(page.locator("#mFb")).toContainText("Correct");
      await expect(page.locator("#qScore")).toHaveText("1/197");
      break;
    }
    await page.locator("#mSkip").click();
  }
  const soal = cari(await nama()),
    salah = soal.c === "BR" ? "AU" : "BR",
    t = await titikDi(page, salah, "A");
  for (let i = 0; i < 3; i++) await page.mouse.click(t.x, t.y);
  await expect(page.locator("#mFb")).toContainText("Three wrong tries");
  expect(cari(await nama()).c).not.toBe(soal.c);
});

for (const [k, n] of [["a-flags", 197], ["a-shapes", 197], ["b-flags", 247]])
  test(`${k}: seluruh kisi bisa dijawab`, async ({ page }) => {
    await buka(page, k);
    for (let i = 1; i <= n; i++) {
      const c = await page.locator(".tile.cur").getAttribute("data-c");
      await page.locator("#gIn").fill(byC[c].n);
      await page.keyboard.press("Enter");
      await expect(page.locator("#qScore"), byC[c].n).toHaveText(`${i}/${n}`);
    }
    await expect(page.locator("#dlg")).toContainText("100%");
  });

test("menyerah menampilkan yang salah dan yang belum dijawab", async ({ page }) => {
  await buka(page, "a-map@sa");
  await jawab(page, "zzzz");
  await page.locator("#giveBtn").click();
  await page.locator('[data-act="give"]').click();
  await expect(page.locator("#dlg")).toContainText("Wrong (1)");
  await expect(page.locator("#dlg")).toContainText("Unanswered (11)");
  await page.locator('[data-act="again"]').click();
  await expect(page.locator("#qScore")).toHaveText("0/12");
});

test("Learn: klik peta, cari nama, cari ibu kota, wilayah tanpa bentuk", async ({ page }) => {
  await buka(page, "a-learn");
  const t = await titikDi(page, "BR", "A");
  await page.mouse.click(t.x, t.y);
  await expect(page.locator("#lCard")).toContainText("Brazil");
  await expect(page.locator("#lCard")).toContainText("Brasília");
  await expect(page.locator("#lCard img")).toBeVisible();
  await jawab(page, "Jakarta");
  await expect(page.locator("#lCard")).toContainText("Indonesia");
  await buka(page, "b-learn");
  await jawab(page, "Crimean Tatars"); // disorot lewat hl
  await expect(page.locator("#lCard")).toContainText("Crimean Tatars");
  await jawab(page, "Esperantujo"); // tidak digambar di peta
  await expect(page.locator("#lCard")).toContainText("Esperantujo");
  await expect(page.locator("#vMap")).toContainText(/isn.t drawn on the map/i);
  await jawab(page, "Crimea");
  await expect(page.locator("#lCard")).toContainText("Also here");
});
