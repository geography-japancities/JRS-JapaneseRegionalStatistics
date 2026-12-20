地理データベース 併合zip（2026-12-20）
========================================
このzip1点で、プラグインチャット側とこのチャット側の2026-12-20分が全部入ります。
旧zip（bundle / P0 / light1 / light2 / light3 / search / playwright_fix / echarts / favicon /
collect2000 / transition）は展開不要です。削除して構いません。

展開方法
--------
公開フォルダ（JRS-JapaneseRegionalStatistics）直下へ上書き展開し、Ctrl+F5で再読み込み。
単体公開一式ではなく上書き用です（それ以前の土台ファイルは必要）。

併合順序（適用済み）
--------------------
bundle → P0 → light1 → light2 → light3 → search s2 → playwright_fix → echarts → favicon
→ collect2000 → transition → 国勢調査hist JS＋census.html

目印
----
- 地図ページ: focus v1220m / ui v1220p0
- ホーム: home v1219i、検索 search.html（v1220s）
- 比較: compare v1220a / v1220e（ECharts）
- AI: ai-qa v1220a、出典: sources v1220
- 地域区分: region v1220t（自治体の変遷タブ）
- 2000年以降収集: collect2000（観光・環境・財政）
- 国勢調査: census hist（1980〜1995年グラフ）
- favicon.svg / favicon.png

DBについて
----------
CSV・SQLはこのzipに入っていません。batch80〜82を単体で投入してください。

検証
----
- 競合ファイル（tourism/environment/finance/region_map/census/compare/index）は最新版を採用し、
  collect2000・変遷・hist・ECharts・検索・faviconの参照が残っていることを確認済み。
- ヘッドレスFirefox実描画（主要10ページ×1400/375px）でUI描画確認。
  地図本体はCDN（MapLibre）到達不可の検証環境では空白になります。実機・実タイルは未確認。
