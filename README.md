# ispu-jakarta-bi-kelompok5
Dashboard Business Intelligence interaktif berbasis D3.js untuk analisis Indeks Standar Pencemar Udara (ISPU) DKI Jakarta (2021–2025).

## Identitas Kelompok 5
| Anggota | Peran Utama | Nama | NIM |
| --- | --- | --- | --- |
| Anggota 1 | Business Analyst & Ketua Proyek | Tika Mila Wahyuni | 10241070 |
| Anggota 2 | Data Engineer & Data Modeler | Nova Reskianti | 10241058 |
| Anggota 3 | Dashboard Developer | Muhammad Yuspa Ardiansyah | 10241052 |
| Anggota 4 | UX Designer & Penguji Kegunaan | Calvin Hidayat Winatajaya | 10241016 |

## Sumber Data & Lisensi
- **Kaggle:** [Air Quality Index in Jakarta (senadu34)](https://www.kaggle.com/datasets/senadu34/air-quality-index-in-jakarta-2010-2021)
- **Sumber Primer:** Portal Satu Data Provinsi DKI Jakarta / Dinas Lingkungan Hidup (DLH) DKI Jakarta
- **Lisensi:** Database Contents License (DbCL) v1.0

## Struktur Proyek
```
ispu-jakarta-bi-kelompok5/
├── css/                                     # Stylesheet modular per fitur & tema (light/dark)
│   ├── base.css
│   ├── filter.css
│   ├── components.css
│   ├── overview.css
│   ├── analysis.css
│   ├── diagnostic.css
│   └── responsive.css
├── js/                                      # Modul JavaScript D3.js per fitur & tema
│   ├── theme.js
│   ├── core.js
│   ├── filter.js
│   ├── overview.js
│   ├── analysis.js
│   ├── diagnostic.js
│   └── app.js
├── index.html                               # Halaman utama dashboard BI
├── data/
│   ├── raw/
│   │   └── ispu_dki_per_stasiun.xlsx        # Data mentah 6 sheet (2010–2025, 5.538 baris)
│   ├── interim/                             # Hasil union sementara (diabaikan Git, dibuat oleh ETL)
│   │   └── ispu_union_seluruh_periode.csv
│   ├── clean/                               # Tabel star schema (CSV bersih)
│   │   ├── fact_ispu_harian.csv
│   │   ├── dim_waktu.csv
│   │   ├── dim_stasiun.csv
│   │   ├── dim_polutan.csv
│   │   └── dim_kategori.csv
│   ├── warehouse/                           # Database SQLite lokal (diabaikan Git, dibuat oleh ETL)
│   │   └── ispu_dw.sqlite
│   └── dashboard/                           # Dataset ringan siap baca D3.js (< 260 KB total)
│       ├── ispu_harian.csv
│       ├── agg_bulanan.csv
│       ├── kpi_ringkasan.json
│       ├── sankey_stasiun_polutan_kategori.json
│       └── data_quality.json
├── docs/
│   ├── business-dan-insight/
│   │   ├── Business_Understanding_dan_KPI.pdf   # Luaran Fase 1–2 (Tugas 1)
│   │   └── insight-awal-dan-storytelling.md     # Ringkasan insight & batasan interpretasi
│   ├── data-dan-etl/
│   │   ├── 01_laporan_kualitas_data.md          # Luaran Fase 3: Profiling & kualitas data
│   │   ├── 02_data_dictionary.md                # Luaran Fase 3: Kamus data lengkap
│   │   ├── 03_peta_integrasi_dan_etl.md         # Luaran Fase 3: Peta integrasi & alur ETL
│   │   ├── 04_model_data_star_schema.md         # Luaran Fase 4: Diagram & desain star schema
│   │   └── etl_run_log.txt                      # Log eksekusi ETL terakhir
│   ├── validasi-dan-testing/
│   │   ├── 05_hasil_uji_akurasi_kpi.md          # Luaran Uji Akurasi: 30/30 LULUS
│   │   ├── lembar_uji_akurasi_dashboard.csv     # Lembar 10 skenario filter untuk verifikasi D3.js (Fase 6)
│   │   ├── validasi-dan-testing.md              # Rekonsiliasi KPI & checklist pengujian manual
│   │   └── laporan-uji-kegunaan-dan-kompatibilitas.md  # Uji kegunaan (3–5 pengguna), performa & lintas peramban
│   ├── wireframes/
│   │   ├── wireframe-dashboard.md               # Rancangan struktur tiga halaman & interaksi
│   │   └── wireframe-*.{png,svg}                # Wireframe visual tiap halaman
│   └── panduan/
│       └── GITHUB_BRANCH_STEPS.md               # Langkah membuat branch fitur & upload perubahan
├── etl/
│   ├── config.py                            # Aturan bisnis, pemetaan stasiun, target KPI
│   ├── etl_pipeline.py                      # Pipeline ETL (Extract, Profile, Transform, Model, Load, Export)
│   └── uji_akurasi_kpi.py                   # Verifikasi akurasi KPI 4 jalur & skenario uji Fase 6
├── sql/
│   ├── schema_star.sql                      # DDL Star Schema SQLite
│   └── kpi_queries.sql                      # Query KPI & breakdown untuk verifikasi
├── .gitignore
├── LICENSE
└── README.md
```

## Cara Menjalankan ETL & Uji Akurasi
```bash
pip install pandas openpyxl
python etl/etl_pipeline.py
python etl/uji_akurasi_kpi.py
```

## Panduan Dataset untuk Tim Dashboard (Fase 5–7)
Untuk **Anggota 3 (Developer)** dan **Anggota 4 (UX Designer)**, seluruh data untuk D3.js tersedia di `data/dashboard/`:
- `kpi_ringkasan.json` → KPI cards & ringkasan per tahun/musim/jenis hari/stasiun (*Executive Overview*).
- `agg_bulanan.csv` → Grafik tren bulanan 50 bulan (*Executive Overview* / *Analytical View*).
- `sankey_stasiun_polutan_kategori.json` → Diagram Sankey alur `Stasiun → Polutan Kritis → Kategori` (*Analytical View*).
- `ispu_harian.csv` → Filter global, *cross-filtering*, *brush*, dan tab *Detail/Diagnostic* (**wajib filter `is_valid_kpi == 1`** saat menghitung KPI).
- `data_quality.json` → Panel transparansi kualitas data & integrasi.

Detail lengkap definisi kolom ada di `docs/data-dan-etl/02_data_dictionary.md`, dan acuan pengecekan angka filter ada di `docs/validasi-dan-testing/lembar_uji_akurasi_dashboard.csv`.
