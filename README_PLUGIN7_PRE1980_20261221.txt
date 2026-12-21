地理データベース プラグイン7件＋1980年以前確定分 併合zip (2026-12-21)
======================================================================
公開フォルダ上書き用。DBバッチ不要（CSV・SQLは含まない。batch83は単体のまま）。
前提: geo_site_20261220_merged_all.zip は実行済みの土台。その上にこのzipを
公開フォルダ直下へ上書き展開し、Ctrl+F5。土台zip自体は含めていない。
単体公開一式ではない（bdata等の土台ファイルが必要）。

含めたプラグイン7件（上書き順）:
1. geo_site_20261221_reflect.zip    校正・数式表示・高潮PMTiles
2. geo_site_20261221_formula2.zip   計算式表示の拡張（238件自動変換）
3. geo_site_20261221_usability.zip  自治体検索・画像共有・ガイド・お気に入り・オフライン
4. geo_site_20261221_graphs.zip     グラフ強化（ECharts揃え＋箱ひげ・面積・流れ・積み上げ）
5. geo_site_20261221_design.zip     デザイン強化（ホーム見せ場・数字主役）
6. geo_site_20261221_chartlabel.zip 合併内訳グラフの色対応対策
7. geo_site_20261221_public.zip     公開準備ほか（災害軽量化・共有メタ・sitemap/robots・
                                     書き出し形式・印刷レイアウト・アクセス解析準備）
最後に geo_site_20261221_pre1980.zip（1980年以前・確定分161県年度）を上書き。
各zipの個別READMEも同梱。

競合処理: compare.html / disaster.html / index.html / geo_focus.js / css/common.css 等は
上書き順どおり最新版を採用。census.html は public版と pre1980版が同一内容であることを
確認済みのため、1980年以前小タブと共有メタの両方が残る。

目印: census pre1980 v1221 / katex v1221k2
検証: 全JSの node --check 通過、機能参照（pre1980・数式・自治体検索・ガイド・
色対応・高潮/土砂/津波PMTiles・共有メタ・書き出し部品）の残存を確認。
未確認: 実機Edge・iPhone Safari、push後のGitHub Pages反映。
旧zip（プラグイン7件＋pre1980）はこのzip展開後は展開不要・削除可。
