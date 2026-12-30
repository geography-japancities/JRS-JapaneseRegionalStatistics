#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""JRS Gemini60項目まわりの自動検査（2026-12-29）。
参照切れ・reflectタグ・版表示・サイトマップ網羅・OGP・容量上限を機械確認する。
使い方: python3 tools/gemini60_audit.py [サイトフォルダ]  終了コード0=ALL OK
"""
import glob, os, re, sys

root = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(root)
pages = sorted(os.path.basename(p) for p in glob.glob('*.html'))
fails = []

# 1) ローカル参照（src/hrefの相対ファイル）が存在するか
ref_re = re.compile(r'(?:src|href)="([^"#]+)"')
for p in pages:
    html = open(p, encoding='utf-8', errors='ignore').read()
    for ref in ref_re.findall(html):
        if ref.startswith(('http://', 'https://', '//', 'data:', 'mailto:', 'javascript:', "'", '+')) or "'" in ref or '+' in ref:
            continue
        path = ref.split('?')[0].split('#')[0]
        if path and not os.path.exists(path):
            fails.append(f'参照切れ {p} -> {ref}')

# 2) reflect2026読み込みタグは18ページ
n_reflect = sum(1 for p in pages if 'reflect2026_engine' in open(p, encoding='utf-8', errors='ignore').read())
if n_reflect != 18:
    fails.append(f'reflectタグ {n_reflect}ページ（期待18）')

# 3) 版表示は jrs_ui_tidy.js の VER 1箇所
tidy = open('jrs_ui_tidy.js', encoding='utf-8').read()
vers = re.findall(r"var VER='(JRS\.ver\.\d+)'", tidy)
if len(vers) != 1:
    fails.append(f'版表示の定義が{len(vers)}箇所')

# 4) サイトマップが全ページを網羅
sm = open('sitemap.xml', encoding='utf-8').read() if os.path.exists('sitemap.xml') else ''
for p in pages:
    if p != 'index.html' and p not in sm:
        fails.append(f'サイトマップ欠落 {p}')

# 5) 各ページに title / description / og:title
for p in pages:
    html = open(p, encoding='utf-8', errors='ignore').read()
    for tag in ('<title>', 'name="description"', 'property="og:title"'):
        if tag not in html:
            fails.append(f'メタ欠落 {p} {tag}')

# 6) 25MiB超ファイルなし（Cloudflare Pages上限）
for entry in os.scandir('.'):
    if entry.is_file() and not entry.name.endswith('.zip') and entry.stat().st_size > 25 * 1024 * 1024:
        fails.append(f'25MiB超 {entry.name}')

# 7) 外部送信系の混入チェック（アクセス解析タグ）
for p in pages:
    html = open(p, encoding='utf-8', errors='ignore').read()
    for bad in ('googletagmanager', 'google-analytics', 'gtag('):
        if bad in html:
            fails.append(f'アクセス解析タグ混入 {p} {bad}')

print(f'ページ{len(pages)} reflect{n_reflect} 版{vers}')
if fails:
    print('NG', len(fails))
    for f in fails[:50]:
        print(' -', f)
    sys.exit(1)
print('ALL OK')
