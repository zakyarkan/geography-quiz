# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pemilik situs dan teman-temannya, di PC dan HP Android. Mereka berlatih menghafal geografi dengan gaya JetPunk, sering dalam sesi panjang: satu kuis bisa berisi 197 sampai 252 jawaban yang diketik berturut-turut.

## Product Purpose

Melatih hafalan nama, letak, bendera, ibu kota, dan bentuk 197 negara dan 252 wilayah. Berhasil kalau pemain bisa mengetik tanpa jeda, langsung melihat letak jawabannya di peta, dan tidak pernah kehilangan progres.

## Positioning

Satu peta yang terisi sambil dimainkan, termasuk wilayah, suku, dan gerakan yang jarang ada di kuis lain. Setelah Enter, kuis pindah sendiri ke tempat terdekat yang belum dijawab, jadi tangan tidak perlu lepas dari keyboard.

## Operating Context

- PC: keyboard dan mouse, layar lebar, sesi panjang.
- HP Android: dipasang sebagai aplikasi, keyboard layar menutup separuh layar, kadang tanpa jaringan.
- Progres dipindah antara HP dan PC lewat kode yang disalin atau berkas, atau disinkronkan lewat akun Google (opsional, di Settings).

## Capabilities and Constraints

- Situs statis di GitHub Pages: tanpa framework, tanpa langkah build, tanpa server sendiri. Firebase hanya dimuat untuk pemain yang membuka Settings atau sudah masuk.
- Bisa dipasang dan dipakai offline.
- Bawaannya tanpa akun, dan progres hanya ada di `localStorage`. Kalau pemain masuk dengan Google, salinannya ada di Firestore. Nama kuncinya dan alamat hash tidak boleh berubah.
- Pencocokan jawaban menerima salah ketik kecil dan nama lain. Nama lain tidak pernah ditampilkan.
- Teks situs berbahasa Inggris. Komentar kode dan dokumen berbahasa Indonesia.

## Brand Commitments

Nama: World Geography Quiz. Kepribadian: tenang, presisi, sedikit menyenangkan saat berhasil.

## Evidence on Hand

Jumlah soal tiap mode dihitung dari `data/` dan dijaga oleh `tes/01-data.spec.mjs`. Tidak ada data pengguna, testimoni, atau angka pemakaian: jangan dikarang.

## Product Principles

1. Kecepatan mengetik di atas segalanya. Tidak ada yang boleh menunda jawaban berikutnya.
2. Peta harus terbaca sekali lihat, di layar 6 inci maupun 27 inci.
3. Progres tidak boleh hilang, termasuk saat tab ditutup, jaringan putus, atau situs diperbarui.
4. Warna adalah informasi. Yang berwarna hanya status jawaban dan bendera.
5. Satu perayaan kecil setelah selesai, lalu kembali tenang.

## Accessibility & Inclusion

Kontras teks paling rendah 4,5:1, target sentuh paling kecil 44 px, semua fungsi lewat keyboard kecuali memilih titik di peta, status tidak dibedakan lewat warna saja, dan `prefers-reduced-motion` dihormati.
