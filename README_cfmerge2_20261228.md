# JRS Cloudflare移行後〜民間・海外統計第2陣 併合zip（2026-12-28）

## 今やるのはこれ1つ

`geo_site_20261228_cfmerge2.zip` を公開フォルダ直下へ上書き展開し、Ctrl+F5。
展開前に古い `pagefind` フォルダを削除してください（検索索引を作り直したため）。
単体公開一式ではなく上書き用です。既存ファイルは消しません（pagefind の事前削除だけ例外）。

前提: Cloudflare移行時点の公開フォルダ（homemin v1228h1・cfsplit v1228c1・pmsplit v1228p1・private1 v1228p1 適用済み）。

## 含めたもの（当てる順番は解消済み）

- residual45（誤り報告・浜松説明・NDB人口当たり等、目印 residual45 v1228r1）
- UI整理 段階1〜4（目印 JRS.ver.131、タブ帯折りたたみ・詳細設定・右パネル選択時のみ等）
- 1965年国勢調査 全46都道府県（目印 v1228c65）
- 民間・海外統計 第2陣13件・反映項目25件（目印 private2 v1228p2、指標3,636→3,728件）

## 古いzipは展開不要

residual45／uistage1／uistage2／uistage3／uistage4／uimerge／census1965／cfmerge／private2

## 確認目印

- 版表示 JRS.ver.131
- ホーム見出し「まちの違いを、地図で読む。」、指標数3,728件
- 人口・世帯で1965年（当時境界・確定分）が46都道府県分出る
- 経済→企業単位に「上場企業本社集積 EDINETコードリスト」、交通→バスに「GTFS-JPバス等運行頻度」（対象外は灰色）
- 地域区分→都市圏区分にOECD FUAとUN WUPの表

## SQL実行順とcheck期待値

単体ファイルで全て揃えています。実行用zipは `db_cfmerge2_20261228.zip`。
いずれも冪等で、順序は前後しても構いません。

1. 北方領土6村マスター追加
   - `master_add_northern_20261228.sql` → `master_add_northern_check_20261228.sql`
   - 期待値: northern_count=6（全件 include_in_base=false）、base_count不変（浜松新区SQL未実行なら1,896）、6村へのrelations 0件
2. batch386 1965年国勢調査
   - `batch386_entries.csv` をインポート → `batch386_relations_part1.sql` → `batch386_check.sql`
   - 期待値: entries 38／relations 38／existing_relations 8
3. batch387 民間・海外統計第2陣
   - `batch387_entries.csv` をインポート → `batch387_relations_part1.sql` → `batch387_check.sql`
   - 期待値: entries 12／relations 11,355（checkは項目別の期待relations付き）

注意: 第2陣のDBは当初batch386名で納品され、国勢調査分のbatch386単体ファイルを上書きしていました。
この併合で第2陣をbatch387に振り直し、国勢調査分をbatch386として復旧しています。
中身（entries名・関係・check期待値）は変えていません。

## 未収録・未確認

- 未収録: Eurostat・Global Urban Indicators（専用ページ判断待ち）、PLATEAU（次回判断）、
  ERA5直接・不動産実取引（申請後回し）、外食市場・倒産発生率（規約不可）、ランキング型3件（除外確定）
- 未確認: 実機Edge・iPhone Safari、push後の公開画面反映、DB投入check結果、公開フォルダ全体容量の実測
