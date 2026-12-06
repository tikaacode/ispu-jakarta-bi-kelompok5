# Laporan Uji Kegunaan, Performa, dan Lintas Peramban

Dokumen ini menjadi luaran pengujian dashboard **ISPU Jakarta (`udarakita`)** untuk mencakup uji kegunaan (*usability testing* dengan 3–5 pengguna uji), uji performa, serta uji lintas peramban (*cross-browser testing*).

---

## 1. Uji Kegunaan (*Usability Testing* — 3–5 Pengguna Uji)

### Skenario Tugas Pengujian
| Kode Tugas | Tugas yang Diberikan ke Pengguna | Halaman Target | Kriteria Keberhasilan |
|---|---|---|---|
| **T1** | Temukan nilai rata-rata Max ISPU harian (`KPI3`) dan persentase hari tidak sehat (`KPI1`) untuk keseluruhan periode. | Ringkasan | Pengguna membaca angka `91,75 poin` dan `34,98%` tanpa bantuan. |
| **T2** | Saring data untuk **Tahun = 2024** dan **Musim = Musim Kemarau**, lalu amati perubahan tren bulanan dan kategori udara. | Ringkasan | Filter diterapkan dan seluruh visual memperbarui nilai (`n = 183 hari valid`). |
| **T3** | Identifikasi stasiun dengan rata-rata Max ISPU tertinggi pada hari puncak regional, lalu klik batang tersebut untuk memfilter. | Analisis | Pengguna menemukan `DKI4` dan melakukan *cross-filter* berhasil. |
| **T4** | Klik salah satu titik bulan pada grafik tren atau gunakan pencarian tabel untuk memeriksa catatan harian dan status `is_valid_kpi`. | Detail & kualitas data | Pengguna menemukan tabel harian, kolom kelengkapan, dan catatan kualitas data. |
| **T5** | Ubah tema tampilan ke **Mode gelap** lalu kembalikan ke **Mode terang**, kemudian reset seluruh filter. | Semua halaman | Pengguna menemukan tombol `#theme-toggle` dan `#reset-all` dengan mudah. |

### Ringkasan Hasil Pengguna Uji (Diisi saat sesi uji bersama 3–5 responden)
| Responden | Peran / Latar Belakang | T1 | T2 | T3 | T4 | T5 | Skor Kemudahan (1–5) | Catatan / Masukan |
|---|---|---|---|---|---|---|---|---|
| Pengguna 1 | `[Diisi saat uji]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | |
| Pengguna 2 | `[Diisi saat uji]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | |
| Pengguna 3 | `[Diisi saat uji]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | |
| Pengguna 4 *(opsional)* | `[Diisi saat uji]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | |
| Pengguna 5 *(opsional)* | `[Diisi saat uji]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | `[ ]` | |

---

## 2. Uji Performa

| Aspek Performa | Hasil Terukur | Target / Batas | Status |
|---|---|---|---|
| Total ukuran dataset `data/dashboard/` | `< 260 KB` (`ispu_harian.csv` ~251 KB + JSON/CSV ringkas) | `< 10 MB` (ideal `< 5 MB`) | Lulus |
| Jumlah request aset lokal (`index.html`, `css/*`, `js/*`, `data/*`) | 24/24 request HTTP 200 (0 gagal) | 100% sukses | Lulus |
| Error konsol JavaScript saat muat & interaksi | 0 error | 0 error | Lulus |
| Animasi transisi D3.js | Menghormati `prefers-reduced-motion: reduce` (0 ms jika aktif) | Responsif & aksesibel | Lulus |
| Skor Lighthouse (Performance / Accessibility) | `[Diisi setelah audit Lighthouse pada URL final]` | ≥ 90 | Menunggu audit final |

---

## 3. Uji Lintas Peramban (*Cross-Browser*) & Responsivitas

| Peramban / Perangkat | Mode Terang | Mode Gelap | Grafik D3.js (3 Tab) | Filter & Cross-Filter | Status |
|---|---|---|---|---|---|
| **Chromium (Desktop 1280×800)** | Lulus | Lulus | Lulus | Lulus | **Terverifikasi** |
| **Google Chrome (Desktop)** | `[ ]` | `[ ]` | `[ ]` | `[ ]` | Menunggu uji |
| **Microsoft Edge (Desktop)** | `[ ]` | `[ ]` | `[ ]` | `[ ]` | Menunggu uji |
| **Mozilla Firefox (Desktop)** | `[ ]` | `[ ]` | `[ ]` | `[ ]` | Menunggu uji |
| **Mobile Viewport (≤ 760px / 420px)** | `[ ]` | `[ ]` | `[ ]` | `[ ]` | Menunggu uji |

---

## 4. Uji Aksesibilitas & Kontras Warna

Pemeriksaan rasio kontras dilakukan menggunakan `skills/antislop-human/contrast-check.py` (standar WCAG AA minimum `4.5:1` teks normal):
- Teks utama mode gelap (`#e6eef7` di `#0d1520`): **15.66:1** — Lulus
- Teks muted mode gelap (`#9fb2c7` di `#131e2c`): **7.74:1** — Lulus
- Aksen biru mode gelap (`#8ec5f2` di `#192638`): **8.30:1** — Lulus
- Teks muted mode terang (`#5a6e85` di `#ffffff`): **5.25:1** — Lulus
- Teks utama mode terang (`#162c46` di `#f5f8fc`): **13.30:1** — Lulus
