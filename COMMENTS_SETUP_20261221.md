# コメント欄の設定手順（2026-12-21）

サイト側の部品（`geo_comments.js`）は入っています。あとは GitHub 側の設定と、
発行された4つの値を部品に書き込むだけです。設定が終わるまでは
「コメント欄は準備中です」と表示されるだけで、外部へは何も読み込みません。

## 手順（ユーザー作業）

1. GitHub で公開リポジトリ（JRS-JapaneseRegionalStatistics）を開く
2. リポジトリの Settings → General → Features で **Discussions** にチェックを入れる
3. Discussions タブで、コメント専用のカテゴリを作る
   （例: 名前「サイトコメント」、形式は「Announcement」推奨。
   Announcement 形式だと、新しいスレッドを作れるのが管理者だけになり、
   荒らしが勝手にスレッドを増やせません）
4. https://github.com/apps/giscus を開き、giscus アプリをそのリポジトリにインストールする
5. https://giscus.app/ja を開き、リポジトリ名を入力する。
   「ページと Discussion の対応付け」は **pathname**、
   カテゴリは手順3で作ったものを選ぶ
6. 画面下に表示される設定値のうち、次の4つを控える
   - `data-repo`
   - `data-repo-id`
   - `data-category`
   - `data-category-id`
7. その4つを Muse に渡す（または `geo_comments.js` の CONFIG に自分で書き込む）。
   書き込んで push すると、コメント欄が有効になります

## 荒らし対策の注意

- 書き込みには GitHub アカウントが必要です。匿名の書き捨てはできません
- 問題のある書き込みは、GitHub の Discussions 画面で削除・非表示・ロックできます。
  サイト側にデータは残りません
- 悪質なアカウントはリポジトリの Settings → Moderation でブロックできます
- 個人情報（住所・電話番号など）を書き込まないよう、欄の上に注意書きを表示しています
- 公開直後は書き込みを時々確認し、荒れたらカテゴリをロックすれば即止められます
- コメントはページごとに分かれます（pathname 対応付け）。
  ページのファイル名を変えると、そのページのコメントは引き継がれません
