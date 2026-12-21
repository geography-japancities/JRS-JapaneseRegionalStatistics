geo_site_20261222_onestep_merged.zip
20261220 merged_all 実行済み土台（および plugin7 だけ当たった部分適用状態）から、一発上書きで最新化する併合zip。

含めた上書き順（同名ファイルは後の版を採用）:
1. geo_site_20261221_plugin7_pre1980.zip
2. geo_site_20261221_pre1980_1975all.zip
3. geo_site_20261221_merged_plugin_fix.zip
4. geo_site_20261221_merged_1970_css_plugin.zip
5. geo_site_20261221_merged_collect_plugin.zip
6. geo_site_20261222_chartfix.zip
追加（作業コピーから）: geo_ai_core.js / geo_ai_nlp.js / geo_ai_qa.js（20261220土台と同一内容。AI修正は別作業中のため、親が後で差し替え可）、environment_extra_data.js（どのzipにも入っておらず公害タブ空表示の疑いがあるため同梱）、apple-touch-icon.png。
ai.html は merged_collect_plugin 版（作業コピー版との差は geo_focus.js の版文字列のみ）。
意図的な差分: ルートHTMLの common.css?v= と geo_focus.js?v= を全て 20261222c2 に統一（ブラウザキャッシュで旧版が残るのを防ぐため）。それ以外の内容は各zip最新版そのまま。
除外: README_*.txt/md 等の説明文書（robots.txt と fonts/LICENSE は含む）。zip/.bak/SQL/CSV は含まない。
目印: common.css?v=20261222c2 / focus v1220m / ui v1220p0 / share v1221s1（geo_focus.js）。
