地理データベース CSS版番号そろえ 追補zip（2026-12-21）
========================================================
geo_site_20261221_merged_plugin_fix.zip の追補です。
merged_plugin_fix を展開した後、公開フォルダ直下へ上書きしてください。
展開後は Ctrl+F5。

理由:
- merged_plugin_fix は HTML 5ページ（index / region_map / compare / census / terrain）
  だけを含み、その5ページの共通CSS読み込み番号は css/common.css?v=20261221m1 です。
- 残り17ページは plugin7_pre1980 適用時のまま
  css/common.css?v=20261220l3 を読むため、通常の再読み込みや
  GitHub Pages 側のキャッシュでは古い共通CSSが使われ、
  新しい見出しフォント・数字フォントがその17ページに効かない場合があります。
- 背景・フォントのREADMEにも「他ページの共通CSS読み込み番号は
  併合時に揃える必要がある」とありましたが、merged_plugin_fix の
  READMEの「全HTMLで統一」は同梱5ページ分の範囲でした。

中身:
- plugin7_pre1980 同梱版を土台に、css/common.css?v=20261220l3 を
  css/common.css?v=20261221m1 に置き換えただけの17ページ。
- それ以外の変更はありません（置換前後で版番号文字列以外が
  同一であることを機械確認済み）。
- DB CSV・SQLは含みません。DBバッチは不要です。

注意:
- 1970年OCR実装で census.html 等が更新される場合は、そちらが後勝ちです。
  この追補は census.html を含みません。
- 未確認: 実機Edge・iPhone Safari、push後反映。
