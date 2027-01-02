# DESIGN.md

Bahasa visual World Geography Quiz. Pemilik dokumen ini: wilayah Taste (bentuk). Gerak ditambahkan oleh wilayah Emil di bagian akhir pada Tahap 3.

**Status: disetujui, warna peta netral.** Kaca buram dan kilau tipis ditambahkan kemudian atas permintaan pemilik situs. Selebihnya token dibekukan: perubahan bentuk hanya untuk memperbaiki temuan pemeriksaan.

## Gagasan

Antarmukanya monokrom, warna hanya milik kuis. Latar, huruf, tombol, dan garis memakai tinta dan netral. Yang berwarna hanya bendera dan status jawaban. Peta kuis dimulai sebagai peta buta di atas kertas, lalu terisi: itulah satu-satunya hal yang mencolok di layar.

Rujukannya atlas cetak dan kartografi Swiss: kisi dua kolom, rata kiri, garis rambut, hierarki dari ukuran huruf. Simbolnya juga dari peta: lingkaran untuk tempat kecil, bintang dalam lingkaran untuk ibu kota, jala lintang dan bujur di globe, dan proyeksi ortografis (bola rata tanpa cahaya).

## Warna

Semua kode warna ada di `css/token.css`, ditulis `light-dark(terang, gelap)`. Berkas lain hanya memakai nama tokennya.

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--bg` | `#f6f6f4` | `#131517` | Latar halaman. Sama dengan manifest dan `theme-color` |
| `--papan` | `#ffffff` | `#1b1e21` | Panel di atas peta, kotak isian, modal |
| `--ink` | `#1b1e21` | `#eceeed` | Teks, tombol utama, garis fokus |
| `--mute` | `#5b6167` | `#a2a8ad` | Teks pendamping |
| `--line` / `--line-kuat` | `#d9dcdc` / `#868c92` | `#30353a` / `#6d747b` | Garis rambut / batas kotak isian |
| `--sea` | `#e1e5e9` | `#1a1f24` | Laut |
| `--q` | `#fcfcfb` | `#515a62` | Belum dijawab |
| `--lain` | `#c6ccd1` | `#2b3238` | Daratan yang tidak ditanyakan |
| `--darat` | `#2b2f33` | `#59636b` | Daratan di globe yang belum dimainkan |
| `--ok` | `#3fae57` | `#4bbd66` | Benar |
| `--no` | `#e1473a` | `#ee5a4b` | Salah |
| `--miss` | `#f2c4be` | `#6b3a36` | Tidak terjawab saat kuis berakhir |
| `--sel` | `#1f66f0` | `#5c9aff` | Dipilih |

- Hijau dan merah untuk bidang peta tidak cukup kontras sebagai teks. Untuk teks dipakai `--ok-teks` dan `--no-teks`.
- Biru hanya berarti "dipilih". Tautan, tab aktif, dan fokus memakai tinta.
- Mode gelap bukan kebalikan mode terang: laut jadi yang paling gelap, daratan abu sedang, supaya hijau dan merah tetap yang paling terang.

### Status tidak lewat warna saja

| Status | Di peta | Di kisi |
|---|---|---|
| Benar | Hijau, garis batas kertas | Tanda ✓ di sudut gambar |
| Salah | Merah, garis tepi putus-putus gelap | Tanda ✗, nama merah |
| Tidak terjawab | Merah pucat, garis titik-titik | Tanda –, nama abu |
| Dipilih | Biru, garis tepi putih tebal | Kotak bergaris tinta |

### Kaca dan kilau

Kaca hanya untuk bidang yang melayang di atas sesuatu: panel di peta, kartu Learn, baris judul dan soal di kisi, dan dialog. Di menu tidak ada yang bertumpuk, jadi di sana hanya ada kilau.

| Token | Dipakai untuk |
|---|---|
| `--kaca`, `--kaca-bg`, `--kaca-dlg` | Alas tembus pandang di atas peta, di atas kisi, dan dialog. Dialog paling pekat karena isinya daftar panjang |
| `--kaca-tepi`, `--kaca-garis` | Cahaya di tepi atas kaca, dan garis tipis di dalamnya |
| `--mute-kaca`, `--ok-kaca`, `--no-kaca` | Teks di atas kaca. Lebih tegas dari biasanya, karena di belakangnya bisa ada hijau, merah, atau biru |
| `--kilau` | Cahaya di sekeliling kaca |
| `--kilau-tinta` | Cahaya di sekeliling globe, tombol utama, kotak jawaban, dan kotak yang sedang ditanyakan di kisi |
| `--kilau-ok`, `--kilau-no` | Pengganti `--kilau` di baris jawaban setelah menjawab benar atau salah |

- Blok "kaca buram dan kilau" di akhir `css/ui.css` memasangnya. Kekuatannya diatur di `css/token.css`.
- Kotak jawaban tetap pekat, supaya yang diketik selalu jelas.
- Peta tidak diberi kilau: filter pada 1.341 path membuat geserannya tersendat.
- Kaca menjadi pekat kalau perangkat meminta tampilan tanpa tembus pandang atau kontras tinggi, dan di browser yang tidak bisa mengaburkan.
- `tes/05-tampilan.spec.mjs` menjaga kontras teks paling sedikit 4,5 di atas setiap warna peta.

## Huruf

Satu keluarga: **Archivo** (grotesk, OFL), disimpan sebagai `fonts/archivo.woff2` (27 KB, berat 400–700). Dipilih karena angkanya tabular dengan titik dua yang rapat, dan aksen gandanya tepat: `Tłı̨chǫ`, `Behchokǫ̀`, `Chișinău`, `São Tomé`. Radio Canada dan Overpass gugur karena aksen `ǫ̀` meleset.

| Token | Ukuran | Dipakai untuk |
|---|---|---|
| `--t-besar` | 40–72 px, 600, jarak −0,03em | Judul situs |
| `--t-skor` | 72–112 px, 600 | Skor akhir |
| `--t-judul` | 24 px, 600 | Judul bagian, nama di kartu Learn |
| `--t-baris` | 18 px, 600 | Nama mode, tab, kotak jawaban |
| `--t-isi` | 16 px | Teks biasa |
| `--t-kecil` | 14 px | Keterangan. Tidak ada yang lebih kecil |

`--skala-huruf` dan `--skala-huruf-hp` di baris paling atas `token.css` mengalikan semuanya.

## Jarak dan bentuk

- Jarak kelipatan 4: 4, 8, 12, 16, 24, 32, 48, 80.
- Satu lengkung sudut: 4 px. Lingkaran penuh hanya untuk globe dan titik keterangan.
- Tidak ada bayangan jatuh. Panel di atas peta dipisahkan garis rambut 1 px dan kilau tipis.
- Target sentuh paling kecil 44 px.

## Susunan

**Menu.** PC: kolom kiri 600 px berisi judul, satu tombol utama, pemilih bagian, filter, dan daftar mode. Globe mengisi kolom kanan dan tetap terlihat. Semua mode tampak tanpa menggulir di 1440×900. HP: judul, tombol, globe, lalu daftar mode.

**Settings.** Tombol polos di sebelah tombol utama, membuka dialog berisi sinkronisasi Google. Sebelum masuk: satu penjelasan dan satu tombol. Sesudah masuk: akun, status, dan Sign out.

**Most missed.** Lima teratas, lalu "Show all" untuk sisanya (paling banyak 20). Ganti mode menutupnya lagi. Practice these tetap memakai semuanya.

**Baris mode.** Ikon garis, nama, satu kalimat cara main yang berubah jadi skor terbaik setelah pernah dimainkan, jumlah soal, dan Resume.

**Kuis peta.** Peta memenuhi layar. Tiga pulau: kembali dan judul di kiri atas, seluruhnya satu tombol kembali; skor, waktu, dan menyerah di kanan atas; baris jawaban di bawah. Umpan balik menggantikan kalimat petunjuk di baris yang sama. Cancel dan Random jadi tombol polos di sebelahnya, jadi kotak jawaban memakai hampir seluruh lebar.

**Kuis kisi.** Soal besar dan baris jawaban menempel di atas, kisinya bergulir di bawahnya. Setelah selesai, soal dan kotak jawaban hilang dan yang tersisa hanya kisi berisi jawabannya.

**Learn.** PC: kartu 340 px di kiri peta. HP: lembar di bawah, di atas kotak pencarian, paling tinggi 60% peta. Urutannya bendera, nama, Capital, Region, lalu Status (wilayah) atau Note (negara).

**Hasil.** Skor besar, lalu satu baris persen, waktu, dan "New best" atau skor terbaik sebelumnya. Yang salah ditulis bersama jawaban yang diketik. Yang belum dijawab dua sampai tiga kolom, karena bisa ratusan.

**Keadaan lain.** Memuat dan gagal memuat: satu kalimat di tengah, kontrol yang belum bisa dipakai disembunyikan. Offline: satu kalimat di bawah tombol utama tentang apa yang masih bisa dimainkan. Statistik kosong: satu kalimat, tanpa gambar.

**Globe.** Satu-satunya adegan 3D. Warnanya penguasaan pemain dari `kgd:stats`: tepat ≥50% hijau, di bawahnya merah, belum pernah dimainkan tinta.

## Yang dihindari

Gradien, kaca di tempat yang tidak bertumpuk, kilau tebal atau berwarna-warni, kartu di dalam kartu, label kecil huruf kapital, emoji sebagai ikon, bayangan, sudut membulat besar.

## Gerak

Gerak CSS hanya di `css/gerak.css`, gerak globe di blok `GERAK` di `globe.js`, gerak kamera peta di `flyTo()`. Dijaga oleh `tes/batas.mjs` dan `tes/06-gerak.spec.mjs`.

| Before | After | Why |
|---|---|---|
| Kamera pindah 420 ms, `ease-in-out` | 260 ms, cepat di awal lalu melambat | Dipakai sampai 197 kali per kuis. Awal yang cepat membuat Enter terasa langsung dijawab |
| Kamera berebut dengan roda mouse | Berhenti begitu roda digerakkan | Yang dilakukan pemain selalu menang atas gerak otomatis |
| Reduced motion diabaikan kamera | Langsung pindah | Perpindahan besar seperti inilah yang membuat pusing |
| Kisi bergulir halus ke soal berikutnya | Langsung | Ganti soal terjadi ratusan kali |
| Tempat yang ditunjuk berkedip | Garis tebal diam | Peta 1.341 path tidak boleh dianimasikan |
| Tombol tidak bereaksi saat ditekan | `scale` 0,97, 140 ms | Tanda bahwa tekanannya diterima |
| Modal muncul mendadak | Masuk 220 ms dari `scale` 0,96 dan pudar, keluar 150 ms | Jarang muncul, dan muncul di atas pekerjaan pemain |
| Kartu Learn muncul mendadak | Masuk 220 ms: dari kiri di PC, dari bawah di HP | Menunjukkan dari mana asalnya. Ganti isi saat sudah terbuka: tanpa gerak |
| Toast muncul mendadak | Turun 8 px sambil memudar, 220 ms, keluar 150 ms | Terlihat di sudut mata tanpa mengganggu |
| Gambar peta diam di menu | Globe mengikuti jari satu banding satu, lalu melambat sendiri | Benda yang dipegang harus terasa dipegang |
| | Putaran perkenalan 1,4 detik, sekali | Memberi tahu bahwa globe ini bisa diputar |
| | Selesai kuis: 0,6 detik ke benuanya, lalu negara baru menjadi hijau dari barat ke timur, paling lama 0,8 detik | Satu-satunya perayaan. Tombol, ketukan, atau gulir apa pun melewatinya |

**Sengaja tidak bergerak:** mengetik, Enter, umpan balik, ganti soal, ganti tab, ganti filter, hover, dan semua path peta.

**Reduced motion:** pudar tetap ada, semua perpindahan dan skala hilang. Globe tidak berputar sendiri, tetapi tetap bisa diseret.
