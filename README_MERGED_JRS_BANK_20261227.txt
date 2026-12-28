JRS 併合zip（2026-12-27、ロゴ入れ替え以降＋修正側未実行分）

今やるのはこの1つです。公開フォルダ直下への上書き用で、単体公開一式ではありません。
既存ファイルは消しません。

上書き順:
  merged_meshcomp -> stage1〜6 -> merged_fixes8 -> tomari191fix
  -> merged_all2 -> このzip
展開後は Ctrl+F5 してください。

展開前に、公開フォルダの古い pagefind フォルダを削除してください。
（検索索引を作り直しているため、上書きだけだと古い索引が残ります）

含めたもの（この順で重ね、後発優先）:
  1. jrs2（jrs v1227j2）… JRSロゴ・正式名称、ホーム豪華化、
     「地理データベース」ブランド表示削除。auditfix1 と unify_all の
     修正もこの中に入っています（二重に入れていません）。
  2. admin（admin v1227a1）… 国家組織図66機関＋地方支分部局21系統175機関
  3. traffic（traffic v1227t1）… 線区別輸送密度・1日列車本数［2次］2024年度
  4. admin2（admin v1227a2）… 組織図を局・課・審議会等・独立行政法人まで拡張（1,823機関）
  5. bank（bank v1227b1）… 地域金融機関 本店所在地集計 令和8年3月末

旧zip（jrs／jrs2／unify_trial／unify_all／auditfix1／admin／traffic／
admin2／bank）は展開不要です。

目印: 全ページ左上に「JRS / Japanese Regional Statistics」、
ヘッダーに「学ぶ」「カルテ」両リンク、header v1226h2 / jrs v1227j2。

DB変更はこのzipには入っていません。
batch382〜384 は別zip（db_bundle_382_384_20261227.zip）で投入してください。
