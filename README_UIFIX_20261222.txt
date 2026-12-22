geo_site_20261222_uifix.zip
土台: geo_site_20261222_onestep_merged.zip 適用後の公開フォルダへ上書き用（単体公開一式ではない）。
併合時の注意: common.css / geo_focus.js の読み込み番号（?v=）を 20261222u1 等へそろえて更新すること
（このzipでは ai.html の common.css のみ 20261222u1 に更新済み。他HTMLは親の最終併合で統一）。

修正内容（2026-12-22 夜間UI点検、Gemini第二意見＋実画面・座標検証で確認できたもののみ）:
1. 施設タブ: EV充電・水素／公共施設状況調の都道府県長文ボックスがスマホで操作バー帯から
   あふれて下の行・地図と重なっていた（実測: ボックス幅381px>画面375px、縦178〜688px）。
   左操作パネル（スクロール可）へ移し、地図高さは144px→256pxに回復。geo_focus.js / css/common.css
2. 版ピル: ページ内に2〜3個散らばりスマホで単独行になっていた。最初の1個に全版文字列を
   集約し残りを非表示（目印文字列は失わない）。AIタブでの縦伸び（46px）も解消。geo_focus.js
3. 左操作パネル最下部の出典文が固定「お気に入り」ボタンの下に潜っていた。
   スクロール末尾余白76pxを確保。css/common.css
4. 観光タブ: tourism_collect2000_data.js（JNTO認定案内所）が併合zip・作業コピー双方に無く、
   読み込み失敗時に後続の tourism_collect_rest_data.js まで読まれなかった。
   データ本体を同梱し、失敗時も後続へ進むよう修正。tourism_collect2000_data.js / tourism_extra.js
5. AIタブ: 自由文入力欄の例文（プレースホルダ）がスマホで3行目が切れていた。rows 2→3。ai.html

検証: ヘッドレスChrome実描画。PC1400px／スマホ375pxで全21ページ初期表示
（横はみ出し・undefined・NaN・JSエラー・不足ファイル）0件、中タブ・小タブ巡回、
比較8モード、AI質問型8件＋自由文4件を確認。
未確認: 実機（Edge / iPhone Safari）、push後の公開表示、CDN実接続。
