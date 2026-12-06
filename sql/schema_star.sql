-- =====================================================================
-- Star schema Data Warehouse ISPU DKI Jakarta (periode fokus 2021-01-01 s.d. 2025-02-28)
-- Grain tabel fakta: 1 baris = 1 tanggal kalender, berisi pengukuran ISPU
--                    dari stasiun yang mencatat skor tertinggi (puncak regional) hari itu.
-- Dibuat otomatis oleh etl/etl_pipeline.py ke data/warehouse/ispu_dw.sqlite
-- =====================================================================

DROP TABLE IF EXISTS fact_ispu_harian;
DROP TABLE IF EXISTS dim_waktu;
DROP TABLE IF EXISTS dim_stasiun;
DROP TABLE IF EXISTS dim_polutan;
DROP TABLE IF EXISTS dim_kategori;

CREATE TABLE dim_waktu (
    tanggal_key        INTEGER PRIMARY KEY,      -- format YYYYMMDD, contoh 20210101
    tanggal            TEXT    NOT NULL UNIQUE,  -- YYYY-MM-DD
    tahun              INTEGER NOT NULL,
    kuartal            INTEGER NOT NULL,         -- 1-4
    bulan              INTEGER NOT NULL,         -- 1-12
    nama_bulan         TEXT    NOT NULL,
    tahun_bulan        TEXT    NOT NULL,         -- YYYY-MM
    minggu_iso         INTEGER NOT NULL,
    hari_ke            INTEGER NOT NULL,         -- 1 = Senin ... 7 = Minggu
    nama_hari          TEXT    NOT NULL,
    jenis_hari         TEXT    NOT NULL CHECK (jenis_hari IN ('Weekday', 'Weekend')),
    musim              TEXT    NOT NULL CHECK (musim IN ('Musim Hujan', 'Musim Kemarau'))
);

CREATE TABLE dim_stasiun (
    stasiun_key        INTEGER PRIMARY KEY,
    kode_stasiun       TEXT    NOT NULL UNIQUE,  -- DKI1..DKI5, UNK
    nama_stasiun       TEXT    NOT NULL,
    nama_sheet_sumber  TEXT    NOT NULL,         -- nama sheet asli di file Excel
    kota_administrasi  TEXT    NOT NULL,
    kode_wilayah_bps   TEXT                      -- kunci penghubung ke GeoJSON (choropleth)
);

CREATE TABLE dim_polutan (
    polutan_key        INTEGER PRIMARY KEY,
    kode_polutan       TEXT    NOT NULL UNIQUE,  -- PM25, PM10, SO2, CO, O3, NO2, N/A
    nama_polutan       TEXT    NOT NULL,
    kelompok           TEXT    NOT NULL          -- Partikulat / Gas / Tidak ada
);

CREATE TABLE dim_kategori (
    kategori_key       INTEGER PRIMARY KEY,
    nama_kategori      TEXT    NOT NULL UNIQUE,
    batas_bawah        INTEGER,                  -- rentang ISPU (PermenLHK P.14/2020)
    batas_atas         INTEGER,
    urutan_keparahan   INTEGER NOT NULL,         -- 1 = paling baik
    warna_standar      TEXT,
    is_tidak_sehat     INTEGER NOT NULL          -- 1 = masuk pembilang KPI 1
);

CREATE TABLE fact_ispu_harian (
    tanggal_key            INTEGER PRIMARY KEY REFERENCES dim_waktu(tanggal_key),
    stasiun_key            INTEGER NOT NULL REFERENCES dim_stasiun(stasiun_key),
    polutan_kritis_key     INTEGER NOT NULL REFERENCES dim_polutan(polutan_key),
    kategori_key           INTEGER NOT NULL REFERENCES dim_kategori(kategori_key), -- label asli sumber
    kategori_ispu_key      INTEGER NOT NULL REFERENCES dim_kategori(kategori_key), -- label hasil rekonsiliasi dari nilai max
    pm25                   REAL,
    pm10                   REAL,
    so2                    REAL,
    co                     REAL,
    o3                     REAL,
    no2                    REAL,
    max_ispu               REAL,
    jumlah_parameter_terukur INTEGER NOT NULL,   -- 0-6
    is_valid_kpi           INTEGER NOT NULL,     -- 1 = dipakai dalam perhitungan KPI
    is_anomali_kategori    INTEGER NOT NULL,     -- 1 = label sumber tidak sesuai rentang ISPU
    is_anomali_critical    INTEGER NOT NULL      -- 1 = critical bukan polutan dengan nilai tertinggi
);

CREATE INDEX idx_fact_stasiun  ON fact_ispu_harian(stasiun_key);
CREATE INDEX idx_fact_kategori ON fact_ispu_harian(kategori_key);
CREATE INDEX idx_fact_polutan  ON fact_ispu_harian(polutan_kritis_key);
