#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
地理DB データ自動検査ツール
公開前に、参照切れ・年ずれ・合計の不一致・全欠測・範囲外・出典不明・件数・自治体コードを機械的に検出する。
サイト本体は変更しない（読むだけ）。結果は Markdown レポートと CSV に出す。

使い方:
  python data_audit.py [サイトのフォルダ] [出力フォルダ]
  省略時: このスクリプトの2つ上（geo_supabase_db/）をサイトとして検査し、
          レポートは work/data_audit/out/ に出す。
Windows では run_audit.bat をダブルクリック。
"""
import csv
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import date

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(SCRIPT_DIR, "out")
os.makedirs(OUT, exist_ok=True)
TODAY = date.today().strftime("%Y%m%d")

findings = []  # dict: category, status(要確認/突合不可/情報), item, detail
stats = {}     # category -> dict of counters / notes


def add(category, status, item, detail):
    findings.append({"category": category, "status": status, "item": item, "detail": detail})


def read_text(path):
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read()


# ---------------------------------------------------------------- カタログ
def load_catalog():
    path = os.path.join(SITE, "compare_catalog.js")
    s = read_text(path)
    return json.loads(s[s.index("=") + 1:].strip().rstrip(";"))


CAT = load_catalog()
MUNI_CODES = [m[0] for m in CAT["muni"]]
MUNI_SET = set(MUNI_CODES)
MUNI_NAME = {m[0]: m[1] for m in CAT["muni"]}
PREF_CODES = sorted((CAT.get("popPref") or {}).keys()) or [f"{i:02d}" for i in range(1, 48)]
PREF_SET = set(PREF_CODES)
# 政令指定都市20市の市コード（市単位統計で使われる。区は MUNI 側にある）
SEIREI = {"01100", "04100", "11100", "12100", "14100", "14130", "14150", "15100",
          "22100", "22130", "23100", "26100", "27100", "27140", "28100", "33100",
          "34100", "40100", "40130", "43100"}
# 東京都区部・全国などの集計コード候補
AGG_CODES = {"13100", "00000", "99999", "全国", "00"}
SEIREI_NAMES = {"01100": "札幌市", "04100": "仙台市", "11100": "さいたま市", "12100": "千葉市",
                "14100": "横浜市", "14130": "川崎市", "14150": "相模原市", "15100": "新潟市",
                "22100": "静岡市", "22130": "浜松市", "23100": "名古屋市", "26100": "京都市",
                "27100": "大阪市", "27140": "堺市", "28100": "神戸市", "33100": "岡山市",
                "34100": "広島市", "40100": "北九州市", "40130": "福岡市", "43100": "熊本市"}
KNOWN_CODES = MUNI_SET | PREF_SET | SEIREI | AGG_CODES | {p + "000" for p in PREF_SET} | {p + "900" for p in PREF_SET}  # xx900=都道府県集計コード


# ---------------------------------------------------------------- データJS読み込み
_data_cache = {}


def load_data_file(fname):
    """データJSから window.X = {...} 形式の割り当てを全部拾って {グローバル名: 値} を返す。
    window.FAC67["key"] = {...} 形式は FAC67 の辞書にマージする。"""
    if fname in _data_cache:
        return _data_cache[fname]
    path = os.path.join(SITE, fname)
    result = {}
    if not os.path.exists(path):
        _data_cache[fname] = result
        return result
    text = read_text(path)
    dec = json.JSONDecoder()
    # window.NAME = {...} / window.NAME["key"] = {...} / var NAME = {...}
    pat = re.compile(r'(?:window\.|var\s+|let\s+|const\s+)([A-Za-z_$][\w$]*)\s*(?:\[\s*"([^"]+)"\s*\])?\s*=\s*')
    for m in pat.finditer(text):
        name, key = m.group(1), m.group(2)
        rest = text[m.end():].lstrip()
        if not rest or rest[0] not in "{[":
            continue
        try:
            obj, _ = dec.raw_decode(rest)
        except Exception:
            continue
        if key:
            base = result.setdefault(name, {})
            if isinstance(base, dict):
                base[key] = obj
        else:
            # 既にキー付きで入っている場合は上書きしない（window.X = window.X || {} 対策は
            # rest[0] チェックで既に除外される）
            if name not in result or not isinstance(result[name], dict) or not result[name]:
                result[name] = obj
    _data_cache[fname] = result
    return result


def resolve_path(obj, path):
    v = obj
    for p in (path or []):
        if v is None:
            return None
        if isinstance(v, dict):
            v = v.get(p)
        elif isinstance(v, list) and isinstance(p, int) and -len(v) <= p < len(v):
            v = v[p]
        else:
            return None
    return v


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def calc_value(ind, row, code, unit):
    """compare.html の calcValue と同じ計算（欠測は None、0で埋めない）。"""
    c = ind.get("calc")
    if not c:
        return resolve_path(row, ind.get("path"))

    def num(p):
        v = resolve_path(row, p)
        return v if is_num(v) else None

    def sum_paths(ps):
        s = 0
        for p in ps:
            v = num(p)
            if v is None:
                return None
            s += v
        return s

    pop = ((CAT.get("popPref") or {}) if unit == "pref" else CAT.get("pop") or {}).get(code)
    area = ((CAT.get("areaPref") or {}) if unit == "pref" else CAT.get("area") or {}).get(code)
    kind = c[0]
    if kind == "sum":
        return sum_paths(c[1])
    if kind == "ratioSum":
        n, d = sum_paths(c[1]), sum_paths(c[2])
        return None if n is None or not d else n / d * c[3]
    if kind == "diff":
        a, b = num(c[1]), num(c[2])
        return None if a is None or b is None else a - b
    if kind == "diffRatio":
        a, b = num(c[1]), num(c[2])
        return None if a is None or b is None or not a else (a - b) / a * c[3]
    if kind == "sumProduct":
        s = 0
        for pr in c[1]:
            a, b = num(pr[0]), num(pr[1])
            if a is None or b is None:
                return None
            s += a * b
        return s * c[2]
    if kind == "scale":
        v = num(c[1])
        return None if v is None else v * c[2]
    if kind == "perPop":
        v = num(c[1])
        return None if v is None or not pop else v / pop * c[2]
    if kind == "perArea":
        v = num(c[1])
        return None if v is None or not area else v / area * c[2]
    if kind == "perPopSum":
        v = sum_paths(c[1])
        return None if v is None or not pop else v / pop * c[2]
    if kind == "perAreaSum":
        v = sum_paths(c[1])
        return None if v is None or not area else v / area * c[2]
    if kind == "len":
        return len(row) if isinstance(row, list) else None
    if kind == "containsFirst":
        return (1 if any(isinstance(e, list) and e and e[0] == c[1] for e in row) else 0) if isinstance(row, list) else None
    if kind == "hasKey":
        return None if row is None else 1
    if kind == "pos":
        v = num(c[1])
        return None if v is None else (1 if v > 0 else 0)
    return None


# 配列行形式（エネルギー系）の指標キー→fields名の対応。
# 指標キーは接頭辞付き（cons_total_TJ 等）で fields は接頭辞なし（total_TJ）。
# p03 の出力指標は *_cap → *_cap_kW。hhco2 は個別対応。
_ARRAY_PREFIXES = ("co2_", "cons_", "repos_", "sec_", "self_", "m10_", "p03_")
_ARRAY_SPECIAL = {"hhco2_total": "household_co2_1000t",
                  "hhco2_per_household": "household_co2_t_per_household",
                  "hhco2_per_capita": "household_co2_t_per_capita",
                  "hhco2_share": "household_co2_share_pct"}
# RESAS産業中分類は別ファイル遅延読み込み（economy.html ensureResasIndustry と同じ対応）
_RESAS_EXT_PREFIXES = {"ind_av": "added_value", "ind_tb": "trade_balance",
                       "ind_ms": "modified_specialization", "ind_sd": "specialization_derived",
                       "ind_inf": "influence", "ind_sen": "sensitivity"}


def array_field_index(fields, key):
    if not fields or not key:
        return None
    if key in fields:
        return fields.index(key)
    if key in _ARRAY_SPECIAL and _ARRAY_SPECIAL[key] in fields:
        return fields.index(_ARRAY_SPECIAL[key])
    for p in _ARRAY_PREFIXES:
        if key.startswith(p):
            rest = key[len(p):]
            if rest in fields:
                return fields.index(rest)
            if rest.endswith("_cap") and rest + "_kW" in fields:
                return fields.index(rest + "_kW")
    return None


def _std_series(data, ind, entry, key_field):
    """std形式の1自治体分の年次系列を返す（派生・配列行・ext・単位換算 mult 込み）。
    各ページの mval（num/den/mult）と同じ計算。欠測は None のまま 0 で埋めない。"""
    if entry is None:
        return None
    metric = None
    for m in data.get("metrics") or []:
        if isinstance(m, dict) and m.get("key") == ind["key"]:
            metric = m
            break
    if isinstance(entry, list):
        fi = array_field_index(data.get("fields") or [], ind["key"])
        if fi is None or fi >= len(entry) or not is_num(entry[fi]):
            return None
        return [entry[fi]]
    if not isinstance(entry, dict):
        return None
    f = entry.get(key_field) or {}
    fv = f.get(ind["key"])
    if fv is None and metric and metric.get("ext") == "resas_industry":
        return None  # ext は get_values 側で別ファイルから引く
    if fv is None and metric and metric.get("num"):
        num = f.get(metric["num"])
        den = f.get(metric["den"]) if metric.get("den") else None
        mult = metric.get("mult") or 1
        if isinstance(num, list):
            out = []
            for j, nv in enumerate(num):
                dv = den[j] if isinstance(den, list) and j < len(den) else None
                if is_num(nv) and (not metric.get("den") or (is_num(dv) and dv)):
                    out.append(nv / dv * mult if metric.get("den") else nv * mult)
                else:
                    out.append(None)
            return out
        if is_num(num):
            return [num * mult]
        return None
    if isinstance(fv, list):
        mult = (metric.get("mult") or 1) if metric else 1
        return [v * mult if is_num(v) else None for v in fv]
    if is_num(fv):
        mult = (metric.get("mult") or 1) if metric else 1
        return [fv * mult]
    return None


def get_values(ind, unit):
    """compare.html の getValuesRaw（最新年）と同じ取り出し。{code: value} を返す。
    戻り値: (values, avail_year_indexes or None)"""
    ds = CAT["datasets"][ind["ds"]]
    data_all = load_data_file(ds["file"])
    gname = ds.get("prefGlobal_") if (unit == "pref" and ds.get("prefGlobal_")) else ds["global_"]
    data = data_all.get(gname)
    out = {}
    avail = None
    if data is None:
        return out, avail
    kind = ds["kind"]
    if kind in ("std", "sform"):
        src = (data.get("pref") or {}) if unit == "pref" else (data.get("muni") or {})
        avail = set()
        key_field = "f" if kind == "std" else "s"
        # RESAS産業中分類（ext）は別ファイルから引く（市区町村・政令市単位のみ）
        metric = next((m for m in data.get("metrics") or []
                       if isinstance(m, dict) and m.get("key") == ind["key"]), None)
        if metric and metric.get("ext") == "resas_industry" and unit != "pref":
            ext = load_data_file("economy_resas_industry_data.js").get("ECONOMY_RESAS_INDUSTRY") or {}
            pre, _, ic = ind["key"].rpartition("_")
            ak = _RESAS_EXT_PREFIXES.get(pre)
            ics = ext.get("industryCodes") or []
            if ak and ic in ics:
                ii = ics.index(ic)
                for code, s in (ext.get("data") or {}).items():
                    arr = (s or {}).get(ak) or []
                    for j in range(len(arr) - 1, -1, -1):
                        row = arr[j]
                        if isinstance(row, list) and ii < len(row) and is_num(row[ii]):
                            out[code] = row[ii]
                            avail.add(j)
                            break
            return out, avail
        for code, r in src.items():
            fv = _std_series(data, ind, r, key_field)
            if isinstance(fv, list):
                for i, v in enumerate(fv):
                    if is_num(v):
                        avail.add(i)
                for i in range(len(fv) - 1, -1, -1):
                    if is_num(fv[i]):
                        out[code] = fv[i]
                        break
    elif kind == "registry":
        rows = ((data.get(ds.get("regKey")) or {}).get("rows") or {}) if isinstance(data, dict) else {}
        idx = ind.get("idx")
        for code, row in rows.items():
            if isinstance(row, list) and idx is not None and idx < len(row) and is_num(row[idx]):
                out[code] = row[idx]
    elif kind == "census":
        if isinstance(data, dict):
            for code, row in data.items():
                v = resolve_path(row, ind["path"]) if ind.get("path") else (row.get(ind["key"]) if isinstance(row, dict) else None)
                if is_num(v):
                    out[code] = v
    elif kind == "rows":
        rows = resolve_path(data, ds.get("rowsPref") if unit == "pref" else ds.get("rowsMuni")) or {}
        suffix = ds.get("prefSuffix") if unit == "pref" else ""
        codes = PREF_CODES if unit == "pref" else MUNI_CODES
        if isinstance(rows, dict):
            for code in codes:
                row = rows.get(code + (suffix or ""))
                if row is None:
                    if ind.get("zeroAbsent"):
                        out[code] = 0
                    continue
                v = calc_value(ind, row, code, unit)
                if is_num(v):
                    out[code] = v
    elif kind == "col":
        obj = resolve_path(data, ds.get("colPath")) or {}
        metrics = obj.get("metrics") or []
        idx = ind.get("idx")
        if idx is not None and idx < len(metrics):
            metric = metrics[idx]
            if unit == "pref":
                for code, v in (metric.get("pref") or {}).items():
                    if is_num(v):
                        out[code] = v
            else:
                for code, v in zip(obj.get("codes") or [], metric.get("values") or []):
                    if is_num(v):
                        out[code] = v
    return out, avail


# ---------------------------------------------------------------- 1. 参照切れ・孤児
REF_EXT = r"(?:js|css|json|html|png|jpg|jpeg|gif|svg|ico|webp|woff2?|ttf|pmtiles|geojson|csv|txt|md|xml)"
REF_RE = re.compile(r"""["'`]([^"'`\s<>]+?\.""" + REF_EXT + r""")(?:\?[^"'`]*)?["'`]""")


def check_references():
    cat = "1. 参照切れ・孤児ファイル"
    scan_files = []
    for name in sorted(os.listdir(SITE)):
        p = os.path.join(SITE, name)
        # データJS本体（*_data.js 等）は参照元にならないので走査しない（高速化）
        if os.path.isfile(p) and name.endswith((".html", ".css")):
            scan_files.append(p)
        elif os.path.isfile(p) and name.endswith(".js") and not name.endswith(".min.js") \
                and "_data" not in name and "_stats" not in name and os.path.getsize(p) < 3_000_000 \
                and name not in ("collect2026_index.js", "reflect2026_registry.js",
                                 "reflect2026_engine.js", "reflect2026_labels.js"):
            # collect2026_index.js は collect2026_data/ 相対のファイル名一覧。
            # 実在確認は項目9 (reflect2026) で行う。ここで走査すると参照切れ誤検知になる
            scan_files.append(p)
    for sub in ("css", "learn"):
        d = os.path.join(SITE, sub)
        if os.path.isdir(d):
            for name in sorted(os.listdir(d)):
                if name.endswith((".html", ".js", ".css", ".json")):
                    scan_files.append(os.path.join(d, name))
    # bdata の索引（bidx_*.js）は限定表ファイルへの参照を持つ
    bdata_dir = os.path.join(SITE, "bdata")
    if os.path.isdir(bdata_dir):
        for name in sorted(os.listdir(bdata_dir)):
            if name.startswith("bidx_") and name.endswith(".js"):
                scan_files.append(os.path.join(bdata_dir, name))

    referenced = set()   # サイト相対パス
    broken = []
    checked = 0
    for path in scan_files:
        rel_dir = os.path.relpath(os.path.dirname(path), SITE)
        text = read_text(path)
        for m in REF_RE.finditer(text):
            ref = m.group(1)
            if ref.startswith(("http://", "https://", "//", "data:", "mailto:", "#")):
                continue
            if "${" in ref or ref.endswith("/") or "*" in ref:
                continue
            base = os.path.basename(ref)
            if base.startswith(("_", ".")) or base.startswith("compare_export."):
                continue  # 文字列連結の断片・出力ファイル名は参照ではない
            # 日本語を含むものは文章中の言及の可能性が高いので、パスらしいものだけ
            if re.search(r"[぀-ヿ一-鿿]", ref):
                continue
            checked += 1
            target = os.path.normpath(os.path.join(SITE, rel_dir, ref))
            if not os.path.exists(target):
                # サイト直下からの相対パスとして書かれている場合（bdata/bidx_*.js 等）
                alt = os.path.normpath(os.path.join(SITE, ref))
                if os.path.exists(alt):
                    target = alt
            rel = os.path.relpath(target, SITE)
            referenced.add(rel)
            if not os.path.exists(target):
                broken.append((os.path.relpath(path, SITE), ref))
    # カタログのデータファイル参照も対象
    for dsid, ds in CAT["datasets"].items():
        referenced.add(ds["file"])
        if not os.path.exists(os.path.join(SITE, ds["file"])):
            broken.append(("compare_catalog.js", ds["file"]))
    # reflect2026エンジンが遅延読み込みするファイルは参照済みとして扱う
    # （実在確認は項目9で行う）
    referenced.update(("reflect2026_labels.js", "collect2026_index.js"))
    broken = sorted(set(broken))
    for src, ref in broken:
        add(cat, "要確認", f"{src} → {ref}", "参照先ファイルが実在しない（読み込み失敗＝無言404の型）")

    # 孤児: サイト直下のデータJSで、どこからも参照されていないもの
    orphans = []
    for name in sorted(os.listdir(SITE)):
        p = os.path.join(SITE, name)
        if not os.path.isfile(p) or not name.endswith(".js"):
            continue
        if name not in referenced:
            orphans.append(name)
    # ファイル名の接頭辞がコード中に現れるものは動的生成名で読んでいる可能性が高い
    tokens = set()
    for path in scan_files:
        try:
            tokens.update(re.findall(r"[A-Za-z][A-Za-z0-9_]{3,}", read_text(path)))
        except Exception:
            pass
    token_prefixes = set()
    for tok in tokens:
        parts = tok.split("_")
        for i in range(1, len(parts)):
            token_prefixes.add("_".join(parts[:i]))
    dynamic, truly_orphan = [], []
    for name in orphans:
        stem = name[:-3]
        prefix = re.sub(r"(_[0-9a-f]{6,}|_\d+)+$", "", stem)
        if stem in tokens or (len(prefix) >= 8 and prefix in token_prefixes):
            dynamic.append(name)
        else:
            truly_orphan.append(name)
    if dynamic:
        groups = Counter(re.sub(r"(_[0-9a-f]{6,}|_\d+)+\.js$", "_*.js", n) for n in dynamic)
        for g, n in sorted(groups.items()):
            add(cat, "情報", g, f"直接参照は無いが接頭辞がコード中にあり動的読み込みの可能性が高い（{n}ファイル）")
    for name in truly_orphan:
        size = os.path.getsize(os.path.join(SITE, name))
        add(cat, "要確認", name, f"どこからも参照されていないJS（{size:,} bytes）")
    stats[cat] = {"走査ファイル": len(scan_files), "参照チェック数": checked,
                  "参照切れ": len(broken), "孤児JS": len(truly_orphan), "動的読み込み疑いJS": len(dynamic)}
    return referenced


# ---------------------------------------------------------------- 2. 年ずれ
YEAR_RE = re.compile(r"(19|20)\d{2}")


def check_years():
    cat = "2. 年ずれ"
    label_mismatch = 0
    data_year_mismatch = 0
    for dsid, ds in CAT["datasets"].items():
        # データJS側の years とカタログ years の一致（std/sform）
        if ds["kind"] in ("std", "sform"):
            data = load_data_file(ds["file"]).get(ds["global_"])
            if isinstance(data, dict) and isinstance(data.get("years"), list) and data["years"] and all(isinstance(y, int) and y > 1900 for y in data["years"]):
                if list(data["years"]) != list(ds["years"]):
                    data_year_mismatch += 1
                    add(cat, "要確認", dsid,
                        f"カタログ years={ds['years']} とデータJS years={data['years']} が不一致")
    for ind in CAT["indicators"]:
        ds = CAT["datasets"][ind["ds"]]
        years = set(ds["years"])
        if not years:
            continue
        label_years = {int(y) for y in YEAR_RE.findall(ind["label"])} if False else \
            {int(m.group(0)) for m in YEAR_RE.finditer(ind["label"])}
        # ラベル中の年が収録年に無い（例: 「2024年」なのに収録は2020年のみ）
        stray = {y for y in label_years if y not in years and 1950 <= y <= 2035
                 and f"{y}年=100" not in ind["label"] and f"{y}年以前" not in ind["label"]
                 and f"{y}年以降" not in ind["label"]}
        if stray:
            label_mismatch += 1
            add(cat, "要確認", ind["id"],
                f"指標名「{ind['label']}」の年{sorted(stray)}が収録年{sorted(years)}に無い")
    stats[cat] = {"データセット": len(CAT["datasets"]), "指標": len(CAT["indicators"]),
                  "years不一致データセット": data_year_mismatch, "指標名の年ずれ候補": label_mismatch}


# ---------------------------------------------------------------- 6. 出典・時点・定義の不明
def check_unknown():
    cat = "6. 出典・時点・定義の不明"
    def_unknown = [i for i in CAT["indicators"] if "不明" in (i.get("defn") or "")]
    def_empty = [i for i in CAT["indicators"] if not (i.get("defn") or "").strip()]
    survey_unknown = [d for d, v in CAT["datasets"].items()
                      if "不明" in (v.get("survey") or "") or not (v.get("survey") or "").strip()]
    date_unknown = [d for d, v in CAT["datasets"].items()
                    if "不明" in (v.get("date") or "") or not (v.get("date") or "").strip()]
    for i in def_unknown:
        add(cat, "要確認", i["id"], f"定義に「不明」を含む: {i['label']} / {(i.get('defn') or '')[:80]}")
    for i in def_empty:
        add(cat, "要確認", i["id"], f"定義が空: {i['label']}")
    for d in survey_unknown:
        add(cat, "要確認", d, f"出典（survey）が不明/空: {CAT['datasets'][d].get('survey')!r}")
    for d in date_unknown:
        add(cat, "要確認", d, f"時点（date）が不明/空: {CAT['datasets'][d].get('date')!r}")
    stats[cat] = {"指標": len(CAT["indicators"]), "定義不明": len(def_unknown), "定義空": len(def_empty),
                  "出典不明データセット": len(survey_unknown), "時点不明データセット": len(date_unknown)}


# ---------------------------------------------------------------- 7. 件数の整合
def check_counts():
    cat = "7. 件数の整合"
    notes = {}
    n_ind = len(CAT["indicators"])
    n_ds = len(CAT["datasets"])
    notes["比較カタログ指標"] = n_ind
    notes["比較カタログ データセット"] = n_ds
    notes["自治体マスター"] = len(MUNI_CODES)
    notes["都道府県"] = len(PREF_CODES)

    # 検索ページ表示（指標3,531件・ことば330語・全26ページ等）を機械抽出して突合
    search_path = os.path.join(SITE, "search.html")
    if os.path.exists(search_path):
        text = read_text(search_path)
        for pat, actual, label in [
            (r"指標([\d,]+)件", n_ind, "検索ページの指標件数"),
            (r"ことば([\d,]+)語", None, "検索ページのことば数"),
            (r"全(\d+)ページ", None, "検索ページのページ数"),
        ]:
            shown = {int(x.replace(",", "")) for x in re.findall(pat, text)}
            if label.endswith("ことば数"):
                gpath = os.path.join(SITE, "learn", "glossary.json")
                actual = len(json.loads(read_text(gpath))) if os.path.exists(gpath) else None
            if label.endswith("ページ数"):
                # search.html 自身の生成スクリプトが数えた対象は不明なため、
                # サイト直下HTML数と比較し、定義差の可能性を明記する
                actual = len([n for n in os.listdir(SITE) if n.endswith(".html")])
            notes[label + "（表示）"] = sorted(shown)
            notes[label + "（実数）"] = actual
            if actual is not None and shown and actual not in shown:
                add(cat, "要確認", label, f"表示{sorted(shown)} と実数{actual} が不一致"
                    + ("（数え方の定義が違う可能性あり）" if "ページ" in label else ""))

    # 学習ページのことば数表示
    learn_path = os.path.join(SITE, "learn.html")
    gpath = os.path.join(SITE, "learn", "glossary.json")
    if os.path.exists(learn_path) and os.path.exists(gpath):
        actual = len(json.loads(read_text(gpath)))
        shown = {int(x.replace(",", "")) for x in re.findall(r"(\d+)語", read_text(learn_path))}
        notes["学習ページことば表示"] = sorted(shown)
        notes["学習ページことば実数"] = actual
        if shown and actual not in shown:
            add(cat, "要確認", "学習ページのことば数", f"表示{sorted(shown)} と実数{actual} が不一致")

    # ホームの指標件数（少なくカウント定義のためカタログ総数とは一致しないのが正常。
    # 表示内部の合計 1次+2次+推計 = 総数 だけ機械確認する）
    index_path = os.path.join(SITE, "index.html")
    if os.path.exists(index_path):
        text = read_text(index_path)
        m = re.search(r"([\d,]+)件（少なくカウント。1次([\d,]+)・2次([\d,]+)・推計([\d,]+)）", text)
        if m:
            total, a, b, c = [int(x.replace(",", "")) for x in m.groups()]
            notes["ホーム少なくカウント"] = total
            notes["ホーム内訳合計"] = a + b + c
            if total != a + b + c:
                add(cat, "要確認", "ホーム指標件数の内訳",
                    f"表示総数{total:,} と内訳合計{a + b + c:,}（1次{a:,}・2次{b:,}・推計{c:,}）が不一致")
        else:
            add(cat, "突合不可", "ホーム指標件数", "「少なくカウント」表示のパターンが見つからず機械突合できない")
    stats[cat] = notes


# ---------------------------------------------------------------- 8. 自治体コード
def collect_codes(ds):
    """データセット内の自治体コード集合（市区町村側・都道府県側）を集める。"""
    data_all = load_data_file(ds["file"])
    data = data_all.get(ds["global_"])
    muni_codes, pref_codes = set(), set()
    if data is None:
        return muni_codes, pref_codes
    kind = ds["kind"]
    if kind in ("std", "sform") and isinstance(data, dict):
        muni_codes |= set((data.get("muni") or {}).keys())
        pref_codes |= set((data.get("pref") or {}).keys())
    elif kind == "registry" and isinstance(data, dict):
        for reg in data.values():
            if isinstance(reg, dict):
                muni_codes |= set((reg.get("rows") or {}).keys())
    elif kind == "census" and isinstance(data, dict):
        muni_codes |= set(data.keys())
    elif kind == "rows":
        rows_m = (resolve_path(data, ds["rowsMuni"]) or {}) if ds.get("rowsMuni") is not None else {}
        rows_p = (resolve_path(data, ds["rowsPref"]) or {}) if ds.get("rowsPref") is not None else {}
        if isinstance(rows_m, dict):
            muni_codes |= set(rows_m.keys())
        if isinstance(rows_p, dict):
            suffix = ds.get("prefSuffix") or ""
            pref_codes |= {k[:-len(suffix)] if suffix and k.endswith(suffix) else k for k in rows_p.keys()}
    elif kind == "col":
        obj = resolve_path(data, ds.get("colPath")) or {}
        muni_codes |= set(obj.get("codes") or [])
        for metric in obj.get("metrics") or []:
            pref_codes |= set((metric.get("pref") or {}).keys())
    return muni_codes, pref_codes


def check_codes():
    cat = "8. 自治体コード"
    unknown_total = 0
    dup_muni = [c for c, n in Counter(MUNI_CODES).items() if n > 1]
    for c in dup_muni:
        add(cat, "要確認", c, "自治体マスター内でコードが重複")
    for dsid, ds in CAT["datasets"].items():
        muni_codes, pref_codes = collect_codes(ds)
        for code in sorted(muni_codes):
            if code not in KNOWN_CODES:
                unknown_total += 1
                add(cat, "要確認", dsid, f"マスターに無い市区町村コード: {code}")
        for code in sorted(pref_codes):
            if code not in PREF_SET and code not in AGG_CODES and code not in SEIREI:
                unknown_total += 1
                add(cat, "要確認", dsid, f"マスターに無い都道府県コード: {code}")
    stats[cat] = {"自治体マスター": len(MUNI_CODES), "都道府県": len(PREF_CODES),
                  "政令市コード許容": len(SEIREI), "マスター重複": len(dup_muni),
                  "未知コード": unknown_total}


# ---------------------------------------------------------------- 3/4/5. 値の検査
RATIO_WORDS = ("率", "割合", "比率", "指数", "平均", "密度", "当たり", "あたり", "一人", "1人",
               "世帯当たり", "中央値", "順位", "偏差値", "倍率", "シェア", "構成比", "死亡比",
               "係数", "特化係数", "ジニ", "エンゲル")
NEG_OK_WORDS = ("増減", "差", "収支", "損益", "赤字", "黒字", "純", "変動", "変化", "残高の増減",
                "気温", "標高", "水位", "緯度", "経度", "傾き", "相関", "偏差",
                "付加価値", "総生産", "貿易", "経常収支", "財政収支", "資金過不足",
                "所得", "投資額", "貯蓄", "純貸出", "純借入", "超過数", "増加数", "支出", "帰属")


def is_ratio_like(ind):
    unit = ind.get("unit") or ""
    label = ind.get("label") or ""
    if unit in ("%", "％", "‰", "倍", "ポイント", "pt"):
        return True
    return any(w in label for w in RATIO_WORDS)


def check_values():
    cat_total = "3. 合計の不一致（都道府県値 vs 市区町村合計）"
    cat_missing = "4. 全欠測・空指標・0埋め疑い"
    cat_range = "5. 範囲外・異常値"
    pref_of_muni = {c: c[:2] for c in MUNI_CODES}
    muni_by_pref = defaultdict(list)
    for c in MUNI_CODES:
        muni_by_pref[c[:2]].append(c)

    total_checked = 0          # 突合できた（都道府県×指標）組
    total_mismatch = 0
    unmatchable = Counter()    # 突合不可の理由別（指標単位）
    empty_ind = 0
    same_ind = 0
    zero_suspect = 0
    low_cov = 0
    range_pct = 0
    negative = 0
    nan_files = 0

    # NaN / Infinity トークンの生スキャン（データファイル単位）
    for dsid, ds in CAT["datasets"].items():
        path = os.path.join(SITE, ds["file"])
        if not os.path.exists(path):
            continue
        text = read_text(path)
        n_nan = len(re.findall(r"(?<![\w$])NaN(?![\w$])", text))
        n_inf = len(re.findall(r"(?<![\w$])Infinity(?![\w$])", text))
        if n_nan or n_inf:
            nan_files += 1
            add(cat_range, "要確認", ds["file"],
                f"NaN {n_nan}件 / Infinity {n_inf}件のトークンを含む（表示側で欠測扱いになるか要確認）")

    for ind in CAT["indicators"]:
        ds = CAT["datasets"][ind["ds"]]
        muni_vals, avail_m = get_values(ind, "muni") if ds.get("hasMuni") else ({}, None)
        pref_vals, avail_p = get_values(ind, "pref") if ds.get("hasPref") else ({}, None)
        # マスター外コード（政令市等）は市区町村合計から除く（区側で数えるため二重計上防止）
        muni_in = {c: v for c, v in muni_vals.items() if c in MUNI_SET}
        pref_in = {c: v for c, v in pref_vals.items() if c in PREF_SET}

        # ---- 4. 全欠測・全部同じ・0埋め疑い（市区町村側がある指標のみ）
        if ds.get("hasMuni") and ind.get("unitLevel") != "pref":
            if not muni_in:
                empty_ind += 1
                add(cat_missing, "要確認", ind["id"],
                    f"市区町村の値が1件も無い（全欠測）: {ind['label']}")
            else:
                vals = list(muni_in.values())
                if len(vals) >= 10 and len(set(vals)) == 1:
                    same_ind += 1
                    add(cat_missing, "要確認", ind["id"],
                        f"全{len(vals)}自治体で値が同一（{vals[0]}）: {ind['label']}")
                zero_n = sum(1 for v in vals if v == 0)
                if len(vals) >= 100 and zero_n / len(vals) >= 0.9 and not ind.get("zeroAbsent"):
                    zero_suspect += 1
                    add(cat_missing, "要確認", ind["id"],
                        f"0が{zero_n}/{len(vals)}自治体（{zero_n / len(vals) * 100:.1f}%）。対象外の0埋めでないか要確認: {ind['label']}")
                if 0 < len(vals) < 10:
                    low_cov += 1
                    add(cat_missing, "情報", ind["id"],
                        f"市区町村の値が{len(vals)}件のみ（特定都市のみの統計なら正常）: {ind['label']}")

        # ---- 5. 範囲外
        unit = ind.get("unit") or ""
        label = ind.get("label") or ""
        all_vals = list(muni_in.values()) + list(pref_in.values())
        if unit in ("%", "％") and not any(w in label for w in ("比率", "自給率", "前年比", "増減率", "伸び率", "変化率",
                "被覆率", "検挙率", "受診率", "変動率", "増加率", "超過率", "循環率")):  # 定義上100%超・負があり得るものは除外
            bad = [v for v in all_vals if v < 0 or v > 100]
            if bad:
                range_pct += 1
                add(cat_range, "要確認", ind["id"],
                    f"割合（%）が0〜100の外: 最小{min(bad)} 最大{max(bad)}（{len(bad)}件）: {label}")
        if not is_ratio_like(ind) and not any(w in label for w in NEG_OK_WORDS):
            bad = [v for v in all_vals if v < 0]
            if bad:
                negative += 1
                add(cat_range, "要確認", ind["id"],
                    f"負値があり得ないはずの指標に負値: 最小{min(bad)}（{len(bad)}件）: {label}（単位{unit}）")

        # ---- 3. 合計突合
        if not ds.get("hasMuni") or not ds.get("hasPref"):
            unmatchable["市区町村・都道府県のどちらか一方のみ収録"] += 1
            continue
        if is_ratio_like(ind):
            unmatchable["割合・平均・指数等で単純合計できない"] += 1
            continue
        if not muni_in or not pref_in:
            unmatchable["値が無い"] += 1
            continue
        # std/sform で市区町村と都道府県の「最新で値のある年」がずれる場合は突合しない
        if avail_m and avail_p and max(avail_m) != max(avail_p):
            unmatchable["市区町村と都道府県で最新収録年がずれる"] += 1
            continue
        # 政令市が市単位で収録されている指標は、市値を足し、その市の区は除く（二重計上防止）
        seirei_vals = {c: v for c, v in muni_vals.items() if c in SEIREI}
        checked_here = 0
        mismatches = []
        for pref in PREF_CODES:
            if pref not in pref_in:
                continue
            codes = muni_by_pref[pref]
            have = [c for c in codes if c in muni_in]
            extra = 0.0
            covered = len(have)
            for scode, sval in seirei_vals.items():
                if scode[:2] != pref:
                    continue
                wards = [c for c in codes if MUNI_NAME.get(c, "").startswith(SEIREI_NAMES[scode])]
                ward_have = [c for c in wards if c in muni_in]
                if len(ward_have) < len(wards):  # 区が揃っていない＝市単位収録とみなす
                    extra += sval - sum(muni_in[c] for c in ward_have)
                    covered += len(wards) - len(ward_have)
            # カバー率が低い県は秘匿・対象外の可能性が高く突合しない
            if covered < max(1, int(len(codes) * 0.9)):
                continue
            s = sum(muni_in[c] for c in have) + extra
            p = pref_in[pref]
            checked_here += 1
            total_checked += 1
            denom = max(abs(p), abs(s), 1e-9)
            rel = abs(s - p) / denom
            if rel > 0.01 and abs(s - p) > 1:
                mismatches.append((rel, pref, s, p, covered, len(codes)))
        if mismatches:
            total_mismatch += len(mismatches)
            mismatches.sort(reverse=True)
            rel, pref, s, p, covered, ncodes = mismatches[0]
            add(cat_total, "要確認", ind["id"],
                f"差1%超が{len(mismatches)}県。最大は都道府県コード{pref}: 市区町村合計{s:,.1f}"
                f"（{covered}/{ncodes}自治体分） vs 都道府県値{p:,.1f}、差{rel * 100:.1f}%。"
                f"秘匿・対象外・時点差・都道府県自身分（ふるさと納税等）で説明できる場合あり: {label}（単位{unit}）")
        if checked_here == 0:
            unmatchable["市区町村カバー率90%以上の県が無い（秘匿・対象外の可能性）"] += 1

    for reason, n in unmatchable.items():
        add(cat_total, "突合不可", reason, f"{n}指標")
    stats[cat_total] = {"突合できた組（県×指標）": total_checked, "差1%超の組": total_mismatch,
                        "突合不可指標": sum(unmatchable.values())}
    stats[cat_missing] = {"全欠測": empty_ind, "全部同じ値": same_ind,
                          "0が90%以上": zero_suspect, "値10件未満（情報）": low_cov}
    stats[cat_range] = {"割合0〜100外": range_pct, "負値": negative, "NaN/Infinity含むファイル": nan_files}


# ---------------------------------------------------------------- reflect2026読み込み
def check_reflect():
    """新規データ(reflect2026)の読み込みタグが全対象ページに残っているか。
    audit_mの全HTML同梱でタグが消えた事故(2026-12-27)の再発防止。"""
    cat = "9. reflect2026読み込みタグ"
    reg_path = os.path.join(SITE, "reflect2026_registry.js")
    if not os.path.exists(reg_path):
        add(cat, "要確認", "reflect2026_registry.js", "レジストリが実在しない（新規データが表示されない）")
        stats[cat] = {"対象ページ": 0, "タグ欠落": 1}
        return
    s = read_text(reg_path)
    try:
        reg = json.loads(s[s.index("{"):s.rindex("}") + 1])
    except Exception as e:
        add(cat, "要確認", "reflect2026_registry.js", f"JSONとして読めない: {e}")
        stats[cat] = {"対象ページ": 0, "タグ欠落": 1}
        return
    pages = reg.get("pages", {})
    missing_tag = 0
    items = 0
    missing_data = 0
    for page, pv in pages.items():
        html_path = os.path.join(SITE, page)
        if not os.path.exists(html_path):
            add(cat, "要確認", page, "レジストリ対象ページのHTMLが実在しない")
            missing_tag += 1
            continue
        html = read_text(html_path)
        for fname in ("reflect2026_registry.js", "reflect2026_engine.js"):
            if fname not in html:
                add(cat, "要確認", page,
                    f"{fname} の読み込みタグが無い（全HTML同梱の上書きで消えた疑い）")
                missing_tag += 1
        for n, it in (pv.get("items") or {}).items():
            items += 1
            for k in ("js", "js4"):
                if it.get(k) and not os.path.exists(os.path.join(SITE, "collect2026_data", it[k])):
                    add(cat, "要確認", f"{page}:{n}",
                        f"データファイル collect2026_data/{it[k]} が実在しない")
                    missing_data += 1
            if it.get("displayJs") and not os.path.exists(os.path.join(SITE, it["displayJs"])):
                add(cat, "要確認", f"{page}:{n}",
                    f"表示用ファイル {it['displayJs']} が実在しない")
                missing_data += 1
    for fname in ("reflect2026_engine.js", "reflect2026_labels.js", "collect2026_index.js"):
        if not os.path.exists(os.path.join(SITE, fname)):
            add(cat, "要確認", fname, "ファイルが実在しない")
            missing_tag += 1
    stats[cat] = {"対象ページ": len(pages), "新規データ": items,
                  "タグ・ファイル欠落": missing_tag, "データファイル欠落": missing_data}


# ---------------------------------------------------------------- レポート
CATEGORIES = [
    "1. 参照切れ・孤児ファイル",
    "2. 年ずれ",
    "3. 合計の不一致（都道府県値 vs 市区町村合計）",
    "4. 全欠測・空指標・0埋め疑い",
    "5. 範囲外・異常値",
    "6. 出典・時点・定義の不明",
    "7. 件数の整合",
    "8. 自治体コード",
    "9. reflect2026読み込みタグ",
]


def main():
    print(f"検査対象: {SITE}")
    check_references()
    print("1. 参照切れ・孤児 完了")
    check_years()
    print("2. 年ずれ 完了")
    check_values()
    print("3/4/5. 値の検査 完了")
    check_unknown()
    print("6. 出典・時点・定義 完了")
    check_counts()
    print("7. 件数 完了")
    check_codes()
    print("8. 自治体コード 完了")
    check_reflect()
    print("9. reflect2026読み込みタグ 完了")

    by_cat = defaultdict(list)
    for f in findings:
        by_cat[f["category"]].append(f)

    lines = []
    lines.append(f"# 地理DB データ自動検査レポート（{TODAY}）")
    lines.append("")
    lines.append(f"- 検査対象: `{SITE}`")
    lines.append(f"- 比較カタログ: 指標{len(CAT['indicators']):,}件 / データセット{len(CAT['datasets'])}件 / "
                 f"自治体{len(MUNI_CODES):,}件 / 都道府県{len(PREF_CODES)}件")
    lines.append("- サイト本体は変更していない（検査と報告のみ）。数値はすべて機械的に数えたもの。")
    lines.append("- 「要確認」は誤りと断定したものではない。秘匿・対象外・時点差・定義差で説明できる場合がある。")
    lines.append("")
    lines.append("## サマリ")
    lines.append("")
    lines.append("| 項目 | 要確認 | 突合不可 | 情報 |")
    lines.append("|---|---:|---:|---:|")
    for cat in CATEGORIES:
        fs = by_cat.get(cat, [])
        lines.append(f"| {cat} | {sum(1 for f in fs if f['status'] == '要確認')} | "
                     f"{sum(1 for f in fs if f['status'] == '突合不可')} | "
                     f"{sum(1 for f in fs if f['status'] == '情報')} |")
    lines.append("")
    for cat in CATEGORIES:
        fs = by_cat.get(cat, [])
        lines.append(f"## {cat}")
        lines.append("")
        st = stats.get(cat, {})
        if st:
            lines.append("機械集計: " + " / ".join(f"{k}={v}" for k, v in st.items()))
            lines.append("")
        warn = [f for f in fs if f["status"] == "要確認"]
        if not warn:
            lines.append("問題なし（要確認0件）。")
            lines.append("")
        else:
            lines.append(f"要確認 {len(warn)}件（代表例。全件はCSV参照）:")
            lines.append("")
            for f in warn[:15]:
                lines.append(f"- `{f['item']}` — {f['detail']}")
            if len(warn) > 15:
                lines.append(f"- …ほか{len(warn) - 15}件（CSVに全件）")
            lines.append("")
        for f in fs:
            if f["status"] == "突合不可":
                lines.append(f"- 突合不可: `{f['item']}` — {f['detail']}")
        info = [f for f in fs if f["status"] == "情報"]
        if info:
            lines.append(f"- 情報 {len(info)}件（CSV参照。特定都市のみの統計等、正常な場合が多い）")
        lines.append("")

    report_path = os.path.join(OUT, f"geo_data_audit_{TODAY}.md")
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    csv_path = os.path.join(OUT, f"geo_data_audit_{TODAY}_findings.csv")
    with open(csv_path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["項目", "区分", "対象", "内容"])
        for fnd in findings:
            w.writerow([fnd["category"], fnd["status"], fnd["item"], fnd["detail"]])
    print(f"レポート: {report_path}")
    print(f"CSV: {csv_path}")
    print(f"要確認 {sum(1 for f in findings if f['status'] == '要確認')}件 / "
          f"突合不可 {sum(1 for f in findings if f['status'] == '突合不可')}件 / "
          f"情報 {sum(1 for f in findings if f['status'] == '情報')}件")


if __name__ == "__main__":
    main()
