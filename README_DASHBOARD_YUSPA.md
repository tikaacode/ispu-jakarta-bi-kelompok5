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
- **Analisis:** perbandingan hari kerja/akhir pekan, musim, stasiun, polutan kritis, dan diagram Sankey tiga tahap `Stasiun → Polutan Kritis → Kategori Udara`. Diagram menghitung baris valid pada filter aktif, mengurutkan simpul menurut jumlah catatan, dan menampilkan hanya kategori yang ada. Lebar alur menunjukkan jumlah catatan hari. Perbandingan ISPU memakai rata-rata Max ISPU harian; grafik polutan kritis menghitung jumlah hari, bukan emisi atau konsentrasi. Musim mengikuti klasifikasi bulan pada ETL (hujan: Oktober–Maret; kemarau: April–September), bukan pengukuran curah hujan. Setiap baris stasiun hanya mencakup catatan saat stasiun tersebut menjadi lokasi puncak ISPU regional.
- **Detail & kualitas data:** kelengkapan parameter, catatan kualitas data, serta tabel pengamatan harian dengan pencarian dan pagination. Nilai parameter yang ditampilkan adalah indeks ISPU, bukan konsentrasi dalam µg/m³.

## Interaksi

- Filter global: tahun, stasiun, musim, dan jenis hari.
- Klik titik pada tren bulanan untuk membuka halaman detail dengan pilihan bulan.
- Klik batang stasiun atau polutan untuk menerapkan cross-filter.
- Klik simpul Sankey atau alur untuk menyorot relasi; **Hapus sorotan** hanya menghapus sorotan, bukan filter aktif. Tooltip menjelaskan stasiun, arti polutan, kategori, jumlah hari, serta proporsi dibanding jumlah catatan valid yang memiliki polutan kritis pada filter aktif.
- Diagram Sankey mengikuti filter tahun, stasiun, musim, jenis hari, serta pilihan kategori atau polutan dari grafik lain. Lebar alur mewakili jumlah catatan harian, bukan hubungan sebab-akibat.
- Tooltip pada elemen grafik.
- Reset filter global dan pilihan silang.
- Tampilan dimulai pada **Mode terang**; toggle **Mode gelap / Mode terang** (`theme.js` + CSS `light-dark()`) menyimpan pilihan terakhir di `localStorage`.

Nama parameter polutan dilengkapi keterangan: PM2.5 (partikel halus berdiameter ≤2,5 µm), PM10 (partikel berdiameter ≤10 µm), SO2 (sulfur dioksida), CO (karbon monoksida), O3 (ozon permukaan), dan NO2 (nitrogen dioksida). Istilah **polutan kritis** berarti parameter dengan indeks ISPU tertinggi pada catatan pengukuran harian; ini bukan bukti penyebab tunggal pencemaran.

## Struktur kode dashboard

- `index.html` — kerangka halaman, filter global, dan 3 view utama.
- `css/` — terpecah per fitur: `base.css`, `filter.css`, `components.css`, `overview.css`, `analysis.css`, `diagnostic.css`, dan `responsive.css`.
- `js/` — terpecah per fitur: `theme.js`, `core.js`, `filter.js`, `overview.js`, `analysis.js`, `diagnostic.js`, dan `app.js`.

## Aturan perhitungan

Semua KPI dihitung di sisi browser dari `data/dashboard/ispu_harian.csv` dan hanya memakai baris dengan `is_valid_kpi === 1`. Label kategori KPI memakai kolom `kategori` (label sumber), mengikuti basis yang ditetapkan pada data dictionary dan uji akurasi kelompok. Nilai kosong parameter tidak diubah menjadi nol.

Target yang ditampilkan pada kartu adalah target pada KPI ringkasan repository. Dashboard bersifat pemantauan historis, bukan sistem peringatan real-time dan bukan alat untuk menyimpulkan sebab-akibat pencemaran.

Kartu KPI menjelaskan target sebagai batas maksimal atau minimal, status pencapaian, dan selisih dalam poin atau poin persentase. KPI pangsa hari puncak DKI4 tetap memakai rumus dan baris terpilih yang sama. Saat filter stasiun tertentu aktif, nilainya tidak ditampilkan dan status menjadi **Tidak dapat dinilai**, karena penyaringan ke satu stasiun akan membuat hasil 100% atau 0% dan tidak lagi mewakili pangsa regional. Pilih **Semua stasiun** untuk membaca KPI tersebut.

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
