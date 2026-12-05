-- =====================================================================
-- Query KPI di atas star schema (dipakai etl/uji_akurasi_kpi.py)
-- Basis seluruh KPI: baris fakta dengan is_valid_kpi = 1 (n = 1.518 hari)
-- Setiap query diawali komentar "-- name: <kode>" agar bisa dibaca oleh skrip.
-- =====================================================================

-- name: KPI1_PCT_TIDAK_SEHAT
SELECT 100.0 * SUM(k.is_tidak_sehat) / COUNT(*) AS nilai
FROM fact_ispu_harian f
JOIN dim_kategori k ON k.kategori_key = f.kategori_key
WHERE f.is_valid_kpi = 1;

-- name: KPI2_PCT_BAIK
SELECT 100.0 * SUM(CASE WHEN k.nama_kategori = 'BAIK' THEN 1 ELSE 0 END) / COUNT(*) AS nilai
FROM fact_ispu_harian f
JOIN dim_kategori k ON k.kategori_key = f.kategori_key
WHERE f.is_valid_kpi = 1;

-- name: KPI3_AVG_MAX
SELECT AVG(f.max_ispu) AS nilai
FROM fact_ispu_harian f
WHERE f.is_valid_kpi = 1 AND f.max_ispu IS NOT NULL;

-- name: KPI4_AVG_PM25
SELECT AVG(f.pm25) AS nilai
FROM fact_ispu_harian f
WHERE f.is_valid_kpi = 1 AND f.pm25 IS NOT NULL;

-- name: KPI5_PCT_PM25_KRITIS
SELECT 100.0 * SUM(CASE WHEN p.kode_polutan = 'PM25' THEN 1 ELSE 0 END) / COUNT(*) AS nilai
FROM fact_ispu_harian f
JOIN dim_polutan p ON p.polutan_key = f.polutan_kritis_key
WHERE f.is_valid_kpi = 1 AND p.kode_polutan <> 'N/A';

-- name: KPI6_PCT_DKI4
SELECT 100.0 * SUM(CASE WHEN s.kode_stasiun = 'DKI4' THEN 1 ELSE 0 END) / COUNT(*) AS nilai
FROM fact_ispu_harian f
JOIN dim_stasiun s ON s.stasiun_key = f.stasiun_key
WHERE f.is_valid_kpi = 1;

-- name: BREAKDOWN_TAHUN
SELECT w.tahun AS grup,
       COUNT(*) AS n_hari,
       100.0 * SUM(k.is_tidak_sehat) / COUNT(*) AS kpi1,
       100.0 * SUM(CASE WHEN k.nama_kategori = 'BAIK' THEN 1 ELSE 0 END) / COUNT(*) AS kpi2,
       AVG(f.max_ispu) AS kpi3,
       AVG(f.pm25) AS kpi4,
       100.0 * SUM(CASE WHEN p.kode_polutan = 'PM25' THEN 1 ELSE 0 END) / COUNT(*) AS kpi5,
       100.0 * SUM(CASE WHEN s.kode_stasiun = 'DKI4' THEN 1 ELSE 0 END) / COUNT(*) AS kpi6
FROM fact_ispu_harian f
JOIN dim_waktu w    ON w.tanggal_key  = f.tanggal_key
JOIN dim_kategori k ON k.kategori_key = f.kategori_key
JOIN dim_polutan p  ON p.polutan_key  = f.polutan_kritis_key
JOIN dim_stasiun s  ON s.stasiun_key  = f.stasiun_key
WHERE f.is_valid_kpi = 1
GROUP BY w.tahun ORDER BY w.tahun;

-- name: BREAKDOWN_MUSIM
SELECT w.musim AS grup,
       COUNT(*) AS n_hari,
       100.0 * SUM(k.is_tidak_sehat) / COUNT(*) AS kpi1,
       100.0 * SUM(CASE WHEN k.nama_kategori = 'BAIK' THEN 1 ELSE 0 END) / COUNT(*) AS kpi2,
       AVG(f.max_ispu) AS kpi3,
       AVG(f.pm25) AS kpi4,
       100.0 * SUM(CASE WHEN p.kode_polutan = 'PM25' THEN 1 ELSE 0 END) / COUNT(*) AS kpi5,
       100.0 * SUM(CASE WHEN s.kode_stasiun = 'DKI4' THEN 1 ELSE 0 END) / COUNT(*) AS kpi6
FROM fact_ispu_harian f
JOIN dim_waktu w    ON w.tanggal_key  = f.tanggal_key
JOIN dim_kategori k ON k.kategori_key = f.kategori_key
JOIN dim_polutan p  ON p.polutan_key  = f.polutan_kritis_key
JOIN dim_stasiun s  ON s.stasiun_key  = f.stasiun_key
WHERE f.is_valid_kpi = 1
GROUP BY w.musim ORDER BY w.musim;

-- name: BREAKDOWN_JENIS_HARI
SELECT w.jenis_hari AS grup,
       COUNT(*) AS n_hari,
       100.0 * SUM(k.is_tidak_sehat) / COUNT(*) AS kpi1,
       100.0 * SUM(CASE WHEN k.nama_kategori = 'BAIK' THEN 1 ELSE 0 END) / COUNT(*) AS kpi2,
       AVG(f.max_ispu) AS kpi3,
       AVG(f.pm25) AS kpi4,
       100.0 * SUM(CASE WHEN p.kode_polutan = 'PM25' THEN 1 ELSE 0 END) / COUNT(*) AS kpi5,
       100.0 * SUM(CASE WHEN s.kode_stasiun = 'DKI4' THEN 1 ELSE 0 END) / COUNT(*) AS kpi6
FROM fact_ispu_harian f
JOIN dim_waktu w    ON w.tanggal_key  = f.tanggal_key
JOIN dim_kategori k ON k.kategori_key = f.kategori_key
JOIN dim_polutan p  ON p.polutan_key  = f.polutan_kritis_key
JOIN dim_stasiun s  ON s.stasiun_key  = f.stasiun_key
WHERE f.is_valid_kpi = 1
GROUP BY w.jenis_hari ORDER BY w.jenis_hari;

-- name: BREAKDOWN_STASIUN
SELECT s.kode_stasiun AS grup,
       COUNT(*) AS n_hari,
       100.0 * SUM(k.is_tidak_sehat) / COUNT(*) AS kpi1,
       100.0 * SUM(CASE WHEN k.nama_kategori = 'BAIK' THEN 1 ELSE 0 END) / COUNT(*) AS kpi2,
       AVG(f.max_ispu) AS kpi3,
       AVG(f.pm25) AS kpi4,
       100.0 * SUM(CASE WHEN p.kode_polutan = 'PM25' THEN 1 ELSE 0 END) / COUNT(*) AS kpi5,
       100.0 * SUM(CASE WHEN s.kode_stasiun = 'DKI4' THEN 1 ELSE 0 END) / COUNT(*) AS kpi6
FROM fact_ispu_harian f
JOIN dim_kategori k ON k.kategori_key = f.kategori_key
JOIN dim_polutan p  ON p.polutan_key  = f.polutan_kritis_key
JOIN dim_stasiun s  ON s.stasiun_key  = f.stasiun_key
WHERE f.is_valid_kpi = 1
GROUP BY s.kode_stasiun ORDER BY s.kode_stasiun;
