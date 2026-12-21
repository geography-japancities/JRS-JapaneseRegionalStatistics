地理データベース 併合zip（2026-12-21）
==============================================
plugin7_pre1980（geo_site_20261221_plugin7_pre1980.zip）適用済み土台の上に、
公開フォルダ直下へ上書き・追加コピーする用。展開後はCtrl+F5。
単体の公開一式ではありません。DB CSV・SQLは含めず単体のままです
（batch83・batch84は別途単体納品済み。今回の修正分にDBバッチは不要）。

含めた範囲（上書き順）
1. サイトマップ階層式（sitemap、大タブ→中タブ→小タブ）
2. 背景・フォント（bg_font、等高線背景・輪郭・しっぽり明朝・IBM Plex Mono）
3. 指標数カウント定義（count、3,203指標の定義明記）
4. ホーム都道府県フォーカス作り直し（focusmap v1221f1、地図選択）
5. 1980年以前確定分＋1975年全県（pre1980_1975all、目印 census pre1980 v1221b）
6. 比較ページ修正13件（comparefix、compare_readings.js同梱必須）
7. 自治体の変遷 年代選択（transition_years、目印 region v1221ty。
   1950〜2020年の14基準日の行政区域ポリゴンを遅延読み込み）
8. サイトマップ吹き出しずれ修正（sitemap v1221s2、index.html最新版。
   focusmap・bg・count・階層展開はすべて残存確認済み）

併合時の調整
- region_map.htmlは年代選択版を採用し、背景等高線クラス（geo-bg-contour）の
  残存を確認済み
- 共通CSS読み込み番号を全HTMLで css/common.css?v=20261221m1 に統一
  （bg_font READMEの「併合時に揃える」に対応）

目印: sitemap v1221s2 / focusmap v1221f1 / bg v1221b1 /
census pre1980 v1221b / region v1221ty
未確認: 実機Edge・iPhone Safari、実タイル、push後反映、DB投入check
