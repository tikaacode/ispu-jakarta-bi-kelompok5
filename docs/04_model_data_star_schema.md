# Model Data (Star Schema) — ISPU DKI Jakarta

> Fase 4 (Data Modeling) — Penanggung jawab: **Nova Reskianti (Data Engineer & Data Modeler)**.

---

## 1. Grain Tabel Fakta

**`fact_ispu_harian`**: **1 baris = 1 tanggal kalender** pada periode fokus `2021-01-01` s.d. `2025-02-28` (`1.520` baris), merepresentasikan stasiun SPKU yang mencatat skor indeks pencemar udara (`max_ispu`) tertinggi di DKI Jakarta pada hari tersebut (`1.518` baris berstatus `is_valid_kpi = 1`).

---

## 2. Diagram Star Schema

```mermaid
erDiagram
    dim_waktu ||--|| fact_ispu_harian : "tanggal_key (1:1)"
    dim_stasiun ||--o{ fact_ispu_harian : "stasiun_key (1:N)"
    dim_polutan ||--o{ fact_ispu_harian : "polutan_kritis_key (1:N)"
    dim_kategori ||--o{ fact_ispu_harian : "kategori_key & kategori_ispu_key (1:N)"

    dim_waktu {
        int tanggal_key PK
        text tanggal
        int tahun
        int kuartal
        int bulan
        text nama_bulan
        text tahun_bulan
        int minggu_iso
        int hari_ke
        text nama_hari
        text jenis_hari
        text musim
    }

    dim_stasiun {
        int stasiun_key PK
        text kode_stasiun
        text nama_stasiun
        text nama_sheet_sumber
        text kota_administrasi
        text kode_wilayah_bps
    }

    dim_polutan {
        int polutan_key PK
        text kode_polutan
        text nama_polutan
        text kelompok
    }

    dim_kategori {
        int kategori_key PK
        text nama_kategori
        int batas_bawah
        int batas_atas
        int urutan_keparahan
        text warna_standar
        int is_tidak_sehat
    }

    fact_ispu_harian {
        int tanggal_key PK,FK
        int stasiun_key FK
        int polutan_kritis_key FK
        int kategori_key FK
        int kategori_ispu_key FK
        real pm25
        real pm10
        real so2
        real co
        real o3
        real no2
        real max_ispu
        int jumlah_parameter_terukur
        int is_valid_kpi
        int is_anomali_kategori
        int is_anomali_critical
    }
```

---

## 3. Catatan Desain Pemodelan

1. **Mengapa `kategori_key` dan `kategori_ispu_key` dipisah?**
   - `kategori_key` menyimpan label asli dari sumber (menjaga baseline Tugas 1: KPI 1 = `34,98%`, KPI 2 = `2,37%`).
   - `kategori_ispu_key` menyimpan hasil rekonsiliasi berdasarkan batas baku mutu PermenLHK P.14/2020 (untuk transparansi kualitas data atas 20 baris anomali pada Desember 2024 di DKI1).
2. **Pemisahan `dim_waktu`:**
   - Memuat seluruh `1.520` hari kalender termasuk atribut turunan `musim` dan `jenis_hari` sehingga analitik musiman dan hari kerja cukup melakukan `GROUP BY` tanpa kalkulasi ulang di sisi D3.js.
3. **Kesiapan Integrasi Spasial:**
   - `dim_stasiun.kode_wilayah_bps` (`3171`–`3175`) disiapkan sebagai kunci penghubung ke peta *choropleth* GeoJSON 5 Kota Administrasi DKI Jakarta.
4. **Implementasi Fisik:**
   - Skema DDL tersedia di `sql/schema_star.sql` dan database SQLite terisi di `data/warehouse/ispu_dw.sqlite` dengan `0` pelanggaran *foreign key*.
   - Query KPI terstandar tersedia di `sql/kpi_queries.sql`.
