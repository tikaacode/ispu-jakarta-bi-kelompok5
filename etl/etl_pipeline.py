"""Pipeline ETL ISPU DKI Jakarta -> star schema + dataset siap D3.js.

Jalankan dari root proyek:
    python etl/etl_pipeline.py

Tahapan:
    1. EXTRACT   : baca 6 sheet Excel (5 stasiun + "Tanpa Stasiun"), union vertikal.
    2. PROFILE   : profiling data mentah (seluruh periode & periode fokus).
    3. TRANSFORM : standardisasi tipe, validasi aturan kualitas, rekonsiliasi kategori,
                   feature engineering (musim, jenis_hari, atribut waktu), flag validitas.
    4. MODEL     : bentuk dimensi (waktu, stasiun, polutan, kategori) + tabel fakta,
                   cek match rate kunci & fan-out.
    5. LOAD      : simpan CSV bersih + SQLite (star schema).
    6. EXPORT    : dataset ringan untuk D3.js (CSV/JSON) + laporan kualitas data (Markdown).
"""
from __future__ import annotations

import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config as C  # noqa: E402

LOG: list[str] = []


def log(msg: str) -> None:
    print(msg)
    LOG.append(msg)


# =============================================================== 1. EXTRACT
def extract() -> pd.DataFrame:
    if not C.RAW_XLSX.exists():
        raise FileNotFoundError(f"File mentah tidak ditemukan: {C.RAW_XLSX}")
    sheets = pd.read_excel(C.RAW_XLSX, sheet_name=None, dtype=object)
    known = {s[0] for s in C.STASIUN}
    frames = []
    for name, df in sheets.items():
        missing = [c for c in C.KOLOM_WAJIB if c not in df.columns]
        if missing:
            raise ValueError(f"Sheet '{name}' tidak memiliki kolom wajib: {missing}")
        if name not in known:
            raise ValueError(f"Sheet '{name}' belum terdaftar di config.STASIUN")
        df = df[C.KOLOM_WAJIB].copy()
        df["sheet_sumber"] = name
        df["baris_excel"] = df.index + 2  # +1 header, +1 indeks mulai 0
        frames.append(df)
        log(f"[EXTRACT] {name:<20} {len(df):>5} baris")
    raw = pd.concat(frames, ignore_index=True)
    log(f"[EXTRACT] Total union 6 sheet: {len(raw)} baris")
    return raw


# =============================================================== helpers
def kategori_dari_ispu(nilai: float) -> str:
    """Rentang kategori ISPU PermenLHK P.14/2020."""
    if pd.isna(nilai):
        return "TIDAK ADA DATA"
    for nama, bawah, atas, *_ in C.KATEGORI:
        if bawah is None:
            continue
        if nilai >= bawah and (atas is None or nilai <= atas):
            return nama
    return "TIDAK ADA DATA"


def hitung_kpi(df: pd.DataFrame, kolom_kategori: str = "kategori") -> dict:
    """Menghitung 6 KPI Tugas 1 pada baris yang sudah difilter is_valid_kpi == 1."""
    n = len(df)
    if n == 0:
        return {"n_hari": 0, **{k[0]: None for k in C.KPI}}
    kat = df[kolom_kategori]
    crit = df["critical"]
    crit_valid = crit[crit != "N/A"]
    return {
        "n_hari": int(n),
        "KPI1": 100.0 * kat.isin(["TIDAK SEHAT", "SANGAT TIDAK SEHAT"]).sum() / n,
        "KPI2": 100.0 * (kat == "BAIK").sum() / n,
        "KPI3": float(df["max"].dropna().mean()) if df["max"].notna().any() else None,
        "KPI4": float(df["pm25"].dropna().mean()) if df["pm25"].notna().any() else None,
        "KPI5": 100.0 * (crit_valid == "PM25").sum() / len(crit_valid) if len(crit_valid) else None,
        "KPI6": 100.0 * (df["kode_stasiun"] == "DKI4").sum() / n,
    }


def md_table(df: pd.DataFrame, floatfmt: str = "{:,.2f}") -> str:
    def fmt(v):
        if isinstance(v, (float, np.floating)):
            return "" if pd.isna(v) else floatfmt.format(v)
        if isinstance(v, (int, np.integer)):
            return f"{v:,}"
        return "" if v is None else str(v)

    cols = [str(c) for c in df.columns]
    lines = ["| " + " | ".join(cols) + " |", "| " + " | ".join("---" for _ in cols) + " |"]
    for _, row in df.iterrows():
        lines.append("| " + " | ".join(fmt(v) for v in row.tolist()) + " |")
    return "\n".join(lines)


def r2(v):
    return None if v is None or pd.isna(v) else round(float(v), 2)


# =============================================================== 2. PROFILE
def profile(raw: pd.DataFrame) -> dict:
    """Profiling data mentah sebelum dibersihkan."""
    p: dict = {}
    t = pd.to_datetime(raw["tanggal"], errors="coerce")
    num = raw[C.KOLOM_NUMERIK].apply(pd.to_numeric, errors="coerce")
    fokus = (t >= C.PERIODE_MULAI) & (t <= C.PERIODE_SELESAI)

    p["n_total"] = len(raw)
    p["n_fokus"] = int(fokus.sum())
    p["tanggal_min"], p["tanggal_max"] = t.min().date().isoformat(), t.max().date().isoformat()
    p["tanggal_tidak_terbaca"] = int(t.isna().sum())
    p["duplikat_tanggal"] = int(t.duplicated().sum())
    cal = pd.date_range(t.min(), t.max())
    p["hari_kalender"] = len(cal)
    p["hari_hilang"] = len(set(cal) - set(t.dropna()))

    per_sheet = raw.assign(_fokus=fokus).groupby("sheet_sumber", sort=False).agg(
        baris_total=("tanggal", "size"), baris_fokus=("_fokus", "sum"),
        tanggal_awal=("tanggal", "min"), tanggal_akhir=("tanggal", "max"))
    per_sheet["tanggal_awal"] = pd.to_datetime(per_sheet["tanggal_awal"]).dt.date.astype(str)
    per_sheet["tanggal_akhir"] = pd.to_datetime(per_sheet["tanggal_akhir"]).dt.date.astype(str)
    p["per_sheet"] = per_sheet.reset_index()

    miss = pd.DataFrame({
        "kolom": C.KOLOM_NUMERIK + ["critical"],
        "kosong_seluruh": [int(num[c].isna().sum()) for c in C.KOLOM_NUMERIK] + [int(raw["critical"].isna().sum())],
        "kosong_fokus": [int(num.loc[fokus, c].isna().sum()) for c in C.KOLOM_NUMERIK] + [int(raw.loc[fokus, "critical"].isna().sum())],
    })
    miss["%_seluruh"] = 100 * miss["kosong_seluruh"] / p["n_total"]
    miss["%_fokus"] = 100 * miss["kosong_fokus"] / p["n_fokus"]
    p["missing"] = miss

    desc = num.loc[fokus].describe().T[["count", "mean", "std", "min", "25%", "50%", "75%", "max"]]
    q1, q3 = num.loc[fokus].quantile(0.25), num.loc[fokus].quantile(0.75)
    iqr = q3 - q1
    desc["outlier_iqr"] = ((num.loc[fokus] < q1 - 1.5 * iqr) | (num.loc[fokus] > q3 + 1.5 * iqr)).sum()
    desc["nilai_negatif"] = (num.loc[fokus] < 0).sum()
    p["statistik_fokus"] = desc.reset_index().rename(columns={"index": "kolom"})

    p["kategori_seluruh"] = raw["categori"].astype(str).str.strip().str.upper().value_counts()
    p["kategori_fokus"] = raw.loc[fokus, "categori"].astype(str).str.strip().str.upper().value_counts()
    p["critical_fokus"] = raw.loc[fokus, "critical"].fillna("(kosong)").astype(str).str.strip().str.upper().value_counts()
    log(f"[PROFILE] {p['n_total']} baris mentah, {p['n_fokus']} baris periode fokus, "
        f"{p['duplikat_tanggal']} duplikat tanggal, {p['hari_hilang']} hari kalender hilang")
    return p


# ============================================================= 3. TRANSFORM
def transform(raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    q: dict = {}
    df = raw.copy()

    # 3.1 tipe data & standardisasi teks
    df["tanggal"] = pd.to_datetime(df["tanggal"], errors="coerce").dt.normalize()
    q["tanggal_tidak_valid_dibuang"] = int(df["tanggal"].isna().sum())
    df = df[df["tanggal"].notna()].copy()
    for c in C.KOLOM_NUMERIK:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    neg = (df[C.KOLOM_NUMERIK] < 0)
    q["nilai_negatif_dijadikan_null"] = int(neg.sum().sum())
    df[C.KOLOM_NUMERIK] = df[C.KOLOM_NUMERIK].mask(neg)
    df["critical"] = df["critical"].astype("string").str.strip().str.upper().fillna("N/A")
    df["kategori"] = df["categori"].astype("string").str.strip().str.upper()
    df = df.drop(columns=["categori"])

    valid_kat = {k[0] for k in C.KATEGORI}
    valid_crit = {p[0] for p in C.POLUTAN_DIM}
    bad_kat = sorted(set(df["kategori"]) - valid_kat)
    bad_crit = sorted(set(df["critical"]) - valid_crit)
    if bad_kat or bad_crit:
        raise ValueError(f"Nilai domain tidak dikenal. kategori={bad_kat}, critical={bad_crit}")

    # 3.2 identitas stasiun (mapping table)
    st = pd.DataFrame(C.STASIUN, columns=["sheet_sumber", "kode_stasiun", "nama_stasiun",
                                          "kota_administrasi", "kode_wilayah_bps"])
    before = len(df)
    df = df.merge(st, on="sheet_sumber", how="left", validate="many_to_one")
    assert len(df) == before, "Fan-out saat mapping stasiun"
    assert df["kode_stasiun"].notna().all(), "Ada sheet tanpa pemetaan stasiun"

    # 3.3 duplikasi tanggal (aturan: simpan nilai max tertinggi = puncak regional)
    dup = df.duplicated("tanggal", keep=False)
    q["duplikat_tanggal"] = int(df.duplicated("tanggal").sum())
    if dup.any():
        df = df.sort_values(["tanggal", "max"], ascending=[True, False]).drop_duplicates("tanggal")

    # 3.4 aturan kualitas & rekonsiliasi
    df["jumlah_parameter_terukur"] = df[C.POLUTAN].notna().sum(axis=1).astype(int)
    df["max_hitung"] = df[C.POLUTAN].max(axis=1)
    df["is_anomali_max"] = (df["max"].notna() & df["max_hitung"].notna()
                            & (df["max"] != df["max_hitung"])).astype(int)
    df["kategori_ispu"] = df["max"].map(kategori_dari_ispu)
    df["is_anomali_kategori"] = ((df["kategori"] != "TIDAK ADA DATA")
                                 & (df["kategori"] != df["kategori_ispu"])).astype(int)

    def crit_anomali(row) -> int:
        c = row["critical"]
        if c == "N/A" or pd.isna(row["max_hitung"]):
            return 0
        return int(row[c.lower()] != row["max_hitung"])

    df["is_anomali_critical"] = df.apply(crit_anomali, axis=1).astype(int)
    df["is_valid_kpi"] = ((df["kategori"] != "TIDAK ADA DATA")
                          & (df["kode_stasiun"] != "UNK")
                          & df["max"].notna()).astype(int)

    # 3.5 feature engineering waktu
    df["tahun"] = df["tanggal"].dt.year
    df["bulan"] = df["tanggal"].dt.month
    df["musim"] = np.where(df["bulan"].isin(C.BULAN_MUSIM_HUJAN), "Musim Hujan", "Musim Kemarau")
    df["jenis_hari"] = np.where(df["tanggal"].dt.dayofweek >= 5, "Weekend", "Weekday")
    df["is_periode_fokus"] = ((df["tanggal"] >= C.PERIODE_MULAI)
                              & (df["tanggal"] <= C.PERIODE_SELESAI)).astype(int)
    df = df.sort_values("tanggal").reset_index(drop=True)

    f = df[df["is_periode_fokus"] == 1]
    q["anomali_max_seluruh"] = int(df["is_anomali_max"].sum())
    q["anomali_max_fokus"] = int(f["is_anomali_max"].sum())
    q["anomali_kategori_seluruh"] = int(df["is_anomali_kategori"].sum())
    q["anomali_kategori_fokus"] = int(f["is_anomali_kategori"].sum())
    q["anomali_critical_seluruh"] = int(df["is_anomali_critical"].sum())
    q["anomali_critical_fokus"] = int(f["is_anomali_critical"].sum())
    q["baris_fokus"] = int(len(f))
    q["baris_valid_kpi_fokus"] = int(f["is_valid_kpi"].sum())
    q["baris_tidak_ada_data_fokus"] = int((f["kategori"] == "TIDAK ADA DATA").sum())
    q["baris_tanpa_stasiun_fokus"] = int((f["kode_stasiun"] == "UNK").sum())
    q["daftar_anomali_kategori_fokus"] = f.loc[f["is_anomali_kategori"] == 1,
        ["tanggal", "kode_stasiun", "max", "critical", "kategori", "kategori_ispu"]].copy()
    q["daftar_anomali_critical_fokus"] = f.loc[f["is_anomali_critical"] == 1,
        ["tanggal", "kode_stasiun", "critical"] + C.POLUTAN].copy()
    q["daftar_tidak_valid_fokus"] = f.loc[f["is_valid_kpi"] == 0,
        ["tanggal", "sheet_sumber", "max", "critical", "kategori"]].copy()
    log(f"[TRANSFORM] fokus={q['baris_fokus']} baris, valid KPI={q['baris_valid_kpi_fokus']}, "
        f"anomali kategori fokus={q['anomali_kategori_fokus']}, anomali critical fokus={q['anomali_critical_fokus']}")
    return df, q


# ================================================================ 4. MODEL
def build_dimensions() -> dict[str, pd.DataFrame]:
    tgl = pd.date_range(C.PERIODE_MULAI, C.PERIODE_SELESAI, freq="D")
    dim_waktu = pd.DataFrame({
        "tanggal_key": tgl.strftime("%Y%m%d").astype(int),
        "tanggal": tgl.strftime("%Y-%m-%d"),
        "tahun": tgl.year,
        "kuartal": tgl.quarter,
        "bulan": tgl.month,
        "nama_bulan": [C.BULAN_ID[m - 1] for m in tgl.month],
        "tahun_bulan": tgl.strftime("%Y-%m"),
        "minggu_iso": tgl.isocalendar().week.astype(int).values,
        "hari_ke": tgl.dayofweek + 1,
        "nama_hari": [C.HARI_ID[d] for d in tgl.dayofweek],
        "jenis_hari": np.where(tgl.dayofweek >= 5, "Weekend", "Weekday"),
        "musim": np.where(pd.Index(tgl.month).isin(C.BULAN_MUSIM_HUJAN), "Musim Hujan", "Musim Kemarau"),
    })

    st_rows = []
    for i, (sheet, kode, nama, kota, bps) in enumerate(C.STASIUN, start=1):
        st_rows.append({"stasiun_key": 0 if kode == "UNK" else i, "kode_stasiun": kode,
                        "nama_stasiun": nama, "nama_sheet_sumber": sheet,
                        "kota_administrasi": kota, "kode_wilayah_bps": bps})
    dim_stasiun = pd.DataFrame(st_rows).sort_values("stasiun_key").reset_index(drop=True)

    dim_polutan = pd.DataFrame(
        [{"polutan_key": 0 if k == "N/A" else i, "kode_polutan": k, "nama_polutan": n, "kelompok": g}
         for i, (k, n, g) in enumerate(C.POLUTAN_DIM, start=1)]
    ).sort_values("polutan_key").reset_index(drop=True)

    dim_kategori = pd.DataFrame(
        [{"kategori_key": 0 if n == "TIDAK ADA DATA" else u, "nama_kategori": n, "batas_bawah": b,
          "batas_atas": a, "urutan_keparahan": u, "warna_standar": w, "is_tidak_sehat": ts}
         for n, b, a, u, w, ts in C.KATEGORI]
    ).sort_values("kategori_key").reset_index(drop=True)
    for c in ["batas_bawah", "batas_atas"]:
        dim_kategori[c] = dim_kategori[c].astype("Int64")

    return {"dim_waktu": dim_waktu, "dim_stasiun": dim_stasiun,
            "dim_polutan": dim_polutan, "dim_kategori": dim_kategori}


def build_fact(clean: pd.DataFrame, dims: dict) -> tuple[pd.DataFrame, dict]:
    src = clean[clean["is_periode_fokus"] == 1].copy()
    src["tanggal_key"] = src["tanggal"].dt.strftime("%Y%m%d").astype(int)
    n0 = len(src)
    sum0 = src[C.KOLOM_NUMERIK].sum().round(6).to_dict()
    checks = {"baris_sebelum_join": n0}

    joins = [
        ("dim_waktu", "tanggal_key", "tanggal_key", ["tanggal_key"]),
        ("dim_stasiun", "kode_stasiun", "kode_stasiun", ["stasiun_key"]),
        ("dim_polutan", "critical", "kode_polutan", ["polutan_kritis_key"]),
        ("dim_kategori", "kategori", "nama_kategori", ["kategori_key"]),
        ("dim_kategori", "kategori_ispu", "nama_kategori", ["kategori_ispu_key"]),
    ]
    match = []
    for dim_name, left_on, right_on, out_cols in joins:
        d = dims[dim_name]
        key_col = {"dim_waktu": "tanggal_key", "dim_stasiun": "stasiun_key",
                   "dim_polutan": "polutan_key", "dim_kategori": "kategori_key"}[dim_name]
        right = d[[right_on, key_col]].rename(columns={key_col: out_cols[0]})
        if right_on == out_cols[0]:
            right = d[[right_on]]
        before = len(src)
        merged = src.merge(right, left_on=left_on, right_on=right_on, how="left",
                           validate="many_to_one", indicator=True,
                           suffixes=("", "_dim"))
        matched = int((merged["_merge"] == "both").sum())
        match.append({"relasi": f"{left_on} -> {dim_name}.{right_on}", "baris": before,
                      "cocok": matched, "match_rate_%": 100.0 * matched / before,
                      "baris_setelah_join": len(merged)})
        drop_cols = ["_merge"]
        if right_on != left_on and right_on in merged.columns and right_on != out_cols[0]:
            drop_cols.append(right_on)
        src = merged.drop(columns=drop_cols)
        assert len(src) == before, f"Fan-out pada join {dim_name}"
    checks["match_rate"] = pd.DataFrame(match)

    fact = src.rename(columns={"max": "max_ispu"})[[
        "tanggal_key", "stasiun_key", "polutan_kritis_key", "kategori_key", "kategori_ispu_key",
        "pm25", "pm10", "so2", "co", "o3", "no2", "max_ispu", "jumlah_parameter_terukur",
        "is_valid_kpi", "is_anomali_kategori", "is_anomali_critical"]].sort_values("tanggal_key")
    fact = fact.reset_index(drop=True)

    sum1 = fact[C.POLUTAN + ["max_ispu"]].sum().round(6)
    sum1.index = C.KOLOM_NUMERIK
    checks["baris_setelah_join"] = len(fact)
    checks["total_ukuran_sama"] = bool(all(abs(sum0[c] - sum1[c]) < 1e-6 for c in C.KOLOM_NUMERIK))
    checks["total_ukuran_sebelum"] = sum0
    checks["total_ukuran_sesudah"] = sum1.to_dict()
    checks["pk_unik"] = bool(fact["tanggal_key"].is_unique)
    checks["kelengkapan_kalender_%"] = 100.0 * fact["tanggal_key"].nunique() / len(dims["dim_waktu"])
    log(f"[MODEL] fakta={len(fact)} baris, fan-out={'TIDAK' if n0 == len(fact) else 'YA'}, "
        f"total ukuran sama={checks['total_ukuran_sama']}, match rate min="
        f"{checks['match_rate']['match_rate_%'].min():.2f}%")
    return fact, checks


# ================================================================= 5. LOAD
def load(clean: pd.DataFrame, dims: dict, fact: pd.DataFrame) -> dict:
    for d in [C.INTERIM_DIR, C.CLEAN_DIR, C.WAREHOUSE_DIR, C.DASHBOARD_DIR]:
        d.mkdir(parents=True, exist_ok=True)

    interim = clean.copy()
    interim["tanggal"] = interim["tanggal"].dt.strftime("%Y-%m-%d")
    interim.to_csv(C.INTERIM_DIR / "ispu_union_seluruh_periode.csv", index=False, encoding="utf-8")

    for name, d in dims.items():
        d.to_csv(C.CLEAN_DIR / f"{name}.csv", index=False, encoding="utf-8")
    fact.to_csv(C.CLEAN_DIR / "fact_ispu_harian.csv", index=False, encoding="utf-8")

    if C.SQLITE_PATH.exists():
        C.SQLITE_PATH.unlink()
    con = sqlite3.connect(C.SQLITE_PATH)
    try:
        con.executescript((C.SQL_DIR / "schema_star.sql").read_text(encoding="utf-8"))
        con.execute("PRAGMA foreign_keys = ON")
        for name in ["dim_waktu", "dim_stasiun", "dim_polutan", "dim_kategori"]:
            dims[name].to_sql(name, con, if_exists="append", index=False)
        fact.to_sql("fact_ispu_harian", con, if_exists="append", index=False)
        fk_violations = con.execute("PRAGMA foreign_key_check").fetchall()
        counts = {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
                  for t in ["dim_waktu", "dim_stasiun", "dim_polutan", "dim_kategori", "fact_ispu_harian"]}
        con.commit()
    finally:
        con.close()
    log(f"[LOAD] SQLite {C.SQLITE_PATH.name}: {counts}, pelanggaran FK={len(fk_violations)}")
    return {"jumlah_baris_tabel": counts, "pelanggaran_fk": len(fk_violations)}


# =============================================================== 6. EXPORT
def denormalize(fact: pd.DataFrame, dims: dict) -> pd.DataFrame:
    w = dims["dim_waktu"]
    s = dims["dim_stasiun"]
    p = dims["dim_polutan"][["polutan_key", "kode_polutan"]].rename(
        columns={"polutan_key": "polutan_kritis_key", "kode_polutan": "critical"})
    k = dims["dim_kategori"][["kategori_key", "nama_kategori"]]
    flat = (fact.merge(w, on="tanggal_key", validate="one_to_one")
                .merge(s, on="stasiun_key", validate="many_to_one")
                .merge(p, on="polutan_kritis_key", validate="many_to_one")
                .merge(k.rename(columns={"nama_kategori": "kategori"}), on="kategori_key", validate="many_to_one")
                .merge(k.rename(columns={"kategori_key": "kategori_ispu_key", "nama_kategori": "kategori_ispu"}),
                       on="kategori_ispu_key", validate="many_to_one"))
    assert len(flat) == len(fact), "Fan-out saat denormalisasi"
    flat = flat.rename(columns={"max_ispu": "max"})
    cols = ["tanggal", "tahun", "kuartal", "bulan", "nama_bulan", "tahun_bulan", "nama_hari",
            "jenis_hari", "musim", "kode_stasiun", "nama_stasiun", "kota_administrasi",
            "kode_wilayah_bps", "pm25", "pm10", "so2", "co", "o3", "no2", "max", "critical",
            "kategori", "kategori_ispu", "jumlah_parameter_terukur", "is_valid_kpi",
            "is_anomali_kategori", "is_anomali_critical"]
    return flat[cols].sort_values("tanggal").reset_index(drop=True)


def export_dashboard(flat: pd.DataFrame, q: dict, checks: dict, load_info: dict, geo: dict) -> dict:
    out = C.DASHBOARD_DIR
    flat.to_csv(out / "ispu_harian.csv", index=False, encoding="utf-8")
    valid = flat[flat["is_valid_kpi"] == 1]

    # --- ringkasan KPI + breakdown
    total = hitung_kpi(valid)
    kpis = []
    for kode, nama, jenis, satuan, arah, baseline_doc, target in C.KPI:
        nilai = total[kode]
        tercapai = nilai <= target if arah == "turun" else nilai >= target
        kpis.append({"kode": kode, "nama": nama, "jenis": jenis, "satuan": satuan,
                     "arah_baik": arah, "nilai": r2(nilai), "baseline_tugas1": baseline_doc,
                     "target": target, "status_target": "Tercapai" if tercapai else "Belum tercapai"})

    def breakdown(col):
        rows = []
        for g, d in valid.groupby(col, sort=True):
            k = hitung_kpi(d)
            rows.append({"grup": str(g), "n_hari": k["n_hari"], **{c: r2(k[c]) for c in ["KPI1", "KPI2", "KPI3", "KPI4", "KPI5", "KPI6"]}})
        return rows

    ringkasan = {
        "meta": {
            "sumber": "Kaggle senadu34/air-quality-index-in-jakarta-2010-2021 (Satu Data Jakarta, DLH DKI Jakarta)",
            "periode": [C.PERIODE_MULAI, C.PERIODE_SELESAI],
            "n_hari_kalender": int(len(flat)),
            "n_hari_valid_kpi": int(len(valid)),
            "basis_kategori": "label kategori asli sumber (konsisten dengan Tugas 1)",
            "dibuat": datetime.now().isoformat(timespec="seconds"),
        },
        "kpi": kpis,
        "per_tahun": breakdown("tahun"),
        "per_musim": breakdown("musim"),
        "per_jenis_hari": breakdown("jenis_hari"),
        "per_stasiun": breakdown("kode_stasiun"),
    }
    (out / "kpi_ringkasan.json").write_text(json.dumps(ringkasan, ensure_ascii=False, indent=2), encoding="utf-8")

    # --- agregasi bulanan
    rows = []
    for ym, d in valid.groupby("tahun_bulan"):
        k = hitung_kpi(d)
        vc = d["kategori"].value_counts()
        rows.append({"tahun_bulan": ym, "musim": d["musim"].iloc[0],
                     **{c: r2(k[c]) for c in ["KPI1", "KPI2", "KPI3", "KPI4", "KPI5", "KPI6"]},
                     "n_hari": k["n_hari"],
                     "n_baik": int(vc.get("BAIK", 0)), "n_sedang": int(vc.get("SEDANG", 0)),
                     "n_tidak_sehat": int(vc.get("TIDAK SEHAT", 0)),
                     "n_sangat_tidak_sehat": int(vc.get("SANGAT TIDAK SEHAT", 0))})
    agg = pd.DataFrame(rows).rename(columns={
        "KPI1": "pct_tidak_sehat", "KPI2": "pct_baik", "KPI3": "avg_max", "KPI4": "avg_pm25",
        "KPI5": "pct_pm25_kritis", "KPI6": "pct_dki4"})
    agg.to_csv(out / "agg_bulanan.csv", index=False, encoding="utf-8")

    # --- Sankey: stasiun -> polutan kritis -> kategori
    nodes, idx = [], {}

    def node(name, layer):
        key = f"{layer}:{name}"
        if key not in idx:
            idx[key] = len(nodes)
            nodes.append({"id": idx[key], "name": name, "layer": layer})
        return idx[key]

    links = []
    for (a, b), n in valid.groupby(["kode_stasiun", "critical"]).size().items():
        links.append({"source": node(a, "stasiun"), "target": node(b, "polutan"), "value": int(n)})
    for (a, b), n in valid.groupby(["critical", "kategori"]).size().items():
        links.append({"source": node(a, "polutan"), "target": node(b, "kategori"), "value": int(n)})
    (out / "sankey_stasiun_polutan_kategori.json").write_text(
        json.dumps({"nodes": nodes, "links": links}, ensure_ascii=False, indent=2), encoding="utf-8")

    # --- panel kualitas data / integrasi
    fokus_missing = {c: r2(100 * flat[c].isna().sum() / len(flat)) for c in C.KOLOM_NUMERIK}
    dq = {
        "tahapan_baris": {
            "union_6_sheet_seluruh_periode": int(q["_n_union"]),
            "periode_fokus": q["baris_fokus"],
            "fakta_setelah_join_dimensi": checks["baris_setelah_join"],
            "valid_kpi": q["baris_valid_kpi_fokus"],
            "dikecualikan_tidak_ada_data": q["baris_tidak_ada_data_fokus"],
            "dikecualikan_tanpa_stasiun": q["baris_tanpa_stasiun_fokus"],
        },
        "kelengkapan_kalender_%": r2(checks["kelengkapan_kalender_%"]),
        "kelengkapan_valid_kpi_%": r2(100 * q["baris_valid_kpi_fokus"] / len(flat)),
        "missing_%_periode_fokus": fokus_missing,
        "anomali_periode_fokus": {"kategori_tidak_sesuai_rentang": q["anomali_kategori_fokus"],
                                   "critical_bukan_nilai_tertinggi": q["anomali_critical_fokus"],
                                   "max_tidak_sama_max_polutan": q["anomali_max_fokus"]},
        "match_rate_kunci_%": {r["relasi"]: r2(r["match_rate_%"]) for _, r in checks["match_rate"].iterrows()},
        "fan_out": checks["baris_sebelum_join"] != checks["baris_setelah_join"],
        "total_ukuran_sama_sebelum_sesudah_join": checks["total_ukuran_sama"],
        "pelanggaran_foreign_key": load_info["pelanggaran_fk"],
        "geojson": geo,
    }
    (out / "data_quality.json").write_text(json.dumps(dq, ensure_ascii=False, indent=2), encoding="utf-8")

    sizes = {f.name: f.stat().st_size for f in sorted(out.iterdir()) if f.is_file()}
    log(f"[EXPORT] dashboard files: { {k: f'{v/1024:.1f} KB' for k, v in sizes.items()} }")
    return {"ringkasan": ringkasan, "sizes": sizes, "dq": dq}


def cek_geojson() -> dict:
    """Integrasi Level 3 (opsional): validasi kecocokan wilayah dengan GeoJSON."""
    if not C.GEOJSON_PATH.exists():
        return {"status": "belum tersedia", "path": str(C.GEOJSON_PATH.relative_to(C.ROOT))}
    gj = json.loads(C.GEOJSON_PATH.read_text(encoding="utf-8"))

    def norm(s: str) -> str:
        s = str(s).lower()
        for w in ["kota administrasi", "kota adm.", "kota", "kabupaten administrasi", "kab."]:
            s = s.replace(w, "")
        return "".join(ch for ch in s if ch.isalnum())

    values = set()
    for feat in gj.get("features", []):
        for v in (feat.get("properties") or {}).values():
            if v is not None:
                values.add(norm(v))
                values.add(str(v).replace(".", ""))
    kota = [s for s in C.STASIUN if s[1] != "UNK"]
    cocok = [s[3] for s in kota if norm(s[3]) in values or (s[4] and s[4] in values)]
    return {"status": "tersedia", "jumlah_fitur": len(gj.get("features", [])),
            "wilayah_cocok": cocok, "match_rate_%": r2(100 * len(cocok) / len(kota))}


# ======================================================= laporan kualitas data
def tulis_laporan(p: dict, q: dict, checks: dict, load_info: dict, exp: dict, clean: pd.DataFrame) -> None:
    f = clean[clean["is_periode_fokus"] == 1]
    valid = f[f["is_valid_kpi"] == 1]
    k_src, k_rek = hitung_kpi(valid, "kategori"), hitung_kpi(valid, "kategori_ispu")
    dampak = pd.DataFrame([
        {"KPI": "KPI1 % Tidak Sehat", "label_sumber": k_src["KPI1"], "label_rekonsiliasi": k_rek["KPI1"]},
        {"KPI": "KPI2 % Baik", "label_sumber": k_src["KPI2"], "label_rekonsiliasi": k_rek["KPI2"]},
    ])
    dampak["selisih_poin"] = dampak["label_rekonsiliasi"] - dampak["label_sumber"]

    kat = pd.DataFrame({"seluruh_periode": p["kategori_seluruh"], "periode_fokus": p["kategori_fokus"]}).fillna(0).astype(int)
    kat = kat.reset_index().rename(columns={"index": "kategori"})
    crit = p["critical_fokus"].rename_axis("critical").reset_index(name="jumlah_hari")
    crit["%"] = 100 * crit["jumlah_hari"] / crit["jumlah_hari"].sum()

    anom_k = q["daftar_anomali_kategori_fokus"].copy()
    anom_k["tanggal"] = anom_k["tanggal"].dt.strftime("%Y-%m-%d")
    anom_c = q["daftar_anomali_critical_fokus"].copy()
    anom_c["tanggal"] = anom_c["tanggal"].dt.strftime("%Y-%m-%d")
    tidak_valid = q["daftar_tidak_valid_fokus"].copy()
    tidak_valid["tanggal"] = tidak_valid["tanggal"].dt.strftime("%Y-%m-%d")

    tahap = pd.DataFrame([
        {"tahap": "Union 6 sheet (seluruh periode 2010-2025)", "jumlah_baris": p["n_total"]},
        {"tahap": "Filter periode fokus 2021-01-01 s.d. 2025-02-28", "jumlah_baris": q["baris_fokus"]},
        {"tahap": "Tabel fakta setelah join 4 dimensi (cek fan-out)", "jumlah_baris": checks["baris_setelah_join"]},
        {"tahap": "Baris valid untuk perhitungan KPI (is_valid_kpi = 1)", "jumlah_baris": q["baris_valid_kpi_fokus"]},
    ])
    sizes = pd.DataFrame([{"file": k, "ukuran_KB": v / 1024} for k, v in exp["sizes"].items()])

    md = f"""# Laporan Kualitas Data — ISPU DKI Jakarta

> Dibuat otomatis oleh `etl/etl_pipeline.py` pada {datetime.now():%d-%m-%Y %H:%M}.
> Fase 3 (Data Understanding & Preparation) — penanggung jawab: Anggota 2 (Data Engineer & Data Modeler).

## 1. Sumber data

- File: `data/raw/ispu_dki_per_stasiun.xlsx` (turunan dataset Kaggle *Air Quality Index in Jakarta*, sumber asli Satu Data Jakarta / DLH DKI Jakarta).
- Struktur: 6 sheet dengan 10 kolom yang sama (`tanggal, pm25, pm10, so2, co, o3, no2, max, critical, categori`).
- Rentang: {p['tanggal_min']} s.d. {p['tanggal_max']} ({p['hari_kalender']:,} hari kalender), total {p['n_total']:,} baris.
- Temuan struktur penting: **setiap tanggal hanya muncul satu kali di seluruh sheet** (duplikat tanggal = {p['duplikat_tanggal']}, hari kalender hilang = {p['hari_hilang']}). Artinya file ini merekam **satu stasiun dengan ISPU tertinggi per hari** (puncak regional), bukan pengukuran semua stasiun setiap hari.

{md_table(p['per_sheet'].rename(columns={'sheet_sumber': 'sheet'}))}

## 2. Kelengkapan nilai (missing value)

{md_table(p['missing'])}

Kesimpulan: `pm25` kosong {p['missing'].loc[0, '%_seluruh']:.2f}% di seluruh periode karena baru diukur sejak 2021, tetapi hanya {p['missing'].loc[0, '%_fokus']:.2f}% pada periode fokus. Semua kolom penting di periode fokus berada di bawah ambang 30%.

## 3. Statistik deskriptif periode fokus

{md_table(p['statistik_fokus'])}

- Tidak ada nilai negatif. Seluruh nilai berupa bilangan bulat indeks ISPU (bukan konsentrasi µg/m³).
- Outlier IQR **tidak dibuang** karena lonjakan ISPU adalah kejadian nyata yang justru menjadi fokus analisis (hari Tidak Sehat).

## 4. Distribusi kategori dan polutan kritis

{md_table(kat)}

Polutan kritis (`critical`) pada periode fokus:

{md_table(crit)}

## 5. Aturan kualitas data dan anomali

| Aturan | Seluruh periode | Periode fokus | Penanganan |
| --- | --- | --- | --- |
| `max` = nilai tertinggi dari 6 polutan | {q['anomali_max_seluruh']} baris tidak sesuai | {q['anomali_max_fokus']} | Tetap memakai `max` sumber; dicatat sebagai flag |
| `categori` sesuai rentang ISPU dari `max` (PermenLHK P.14/2020) | {q['anomali_kategori_seluruh']} baris tidak sesuai | {q['anomali_kategori_fokus']} | Label asli disimpan di `kategori`, label rekonsiliasi di `kategori_ispu`, flag `is_anomali_kategori` |
| `critical` = polutan dengan nilai tertinggi | {q['anomali_critical_seluruh']} baris tidak sesuai | {q['anomali_critical_fokus']} | Tetap memakai `critical` sumber; flag `is_anomali_critical` |
| Baris `TIDAK ADA DATA` | 4 | {q['baris_tidak_ada_data_fokus']} | Dikecualikan dari pembagi KPI (`is_valid_kpi = 0`) |
| Baris tanpa identitas stasiun (sheet `Tanpa Stasiun`) | 1 | {q['baris_tanpa_stasiun_fokus']} | Dipetakan ke stasiun `UNK`, dikecualikan dari KPI |
| Duplikat tanggal | {q['duplikat_tanggal']} | 0 | Aturan siap: simpan baris dengan `max` tertinggi |
| Nilai negatif | {q['nilai_negatif_dijadikan_null']} | 0 | Aturan siap: dijadikan null |

Baris periode fokus yang dikecualikan dari KPI:

{md_table(tidak_valid)}

Anomali label kategori pada periode fokus:

{md_table(anom_k)}

Anomali `critical` pada periode fokus:

{md_table(anom_c) if len(anom_c) else '_Tidak ada._'}

### Dampak rekonsiliasi kategori terhadap KPI (perlu keputusan tim)

{md_table(dampak)}

Keputusan sementara: **KPI dihitung dari label asli sumber** agar konsisten dengan baseline di dokumen Tugas 1. Label rekonsiliasi tetap tersedia di kolom `kategori_ispu` untuk panel kualitas data dashboard. Jika tim memutuskan memakai label rekonsiliasi, baseline KPI 1 dan KPI 2 pada Tugas 1 harus diperbarui.

## 6. Alur jumlah baris (cek tidak ada baris hilang/berlipat)

{md_table(tahap)}

## 7. Hasil integrasi dan model data

{md_table(checks['match_rate'])}

- Fan-out: **{'tidak terjadi' if checks['baris_sebelum_join'] == checks['baris_setelah_join'] else 'TERJADI'}** ({checks['baris_sebelum_join']} baris sebelum join = {checks['baris_setelah_join']} baris sesudah join).
- Total ukuran (jumlah pm25..max) sebelum dan sesudah join sama: **{checks['total_ukuran_sama']}**.
- Primary key fakta unik: **{checks['pk_unik']}**; kelengkapan kalender fakta terhadap `dim_waktu`: **{checks['kelengkapan_kalender_%']:.2f}%**.
- Pelanggaran foreign key di SQLite: **{load_info['pelanggaran_fk']}**.
- GeoJSON wilayah: **{exp['dq']['geojson']['status']}**.

## 8. Ukuran dataset untuk D3.js

{md_table(sizes)}

Seluruh file jauh di bawah batas 10 MB (ideal 1–5 MB).
"""
    data_docs_dir = C.DOCS_DIR / "data-dan-etl"
    data_docs_dir.mkdir(parents=True, exist_ok=True)
    (data_docs_dir / "01_laporan_kualitas_data.md").write_text(md, encoding="utf-8")
    (data_docs_dir / "etl_run_log.txt").write_text("\n".join(LOG) + "\n", encoding="utf-8")
    log("[REPORT] docs/data-dan-etl/01_laporan_kualitas_data.md ditulis")


# ================================================================= main
def main() -> None:
    raw = extract()
    p = profile(raw)
    clean, q = transform(raw)
    q["_n_union"] = len(raw)
    dims = build_dimensions()
    fact, checks = build_fact(clean, dims)
    load_info = load(clean, dims, fact)
    flat = denormalize(fact, dims)
    geo = cek_geojson()
    exp = export_dashboard(flat, q, checks, load_info, geo)
    tulis_laporan(p, q, checks, load_info, exp, clean)
    print("\nRingkasan KPI (basis label sumber, n =", exp["ringkasan"]["meta"]["n_hari_valid_kpi"], "hari):")
    for k in exp["ringkasan"]["kpi"]:
        print(f"  {k['kode']} {k['nama']:<58} {k['nilai']:>7} (target {k['target']}, {k['status_target']})")


if __name__ == "__main__":
    main()
