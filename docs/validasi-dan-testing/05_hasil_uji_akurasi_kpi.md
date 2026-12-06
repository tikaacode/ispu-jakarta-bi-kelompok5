# Hasil Uji Akurasi Angka KPI

> Dibuat otomatis oleh `etl/uji_akurasi_kpi.py` pada 05-12-2026 22:56.
> Penanggung jawab: Nova Reskianti (Data Engineer & Data Modeler). Hasil: **30/30 uji LULUS**.

## 1. Metode

Angka KPI dihitung dari empat jalur yang terpisah, lalu dibandingkan:

| Jalur | Sumber | Cara hitung |
| --- | --- | --- |
| A | `data/raw/ispu_dki_per_stasiun.xlsx` | pandas, logika independen (tidak memakai kode ETL) |
| B | `data/warehouse/ispu_dw.sqlite` | query SQL pada star schema (`sql/kpi_queries.sql`) |
| C | `data/dashboard/ispu_harian.csv` dan `kpi_ringkasan.json` | meniru perhitungan di D3.js (filter `is_valid_kpi = 1`) |
| D | Dokumen Tugas 1 (Kamus KPI, C3) | angka baseline 2 desimal |

Toleransi: A, B, dan C harus identik (selisih < 1e-9). Terhadap dokumen Tugas 1 toleransinya 0,005 (pembulatan 2 desimal).

## 2. Perbandingan KPI total (periode Jan 2021 – Feb 2025, n = 1,518 hari valid)

| KPI | A_mentah | B_sql | C_csv_d3 | C_json | D_tugas1 | status |
| --- | --- | --- | --- | --- | --- | --- |
| KPI1 | 34.9802 | 34.9802 | 34.9802 | 34.9800 | 34.9800 | LULUS |
| KPI2 | 2.3715 | 2.3715 | 2.3715 | 2.3700 | 2.3700 | LULUS |
| KPI3 | 91.7536 | 91.7536 | 91.7536 | 91.7500 | 91.7500 | LULUS |
| KPI4 | 89.7353 | 89.7353 | 89.7353 | 89.7400 | 89.7400 | LULUS |
| KPI5 | 89.6574 | 89.6574 | 89.6574 | 89.6600 | 89.6600 | LULUS |
| KPI6 | 56.5217 | 56.5217 | 56.5217 | 56.5200 | 56.5200 | LULUS |

## 3. Daftar seluruh uji

| uji | harapan | aktual | status | keterangan |
| --- | --- | --- | --- | --- |
| Jumlah hari valid: mentah = SQL = CSV dashboard | 1518 | 1518 / 1518 | LULUS |  |
| Fakta lengkap 1 baris per hari kalender | 1520 | 1520 | LULUS |  |
| Total pm25 (valid) mentah = star schema | 135,949.0000 | 135,949.0000 | LULUS |  |
| Total max (valid) mentah = star schema | 139,282.0000 | 139,282.0000 | LULUS |  |
| Tidak ada baris fakta yatim (orphan) terhadap dimensi | 0 | 0 | LULUS |  |
| KPI1 mentah = SQL star schema | 34.9802 | 34.9802 | LULUS |  |
| KPI1 mentah = CSV dashboard | 34.9802 | 34.9802 | LULUS |  |
| KPI1 mentah = kpi_ringkasan.json | 34.9800 | 34.9800 | LULUS |  |
| KPI1 mentah = dokumen Tugas 1 | 34.9800 | 34.9800 | LULUS | toleransi pembulatan 2 desimal |
| KPI2 mentah = SQL star schema | 2.3715 | 2.3715 | LULUS |  |
| KPI2 mentah = CSV dashboard | 2.3715 | 2.3715 | LULUS |  |
| KPI2 mentah = kpi_ringkasan.json | 2.3700 | 2.3700 | LULUS |  |
| KPI2 mentah = dokumen Tugas 1 | 2.3700 | 2.3700 | LULUS | toleransi pembulatan 2 desimal |
| KPI3 mentah = SQL star schema | 91.7536 | 91.7536 | LULUS |  |
| KPI3 mentah = CSV dashboard | 91.7536 | 91.7536 | LULUS |  |
| KPI3 mentah = kpi_ringkasan.json | 91.7500 | 91.7500 | LULUS |  |
| KPI3 mentah = dokumen Tugas 1 | 91.7500 | 91.7500 | LULUS | toleransi pembulatan 2 desimal |
| KPI4 mentah = SQL star schema | 89.7353 | 89.7353 | LULUS |  |
| KPI4 mentah = CSV dashboard | 89.7353 | 89.7353 | LULUS |  |
| KPI4 mentah = kpi_ringkasan.json | 89.7400 | 89.7400 | LULUS |  |
| KPI4 mentah = dokumen Tugas 1 | 89.7400 | 89.7400 | LULUS | toleransi pembulatan 2 desimal |
| KPI5 mentah = SQL star schema | 89.6574 | 89.6574 | LULUS |  |
| KPI5 mentah = CSV dashboard | 89.6574 | 89.6574 | LULUS |  |
| KPI5 mentah = kpi_ringkasan.json | 89.6600 | 89.6600 | LULUS |  |
| KPI5 mentah = dokumen Tugas 1 | 89.6600 | 89.6600 | LULUS | toleransi pembulatan 2 desimal |
| KPI6 mentah = SQL star schema | 56.5217 | 56.5217 | LULUS |  |
| KPI6 mentah = CSV dashboard | 56.5217 | 56.5217 | LULUS |  |
| KPI6 mentah = kpi_ringkasan.json | 56.5200 | 56.5200 | LULUS |  |
| KPI6 mentah = dokumen Tugas 1 | 56.5200 | 56.5200 | LULUS | toleransi pembulatan 2 desimal |
| Breakdown KPI per tahun/musim/jenis hari/stasiun: mentah = SQL | 84 angka | 84 cocok | LULUS |  |

## 4. Lembar skenario uji dashboard (untuk Fase 6)

Nilai di bawah adalah angka yang **harus muncul** di dashboard D3.js saat filter diterapkan. Saat demo progres, Developer menerapkan filter yang sama, lalu Anggota 2 mengisi kolom `nilai_di_dashboard` dan `status` (file yang bisa diisi: `docs/validasi-dan-testing/lembar_uji_akurasi_dashboard.csv`).

| skenario | filter | n_hari | KPI1 | KPI2 | KPI3 | KPI4 | KPI5 | KPI6 | nilai_di_dashboard | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | Tanpa filter (semua data) | 1518 | 34.9800 | 2.3700 | 91.7500 | 89.7400 | 89.6600 | 56.5200 |  |  |
| S02 | Tahun = 2023 | 364 | 45.3300 | 1.6500 | 95.9900 | 95.0300 | 92.8600 | 78.3000 |  |  |
| S03 | Tahun = 2024 | 366 | 24.3200 | 5.4600 | 87.4200 | 82.8100 | 81.4200 | 22.1300 |  |  |
| S04 | Musim = Musim Kemarau | 730 | 52.0500 | 0.0000 | 102.2800 | 101.4100 | 95.0700 | 67.2600 |  |  |
| S05 | Musim = Musim Hujan | 788 | 19.1600 | 4.5700 | 82.0000 | 78.9100 | 84.6400 | 46.5700 |  |  |
| S06 | Stasiun = DKI4 | 858 | 48.3700 | 0.3500 | 99.7300 | 99.3400 | 98.9500 | 100.0000 |  |  |
| S07 | Stasiun = DKI1 | 64 | 4.6900 | 34.3800 | 73.6900 | 66.1700 | 62.5000 | 0.0000 |  |  |
| S08 | Jenis hari = Weekend | 433 | 34.1800 | 1.6200 | 92.0100 | 90.3600 | 90.5300 | 58.6600 |  |  |
| S09 | Tahun = 2024 & Musim Kemarau | 183 | 34.4300 | 0.0000 | 94.6800 | 92.8100 | 91.8000 | 20.7700 |  |  |
| S10 | Stasiun = DKI5 & Tahun = 2024 | 132 | 40.9100 | 0.0000 | 95.6700 | 94.7900 | 92.4200 | 0.0000 |  |  |
