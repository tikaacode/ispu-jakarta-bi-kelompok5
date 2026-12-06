# Insight Awal dan Arah Storytelling Dashboard

Dokumen ini merangkum angka dari `data/dashboard/kpi_ringkasan.json` dan `data/dashboard/data_quality.json` untuk membantu penyusunan narasi presentasi. Periode ringkasan KPI adalah 1 Januari 2021–28 Februari 2025 dengan 1.518 hari valid KPI dari 1.520 hari kalender.

## 1. Ringkasan kondisi

- Persentase hari berkategori **Tidak Sehat dan Sangat Tidak Sehat** adalah **34,98%**, sedangkan target ringkasan KPI adalah maksimal 25,00%.
- Persentase hari berkategori **Baik** adalah **2,37%**, sedangkan targetnya minimal 7,40%.
- Rata-rata skor Max ISPU harian mencapai **91,75 poin**, lebih tinggi daripada target maksimal 82 poin.
- Rata-rata indeks PM2.5 adalah **89,74 poin** dan PM2.5 tercatat sebagai polutan kritis pada **89,66%** hari valid.
- Stasiun DKI4 (Lubang Buaya) menjadi stasiun yang tercatat sebagai puncak regional pada **56,52%** hari valid.

## 2. Pola waktu yang terlihat

- Rata-rata Max ISPU pada kelompok **Musim Kemarau** tercatat **102,28 poin**, sedangkan pada **Musim Hujan** sebesar **82,00 poin**.
- Persentase hari Tidak Sehat dan Sangat Tidak Sehat pada Musim Kemarau adalah **52,05%**, dibanding **19,16%** pada Musim Hujan.
- Rata-rata Max ISPU pada **Weekday** adalah **91,65 poin**, sedangkan **Weekend** sebesar **92,01 poin**. Selisihnya kecil, yaitu 0,36 poin; hasil ini belum menunjukkan perbedaan yang besar antara kedua kelompok hari.
- Rata-rata Max ISPU tahun 2023 sebesar **95,99 poin** dan tahun 2024 sebesar **87,42 poin**. Tahun 2025 hanya mencakup Januari–Februari pada dataset ini, sehingga tidak dibandingkan sebagai satu tahun penuh.

## 3. Rekomendasi pembacaan dashboard

1. Gunakan tren bulanan dan filter musim untuk mengidentifikasi bulan yang perlu diperiksa lebih lanjut, terutama pada periode kemarau.
2. Perhatikan PM2.5 karena parameter ini paling sering tercatat sebagai komponen kritis dalam ringkasan data.
3. Gunakan informasi DKI4 sebagai sinyal prioritas pemeriksaan stasiun, dengan mengingat bahwa tabel fakta harian merepresentasikan stasiun dengan skor puncak regional pada setiap tanggal, bukan seluruh pengukuran semua stasiun.
4. Sertakan panel kualitas data saat menyampaikan hasil agar pengguna mengetahui baris yang dikecualikan, nilai polutan yang kosong, dan anomali kategori sumber.
5. Gunakan hasil historis sebagai bahan evaluasi dan penentuan prioritas pemantauan. Jangan menyebut grafik sebagai bukti bahwa akhir pekan, musim, kendaraan, atau aktivitas tertentu menyebabkan perubahan polusi.

## 4. Batasan interpretasi

- Data yang dipakai bersifat historis, bukan data real-time.
- Satu baris `fact_ispu_harian` mewakili stasiun yang mencatat nilai Max ISPU puncak regional pada satu tanggal. Karena itu, visual stasiun menunjukkan seberapa sering stasiun terpilih sebagai puncak regional dan nilai pada hari-hari tersebut, bukan rata-rata seluruh pembacaan sensor setiap stasiun.
- Perbandingan musim memakai klasifikasi kalender dari pipeline ETL (Musim Hujan Oktober–Maret dan Musim Kemarau April–September), bukan hasil pengukuran curah hujan aktual.
- Dataset ini tidak memuat volume kendaraan, jumlah wisatawan, atau data cuaca. Dashboard tidak dapat menetapkan hubungan sebab-akibat dengan faktor-faktor tersebut.
- KPI memakai label kategori asli sumber untuk menjaga konsistensi dengan baseline Tugas 1. Terdapat 20 baris anomali kategori yang telah dicatat oleh tim Data Engineer; panel kualitas data perlu tetap ditampilkan.
