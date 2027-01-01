# DESIGN.md

Bahasa visual World Geography Quiz. Pemilik dokumen ini: wilayah Taste (bentuk). Gerak ditambahkan oleh wilayah Emil di bagian akhir pada Tahap 3.

**Status: disetujui, warna peta netral.** Token dibekukan. Perubahan bentuk setelah ini hanya untuk memperbaiki temuan pemeriksaan.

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
- Tidak ada bayangan. Panel di atas peta dipisahkan garis rambut 1 px.
- Target sentuh paling kecil 44 px.

## Susunan

**Menu.** PC: kolom kiri 600 px berisi judul, satu tombol utama, pemilih bagian, filter, dan daftar mode. Globe mengisi kolom kanan dan tetap terlihat. Semua mode tampak tanpa menggulir di 1440×900. HP: judul, tombol, globe, lalu daftar mode.

**Baris mode.** Ikon garis, nama, satu kalimat cara main yang berubah jadi skor terbaik setelah pernah dimainkan, jumlah soal, dan Resume.

**Kuis peta.** Peta memenuhi layar. Tiga pulau: kembali dan judul di kiri atas; skor, waktu, dan menyerah di kanan atas; baris jawaban di bawah. Umpan balik menggantikan kalimat petunjuk di baris yang sama. Cancel dan Random jadi tombol polos di sebelahnya, jadi kotak jawaban memakai hampir seluruh lebar.

**Kuis kisi.** Soal besar dan baris jawaban menempel di atas, kisinya bergulir di bawahnya. Setelah selesai, soal dan kotak jawaban hilang dan yang tersisa hanya kisi berisi jawabannya.

**Learn.** PC: kartu 340 px di kiri peta. HP: lembar di bawah, di atas kotak pencarian, paling tinggi 60% peta. Urutannya bendera, nama, Capital, Region, lalu Status (wilayah) atau Note (negara).

**Hasil.** Skor besar, lalu satu baris persen, waktu, dan "New best" atau skor terbaik sebelumnya. Yang salah ditulis bersama jawaban yang diketik. Yang belum dijawab dua sampai tiga kolom, karena bisa ratusan.

**Keadaan lain.** Memuat dan gagal memuat: satu kalimat di tengah, kontrol yang belum bisa dipakai disembunyikan. Offline: satu kalimat di bawah tombol utama tentang apa yang masih bisa dimainkan. Statistik kosong: satu kalimat, tanpa gambar.

**Globe.** Satu-satunya adegan 3D. Warnanya penguasaan pemain dari `kgd:stats`: tepat ≥50% hijau, di bawahnya merah, belum pernah dimainkan tinta.

## Yang dihindari

Gradien, kaca buram, kilau, kartu di dalam kartu, label kecil huruf kapital, emoji sebagai ikon, bayangan, sudut membulat besar.
