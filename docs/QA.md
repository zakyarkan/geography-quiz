# Pemeriksaan

Hasil pemeriksaan tampilan baru dengan Impeccable (Tahap 4). Urutannya: `critique`, `audit`, perbaikan, `harden`, `clarify`, `onboard`, `adapt`, `optimize`, `detect`, `polish`.

**Hasil:** tidak ada temuan P0 atau P1 yang tersisa. Yang belum diperbaiki ada di [bagian terakhir](#yang-belum-diperbaiki), dengan alasannya.

P0 = tidak bisa dipakai. P1 = mengganggu tugas utama. P2 = mengganggu, tetapi ada jalan lain. P3 = kecil.

## Critique

Penilaian memakai sepuluh prinsip Nielsen, 0 sampai 4. Ini penilaian saya sendiri dari tangkapan layar semua keadaan di HP dan PC, bukan hasil uji dengan pemain.

| Prinsip | Nilai | Catatan |
|---|---|---|
| Status terlihat | 4 | Skor, waktu, umpan balik, dan jumlah Resume selalu tampak |
| Bahasa pemain | 4 | Kata kerja biasa: Resume, Skip, Give up |
| Kendali | 3 | Jawaban yang sudah dikirim tidak bisa dibatalkan, sesuai aturan kuisnya |
| Konsisten | 4 | Satu set tombol, satu baris jawaban untuk peta dan kisi |
| Mencegah salah | 4 | Salah ketik kecil diterima, menyerah dan menghapus dikonfirmasi |
| Mengenali, bukan mengingat | 4 | Setiap mode menjelaskan cara mainnya sebelum pernah dimainkan |
| Cepat untuk yang mahir | 4 | Seluruh kuis bisa dimainkan tanpa melepas keyboard |
| Tampilan secukupnya | 4 | Yang berwarna hanya status dan bendera |
| Pulih dari galat | 2 | Pesannya jelas, tetapi tidak ada tombol untuk mencoba lagi |
| Bantuan | 3 | Petunjuk ada di tempatnya. Panah kiri dan kanan di globe tidak diberitahukan |
| **Jumlah** | **36 / 40** | |

## Yang ditemukan dan sudah diperbaiki

| Tingkat | Temuan | Perbaikan | Dijaga oleh |
|---|---|---|---|
| P1 | Satu catatan statistik yang rusak membuat seluruh menu kosong | Catatan rusak dilewati | `07-tahan` |
| P1 | Learn di HP mendatar: benderanya memenuhi kartu, nama tempat tidak terlihat | Bendera di samping tulisan kalau layarnya pendek | `07-tahan` |
| P1 | Globe bisa macet: dilepas di luar globe, ia terus berputar tanpa ditekan | Seretan diakhiri di mana pun jarinya diangkat, juga saat jendela ditinggalkan | `06-gerak` |
| P2 | HP dengan jaringan lambat: bagian bawah menu muncul di bawah globe, lalu terdorong turun saat daftar kuis datang (CLS 0,20–0,50) | Ditampilkan setelah daftarnya ada (CLS paling tinggi 0,02) | `07-tahan` |
| P2 | Huruf dimuat lebih dulu dan berebut jaringan dengan CSS, jadi menu tampil 0,25 detik lebih lambat | Huruf dimuat setelah CSS | |
| P1 | Pemain yang memuat ulang tepat setelah situs diperbarui mendapat halaman baru dengan `app.js` lama | Alamat `app.js` diberi nomor versi | `04-offline` |
| P2 | Mode kontras tinggi Windows: globe jadi lingkaran hitam, titik keterangan hilang | Warna status dan peta tidak diganti warna sistem | `07-tahan` |
| P2 | HP: kotak jawaban dan Give up tampak bisa dipakai saat peta masih dimuat atau gagal | Disembunyikan sampai petanya ada | `07-tahan` |
| P2 | Browser tanpa `light-dark()` (Chrome sebelum 123) akan kehilangan semua warna | Cadangan mode terang | `07-tahan`, `batas.mjs` |
| P2 | Pesan galat paling awal: putih di atas merah hanya 4,07:1 | Merah yang lebih gelap, 6,37:1 | |
| P2 | Judul melompat dari `h1` ke `h3` | `h2` untuk pembaca layar | `detect` |
| P2 | Dialog dikenali sebagai kepala halaman kedua | Wadahnya jadi `section` | `07-tahan` |
| P2 | Chip "N. & C. America" bernama lain untuk pembaca layar dan kendali suara | Namanya sama dengan tulisannya | `07-tahan` |
| P3 | Petunjuk menyebut "Click" padahal banyak dimainkan di HP | "Select" | |
| P3 | Ejaan `practise` dan `Practice` bercampur | `practice` | |
| P3 | Kalimat pencarian yang panjang menempel ke kotak jawaban, "Kosovo." sendirian di baris kedua, tombol berkas terpisah sendiri | Jarak dan pemenggalan baris | |

## Angka

Diukur di mesin tes tanpa kartu grafis, jadi yang berarti adalah perbandingannya, bukan angkanya.

| | Lama | Baru |
|---|---|---|
| Enter sampai selesai diproses, CPU diperlambat 4× (median / p90) | 6,2 / 14,5 ms | 6,5 / 13,6 ms |
| Enter sampai peta tergambar penuh, HP (median) | 525 ms | 343 ms |
| Enter sampai peta tergambar penuh, PC (median) | 593 ms | 419 ms |
| Menu pertama terlihat, 4G dan CPU diperlambat 4× | 520 ms* | 376 ms |
| Pergeseran tata letak menu di HP (CLS) | 0,14–0,20 | 0,00–0,02 |
| Berkas awal menu | 448.138 B | 445.569 B |
| Memori setelah 40 kali bolak-balik menu dan kuis | tidak diukur | 5,2 MB, berhenti bertambah setelah putaran ke-10 |

\* Di mesin tes, huruf versi lama (Google Fonts) diblokir. Di HP sungguhan versi lama masih harus menunggunya.

Globe menambah kira-kira 0,3 detik kerja di HP yang diperlambat 4×, setelah menu tampil dan bisa dipakai. Ia dimuat terpisah (141 KB) dan tidak dimuat sama sekali kalau kuisnya dibuka langsung.

`npx impeccable detect` ke alamat lokal: 0 temuan di menu, kuis peta, kuis bendera (PC dan HP), dan Learn. Telemetrinya dimatikan. Satu temuan dari pemindaian kode diabaikan dengan sengaja: garis di bawah tab memang menempel, karena itulah penanda tab yang aktif.

Diperiksa juga: lebar 320 sampai 2560 px, HP mendatar, pembesaran 200% dan 400%, jarak huruf WCAG 1.4.12, mode gelap, kontras tinggi, offline, penyimpanan penuh, dan data rusak.

## Yang belum diperbaiki

Semuanya P2 atau P3, dan butuh perubahan di bagian `app.js` yang dikunci, kecuali yang terakhir. Semuanya juga ada di versi lama.

| Tingkat | Temuan | Jalan lain sekarang | Perlu diubah |
|---|---|---|---|
| P2 | Tab bisa keluar dari dialog yang terbuka, dan setelah ditutup fokus tidak kembali ke tombol asalnya | Fokus masuk ke tombol utama saat dialog dibuka, dan Esc menutupnya | `modal()` dan `closeModal()`, kira-kira 10 baris. Satu tes sengaja dibiarkan gagal untuk ini |
| P2 | Setelah kuis peta selesai dan "View map" dipilih, kotak jawaban dan Give up masih tampak tetapi tidak berfungsi | Tombol kembali | Satu baris di `finish()` |
| P2 | Peta atau bendera gagal dimuat: hanya ada kalimat "Reload the page", tanpa tombol | Kembali ke menu lalu buka lagi: datanya dicoba ulang | `startMap()` dan `startGrid()` |
| P3 | Semua dialog bernama "Message" bagi pembaca layar. Judulnya tetap dibacakan sesudahnya | | `modal()` |
| P3 | Petunjuk untuk yang membuka berkasnya langsung menyebut `BACA-SAYA.txt`, yang tidak ada | Buka lewat alamat situs | Pesan di awal `app.js` |
| P3 | Kalau `kgd:stats` berisi `null`, bagian Most missed tidak tampil. Ini hanya terjadi kalau diubah dengan tangan | Menu dan kuis tetap jalan | `topWrong()` |
| P3 | Di HP, tulisan contoh di kotak pencarian Learn terpotong di ujungnya | Kalimat di atasnya menjelaskan hal yang sama | `startMap()` |

## Yang belum bisa diuji

- HP Android asli: kelancaran globe dan peta, serta keyboard layarnya. Yang diuji hanya tiruannya di Chromium.
- Safari dan Firefox.
- Pembaca layar sungguhan. Yang diperiksa hanya strukturnya, lewat `axe`.
