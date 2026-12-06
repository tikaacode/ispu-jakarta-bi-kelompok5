# Laporan Kualitas Data — ISPU DKI Jakarta

## 1. Sumber data

- File: `data/raw/ispu_dki_per_stasiun.xlsx` (turunan dataset Kaggle *Air Quality Index in Jakarta*, sumber asli Satu Data Jakarta / DLH DKI Jakarta).
- Struktur: 6 sheet dengan 10 kolom yang sama (`tanggal, pm25, pm10, so2, co, o3, no2, max, critical, categori`).
- Rentang: 2010-01-01 s.d. 2025-02-28 (5,538 hari kalender), total 5,538 baris.
- Temuan struktur penting: **setiap tanggal hanya muncul satu kali di seluruh sheet** (duplikat tanggal = 0, hari kalender hilang = 0). Artinya file ini merekam **satu stasiun dengan ISPU tertinggi per hari** (puncak regional), bukan pengukuran semua stasiun setiap hari.

| sheet | baris_total | baris_fokus | tanggal_awal | tanggal_akhir |
| --- | --- | --- | --- | --- |
| DKI1 Bunderan HI | 531 | 65 | 2010-01-01 | 2025-02-21 |
| DKI2 Kelapa Gading | 1,137 | 181 | 2010-11-05 | 2025-02-18 |
| DKI3 Jagakarsa | 1,116 | 217 | 2010-11-07 | 2025-02-26 |
| DKI4 Lubang Buaya | 1,674 | 858 | 2010-11-19 | 2025-01-30 |
| DKI5 Kebon Jeruk | 1,079 | 198 | 2012-12-05 | 2025-02-28 |
| Tanpa Stasiun | 1 | 1 | 2022-05-31 | 2022-05-31 |

## 2. Kelengkapan nilai (missing value)

| kolom | kosong_seluruh | kosong_fokus | %_seluruh | %_fokus |
| --- | --- | --- | --- | --- |
| pm25 | 4,022 | 4 | 72.63 | 0.26 |
| pm10 | 315 | 200 | 5.69 | 13.16 |
| so2 | 130 | 22 | 2.35 | 1.45 |
| co | 88 | 22 | 1.59 | 1.45 |
| o3 | 104 | 23 | 1.88 | 1.51 |
| no2 | 106 | 14 | 1.91 | 0.92 |
| max | 1 | 1 | 0.02 | 0.07 |
| critical | 4 | 1 | 0.07 | 0.07 |

Kesimpulan: `pm25` kosong 72.63% di seluruh periode karena baru diukur sejak 2021, tetapi hanya 0.26% pada periode fokus. Semua kolom penting di periode fokus berada di bawah ambang 30%.

## 3. Statistik deskriptif periode fokus

| kolom | count | mean | std | min | 25% | 50% | 75% | max | outlier_iqr | nilai_negatif |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pm25 | 1,516.00 | 89.74 | 26.62 | 10.00 | 71.00 | 90.00 | 107.00 | 287.00 | 10 | 0 |
| pm10 | 1,320.00 | 56.12 | 17.69 | 3.00 | 46.00 | 57.00 | 66.00 | 187.00 | 17 | 0 |
| so2 | 1,498.00 | 40.07 | 12.61 | 2.00 | 30.00 | 40.00 | 50.00 | 112.00 | 2 | 0 |
| co | 1,498.00 | 16.09 | 7.44 | 1.00 | 11.00 | 15.00 | 21.00 | 55.00 | 23 | 0 |
| o3 | 1,497.00 | 34.59 | 22.62 | 4.00 | 19.00 | 28.00 | 48.00 | 181.00 | 32 | 0 |
| no2 | 1,506.00 | 22.23 | 13.86 | 1.00 | 14.00 | 20.00 | 27.00 | 202.00 | 59 | 0 |
| max | 1,519.00 | 91.76 | 25.32 | 35.00 | 73.00 | 91.00 | 108.00 | 287.00 | 15 | 0 |

- Tidak ada nilai negatif. Seluruh nilai berupa bilangan bulat indeks ISPU (bukan konsentrasi µg/m³).
- Outlier IQR **tidak dibuang** karena lonjakan ISPU adalah kejadian nyata yang justru menjadi fokus analisis (hari Tidak Sehat).

## 4. Distribusi kategori dan polutan kritis

| categori | seluruh_periode | periode_fokus |
| --- | --- | --- |
| BAIK | 316 | 36 |
| BERBAHAYA | 1 | 0 |
| SANGAT TIDAK SEHAT | 203 | 4 |
| SEDANG | 3,187 | 952 |
| TIDAK ADA DATA | 4 | 1 |
| TIDAK SEHAT | 1,827 | 527 |

Polutan kritis (`critical`) pada periode fokus:

| critical | jumlah_hari | % |
| --- | --- | --- |
| PM25 | 1,362 | 89.61 |
| SO2 | 64 | 4.21 |
| O3 | 63 | 4.14 |
| NO2 | 24 | 1.58 |
| PM10 | 6 | 0.39 |
| (KOSONG) | 1 | 0.07 |

## 5. Aturan kualitas data dan anomali

| Aturan | Seluruh periode | Periode fokus | Penanganan |
| --- | --- | --- | --- |
| `max` = nilai tertinggi dari 6 polutan | 43 baris tidak sesuai | 0 | Tetap memakai `max` sumber; dicatat sebagai flag |
| `categori` sesuai rentang ISPU dari `max` (PermenLHK P.14/2020) | 24 baris tidak sesuai | 20 | Label asli disimpan di `kategori`, label rekonsiliasi di `kategori_ispu`, flag `is_anomali_kategori` |
| `critical` = polutan dengan nilai tertinggi | 81 baris tidak sesuai | 0 | Tetap memakai `critical` sumber; flag `is_anomali_critical` |
| Baris `TIDAK ADA DATA` | 4 | 1 | Dikecualikan dari pembagi KPI (`is_valid_kpi = 0`) |
| Baris tanpa identitas stasiun (sheet `Tanpa Stasiun`) | 1 | 1 | Dipetakan ke stasiun `UNK`, dikecualikan dari KPI |
| Duplikat tanggal | 0 | 0 | Aturan siap: simpan baris dengan `max` tertinggi |
| Nilai negatif | 0 | 0 | Aturan siap: dijadikan null |

Baris periode fokus yang dikecualikan dari KPI:

| tanggal | sheet_sumber | max | critical | kategori |
| --- | --- | --- | --- | --- |
| 2022-05-31 | Tanpa Stasiun | 100.00 | PM25 | SEDANG |
| 2023-09-30 | DKI1 Bunderan HI |  | N/A | TIDAK ADA DATA |

Anomali label kategori pada periode fokus:

| tanggal | kode_stasiun | max | critical | kategori | kategori_ispu |
| --- | --- | --- | --- | --- | --- |
| 2024-12-01 | DKI1 | 67.00 | SO2 | BAIK | SEDANG |
| 2024-12-02 | DKI1 | 67.00 | SO2 | BAIK | SEDANG |
| 2024-12-03 | DKI1 | 67.00 | SO2 | BAIK | SEDANG |
| 2024-12-04 | DKI1 | 67.00 | SO2 | BAIK | SEDANG |
| 2024-12-05 | DKI1 | 67.00 | SO2 | BAIK | SEDANG |
| 2024-12-06 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-07 | DKI1 | 103.00 | PM25 | SEDANG | TIDAK SEHAT |
| 2024-12-10 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-11 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-12 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-14 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-15 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-16 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-17 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-18 | DKI1 | 69.00 | SO2 | BAIK | SEDANG |
| 2024-12-19 | DKI1 | 68.00 | SO2 | BAIK | SEDANG |
| 2024-12-20 | DKI1 | 69.00 | SO2 | BAIK | SEDANG |
| 2024-12-21 | DKI1 | 53.00 | PM25 | BAIK | SEDANG |
| 2024-12-23 | DKI1 | 78.00 | PM25 | BAIK | SEDANG |
| 2024-12-28 | DKI1 | 101.00 | PM25 | SEDANG | TIDAK SEHAT |

Anomali `critical` pada periode fokus:

_Tidak ada._

### Dampak rekonsiliasi kategori terhadap KPI (perlu keputusan tim)

| KPI | label_sumber | label_rekonsiliasi | selisih_poin |
| --- | --- | --- | --- |
| KPI1 % Tidak Sehat | 34.98 | 35.11 | 0.13 |
| KPI2 % Baik | 2.37 | 1.19 | -1.19 |

Keputusan sementara: **KPI dihitung dari label asli sumber** agar konsisten dengan baseline di dokumen Tugas 1. Label rekonsiliasi tetap tersedia di kolom `kategori_ispu` untuk panel kualitas data dashboard. Jika tim memutuskan memakai label rekonsiliasi, baseline KPI 1 dan KPI 2 pada Tugas 1 harus diperbarui.

## 6. Alur jumlah baris (cek tidak ada baris hilang/berlipat)

| tahap | jumlah_baris |
| --- | --- |
| Union 6 sheet (seluruh periode 2010-2025) | 5,538 |
| Filter periode fokus 2021-01-01 s.d. 2025-02-28 | 1,520 |
| Tabel fakta setelah join 4 dimensi (cek fan-out) | 1,520 |
| Baris valid untuk perhitungan KPI (is_valid_kpi = 1) | 1,518 |

## 7. Hasil integrasi dan model data

| relasi | baris | cocok | match_rate_% | baris_setelah_join |
| --- | --- | --- | --- | --- |
| tanggal_key -> dim_waktu.tanggal_key | 1,520 | 1,520 | 100.00 | 1,520 |
| kode_stasiun -> dim_stasiun.kode_stasiun | 1,520 | 1,520 | 100.00 | 1,520 |
| critical -> dim_polutan.kode_polutan | 1,520 | 1,520 | 100.00 | 1,520 |
| kategori -> dim_kategori.nama_kategori | 1,520 | 1,520 | 100.00 | 1,520 |
| kategori_ispu -> dim_kategori.nama_kategori | 1,520 | 1,520 | 100.00 | 1,520 |

- Fan-out: **tidak terjadi** (1520 baris sebelum join = 1520 baris sesudah join).
- Total ukuran (jumlah pm25..max) sebelum dan sesudah join sama: **True**.
- Primary key fakta unik: **True**; kelengkapan kalender fakta terhadap `dim_waktu`: **100.00%**.
- Pelanggaran foreign key di SQLite: **0**.
- GeoJSON wilayah: **belum tersedia**.

## 8. Ukuran dataset untuk D3.js

| file | ukuran_KB |
| --- | --- |
| agg_bulanan.csv | 3.45 |
| data_quality.json | 1.13 |
| ispu_harian.csv | 245.80 |
| kpi_ringkasan.json | 4.83 |
| sankey_stasiun_polutan_kategori.json | 3.34 |

Seluruh file jauh di bawah batas 10 MB (ideal 1–5 MB).
