# Peta Integrasi Data dan Dokumentasi ETL

> Fase 3 (Data Understanding & Preparation) — Penanggung jawab: **Nova Reskianti (Data Engineer & Data Modeler)**.

---

## 1. Peta Integrasi Data (Alur End-to-End)

```
data/raw/ispu_dki_per_stasiun.xlsx (6 sheet, 5.538 baris, 2010–2025)
   │
   ├─► [1. EXTRACT] Union vertikal 6 sheet + tambah kolom sumber (sheet_sumber, baris_excel)
   │      └─► data/interim/ispu_union_seluruh_periode.csv (5.538 baris)
   │
   ├─► [2. PROFILE & TRANSFORM]
   │      ├─ Standardisasi tanggal (YYYY-MM-DD), numerik (pm25..max), teks uppercase
   │      ├─ Mapping sheet -> dim_stasiun (DKI1..DKI5, UNK) + kode_wilayah_bps
   │      ├─ Cek duplikasi tanggal (0 duplikat), nilai negatif (0), dan anomali aturan ISPU
   │      ├─ Rekonsiliasi kategori PermenLHK P.14/2020 -> kolom kategori_ispu & flag is_anomali_kategori
   │      └─ Feature engineering: tahun, kuartal, bulan, musim, jenis_hari, is_valid_kpi
   │
   ├─► [3. MODEL (Star Schema)] Filter periode fokus (2021-01-01 s.d. 2025-02-28 -> 1.520 baris)
   │      ├─ Join many-to-one ke: dim_waktu, dim_stasiun, dim_polutan, dim_kategori
   │      ├─ Validasi: match rate 100,00%, fan-out = TIDAK, total ukuran sebelum = sesudah
   │      └─► data/clean/*.csv & data/warehouse/ispu_dw.sqlite (sql/schema_star.sql)
   │
   └─► [4. EXPORT & VERIFY]
          ├─ Denormalisasi ringan untuk D3.js -> data/dashboard/* (< 260 KB total)
          ├─ Uji akurasi 4 jalur (etl/uji_akurasi_kpi.py) -> docs/validasi-dan-testing/05_hasil_uji_akurasi_kpi.md
          └─ (Opsional Level 3) Join dim_stasiun.kode_wilayah_bps <-> data/external/jakarta_kota.geojson
```

---

## 2. Pemenuhan Ketentuan Integrasi Data (Panduan PDF Hal. 7)

| Kriteria | Status pada Proyek Ini | Bukti / Hasil Uji |
| --- | --- | --- |
| **Level 1 (Wajib):** Join minimal 2 tabel dari 1 sumber, dimodelkan sebagai *star schema* | **Terpenuhi** | Menggabungkan 6 sheet (`ispu_dki1`–`ispu_dki5` + `Tanpa Stasiun`) dan memodelkannya menjadi `fact_ispu_harian` + 4 dimensi. |
| **Level 2 (Standar):** *Conformed dimension* (`dim_waktu`, `dim_stasiun`) & penyelarasan grain | **Terpenuhi** | Seluruh sumber memiliki grain harian yang sama (`1 baris = 1 tanggal puncak regional`) dengan `dim_waktu` (`1.520` hari kalender lengkap) dan `dim_stasiun`. |
| **Level 3 (Nilai Tambah):** Sumber heterogen (CSV/JSON/GeoJSON), rekonsiliasi konflik, panel kualitas data | **Siap (tinggal tambah GeoJSON)** | Aturan kualitas data, kolom rekonsiliasi `kategori_ispu`, dan `data/dashboard/data_quality.json` sudah tersedia. Jika Developer/UX menambahkan `data/external/jakarta_kota.geojson`, fungsi `cek_geojson()` otomatis memvalidasi *match rate* ke 5 Kota Administrasi (`3171`–`3175`). |
| **Syarat Match Rate ≥ 90%** | **100,00%** | Seluruh relasi kunci (`tanggal_key`, `kode_stasiun`, `critical`, `kategori`, `kategori_ispu`) mencapai **100,00%** (*match*). |
| **Penanganan Fan-out** | **Aman (0 fan-out)** | Jumlah baris sebelum join (`1.520`) = sesudah join (`1.520`), dan total sum seluruh kolom numerik (`pm25`..`max`) sebelum dan sesudah join identik. |
| **Kunci tidak seragam** | **Ditangani** | Nama sheet `DKI1 Bunderan HI` dipetakan ke nama standar `Bundaran HI` via tabel pemetaan di `etl/config.py`. |

---

## 3. Cara Menjalankan Pipeline ETL

1. Pastikan berada di root folder proyek dan library `pandas` serta `openpyxl` terpasang.
2. Jalankan perintah berikut:
   ```bash
   python etl/etl_pipeline.py
   python etl/uji_akurasi_kpi.py
   ```
3. Seluruh aturan bisnis (rentang tanggal, pemetaan stasiun, batas kategori ISPU, target KPI) terpusat di `etl/config.py` sehingga mudah disesuaikan tanpa mengubah logika inti pipeline.
