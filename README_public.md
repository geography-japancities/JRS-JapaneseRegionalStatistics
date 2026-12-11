# 地理データベース 公開用ファイル一式（2026-12-11）

GitHub Pages へそのまま置ける一式です。`index.html` が入口で、大タブ12ページ
（地域区分／自然・地形／土地利用／地価／施設／交通／観光／教育／医療・介護／
人口・世帯／住宅・土地／経済）と、遅延読み込みのデータJS、favicon
（favicon.svg / favicon.png / apple-touch-icon.png）を含みます。

## 容量（実測）

- 合計 267ファイル・約558MB（0.52GiB）。GitHub Pages の目安1GB以内。
- 最大ファイルは hazard_poly_sediment_part4.js の約30MB。
  GitHub の1ファイル上限100MB・警告ライン50MBのどちらも下回ります。

## 災害ポリゴンの分割について

- 土砂災害警戒区域 hazard_poly_sediment.js（約113MB）は上限超過のため
  hazard_poly_sediment_part1〜4.js（各約28〜30MB）に分割しました。
- 津波 hazard_poly_tsunami.js（約71MB）も警告回避のため
  hazard_poly_tsunami_part1〜3.js（各約21〜28MB）に分割しました。
- 分割は feature 単位で、順序・内容とも元のファイルと完全一致を検証済みです。
  region_map.html のローダーが全partを順に読み込みます。
- 元の巨大ファイル2本はこのzipに含めていません（ローカルには残してあります）。
  ローカルで使う場合も分割版でそのまま動作します。
- 区域ポリゴンは選択したときだけ読み込みます。土砂は合計約113MB
  （gzip転送で約25MB）、津波は約71MB（同約12MB）あるため、
  初回表示には数秒〜十数秒かかることがあります。

## 含めていないもの

- map_viewer.html（Supabase確認用の内部ツール。公開ページからリンクなし）
- DBバッチのCSV・SQL（従来どおり単体で渡すもの）
- census_graph_population_hist.js は、2000年より前の人口系列が未収録である旨を
  明記した空ファイルです（公開時の404回避のため）。
