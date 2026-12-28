#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
データ収録状況・欠測一覧ページ用データ生成 (coverage v1227c2)
比較カタログ (compare_catalog.js) と実データJSから、指標ごとのカバー数・
欠測自治体リスト・分野/データセット集計を機械的に生成する。手書き数値なし。
値の取り出しはデータ自動検査 (work/data_audit/data_audit.py) の get_values を
そのまま再利用し、検査結果（全欠測434指標等）と定義を一致させる。

使い方: python tools/build_coverage.py [サイトフォルダ]
出力: coverage_data.js（指標サマリ、ページ表示時に読み込み）
      coverage_missing.js（欠測自治体リスト、詳細を開いた時に遅延読み込み）
"""
import base64
import json
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import date

SITE = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.argv = [sys.argv[0], SITE, os.path.join(SITE, "work", "data_audit", "out")]
sys.path.insert(0, os.path.join(SITE, "work", "data_audit"))
import data_audit as A  # noqa: E402  (カタログ読み込みと get_values の再利用)

YEAR_RE = re.compile(r"(?:19|20)\d{2}")


def latest_year(ds, ind):
    """収録最新年。years配列→時点文字列→指標名の順に機械抽出。無ければ None。"""
    if ds.get("years"):
        return max(ds["years"])
    ys = [int(y) for y in YEAR_RE.findall(ds.get("date") or "")]
    if ys:
        return max(ys)
    ys = [int(y) for y in YEAR_RE.findall(ind["label"])]
    return max(ys) if ys else None


def encode_missing(idxs):
    """欠測インデックス列を run (開始差分, 長さ) の varint 列→base64 に圧縮。"""
    if not idxs:
        return ""
    runs = []
    for i in idxs:
        if runs and i == runs[-1][0] + runs[-1][1]:
            runs[-1][1] += 1
        else:
            runs.append([i, 1])
    buf = bytearray()
    prev_end = 0
    for start, length in runs:
        for v in (start - prev_end, length):
            while True:
                b = v & 0x7F
                v >>= 7
                if v:
                    buf.append(b | 0x80)
                else:
                    buf.append(b)
                    break
        prev_end = start + length
    return base64.b64encode(bytes(buf)).decode("ascii")


def main():
    fields = []
    field_idx = {}
    ds_ids = list(A.CAT["datasets"].keys())
    ds_idx = {d: i for i, d in enumerate(ds_ids)}
    for d in ds_ids:
        f = A.CAT["datasets"][d].get("field") or "その他"
        if f not in field_idx:
            field_idx[f] = len(fields)
            fields.append(f)

    indicators = []   # [label, dsIdx, tag, unit, cov, denom, unitCode, latestYear, group, extra]
    missing = {}      # indicator index -> encoded missing list (partial only)
    # unitCode: 0=市区町村 1=都道府県 2=単位未設定(実データは市区町村コード)
    #           3=単位未設定(実データは都道府県コード) 4=単位未設定(政令市・区部のみ)
    stats = Counter()
    buckets = Counter()
    for n, ind in enumerate(A.CAT["indicators"]):
        ds = A.CAT["datasets"][ind["ds"]]
        extra = 0  # 政令市本体コードで値がある数（市区町村単位の指標のみ）
        if ind.get("unitLevel") == "pref" or (not ds.get("hasMuni") and ds.get("hasPref")):
            vals, _ = A.get_values(ind, "pref")
            present = [c for c in A.PREF_CODES if c in vals]
            denom, unit_code = len(A.PREF_CODES), 1
            miss = [i for i, c in enumerate(A.PREF_CODES) if c not in vals]
        elif ds.get("hasMuni"):
            vals, _ = A.get_values(ind, "muni")
            present = [c for c in A.MUNI_CODES if c in vals]
            denom, unit_code = len(A.MUNI_CODES), 0
            miss = [i for i, c in enumerate(A.MUNI_CODES) if c not in vals]
            extra = len([c for c in vals if c in A.SEIREI])
        else:
            # カタログ上は市区町村・都道府県どちらでも選択できない（比較ページで到達不可）。
            # 実データのコード範囲でカバーを数え、その旨を unitCode で区別する。
            vals, _ = A.get_values(ind, "muni")
            muni_present = [c for c in A.MUNI_CODES if c in vals]
            pref_present = [c for c in A.PREF_CODES if c in vals]
            if muni_present:
                present, denom, unit_code = muni_present, len(A.MUNI_CODES), 2
                miss = [i for i, c in enumerate(A.MUNI_CODES) if c not in vals]
                extra = len([c for c in vals if c in A.SEIREI])
            elif pref_present:
                present, denom, unit_code = pref_present, len(A.PREF_CODES), 3
                miss = [i for i, c in enumerate(A.PREF_CODES) if c not in vals]
            else:
                present = [c for c in vals if c in A.SEIREI or c == "13100"]
                denom, unit_code = 21, 4
                miss = []
            stats["unit_unset"] += 1
        cov = len(present)
        if cov == 0:
            stats[f"allmissing_unit{unit_code}"] += 1
        if unit_code == 0:
            p = cov / denom * 100
            b = ("0" if p == 0 else "<10" if p < 10 else "10-50" if p < 50 else
                 "50-90" if p < 90 else "90-99" if p < 99 else "99-<100" if p < 100 else "100")
            buckets[b] += 1
        if 0 < cov < denom and miss:
            missing[n] = encode_missing(miss)
        indicators.append([
            ind["label"], ds_idx[ind["ds"]],
            ind["tag"] if ind["tag"] in (1, 2) else 3,  # 3=推計
            ind.get("unit") or "", cov, denom, unit_code,
            latest_year(ds, ind), ind.get("group") or "", extra,
            1 if ind.get("zeroAbsent") else 0,
        ])

    datasets = []
    ds_ind = defaultdict(list)
    for n, row in enumerate(indicators):
        ds_ind[row[1]].append(n)
    for d in ds_ids:
        ds = A.CAT["datasets"][d]
        rows = [indicators[n] for n in ds_ind[ds_idx[d]]]
        covs = [r[4] / r[5] for r in rows] if rows else []
        years = [r[7] for r in rows if r[7]]
        datasets.append([
            field_idx[ds.get("field") or "その他"], ds.get("survey") or "",
            ds.get("date") or "", max(ds["years"]) if ds.get("years") else (max(years) if years else None),
            len(rows), round(sum(covs) / len(covs) * 100, 1) if covs else None,
            sum(1 for r in rows if r[4] == 0), d,
        ])

    field_stats = []
    for f in fields:
        rows = [r for r in indicators if fields[datasets[r[1]][0]] == f]
        covs = [r[4] / r[5] for r in rows]
        years = [r[7] for r in rows if r[7]]
        field_stats.append([
            f, len(rows),
            len([d for d in datasets if fields[d[0]] == f]),
            round(sum(covs) / len(covs) * 100, 1) if covs else None,
            sum(1 for r in rows if r[4] == 0),
            max(years) if years else None, min(years) if years else None,
        ])

    summary = {
        "generated": date.today().isoformat(),
        "indicators": len(indicators),
        "datasets": len(datasets),
        "muni": len(A.MUNI_CODES),
        "pref": len(A.PREF_CODES),
        "unitMuni": sum(1 for r in indicators if r[6] == 0),
        "unitPref": sum(1 for r in indicators if r[6] == 1),
        "unitUnset": stats["unit_unset"],
        "allMissingMuni": stats["allmissing_unit0"],
        "allMissingPref": stats["allmissing_unit1"],
        "buckets": [buckets[b] for b in ("0", "<10", "10-50", "50-90", "90-99", "99-<100", "100")],
        "yearUnknown": sum(1 for r in indicators if not r[7]),
        "oldDatasets": sum(1 for d in datasets if d[3] and d[3] <= 2015),
    }
    data = {
        "version": "coverage v1227c2",
        "summary": summary,
        "fields": fields,
        "datasets": datasets,
        "fieldStats": field_stats,
        "indicators": indicators,
    }
    # 自治体名は欠測リスト表示時だけ必要なので遅延読み込み側へ入れる
    missing_data = {
        "missing": missing,
        "muni": A.CAT["muni"],
        "prefNames": [next((m[2] for m in A.CAT["muni"] if m[0][:2] == p), p) for p in A.PREF_CODES],
    }
    out1 = os.path.join(SITE, "coverage_data.js")
    with open(out1, "w", encoding="utf-8") as fh:
        fh.write("/* データ収録状況・欠測一覧 生成データ coverage v1227c2。"
                 "tools/build_coverage.py で再生成。手で編集しない。 */\n")
        fh.write("window.COVERAGE=")
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    out2 = os.path.join(SITE, "coverage_missing.js")
    with open(out2, "w", encoding="utf-8") as fh:
        fh.write("/* 欠測自治体リスト coverage v1227c2。詳細を開いた時に遅延読み込み。"
                 "tools/build_coverage.py で再生成。 */\n")
        fh.write("window.COVERAGE_MISSING=")
        json.dump(missing_data, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(json.dumps(summary, ensure_ascii=False))
    print(f"coverage_data.js {os.path.getsize(out1):,} bytes")
    print(f"coverage_missing.js {os.path.getsize(out2):,} bytes "
          f"({len(missing)} indicators with partial missing)")


if __name__ == "__main__":
    main()
