"""Konfigurasi bersama untuk pipeline ETL ISPU DKI Jakarta.

Semua aturan bisnis (periode fokus, pemetaan stasiun, rentang kategori ISPU,
target KPI dari Tugas 1) dikumpulkan di sini supaya mudah ditinjau dan
diubah tanpa menyentuh logika ETL.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# ---------------------------------------------------------------- lokasi file
RAW_XLSX = ROOT / "data" / "raw" / "ispu_dki_per_stasiun.xlsx"
EXTERNAL_DIR = ROOT / "data" / "external"            # opsional: GeoJSON wilayah
GEOJSON_PATH = EXTERNAL_DIR / "jakarta_kota.geojson"
INTERIM_DIR = ROOT / "data" / "interim"
CLEAN_DIR = ROOT / "data" / "clean"
WAREHOUSE_DIR = ROOT / "data" / "warehouse"
DASHBOARD_DIR = ROOT / "data" / "dashboard"
DOCS_DIR = ROOT / "docs"
SQL_DIR = ROOT / "sql"
SQLITE_PATH = WAREHOUSE_DIR / "ispu_dw.sqlite"

# ------------------------------------------------------------- periode fokus
# PM2.5 baru terukur konsisten sejak 2021 (PermenLHK P.14/2020)
PERIODE_MULAI = "2021-01-01"
PERIODE_SELESAI = "2025-02-28"

# ---------------------------------------------------------------- kolom data
POLUTAN = ["pm25", "pm10", "so2", "co", "o3", "no2"]
KOLOM_NUMERIK = POLUTAN + ["max"]
KOLOM_WAJIB = ["tanggal"] + KOLOM_NUMERIK + ["critical", "categori"]

# ------------------------------------------------- pemetaan sheet -> stasiun
# kode_wilayah_bps: kode kabupaten/kota BPS, dipakai sebagai kunci ke GeoJSON.
# Verifikasi ulang terhadap properti GeoJSON yang dipakai Developer.
STASIUN = [
    # sheet sumber,          kode,  nama stasiun,      kota administrasi,  kode BPS
    ("DKI1 Bunderan HI",     "DKI1", "Bundaran HI",    "Jakarta Pusat",   "3173"),
    ("DKI2 Kelapa Gading",   "DKI2", "Kelapa Gading",  "Jakarta Utara",   "3175"),
    ("DKI3 Jagakarsa",       "DKI3", "Jagakarsa",      "Jakarta Selatan", "3171"),
    ("DKI4 Lubang Buaya",    "DKI4", "Lubang Buaya",   "Jakarta Timur",   "3172"),
    ("DKI5 Kebon Jeruk",     "DKI5", "Kebon Jeruk",    "Jakarta Barat",   "3174"),
    ("Tanpa Stasiun",        "UNK",  "Tidak Diketahui", "Tidak Diketahui", None),
]

# ----------------------------------------------- kategori ISPU (P.14/2020)
# (nama, batas_bawah, batas_atas, urutan, warna standar, masuk KPI 1?)
KATEGORI = [
    ("BAIK",               0,   50,  1, "Hijau",  0),
    ("SEDANG",             51,  100, 2, "Biru",   0),
    ("TIDAK SEHAT",        101, 200, 3, "Kuning", 1),
    ("SANGAT TIDAK SEHAT", 201, 300, 4, "Merah",  1),
    ("BERBAHAYA",          301, None, 5, "Hitam", 0),  # tidak masuk KPI 1 sesuai rumus Tugas 1 (0 hari di periode fokus)
    ("TIDAK ADA DATA",     None, None, 9, "Abu-abu", 0),
]

POLUTAN_DIM = [
    # kode,  nama,                      kelompok
    ("PM25", "Partikulat halus PM2.5",  "Partikulat"),
    ("PM10", "Partikulat PM10",         "Partikulat"),
    ("SO2",  "Sulfur dioksida",         "Gas"),
    ("CO",   "Karbon monoksida",        "Gas"),
    ("O3",   "Ozon permukaan",          "Gas"),
    ("NO2",  "Nitrogen dioksida",       "Gas"),
    ("N/A",  "Tidak ada data",          "Tidak ada"),
]

BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
            "Agustus", "September", "Oktober", "November", "Desember"]
HARI_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
BULAN_MUSIM_HUJAN = {10, 11, 12, 1, 2, 3}   # Okt-Mar, sisanya Musim Kemarau

# ---------------------------------------- KPI, baseline & target (Tugas 1)
KPI = [
    # kode, nama, jenis, satuan, arah ("turun"/"naik"), baseline Tugas 1, target
    ("KPI1", "Persentase Hari Tidak Sehat & Sangat Tidak Sehat", "Hasil", "%", "turun", 34.98, 25.00),
    ("KPI2", "Persentase Hari Kualitas Udara Baik",              "Hasil", "%", "naik",  2.37,  7.40),
    ("KPI3", "Rata-rata Skor max ISPU Harian",                    "Hasil", "Poin ISPU", "turun", 91.75, 82.00),
    ("KPI4", "Rata-rata Indeks pm25 Harian",                      "Pendorong", "Poin ISPU", "turun", 89.74, 80.00),
    ("KPI5", "Persentase Dominasi pm25 sebagai Polutan Kritis",   "Pendorong", "%", "turun", 89.66, 81.50),
    ("KPI6", "Pangsa Hari Puncak Stasiun Hotspot (DKI4 Lubang Buaya)", "Pendorong", "%", "turun", 56.52, 31.00),
]
