地理データベース 併合zip 第2版 (2026-12-27)
====================================================================
公開フォルダ直下への上書き用。単体公開一式ではない。DB変更なし。
既存ファイルは消さない。今やるのはこのzip1つだけ。
旧zip (oldlayout / learn_merge / audit_h / karte / audit_m / audit_l /
merged_all / merged_oldstyle_mobile) は展開不要。

前提の上書き順: merged_meshcomp → collect2026 stage1〜6 →
merged_fixes8 → tomari191fix → 本zip。

展開前の注意:
- 公開フォルダの古い pagefind フォルダを先に削除してから展開する
  (上書きだけだと古い検索索引が残り約1.6MB増える)。
- 展開後は Ctrl+F5。

含めたものと目印 (6件):
1. oldlayout (reflect2026 v1227r4): 「新規」ラベル・専用ページ導線を削除し、
   既存構成 (上タブ/操作・凡例/マップ/右タブ、地図・グラフ・表分離) に統一。
2. learn_merge (learn v1227l7): 学習ページ。ヘッダー「学ぶ」。
3. audit_h (audit-h v1227h1 / search v1227s3): 高優先度4件修正、検索索引再生成。
4. karte (karte v1227k1): 自治体カルテ。ヘッダー「カルテ」。
5. audit_m (audit-m v1227m1): 中優先度14件修正。
6. audit_l (audit-l v1227l1): 低優先度5件修正 (地図操作の日本語化、
   比較リストの境目明示、学習入口カード、検索の案内と検索例、
   フローページのボタン44px)。leaflet_maplibre_shim.js の読み込み番号は
   ?v=20261227l1 に上げ済み。
共通ヘッダーには「学ぶ」「カルテ」両リンクが入っている。

容量: 全体約994MB見込み・上限1GBまで数MB。展開前後に公開フォルダの
サイズを実測すること。
未確認: 実機Edge・iPhone Safari、push後の反映、公開フォルダ全体容量の実測。
