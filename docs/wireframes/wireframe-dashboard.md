# Wireframe Dashboard ISPU Jakarta — Yuspa

Tema visual: biru muda, light mode, modern-minimalis. Sidebar tetap di kiri pada desktop dan menjadi rail ikon pada layar kecil. Area utama menggunakan ruang kosong yang cukup, filter dikelompokkan dalam satu panel, dan kartu KPI tidak dibuat terlalu padat.

## Halaman 1 — Executive Overview

```text
┌───────────────┬──────────────────────────────────────────────────────────────────┐
│ LOGO / BRAND  │ Business Intelligence / Ringkasan                Data historis  │
│               ├──────────────────────────────────────────────────────────────────┤
│ Ringkasan     │ Judul: Gambaran kualitas udara Jakarta                           │
│ Analisis      │ Periode data                                                       │
│ Detail & DQ   ├──────────────────────────────────────────────────────────────────┤
│               │ FILTER: Tahun | Stasiun | Musim | Jenis Hari       Reset          │
│               ├──────────────────────────────────────────────────────────────────┤
│               │ KPI 1             KPI 2              KPI 3                        │
│               │ KPI 4             KPI 5              KPI 6                        │
│               ├─────────────────────────────────────┬────────────────────────────┤
│               │ Tren rata-rata Max ISPU bulanan     │ Donut komposisi kategori   │
│               │                                      │                            │
│               ├─────────────────────────────────────┴────────────────────────────┤
│               │ Ringkasan insight                                                 │
└───────────────┴──────────────────────────────────────────────────────────────────┘
```

## Halaman 2 — Analytical View

```text
┌───────────────┬──────────────────────────────────────────────────────────────────┐
│ SIDEBAR       │ Filter global tetap tersedia                                     │
│               ├──────────────────────────────────┬───────────────────────────────┤
│               │ Weekday vs Weekend              │ Musim Hujan vs Kemarau        │
│               ├──────────────────────────────────┼───────────────────────────────┤
│               │ Perbandingan stasiun            │ Polutan kritis                 │
│               ├──────────────────────────────────┴───────────────────────────────┤
│               │ Sankey: Stasiun → Polutan Kritis → Kategori                      │
└───────────────┴──────────────────────────────────────────────────────────────────┘
```

## Halaman 3 — Detail / Diagnostic

```text
┌───────────────┬──────────────────────────────────────────────────────────────────┐
│ SIDEBAR       │ Ringkasan kualitas data: hari valid | kelengkapan | anomali      │
│               ├──────────────────────────────────┬───────────────────────────────┤
│               │ Kelengkapan 6 parameter          │ Catatan kualitas data        │
│               ├──────────────────────────────────┴───────────────────────────────┤
│               │ Tabel harian + pencarian + pagination + drill-down bulan         │
└───────────────┴──────────────────────────────────────────────────────────────────┘
```

## Interaksi
- Filter global: tahun, stasiun, musim, jenis hari.
- Cross-filter: klik batang stasiun untuk memilih stasiun; klik polutan pada grafik/Sankey untuk memilih polutan.
- Drill-down: klik titik bulan pada tren untuk memfilter rincian ke bulan tersebut; tombol “Hapus pilihan bulan” mengembalikan rentang terpilih.
- Tooltip: detail nilai ditampilkan saat hover/fokus.
- Reset: mengembalikan seluruh filter dan pilihan silang ke kondisi awal.
- Semua visual yang menampilkan KPI menggunakan baris dengan `is_valid_kpi = 1`.

## Catatan implementasi
Dashboard memuat data siap-visualisasi dari `data/dashboard/`. Tidak mengulang ETL di browser. Visual dibuat dengan D3.js v7. Warna kategori ISPU mengikuti warna makna kategori; biru muda dipakai sebagai identitas antarmuka.
