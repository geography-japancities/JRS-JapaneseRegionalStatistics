JRS 併合JS zip（2026-12-28）

今やるのはこの1つです。公開フォルダ直下へ上書き展開してください。

前提: merged_meshcomp → collect2026 stage1〜6 → merged_fixes8 → tomari191fix
      まで適用済みの公開フォルダに当てること。
      （merged_all2 以降はこのzipに全部入っているので、個別に当てる必要はありません）

手順:
  1. 公開フォルダの pagefind フォルダを先に削除する（古い検索索引を残さないため）
  2. このzipを公開フォルダ直下へ上書き展開する（既存ファイルは消さない）
  3. Ctrl+F5 で再読み込みする

確認の目印:
  private1 v1228p1 / coverage v1228c3 / allmissing v1227a1 / features1 v1227g1
  ヘッダーに「学ぶ」「カルテ」「誤り報告」「収録状況」があること
  収録状況ページで指標3,636件と表示されること

展開不要の旧zip:
  merged_all2 / merged_jrs_bank / features1 / coverage / allmissing / private1
  （および jrs / jrs2 / unify_all / auditfix1 / admin / traffic / admin2 / bank 等、
    merged_jrs_bank に含まれていたもの）
  古いzipを後から当てると旧版に戻るので当てないでください。

DB側は geo_db_sql_20261228.zip を別に実行してください（順序はどちら先でも可）。
