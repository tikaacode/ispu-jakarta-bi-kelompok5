# Validasi Dashboard — Pekerjaan Yuspa

## Pemeriksaan yang dilakukan

| Pemeriksaan | Hasil | Catatan |
|---|---|---|
| Sintaks JavaScript | Lulus | Seluruh modul (`js/theme.js`, `js/core.js`, `js/filter.js`, `js/overview.js`, `js/analysis.js`, `js/diagnostic.js`, `js/app.js`) bebas error sintaks dan error runtime. |
| Struktur halaman | Lulus | Tiga halaman: Ringkasan, Analisis, Detail & kualitas data, dengan CSS modular per fitur (`css/*.css`). |
| Referensi file data | Sesuai | Dashboard membaca `ispu_harian.csv`, `agg_bulanan.csv`, `kpi_ringkasan.json`, `data_quality.json`, dan `sankey_stasiun_polutan_kategori.json` dari `data/dashboard/`. |
| Basis perhitungan KPI | Lulus | Hanya baris `is_valid_kpi = 1` yang masuk perhitungan KPI. |
| Rekonsiliasi enam KPI | Lulus | Hasil hitung dari CSV sama dengan baseline ringkasan KPI kelompok hingga 2 desimal. |
| Interaksi yang diprogram | Lulus | Filter global, tooltip, cross-filter, drill-down bulan ke detail, pencarian tabel, pagination, reset, dan toggle Dark/Light Mode. |
| Uji browser penuh | Lulus | Diverifikasi melalui browser pada seluruh 3 tab dalam mode Terang dan Gelap (24/24 request HTTP 200, 0 error konsol). |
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
