# Validasi Dashboard — Pekerjaan Yuspa

## Pemeriksaan yang dilakukan

| Pemeriksaan | Hasil | Catatan |
|---|---|---|
| Sintaks JavaScript | Lulus | Seluruh modul (`js/theme.js`, `js/core.js`, `js/filter.js`, `js/overview.js`, `js/analysis.js`, `js/diagnostic.js`, `js/app.js`) lolos `node --check`. |
| Struktur halaman | Lulus | Tiga halaman: Ringkasan, Analisis, Detail & kualitas data, dengan CSS modular per fitur (`css/*.css`). |
| Referensi file data | Sesuai | Dashboard membaca `ispu_harian.csv`, `agg_bulanan.csv`, `kpi_ringkasan.json`, `data_quality.json`, dan `sankey_stasiun_polutan_kategori.json` dari `data/dashboard/`. |
| Basis perhitungan KPI | Lulus | Hanya baris `is_valid_kpi = 1` yang masuk perhitungan KPI. |
| Rekonsiliasi enam KPI | Lulus | Hasil hitung dari CSV sama dengan baseline ringkasan KPI kelompok hingga 2 desimal. |
| Interaksi browser | Lulus | Diuji dengan Playwright pada tiga halaman: filter, reset, pilihan silang, drill-down, pencarian, pagination, tombol keyboard, dan kondisi tanpa data. |
| Pemuatan data | Lulus | Kelima file CSV/JSON berhasil dimuat (HTTP 200); tidak ada request data yang gagal. |
| Error runtime setelah perbaikan | Lulus | Tidak ada error konsol atau page error pada rangkaian uji ulang. Uji awal menemukan error saat reset setelah pencarian tanpa hasil; sudah diperbaiki. |
| Responsivitas | Lulus | Diuji pada 1366×768, 1920×1080, 768×1024, 390×844, dan 430×932; tidak ada horizontal overflow pada halaman. Tabel menggunakan scroll internal. |
| Pengujian pengguna / lintas browser | Belum dilakukan | Belum diuji bersama 3–5 responden atau di Firefox/Edge; pengujian browser dilakukan pada Chromium terintegrasi. |
| GitHub Pages | Belum dipublikasikan | Memerlukan branch fitur, review/merge, dan pengaturan Pages oleh anggota dengan akses admin. |

## Rekonsiliasi KPI dari `data/dashboard/ispu_harian.csv`

Basis: 1.520 baris fakta harian, 1.518 baris valid KPI (`is_valid_kpi = 1`).

| KPI | Hasil hitung | Acuan ringkasan kelompok | Status |
|---|---:|---:|---|
| KPI1 — Persentase hari tidak sehat & sangat tidak sehat | 34,98% | 34,98% | Cocok |
| KPI2 — Persentase hari kualitas udara baik | 2,37% | 2,37% | Cocok |
| KPI3 — Rata-rata Max ISPU harian | 91,75 | 91,75 | Cocok |
| KPI4 — Rata-rata indeks PM2.5 harian | 89,74 | 89,74 | Cocok |
| KPI5 — Dominasi PM2.5 sebagai polutan kritis | 89,66% | 89,66% | Cocok |
| KPI6 — Pangsa hari puncak stasiun DKI4 | 56,52% | 56,52% | Cocok |

Rumus mengikuti definisi pada proyek: KPI1 menggunakan kategori `TIDAK SEHAT` dan `SANGAT TIDAK SEHAT`; KPI2 memakai kategori sumber `BAIK`; KPI3–KPI6 dihitung dari kolom `max`, `pm25`, `critical`, dan `kode_stasiun`.

## Uji manual sebelum demo

1. Buka `index.html` lewat Live Server dari root repository.
2. Pastikan enam kartu KPI muncul dan nilai awalnya sama dengan tabel rekonsiliasi.
3. Pilih satu tahun, satu stasiun, satu musim, dan satu jenis hari secara terpisah; pastikan seluruh grafik/KPI merespons.
4. Klik titik bulan pada tren untuk membuka Detail & Diagnostic dengan pilihan bulan.
5. Klik batang stasiun, batang polutan, potongan kategori donut, dan node Sankey untuk menguji cross-filter.
6. Arahkan kursor pada elemen grafik untuk memastikan tooltip muncul.
7. Cari tanggal atau stasiun pada tabel; uji pagination.
8. Klik Reset filter dan pastikan seluruh pilihan kembali ke kondisi awal.
9. Uji pada lebar desktop dan mobile.

**Catatan interpretasi data:** satu baris fakta harian merepresentasikan stasiun yang mencatat skor ISPU puncak regional pada tanggal tersebut. Grafik stasiun tidak boleh disebut sebagai perbandingan semua pembacaan stasiun secara penuh.

## Bukti uji browser

Lembar `lembar_uji_akurasi_dashboard.csv` diisi dari pengujian langsung pada dashboard lokal yang disajikan Herd. Seluruh 10 skenario filter cocok dengan jumlah hari dan enam KPI acuan. Nilai baseline yang terverifikasi: KPI1 34,98%; KPI2 2,37%; KPI3 91,75; KPI4 89,74; KPI5 89,66%; KPI6 56,52%.

Uji tambahan mencakup kombinasi filter tanpa data (`2025` + `Musim Kemarau`), navigasi tiga halaman, cross-filter kategori dan node Sankey dengan keyboard, drill-down dan penghapusan pilihan bulan, pencarian yang cocok/tidak cocok, pagination, Reset Filter dari keadaan kosong, serta satu tombol Reset Filter global. Seluruh uji interaksi pascaperbaikan selesai tanpa error runtime. Pengujian pengguna dan lintas browser tetap perlu dilakukan terpisah.
