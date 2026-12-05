# Data Dictionary — ISPU DKI Jakarta (Star Schema & Dataset Dashboard)

> Fase 3 (Data Understanding & Preparation) — Penanggung jawab: **Nova Reskianti (Data Engineer & Data Modeler)**.
> Periode fokus data warehouse & dashboard: **1 Januari 2021 – 28 Februari 2025** (`1.520` hari kalender, `1.518` hari valid KPI).

---

## 1. Tabel Fakta: `fact_ispu_harian`

- **Lokasi file:** `data/clean/fact_ispu_harian.csv` & tabel `fact_ispu_harian` di `data/warehouse/ispu_dw.sqlite`
- **Grain:** 1 baris = 1 tanggal kalender (`2021-01-01` s.d. `2025-02-28`), merepresentasikan stasiun dengan skor ISPU puncak regional tertinggi pada hari tersebut.
- **Jumlah baris:** `1.520` baris (`1.518` baris dengan `is_valid_kpi = 1`).

| Kolom | Tipe Data | Peran | Nullable | Deskripsi / Aturan Validasi |
| --- | --- | --- | :-: | --- |
| `tanggal_key` | INTEGER | PK, FK → `dim_waktu` | Tidak | Kunci tanggal format `YYYYMMDD` (contoh: `20210101`). |
| `stasiun_key` | INTEGER | FK → `dim_stasiun` | Tidak | Kunci stasiun (`1`–`5` untuk DKI1–DKI5, `0` untuk `UNK` / `Tanpa Stasiun`). |
| `polutan_kritis_key` | INTEGER | FK → `dim_polutan` | Tidak | Kunci polutan pemicu nilai `max_ispu` (`1`–`6`, atau `0` jika `N/A`). |
| `kategori_key` | INTEGER | FK → `dim_kategori` | Tidak | Kunci kategori mutu udara **label asli sumber** (dipakai menghitung KPI 1 & KPI 2 agar konsisten dengan Tugas 1). |
| `kategori_ispu_key` | INTEGER | FK → `dim_kategori` | Tidak | Kunci kategori hasil **rekonsiliasi otomatis** dari `max_ispu` berdasarkan PermenLHK P.14/2020. |
| `pm25` | REAL | Measure | Ya | Indeks ISPU partikulat halus ≤ 2,5 µm (satuan: **Poin Indeks ISPU**; kosong `4` baris / `0,26%`). |
| `pm10` | REAL | Measure | Ya | Indeks ISPU partikulat ≤ 10 µm (satuan: **Poin Indeks ISPU**; kosong `200` baris / `13,16%`). |
| `so2` | REAL | Measure | Ya | Indeks ISPU Sulfur Dioksida (satuan: **Poin Indeks ISPU**). |
| `co` | REAL | Measure | Ya | Indeks ISPU Karbon Monoksida (satuan: **Poin Indeks ISPU**). |
| `o3` | REAL | Measure | Ya | Indeks ISPU Ozon permukaan (satuan: **Poin Indeks ISPU**). |
| `no2` | REAL | Measure | Ya | Indeks ISPU Nitrogen Dioksida (satuan: **Poin Indeks ISPU**). |
| `max_ispu` | REAL | Measure | Ya | Skor indeks ISPU tertinggi harian di antara parameter terukur (kosong hanya pada `2023-09-30`). |
| `jumlah_parameter_terukur` | INTEGER | Degenerate / DQ | Tidak | Jumlah parameter polutan yang tidak null pada hari tersebut (`0`–`6`). |
| `is_valid_kpi` | INTEGER | Flag Kualitas | Tidak | `1` jika baris valid untuk perhitungan KPI (`kategori != 'TIDAK ADA DATA'`, `stasiun != 'UNK'`, `max_ispu` tidak null); `0` jika dikecualikan (`2` baris). |
| `is_anomali_kategori` | INTEGER | Flag Kualitas | Tidak | `1` jika `kategori_key != kategori_ispu_key` (`20` baris pada Des 2024 di DKI1); `0` jika sesuai. |
| `is_anomali_critical` | INTEGER | Flag Kualitas | Tidak | `1` jika `critical` tidak sama dengan polutan bernilai tertinggi (`0` baris pada periode fokus). |

---

## 2. Tabel Dimensi

### 2.1 `dim_waktu` (`1.520` baris)
| Kolom | Tipe Data | Keterangan |
| --- | --- | --- |
| `tanggal_key` | INTEGER (PK) | Format `YYYYMMDD`. |
| `tanggal` | TEXT (UNIQUE) | Format ISO `YYYY-MM-DD` (`2021-01-01` s.d. `2025-02-28`). |
| `tahun` | INTEGER | Tahun kalender (`2021`–`2025`). |
| `kuartal` | INTEGER | Kuartal (`1`–`4`). |
| `bulan` | INTEGER | Nomor bulan (`1`–`12`). |
| `nama_bulan` | TEXT | Nama bulan dalam Bahasa Indonesia (`Januari`–`Desember`). |
| `tahun_bulan` | TEXT | Format `YYYY-MM` untuk agregasi bulanan. |
| `minggu_iso` | INTEGER | Nomor minggu ISO (`1`–`53`). |
| `hari_ke` | INTEGER | Hari dalam minggu (`1` = Senin s.d. `7` = Minggu). |
| `nama_hari` | TEXT | Nama hari (`Senin`–`Minggu`). |
| `jenis_hari` | TEXT | Hasil *feature engineering*: `Weekday` (Senin–Jumat) atau `Weekend` (Sabtu–Minggu). |
| `musim` | TEXT | Hasil *feature engineering*: `Musim Hujan` (Okt–Mar) atau `Musim Kemarau` (Apr–Sep). |

### 2.2 `dim_stasiun` (`6` baris)
| Kolom | Tipe Data | Keterangan |
| --- | --- | --- |
| `stasiun_key` | INTEGER (PK) | `1`–`5` untuk SPKU aktif, `0` untuk `UNK`. |
| `kode_stasiun` | TEXT (UNIQUE) | `DKI1`, `DKI2`, `DKI3`, `DKI4`, `DKI5`, `UNK`. |
| `nama_stasiun` | TEXT | `Bundaran HI`, `Kelapa Gading`, `Jagakarsa`, `Lubang Buaya`, `Kebon Jeruk`, `Tidak Diketahui`. |
| `nama_sheet_sumber` | TEXT | Nama sheet asli di file Excel (mis. `DKI1 Bunderan HI`). |
| `kota_administrasi` | TEXT | Wilayah kota administrasi DKI Jakarta (Jakarta Pusat, Utara, Selatan, Timur, Barat). |
| `kode_wilayah_bps` | TEXT | Kode wilayah BPS (`3171`–`3175`) untuk penghubung peta GeoJSON (*choropleth*). |

### 2.3 `dim_polutan` (`7` baris)
| Kolom | Tipe Data | Keterangan |
| --- | --- | --- |
| `polutan_key` | INTEGER (PK) | `1`–`6` untuk 6 parameter inti, `0` untuk `N/A`. |
| `kode_polutan` | TEXT (UNIQUE) | `PM25`, `PM10`, `SO2`, `CO`, `O3`, `NO2`, `N/A`. |
| `nama_polutan` | TEXT | Nama lengkap parameter pencemar. |
| `kelompok` | TEXT | `Partikulat`, `Gas`, atau `Tidak ada`. |

### 2.4 `dim_kategori` (`6` baris)
| Kolom | Tipe Data | Keterangan |
| --- | --- | --- |
| `kategori_key` | INTEGER (PK) | `1`–`5` sesuai urutan keparahan, `0` untuk `TIDAK ADA DATA`. |
| `nama_kategori` | TEXT (UNIQUE) | `BAIK`, `SEDANG`, `TIDAK SEHAT`, `SANGAT TIDAK SEHAT`, `BERBAHAYA`, `TIDAK ADA DATA`. |
| `batas_bawah` / `batas_atas` | INTEGER | Ambang batas ISPU menurut PermenLHK P.14/2020 (`0–50`, `51–100`, `101–200`, `201–300`, `≥ 301`). |
| `urutan_keparahan` | INTEGER | Urutan tingkat keparahan (`1` = Baik s.d. `5` = Berbahaya, `9` = Tidak Ada Data). |
| `warna_standar` | TEXT | Warna standar ISPU (`Hijau`, `Biru`, `Kuning`, `Merah`, `Hitam`, `Abu-abu`). |
| `is_tidak_sehat` | INTEGER | `1` untuk `TIDAK SEHAT` & `SANGAT TIDAK SEHAT` (pembilang KPI 1), `0` untuk lainnya. |

---

## 3. Dataset Siap-Visualisasi untuk D3.js (`data/dashboard/`)

| File | Ukuran | Kegunaan di Dashboard D3.js |
| --- | --- | --- |
| `ispu_harian.csv` | ~246 KB | Tabel datar terdenormalisasi (`1.520` baris, `27` kolom) untuk filter interaktif global, *cross-filtering*, dan tab *Detail/Diagnostic*. |
| `agg_bulanan.csv` | ~3,5 KB | Agregasi 50 bulan (`2021-01` s.d. `2025-02`) berisi 6 KPI bulanan dan jumlah hari per kategori untuk grafik tren di *Executive Overview*. |
| `kpi_ringkasan.json` | ~4,8 KB | Nilai 6 KPI total, target, status pencapaian, serta ringkasan per tahun, musim, jenis hari, dan stasiun. |
| `sankey_stasiun_polutan_kategori.json` | ~3,3 KB | Struktur `nodes` & `links` alur `Stasiun → Polutan Kritis → Kategori` untuk diagram Sankey di *Analytical View*. |
| `data_quality.json` | ~1,1 KB | Ringkasan hasil pemeriksaan integrasi, *missing value*, *match rate*, dan anomali untuk panel kualitas data. |
