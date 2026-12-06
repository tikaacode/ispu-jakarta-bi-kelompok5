"""Uji akurasi angka KPI (tanggung jawab Anggota 2).

Membandingkan angka KPI dari 4 jalur yang dihitung secara TERPISAH:
    A. Data mentah Excel   -> dihitung ulang dengan logika minimal (tanpa memakai kode ETL)
    B. Star schema SQLite  -> query SQL di sql/kpi_queries.sql
    C. File dashboard D3   -> data/dashboard/ispu_harian.csv (cara D3 menghitung) & kpi_ringkasan.json
    D. Dokumen Tugas 1     -> baseline yang tertulis di Kamus KPI / C3

Selain itu dibuat lembar skenario uji untuk Fase 6: nilai KPI yang SEHARUSNYA
muncul di dashboard D3 untuk kombinasi filter tertentu.

Jalankan setelah ETL:
    python etl/uji_akurasi_kpi.py
"""
from __future__ import annotations

import json
import re
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config as C  # noqa: E402  (hanya dipakai untuk lokasi file & baseline dokumen)

KPI_KODE = ["KPI1", "KPI2", "KPI3", "KPI4", "KPI5", "KPI6"]
TOL_EKSAK = 1e-9      # A vs B vs C (harus identik)
TOL_DOKUMEN = 0.005   # vs angka 2 desimal di dokumen Tugas 1
hasil: list[dict] = []


def catat(uji: str, harapan, aktual, lulus: bool, ket: str = "") -> None:
    hasil.append({"uji": uji, "harapan": harapan, "aktual": aktual,
                  "status": "LULUS" if lulus else "GAGAL", "keterangan": ket})


# ------------------------------------------------------------- A. data mentah
def baca_mentah() -> pd.DataFrame:
    """Logika independen: baca 5 sheet stasiun saja, filter periode, buang TIDAK ADA DATA."""
    frames = []
    for sheet, df in pd.read_excel(C.RAW_XLSX, sheet_name=None).items():
        if not sheet.startswith("DKI"):
            continue
        df = df.copy()
        df["stasiun"] = sheet.split()[0]
        frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    df["tanggal"] = pd.to_datetime(df["tanggal"])
    df = df[(df["tanggal"] >= "2021-01-01") & (df["tanggal"] <= "2025-02-28")]
    df = df[df["categori"].str.upper().str.strip() != "TIDAK ADA DATA"].copy()
    df["musim"] = df["tanggal"].dt.month.map(lambda m: "Musim Hujan" if m in (10, 11, 12, 1, 2, 3) else "Musim Kemarau")
    df["jenis_hari"] = df["tanggal"].dt.dayofweek.map(lambda d: "Weekend" if d >= 5 else "Weekday")
    df["tahun"] = df["tanggal"].dt.year
    return df


def kpi_mentah(df: pd.DataFrame) -> dict:
    n = len(df)
    kat = df["categori"].str.upper().str.strip()
    crit = df["critical"].dropna().str.upper().str.strip()
    return {
        "n_hari": n,
        "KPI1": 100 * kat.isin(["TIDAK SEHAT", "SANGAT TIDAK SEHAT"]).sum() / n,
        "KPI2": 100 * (kat == "BAIK").sum() / n,
        "KPI3": df["max"].mean(),
        "KPI4": df["pm25"].mean(),
        "KPI5": 100 * (crit == "PM25").sum() / len(crit),
        "KPI6": 100 * (df["stasiun"] == "DKI4").sum() / n,
    }


# ---------------------------------------------------------- B. star schema SQL
def baca_query() -> dict[str, str]:
    teks = (C.SQL_DIR / "kpi_queries.sql").read_text(encoding="utf-8")
    bagian = re.split(r"^-- name:\s*(\S+)\s*$", teks, flags=re.M)
    return {bagian[i]: bagian[i + 1].strip() for i in range(1, len(bagian), 2)}


def kpi_sql(con, q) -> dict:
    out = {}
    for kode, nama in zip(KPI_KODE, ["KPI1_PCT_TIDAK_SEHAT", "KPI2_PCT_BAIK", "KPI3_AVG_MAX",
                                     "KPI4_AVG_PM25", "KPI5_PCT_PM25_KRITIS", "KPI6_PCT_DKI4"]):
        out[kode] = con.execute(q[nama]).fetchone()[0]
    out["n_hari"] = con.execute("SELECT COUNT(*) FROM fact_ispu_harian WHERE is_valid_kpi = 1").fetchone()[0]
    return out


# ------------------------------------------------------------- C. file dashboard
def kpi_dashboard(df: pd.DataFrame) -> dict:
    """Meniru cara D3 menghitung dari ispu_harian.csv: filter is_valid_kpi == 1."""
    d = df[df["is_valid_kpi"] == 1]
    n = len(d)
    crit = d.loc[d["critical"] != "N/A", "critical"]
    return {
        "n_hari": n,
        "KPI1": 100 * d["kategori"].isin(["TIDAK SEHAT", "SANGAT TIDAK SEHAT"]).sum() / n,
        "KPI2": 100 * (d["kategori"] == "BAIK").sum() / n,
        "KPI3": d["max"].mean(),
        "KPI4": d["pm25"].mean(),
        "KPI5": 100 * (crit == "PM25").sum() / len(crit),
        "KPI6": 100 * (d["kode_stasiun"] == "DKI4").sum() / n,
    }


def fmt(v) -> str:
    return f"{v:,.4f}" if isinstance(v, float) else str(v)


def md_table(df: pd.DataFrame) -> str:
    cols = list(df.columns)
    rows = ["| " + " | ".join(cols) + " |", "| " + " | ".join("---" for _ in cols) + " |"]
    for _, r in df.iterrows():
        rows.append("| " + " | ".join(fmt(v) if not isinstance(v, float) or pd.notna(v) else "" for v in r) + " |")
    return "\n".join(rows)


def main() -> int:
    mentah = baca_mentah()
    con = sqlite3.connect(C.SQLITE_PATH)
    q = baca_query()
    dash = pd.read_csv(C.DASHBOARD_DIR / "ispu_harian.csv")
    ringkasan = json.loads((C.DASHBOARD_DIR / "kpi_ringkasan.json").read_text(encoding="utf-8"))

    A, B, Cd = kpi_mentah(mentah), kpi_sql(con, q), kpi_dashboard(dash)
    J = {k["kode"]: k["nilai"] for k in ringkasan["kpi"]}
    D = {k[0]: k[5] for k in C.KPI}

    # 1. integritas baris & ukuran
    catat("Jumlah hari valid: mentah = SQL = CSV dashboard", A["n_hari"], f"{B['n_hari']} / {Cd['n_hari']}",
          A["n_hari"] == B["n_hari"] == Cd["n_hari"] == 1518)
    n_fakta = con.execute("SELECT COUNT(*) FROM fact_ispu_harian").fetchone()[0]
    n_waktu = con.execute("SELECT COUNT(*) FROM dim_waktu").fetchone()[0]
    catat("Fakta lengkap 1 baris per hari kalender", n_waktu, n_fakta, n_fakta == n_waktu == len(dash))
    for col_raw, col_dw in [("pm25", "pm25"), ("max", "max_ispu")]:
        s_raw = float(mentah[col_raw].sum())
        s_dw = con.execute(f"SELECT SUM({col_dw}) FROM fact_ispu_harian WHERE is_valid_kpi = 1").fetchone()[0]
        catat(f"Total {col_raw} (valid) mentah = star schema", s_raw, s_dw, abs(s_raw - s_dw) < 1e-6)
    orphan = con.execute("""
        SELECT COUNT(*) FROM fact_ispu_harian f
        LEFT JOIN dim_waktu w ON w.tanggal_key = f.tanggal_key
        LEFT JOIN dim_stasiun s ON s.stasiun_key = f.stasiun_key
        LEFT JOIN dim_polutan p ON p.polutan_key = f.polutan_kritis_key
        LEFT JOIN dim_kategori k ON k.kategori_key = f.kategori_key
        WHERE w.tanggal_key IS NULL OR s.stasiun_key IS NULL OR p.polutan_key IS NULL OR k.kategori_key IS NULL
    """).fetchone()[0]
    catat("Tidak ada baris fakta yatim (orphan) terhadap dimensi", 0, orphan, orphan == 0)

    # 2. KPI total dari 4 jalur
    tabel_kpi = []
    for k in KPI_KODE:
        ok_ab = abs(A[k] - B[k]) < TOL_EKSAK
        ok_ac = abs(A[k] - Cd[k]) < TOL_EKSAK
        ok_aj = abs(round(A[k], 2) - J[k]) < 1e-9
        ok_ad = abs(A[k] - D[k]) < TOL_DOKUMEN
        catat(f"{k} mentah = SQL star schema", A[k], B[k], ok_ab)
        catat(f"{k} mentah = CSV dashboard", A[k], Cd[k], ok_ac)
        catat(f"{k} mentah = kpi_ringkasan.json", round(A[k], 2), J[k], ok_aj)
        catat(f"{k} mentah = dokumen Tugas 1", D[k], round(A[k], 2), ok_ad, "toleransi pembulatan 2 desimal")
        tabel_kpi.append({"KPI": k, "A_mentah": A[k], "B_sql": B[k], "C_csv_d3": Cd[k],
                          "C_json": J[k], "D_tugas1": D[k],
                          "status": "LULUS" if all([ok_ab, ok_ac, ok_aj, ok_ad]) else "GAGAL"})

    # 3. breakdown (tahun, musim, jenis hari, stasiun): mentah vs SQL
    breakdown_gagal = 0
    breakdown_total = 0
    for dim, qname, col in [("tahun", "BREAKDOWN_TAHUN", "tahun"), ("musim", "BREAKDOWN_MUSIM", "musim"),
                            ("jenis_hari", "BREAKDOWN_JENIS_HARI", "jenis_hari"),
                            ("stasiun", "BREAKDOWN_STASIUN", "stasiun")]:
        sql_df = pd.read_sql_query(q[qname], con)
        for _, row in sql_df.iterrows():
            grup_val = str(int(row["grup"])) if col == "tahun" else str(row["grup"])
            sub = mentah[mentah[col].astype(str) == grup_val]
            a = kpi_mentah(sub)
            for i, k in enumerate(KPI_KODE, start=1):
                breakdown_total += 1
                if abs(a[k] - row[f"kpi{i}"]) >= TOL_EKSAK or a["n_hari"] != row["n_hari"]:
                    breakdown_gagal += 1
    catat("Breakdown KPI per tahun/musim/jenis hari/stasiun: mentah = SQL",
          f"{breakdown_total} angka", f"{breakdown_total - breakdown_gagal} cocok", breakdown_gagal == 0)

    # 4. lembar skenario uji dashboard (Fase 6)
    skenario = [
        ("S01", "Tanpa filter (semua data)", {}),
        ("S02", "Tahun = 2023", {"tahun": 2023}),
        ("S03", "Tahun = 2024", {"tahun": 2024}),
        ("S04", "Musim = Musim Kemarau", {"musim": "Musim Kemarau"}),
        ("S05", "Musim = Musim Hujan", {"musim": "Musim Hujan"}),
        ("S06", "Stasiun = DKI4", {"kode_stasiun": "DKI4"}),
        ("S07", "Stasiun = DKI1", {"kode_stasiun": "DKI1"}),
        ("S08", "Jenis hari = Weekend", {"jenis_hari": "Weekend"}),
        ("S09", "Tahun = 2024 & Musim Kemarau", {"tahun": 2024, "musim": "Musim Kemarau"}),
        ("S10", "Stasiun = DKI5 & Tahun = 2024", {"kode_stasiun": "DKI5", "tahun": 2024}),
    ]
    lembar = []
    for kode, nama, filt in skenario:
        d = dash.copy()
        for c, v in filt.items():
            d = d[d[c] == v]
        k = kpi_dashboard(d)
        lembar.append({"skenario": kode, "filter": nama, "n_hari": k["n_hari"],
                       **{kk: round(k[kk], 2) for kk in KPI_KODE},
                       "nilai_di_dashboard": "", "status": ""})
    con.close()

    hasil_df = pd.DataFrame(hasil)
    n_lulus = int((hasil_df["status"] == "LULUS").sum())
    lembar_df = pd.DataFrame(lembar)
    lembar_df.to_csv(C.DOCS_DIR / "lembar_uji_akurasi_dashboard.csv", index=False, encoding="utf-8")

    md = f"""# Hasil Uji Akurasi Angka KPI

> Dibuat otomatis oleh `etl/uji_akurasi_kpi.py` pada {datetime.now():%d-%m-%Y %H:%M}.
> Penanggung jawab: Anggota 2 (Data Engineer & Data Modeler). Hasil: **{n_lulus}/{len(hasil_df)} uji LULUS**.

## 1. Metode

Angka KPI dihitung dari empat jalur yang terpisah, lalu dibandingkan:

| Jalur | Sumber | Cara hitung |
| --- | --- | --- |
| A | `data/raw/ispu_dki_per_stasiun.xlsx` | pandas, logika independen (tidak memakai kode ETL) |
| B | `data/warehouse/ispu_dw.sqlite` | query SQL pada star schema (`sql/kpi_queries.sql`) |
| C | `data/dashboard/ispu_harian.csv` dan `kpi_ringkasan.json` | meniru perhitungan di D3.js (filter `is_valid_kpi = 1`) |
| D | Dokumen Tugas 1 (Kamus KPI, C3) | angka baseline 2 desimal |

Toleransi: A, B, dan C harus identik (selisih < 1e-9). Terhadap dokumen Tugas 1 toleransinya 0,005 (pembulatan 2 desimal).

## 2. Perbandingan KPI total (periode Jan 2021 – Feb 2025, n = {A['n_hari']:,} hari valid)

{md_table(pd.DataFrame(tabel_kpi))}

## 3. Daftar seluruh uji

{md_table(hasil_df)}

## 4. Lembar skenario uji dashboard (untuk Fase 6)

Nilai di bawah adalah angka yang **harus muncul** di dashboard D3.js saat filter diterapkan. Saat demo progres, Developer menerapkan filter yang sama, lalu Anggota 2 mengisi kolom `nilai_di_dashboard` dan `status` (file yang bisa diisi: `docs/validasi-dan-testing/lembar_uji_akurasi_dashboard.csv`).

{md_table(lembar_df)}
"""
    validasi_docs_dir = C.DOCS_DIR / "validasi-dan-testing"
    validasi_docs_dir.mkdir(parents=True, exist_ok=True)
    (validasi_docs_dir / "05_hasil_uji_akurasi_kpi.md").write_text(md, encoding="utf-8")
    print(f"Uji akurasi: {n_lulus}/{len(hasil_df)} LULUS -> docs/validasi-dan-testing/05_hasil_uji_akurasi_kpi.md")
    gagal = hasil_df[hasil_df["status"] == "GAGAL"]
    if len(gagal):
        print(gagal.to_string())
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
