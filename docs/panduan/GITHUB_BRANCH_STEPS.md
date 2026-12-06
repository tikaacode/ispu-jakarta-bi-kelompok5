# Menambahkan Dashboard ke Branch Yuspa

Nama branch yang disiapkan: `feature/yuspa-dashboard`

## Catatan akses

Pembuatan branch otomatis melalui koneksi GitHub pada sesi ini ditolak oleh GitHub dengan respons HTTP 403 (`Resource not accessible by integration`). Tidak ada commit yang dibuat ke `main`. Karena itu, branch perlu dibuat oleh anggota yang memiliki akses tulis ke repository.

## Langkah singkat

1. Buka repository: https://github.com/tikaacode/ispu-jakarta-bi-kelompok5
2. Pada dropdown branch, pilih **View all branches** lalu **New branch**.
3. Isi nama `feature/yuspa-dashboard` dan pilih `main` sebagai sumber.
4. Clone/pull repository ke komputer, lalu checkout branch tersebut:
   ```bash
   git fetch origin
   git checkout -b feature/yuspa-dashboard origin/feature/yuspa-dashboard
   ```
5. Ekstrak isi ZIP payload dashboard ke root repository. File baru akan menambah `index.html`, folder `css/`, `js/`, dan dokumentasi di `docs/`; jangan menghapus folder `data/` yang sudah ada.
6. Periksa perubahan, lalu jalankan dashboard melalui Live Server dari root repository.
7. Commit dan push:
   ```bash
   git add index.html css/ js/ README_DASHBOARD_YUSPA.md docs/wireframes/ docs/panduan/GITHUB_BRANCH_STEPS.md docs/business-dan-insight/insight-awal-dan-storytelling.md docs/validasi-dan-testing/validasi-dan-testing.md
   git commit -m "feat: build Yuspa ISPU dashboard"
   git push origin feature/yuspa-dashboard
   ```
8. Buat Pull Request dari `feature/yuspa-dashboard` ke `main` agar Tika/Nova/Calvin dapat meninjau sebelum digabungkan.

Jangan mengaktifkan GitHub Pages dari branch fitur sebelum review/merge. Setelah PR digabung, aktifkan Pages dari **Settings → Pages → Deploy from a branch → main → /(root)**.
