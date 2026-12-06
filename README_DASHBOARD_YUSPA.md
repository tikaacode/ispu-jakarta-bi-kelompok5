# Dashboard ISPU Jakarta — Implementasi Yuspa

Dashboard web Business Intelligence untuk analisis ISPU DKI Jakarta, dibuat dengan D3.js v7 dan data siap-visualisasi dari pipeline ETL kelompok.

## Jalankan secara lokal

1. Pastikan folder ini ditempatkan di root repository `ispu-jakarta-bi-kelompok5`, sehingga folder `data/dashboard/` tetap berada di lokasi yang sama.
2. Buka root repository di Visual Studio Code.
3. Jalankan `index.html` menggunakan Live Server, atau jalankan server lokal dari root repository:
   ```bash
   python -m http.server 8000
   ```
4. Buka `http://localhost:8000`.
5. Pastikan internet aktif karena D3.js v7 dan font DM Sans/Manrope dimuat melalui CDN.

Jangan membuka file dengan klik ganda (`file://`) karena browser dapat memblokir pembacaan CSV/JSON melalui `fetch`.

## Halaman dashboard

- **Ringkasan:** enam KPI, tren bulanan Max ISPU, komposisi kategori, dan ringkasan insight. Grafik tren memakai `agg_bulanan.csv` pada kondisi tanpa filter; ketika filter aktif, tren dihitung kembali dari data harian agar hasilnya mengikuti filter.
- **Analisis:** perbandingan weekday/weekend, musim, stasiun, polutan kritis, dan alur stasiun → polutan → kategori. Diagram alur memakai `sankey_stasiun_polutan_kategori.json` pada kondisi awal dan dihitung ulang dari data harian ketika filter berubah.
- **Detail & kualitas data:** kelengkapan parameter, catatan kualitas data, serta tabel pengamatan harian dengan pencarian dan pagination.

## Interaksi

- Filter global: tahun, stasiun, musim, dan jenis hari.
- Klik titik pada tren bulanan untuk membuka halaman detail dengan pilihan bulan.
- Klik batang stasiun atau polutan untuk menerapkan cross-filter.
- Klik nama node pada diagram alur untuk menerapkan pilihan silang.
- Tooltip pada elemen grafik.
- Reset filter global dan pilihan silang.
- Toggle **Mode gelap / Mode terang** (`theme.js` + CSS `light-dark()`) yang mengikuti preferensi sistem secara default dan menyimpan pilihan manual di `localStorage`.

## Struktur kode dashboard

- `index.html` — kerangka halaman, filter global, dan 3 view utama.
- `css/` — terpecah per fitur: `base.css`, `filter.css`, `components.css`, `overview.css`, `analysis.css`, `diagnostic.css`, dan `responsive.css`.
- `js/` — terpecah per fitur: `theme.js`, `core.js`, `filter.js`, `overview.js`, `analysis.js`, `diagnostic.js`, dan `app.js`.

## Aturan perhitungan

Semua KPI dihitung di sisi browser dari `data/dashboard/ispu_harian.csv` dan hanya memakai baris dengan `is_valid_kpi === 1`. Label kategori KPI memakai kolom `kategori` (label sumber), mengikuti basis yang ditetapkan pada data dictionary dan uji akurasi kelompok. Nilai kosong parameter tidak diubah menjadi nol.

Target yang ditampilkan pada kartu adalah target pada KPI ringkasan repository. Dashboard bersifat pemantauan historis, bukan sistem peringatan real-time dan bukan alat untuk menyimpulkan sebab-akibat pencemaran.

## File tambahan

- `docs/wireframes/wireframe-dashboard.md` — rancangan struktur tiga halaman dan interaksi.
- `docs/wireframes/wireframe-dashboard.svg`, `docs/wireframes/wireframe-analysis.svg`, `docs/wireframes/wireframe-diagnostic.svg` — wireframe visual tiap halaman.
- `docs/panduan/GITHUB_BRANCH_STEPS.md` — langkah membuat branch fitur dan mengunggah perubahan.
- `docs/business-dan-insight/insight-awal-dan-storytelling.md` — angka ringkasan, insight awal, dan batasan interpretasi untuk narasi presentasi.
- `docs/validasi-dan-testing/validasi-dan-testing.md` — rekonsiliasi KPI dan checklist pengujian manual.
- `docs/validasi-dan-testing/laporan-uji-kegunaan-dan-kompatibilitas.md` — laporan uji kegunaan (3–5 pengguna), uji performa, dan uji lintas peramban.

## Deployment GitHub Pages

Setelah branch fitur ditinjau dan digabungkan ke branch utama:

1. Buka **Settings → Pages** pada repository.
2. Pilih **Deploy from a branch**.
3. Pilih branch `main` dan folder `/(root)`.
4. Simpan. Karena halaman utama berada di `index.html` pada root, GitHub Pages dapat menyajikannya dari root repository.
5. Setelah workflow Pages selesai, periksa URL yang diberikan GitHub pada bagian Pages.

Aktivasi Pages belum dilakukan oleh file ini; pengaturan repository memerlukan hak akses admin.
