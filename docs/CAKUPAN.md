# Cakupan data

Setiap data di `data/` dan di mana tampilnya. Angkanya dihitung ulang dari berkasnya oleh `tes/01-data.spec.mjs`, yang juga membuka kartu Learn ke-449 entitas satu per satu dan mencocokkan isinya dengan `entities.json`.

| Data | Angka | Tampil di | Diperiksa oleh |
|---|---|---|---|
| Entitas | 449 = 197 negara + 252 wilayah | Semua kuis, Learn, hasil, Most missed | `01-data` |
| Ibu kota `cap` | 406 ada, 43 tidak ada | Kuis ibu kota, kartu Learn baris "Capital" ("None" untuk 43 itu) | `01-data`, kartu Learn |
| Keterangan `o` | 258 | Wilayah: baris "Status" (252). Negara: baris "Note" (6) | kartu Learn |
| Benua `r` | 7 | Filter di menu, kartu Learn baris "Region" | `01-data`, kartu Learn |
| Bendera | 446 = 248 SVG + 198 WebP | Kuis bendera, kartu Learn | `01-data`, kartu Learn |
| Tanpa bendera | 3 | Kartu Learn: "No flag" | kartu Learn |
| Bentuk negara | 197 | Kuis Country shapes | `01-data`, `02-kuis` |
| Peta | 444 unit, 174 lingkaran di peta A | Semua mode peta, globe di menu | `01-data` |
| Wilayah tanpa bentuk sendiri | 14 | 7 disorot di peta Learn, 7 diberi tulisan "Not drawn on the map." | kartu Learn |
| Alias `al`, `ca` | 871 + 255 | Tidak ditampilkan, hanya untuk mencocokkan jawaban | `01-data`, `02-kuis` |
| Progres pemain | semua kunci `kgd:*` | Skor terbaik dan Resume di baris mode, tombol utama, warna globe, Most missed, Sync | `03-progres` |
| Kredit | teks `.foot` | "About the map, flags and data" di bawah menu | `index.html` |

## Yang dulu tidak pernah tampil

- **Enam keterangan negara**, sekarang "Note": Equatorial Guinea, Israel, South Africa, Vatican City, Palestine, Kosovo.
- **Benua**, sekarang "Region".

## Wilayah tanpa bentuk sendiri

- **Disorot:** Canary Islands, Balearic Islands, Peoples of French Guiana, Crimean Tatars, Argentine Antarctica, British Antarctic Territory, Chilean Antarctic Territory. Empat yang pertama juga disebut di kartu tempat yang ditumpanginya ("Also here").
- **Tidak digambar, tetap bisa dicari:** Hezbollah, Houthi, Druze, Assyria, Berbers, Great Lakes Twa, Esperantujo.

## Jumlah soal

| Mode | A | B |
|---|---|---|
| map, type, click | 197 | 238 |
| flags | 197 | 247 |
| capitals | 197 | 204 |
| shapes | 197 | tidak ada |
| Learn | 197 | 252 |

Howland Island dan Jarvis Island memakai bendera Baker Island. Di kuis bendera ketiganya satu soal, dan nama mana pun diterima. Di Learn ketiganya punya kartu sendiri.

## Spreadsheet

Folder `impor/` tidak ada, jadi tidak ada `data/extra.json`.
