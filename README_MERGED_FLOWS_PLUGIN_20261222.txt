地理データベース 併合zip (2026-12-22)
======================================
geo_site_20261222_night_merged.zip 適用済みの公開フォルダ直下へ
上書き＋Ctrl+F5する用。単体公開一式ではありません。
古い個別zip（flows_od／census_pre1980_merge／homelong／
landpricefix／vtabs）は展開不要です。
onestep_merged／night_mergedを後から当て直すと今回分が戻ります。

含めた範囲（上書き順）
1. flows_od（フロー改修 flows v1222od、flows.html＋flows_od_data.js）
2. census_pre1980_merge（1980年以前タブ削除・人口世帯へ移植・
   古い年次の地図反映、census.html＋census_pre1980_data.js。
   index.htmlは後段のホーム縦長化版が最新で、1980年以前の
   サイトマップ項目削除も含まれていることを確認済み）
3. プラグイン保持分
   - homelong（ホーム縦長化 homelong v1222h1、index.html）
   - landpricefix（地価 PREF_ELEV 宣言追加、education 死んだ判定整理）
   - vtabs（縦タブ化 vtabs v1222v1、統計17ページ左レール、
     ui_common.js＋css/common.css）

読み込み番号：css/common.css／ui_common.js／geo_focus.js を
全ページ ?v=20261222m1 に統一（そのため全24HTMLを同梱。
flows.html／mesh.html は共通CSS未使用の単独ページ）。
中身の変更は上記範囲のみで、他ページは番号更新だけです。

DB：batch122（物流OD、エントリ1／関係47）単体のまま。
国勢調査移植・プラグイン分はDB変更なし。

確認の目印
- フロー：flows v1222od、物流は橙＝輸出・青＝輸入の矢印
- 人口・世帯：年次1920〜2020年、「1980年以前（確定分）」小タブなし
- ホーム：homelong v1222h1、分野紹介カード14枚
- 統計ページ：大・中・小タブが左レール縦並び（vtabs v1222v1）
- 地価：都道府県表示＋標高で止まらない

未確認：実機Edge・iPhone Safari、実タイル、push後の反映、DB投入check。
