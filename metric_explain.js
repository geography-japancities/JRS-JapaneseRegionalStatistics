
// 専門指標説明（2026-12-16 全指標実施）
// 遅延読込専用: 各HTML末尾の小さなローダーがアイドル時/初回操作時に読み込む。
// 既存の定義文言（DTAG_REG.def / データJSの metrics.def）は変更せず転記する。
// 出典・時点が指標単位で分離されていない場合は「不明」と明記し、推測で補わない。
// 2026-12-29: 指標自身の source/time とデータセット meta.source/time、
// metrics が meta 内にある形の親 years も読む（出典があるのに不明と出る分を解消）。
(function(){
'use strict';
if(window.__GEO_EXPLAIN__)return; window.__GEO_EXPLAIN__=true;
var GLOSSARY=[["性比", "女性100人に対して男性が何人いるかを示す。100より大きければ男性が多く、小さければ女性が多い。高齢層では女性が長生きするため小さくなりやすい。"], ["年少人口指数", "生産年齢人口（15〜64歳）100人に対して、15歳未満の子どもが何人いるか。子育て世代に対する子どもの相対的な多さを見る。"], ["老年人口指数", "生産年齢人口（15〜64歳）100人に対して、65歳以上の高齢者が何人いるか。現役世代が高齢者を支える負担の目安になる。"], ["従属人口指数", "生産年齢人口100人に対して、子どもと高齢者を合わせた「支えられる側」が何人いるか。年少人口指数と老年人口指数の合計。"], ["老年化指数", "子ども（15歳未満）100人に対して高齢者（65歳以上）が何人いるか。100を超えると高齢者の方が子どもより多い。"], ["生産年齢人口", "15〜64歳の人口。働く世代の中心だが、実際に働いているかどうかは問わない年齢区分である点に注意。"], ["年少人口", "15歳未満の人口。将来の生産年齢人口の供給源になる。"], ["老年人口", "65歳以上の人口。高齢化率の分子になる。"], ["年齢中位数", "人口を年齢順に並べたとき、ちょうど真ん中の人の年齢。平均年齢と違い、極端に高齢・若年の人がいても引っ張られにくい。"], ["平均年齢", "全員の年齢の合計を人数で割った値。年齢中位数と併せて見ると分布の偏りが分かる。"], ["労働力率", "15歳以上人口のうち、就業者と完全失業者を合わせた労働力人口の割合。働く意欲のある人の割合で、就業率（実際に働いている割合）とは違う。"], ["労働力人口", "就業者と完全失業者（仕事を探している人）の合計。学生・主婦（主夫）・高齢で働いていない人は含まない。"], ["昼間人口", "夜間の常住人口に、通勤・通学で入ってくる人を足し、出ていく人を引いた、昼間にその地域にいる人口。都心では夜間人口より大幅に多い。"], ["昼夜間人口比率", "昼間人口を夜間（常住）人口で割って100を掛けた値。100を超えると昼間に人が集まる地域、下回ると住宅地型の地域。"], ["流入人口", "他の市区町村から通勤・通学で入ってくる人の数。"], ["流出人口", "他の市区町村へ通勤・通学で出ていく人の数。"], ["流入超過", "流入人口から流出人口を引いた値。プラスなら昼間に人が集まる側、マイナスなら送り出す側。"], ["社会増減", "転入者数から転出者数を引いた、引っ越しによる人口の増減。出生・死亡による自然増減とは分けて考える。"], ["自然増減", "出生数から死亡数を引いた増減。マイナスが続くと、転入があっても人口は減りやすい。"], ["転入超過", "転入者数が転出者数を上回る分。社会増減と同じ向きの指標。"], ["核家族世帯", "夫婦のみ、夫婦と子、ひとり親と子など、親族の核だけで構成される世帯。三世代世帯と対比される。"], ["一般世帯", "施設等の世帯（寮・病院・老人ホーム等の入所者）を除く、通常の住居に住む世帯。世帯類型の割合の分母になることが多い。"], ["施設等の世帯", "学生寮・病院・社会福祉施設などに住む人の世帯。一般世帯とは生活形態が違うため分けて集計される。"], ["組替", "市区町村合併などで境界が変わった過去の人口を、現在の境界に合わせて組み替え直した値。時系列比較のための調整で、当時の公表値そのままではない。"], ["不詳補完", "年齢などが分からない（不詳）人を、判明している人の構成比で按分して補った値。原数値と補完値では合計が一致しない場合がある。"], ["人口密度", "人口を面積で割った値。山地・森林の広い自治体では、人が住む場所の密度よりずっと小さく出るため、可住地密度やDID密度と併せて読む。"], ["合計特殊出生率", "その年の年齢別出生率を合計し、女性1人が生涯に産む子どもの数に換算した値。人口維持の目安はおおむね2.07前後とされるが、転出入の多い自治体では数値が跳ねやすい。"], ["将来推計人口", "国勢調査等を出発点に、出生・死亡・移動の仮定を置いて将来の人口を計算した推計。仮定が変われば結果も変わる予測であり、実績ではない。"], ["空き家率", "住宅総数に占める空き家の割合。賃貸用・売却用・別荘等・その他の空き家をすべて含むため、内訳と併せて読む。"], ["その他の空き家", "賃貸用でも売却用でも別荘等でもない空き家。相続したまま放置された家などが含まれ、管理不全の空き家の目安として注目される。"], ["二次的住宅", "別荘や、普段は住んでいないが時々使う住宅。空き家に含まれるが、市場に出ている空き家とは性質が違う。"], ["最低居住面積水準", "世帯人数に応じて「これ以下は狭すぎる」とされる面積の基準。これ未満の割合が高いほど、狭い住まいに住む世帯が多い。"], ["誘導居住面積水準", "豊かな住生活のために望ましいとされる面積の基準。最低水準より高く設定されているため、未満割合は最低水準より大きくなる。"], ["延べ面積", "建物の各階の床面積の合計。1住宅当たり延べ面積は住まいの広さの目安。"], ["畳数", "居住室の広さを畳の枚数に換算した値。地域や時代で畳1枚の大きさが違う点に注意。"], ["腐朽・破損", "住宅の柱・壁・屋根などが腐ったり壊れたりしている状態。空き家の老朽化の目安になる。"], ["複層ガラス", "2枚以上のガラスを重ねた窓。断熱性能の目安として使われる。"], ["持ち家", "その世帯が所有している住宅。持ち家割合は住宅所有の広がりを示すが、住宅ローンの負担までは分からない。"], ["借家", "賃貸住宅。平均家賃は家賃0円の世帯（社宅・親族所有等）を含むかどうかで大きく変わるため、定義を確認する。"], ["財政力指数", "基準財政収入額を基準財政需要額で割った値の3か年平均。1以上なら普通交付税を受けずに済む財政力があるとされ、高いほど自前の財源で行政需要を賄えている。"], ["経常収支比率", "人件費・扶助費・公債費など毎年かかる経常経費に、地方税や普通交付税などの経常的な一般財源がどれだけ充てられているか。高いほど財政に余裕がなく、新しい事業に回すお金が少ない。"], ["実質公債費比率", "借金（地方債）の返済額などが財政規模に対してどれだけ重いかを示す健全化判断比率の一つ。高いほど返済負担が重い。"], ["将来負担比率", "地方債残高や公営企業・第三セクターへの将来の負担見込みが、財政規模に対してどれだけあるかを示す健全化判断比率の一つ。"], ["実質収支比率", "歳入から歳出と翌年度への繰越財源を引いた実質収支が、標準財政規模に対してどれだけあるか。黒字・赤字の程度を見る。"], ["ラスパイレス指数", "地方公務員の給与水準を国家公務員を100として比較した指数。100を超えると国より高い水準。職員の年齢・学歴構成の違いを調整して比べている。"], ["標準財政規模", "地方税や普通交付税など、その自治体が通常水準で得られる一般財源の規模。財政比率の分母としてよく使われる「財政のものさし」。"], ["基準財政収入額", "普通交付税の算定で、その自治体が標準的に得られると見込まれる税収等の額。実際の収入額そのものではない。"], ["基準財政需要額", "普通交付税の算定で、その自治体が標準的な行政を行うのに必要と見込まれる額。人口や面積などから算式で決まる。"], ["普通交付税", "基準財政需要額が収入額を上回る自治体に、その不足分を補うために国から配分される交付税。使い道は自由。"], ["特別交付税", "災害など、普通交付税の算式では捉えられない特別の財政需要に対して配分される交付税。"], ["地方交付税", "国税の一部を財源に、自治体間の財源の偏りを調整して配分されるお金。普通交付税と特別交付税がある。使い道が自由な一般財源。"], ["臨時財政対策債", "地方交付税の財源不足を補うため、自治体が特例で発行できる地方債。後年度に交付税で措置される仕組みだが、借金であることに変わりはない。"], ["義務的経費", "人件費・扶助費・公債費のように、支出が義務付けられ簡単には減らせない経費。割合が高いほど財政の自由度が低い。"], ["経常経費", "毎年度継続してかかる経費。道路建設のような投資的経費と対比される。"], ["投資的経費", "道路・学校・公共施設の建設など、将来に残る資産形成のための支出。普通建設事業費が中心。"], ["普通建設事業費", "道路・橋・学校・公共施設などの建設・改修にかかる費用。投資的経費の大部分を占める。"], ["扶助費", "生活保護・児童福祉・老人福祉など、社会保障として住民に給付する費用。高齢化で増えやすい。"], ["公債費", "地方債の元利償還金（借金の返済）。"], ["人件費", "職員の給与・手当・共済費など。議員報酬や特別職の給与も含む場合があるため定義を確認する。"], ["自主財源", "地方税・使用料・手数料など、自治体が自ら調達する財源。割合が高いほど財政の自立度が高いとされる。"], ["依存財源", "地方交付税・国庫支出金・地方債など、国や借入に依存する財源。"], ["一般財源", "使い道が特定されていない財源（地方税・地方交付税など）。自治体の裁量で使えるお金。"], ["特定財源", "国庫補助金のように使い道が決まっている財源。"], ["基金", "将来の支出に備えて積み立てた貯金。財政調整基金は年度間の財源調整用、減債基金は借金返済用。特定目的基金は使い道が決まっているため全額が自由に使えるわけではない。"], ["地方債現在高", "地方債の借入残高。将来の返済負担の大きさを示すストック指標。"], ["健全化判断比率", "実質赤字比率・連結実質赤字比率・実質公債費比率・将来負担比率の4指標。基準を超えると財政健全化計画の策定などが義務付けられる。"], ["資金不足比率", "公営企業の資金不足額が事業規模に対してどれだけあるかを示す比率。"], ["歳入", "自治体の1年間の収入。地方税・交付税・国庫支出金・地方債などが内訳。"], ["歳出", "自治体の1年間の支出。目的別（民生費・教育費等）と性質別（人件費・扶助費等）の2つの切り口がある。"], ["普通会計", "自治体間の比較のために、一般会計と一部の特別会計を統一した会計区分。決算統計は普通会計で集計される。"], ["ふるさと納税", "自治体への寄附で、寄附額に応じて税額控除を受けられる制度。受入額が多い自治体は返礼品等で集めている場合が多く、募集費用を差し引いた実質額と併せて読む。"], ["県民所得", "県民が1年間に得た所得の合計（雇用者報酬・財産所得・企業所得）。県内総生産とは分配面から見たもので、県外への通勤者の所得も含む。"], ["県内総生産", "県内で1年間に生み出された付加価値の合計。国内総生産（GDP）の県版に当たる。"], ["付加価値額", "生産額から原材料費などの中間投入を引いた、その事業所・産業が新たに生み出した価値。"], ["製造品出荷額等", "製造事業所が出荷した製品の金額に、加工賃収入などを加えた値。工業の規模を示す代表指標。"], ["従業者数", "事業所で働く人の数。経営者・役員・家族従業者を含む場合と含まない場合があるため定義を確認する。"], ["事業所数", "工場・店舗・事務所など、経済活動を行う場所の数。企業数とは違い、1企業が複数事業所を持てば複数数える。"], ["消費者物価指数", "消費者が買う商品・サービスの価格の動きを、基準年を100として示す指数。物価の上昇・下落の目安。"], ["有効求人倍率", "求職者1人に対して求人が何件あるか。1を超えると求人の方が多く、労働需給が逼迫している。"], ["完全失業率", "労働力人口に占める完全失業者（仕事がなく、探していて、すぐ働ける人）の割合。"], ["特化係数", "その地域の産業構成比を全国の構成比で割った値。1を超えると全国よりその産業に特化している。"], ["産業中分類", "日本標準産業分類の中くらいの区分（大分類の下、小分類の上）。分類が細かいほど件数は小さくなる。"], ["可処分所得", "収入から税金・社会保険料などを引いた、実際に使えるお金。"], ["昼夜間", "昼間人口と夜間（常住）人口の対比。100や1を境に、人が集まる地域か住宅地型かが分かる。"], ["農業経営体", "経営耕地面積30a以上などの外形基準に該当し、農業を営む個人・団体。農家世帯とは数え方が違う。"], ["基幹的農業従事者", "農業に主として従事する人。農業の担い手の中心層を示す。"], ["経営耕地面積", "農業経営体が実際に耕作・管理している田畑の面積。所有面積とは違う。"], ["耕作放棄地", "以前耕作していたが、現在は作付けせず、数年のうちに再開する考えもない土地。荒廃農地とは定義が違う場合がある。"], ["集落営農", "集落の農家が共同で農業経営を行う組織。高齢化・担い手不足への対応として進められている。"], ["認定農業者", "農業経営改善計画を市町村に認定された農業者。担い手として支援の対象になる。"], ["漁業経営体", "漁業を営む個人・団体。漁家世帯とは数え方が違う。"], ["林野率", "総土地面積に占める林野（森林＋森林以外の草生地）の割合。"], ["人工林率", "森林のうち、植林して育てた人工林の割合。天然林の割合とは表裏の関係だが、森林計画対象外の森林を含むかどうかで残差の意味が変わる。"], ["現況森林", "現に森林となっている土地。森林計画の対象かどうかとは別の、実態ベースの区分。"], ["二次医療圏", "入院医療を中心に、地域で医療が完結するよう都道府県が設定する圏域。市町村より大きく、都道府県より小さい。圏域数は医療計画の改定で変わるため、年代を確認する。"], ["病床数", "病院・診療所が持つベッドの数。一般・療養・精神・結核・感染症など種類で役割が違うため、内訳と併せて読む。"], ["受療率", "人口10万人当たりの患者数。調査日に医療機関にかかった患者の割合を示す。"], ["要介護認定率", "65歳以上人口に占める要介護・要支援認定者の割合。高齢化の進み具合と認定基準の運用の両方に影響される。"], ["標榜診療科目", "医療機関が掲げている診療科目。1施設が複数科目を掲げれば重複して数えるため、科目別施設数の合計は施設総数より多くなる。"], ["重複計上", "一つの施設・世帯などが複数の区分に当てはまるとき、それぞれに数える方法。区分別数値の合計は総数と一致しない。"], ["老人福祉圏域", "介護サービス基盤の整備を計画する圏域。二次医療圏とおおむね一致するよう設定されることが多い。"], ["障害福祉圏域", "障害福祉サービスの提供体制を計画する圏域。"], ["学区", "公立小・中学校の通学区域。自治体境界と一致しないことがあり、越境学区はそのずれを示す。"], ["越境学区", "近隣自治体の学校の通学区域が入り込んでいる、またはその逆の状態。"], ["カバー率", "施設から一定半径の圏内に住む人口が、自治体総人口に占める割合。直線距離の半径で計算するため、道路・地形による実際の行きやすさとは違う。"], ["被覆率", "ある区域（災害想定区域・自然公園など）のポリゴンと自治体が重なる面積が、自治体面積に占める割合。区域内に人が住んでいるかどうかは問わない。"], ["施設密度", "施設数を自治体面積で割った値。山地・森林の広い自治体では小さく出るため、人口当たりと併せて読む。"], ["待機児童", "保育所への入所を希望しながら入所できていない児童。自治体によって数え方（保留児童の扱い等）が違うため単純比較には注意。"], ["認定こども園", "幼稚園と保育所の機能を併せ持つ施設。幼保連携型など類型がある。"], ["人口集中地区", "国勢調査で、人口密度の高い調査区が連なった地区（DID）。市街地の広がりを示し、行政区域とは一致しない。"], ["DID", "人口集中地区（Densely Inhabited District）の略。密度4,000人/km²以上の基本単位区等が連なり、合計人口5,000人以上などの基準で設定される。"], ["集塊度", "同じ用途の土地がどれだけまとまって固まっているかを示す景観指標。値が大きいほど一塊に集まり、小さいほど細かく散らばっている。計算式は定義欄を確認する。"], ["最大パッチ率", "最も大きい一塊（パッチ）の面積が、その用途全体の面積に占める割合。高いほど一つの大きな塊が支配的。"], ["パッチ", "同じ用途・区分の土地が接してつながった一塊。パッチ数が多いほど細切れになっている。"], ["形状指標", "地区の形が円にどれだけ近いか、または複雑かを示す指標。定義（分子・分母）によって大小の意味が逆になるため、定義欄を必ず確認する。"], ["用途多様性", "土地利用の用途構成がどれだけ多様かを示す指標。一つの用途に偏るほど小さく、均等に混ざるほど大きくなるのが一般的だが、計算式は定義欄を確認する。"], ["可住地率", "自治体面積のうち、人が住める土地（傾斜の緩い土地など）の割合。定義の傾斜基準は出典・定義欄を確認する。"], ["可住地人口密度", "人口を可住地面積で割った密度。山地の広い自治体でも、住んでいる場所の混み具合を比べやすい。"], ["メッシュ", "国土を格子状に区切った統計単位。3次メッシュは約1km四方。自治体への集計は重なり面積で按分するため、境界付近は推定を含む。"], ["按分", "メッシュや区域と自治体の重なり面積の割合で、値を自治体に配分する計算。実測ではなく面積比例の推定である点に注意。"], ["面積加重", "面積の大きい部分ほど重く数える平均の取り方。単純平均と違い、広い区域の値が結果を左右する。"], ["用途地域", "都市計画で定める、建てられる建物の種類・大きさの規制区分（住居系・商業系・工業系など13種類）。自治体全域に指定されるわけではない。"], ["市街化区域", "すでに市街地になっている、または優先的に市街化を進める区域。"], ["市街化調整区域", "市街化を抑える区域。原則として建物の建築が制限される。"], ["都市計画区域", "都市計画を定める対象区域。自治体全域とは限らず、複数自治体にまたがることもある。"], ["公示地価", "国が毎年1月1日時点で公表する標準地の価格。土地取引の指標で、実際の取引価格そのものではない。"], ["都道府県地価調査", "都道府県が毎年7月1日時点で公表する基準地の価格。公示地価と併せて地価の動きを見る。"], ["路線価", "相続税・贈与税の算定のために国税庁が公表する、道路に面した土地の1m²当たり評価額。公示地価のおおむね8割程度が目安とされる。"], ["継続地点", "前年と今年の両方で選定された地価調査地点。地点の入れ替わりによる見かけの変動を除いて価格変化を見るために使う。"], ["中央値", "値を小さい順に並べたとき真ん中の値。平均と違い、極端に高い・低い地点に引っ張られにくい。平均が中央値よりずっと高い場合は、高価格地点が一部に偏っている。"], ["スプロール", "市街地が計画なく郊外へ低密度に広がる現象。人口の伸びより面積の伸びが速いと指数が1を超える。"], ["平坦地率", "傾斜の緩い土地の割合。基準角度（3°・8°など）で値が変わるため、指標名の角度を確認する。"], ["標高差", "最高標高と最低標高の差。地形の起伏の大きさの目安。"], ["水系数", "河川の水系（本流と支流のまとまり）の数。河川名数とは数え方が違う。"], ["付加体", "海洋プレートが沈み込む際に、堆積物などが陸側に押し付けられてできた地質体。日本列島の骨格の多くを占める。"], ["黒ボク土", "火山灰が風化してできた黒い土。水はけが良く畑作に使われるが、リン酸を固定しやすい性質がある。"], ["グライ土", "地下水位が高く、土の中が酸素不足（還元状態）になった土。低地の水田などに見られる。"], ["泥炭土", "植物の遺体が分解しきれずに積もった土。湿地に分布し、地盤が軟弱で沈下しやすい。"], ["ポドゾル", "寒冷・多湿な環境で、鉄や有機物が下層に洗い流されてできた土。養分が乏しい。"], ["洪水浸水想定区域", "想定最大規模の降雨などで洪水が起きた場合に、浸水が想定される区域。実際に必ず浸水する場所ではなく、想定条件付きの区域。"], ["土砂災害警戒区域", "土砂災害のおそれがあり、警戒避難体制の整備が必要な区域（イエローゾーン）。"], ["土砂災害特別警戒区域", "土砂災害で建物が壊れ、住民に著しい危害が生じるおそれのある区域（レッドゾーン）。開発・建築に制限がかかる。"], ["津波浸水想定区域", "最大クラスの津波で浸水が想定される区域。想定条件付きであり、区域外が安全という意味ではない。"], ["高潮浸水想定区域", "台風等による高潮で浸水が想定される区域。"], ["活断層", "最近の地質時代に繰り返し動き、今後も動く可能性がある断層。最寄り距離は震源断層モデルの上端までの距離など、定義を確認する。"], ["震度", "地震の揺れの強さ。マグニチュード（地震自体の規模）とは違い、場所によって変わる。"], ["平年値", "1991〜2020年の30年間の平均値など、気候の基準として使う値。単年の実測値ではない。"], ["最深積雪", "その期間に積もった雪の深さの最大値。降雪量（降った雪の合計）とは違う。"], ["根雪", "冬の間、消えずに残り続ける積雪。長期積雪期間はその初日から終日までの長さ。"], ["豪雪地帯", "積雪が特に多く、雪害対策が必要として指定された地域。特別豪雪地帯はその中でも特に条件の厳しい地域で、常に豪雪地帯にも該当する。"], ["特別豪雪地帯", "豪雪地帯の中でも積雪が特に多く、産業・生活に著しい支障があるとして指定された地域。"], ["過疎地域", "人口減少や財政力などの要件を満たし、過疎対策の対象として指定された市町村。一部過疎は旧市町村単位で指定された地域、みなし過疎は要件を外れても経過措置で対象とされる地域。"], ["一部過疎", "市町村の一部（合併前の旧市町村の区域など）だけが過疎地域として指定されている状態。"], ["みなし過疎", "過疎の要件を満たさなくなったが、経過措置として過疎地域とみなされている地域。"], ["離島振興対策実施地域", "離島振興法に基づき、振興対策を実施する離島の地域。"], ["半島振興対策実施地域", "半島振興法に基づき、振興対策を実施する半島地域。"], ["特定農山村地域", "農業の条件が不利な山間地など、特定農山村法に基づき指定された地域。振興山村と重なることが多い。"], ["振興山村", "山村振興法に基づき、振興を図る山村として指定された地域。"], ["自然公園地域", "国立公園・国定公園・都道府県立自然公園の区域。景観・生態系の保護と利用の両立を図る区域で、規制の強さは地種区分で変わる。"], ["鳥獣保護区", "鳥獣の保護のために狩猟が禁止されている区域。"], ["乗降人員", "駅で乗り降りした人の数。公表駅のみの集計では、非公表駅の分が欠けるため自治体合計は過小になる。"], ["トリップ", "人や車の移動1回分。交通量・流動の単位として使われる。"], ["緊急輸送道路", "災害時に救援・復旧のための輸送を担う道路として指定された路線。"], ["世界遺産", "ユネスコ世界遺産リストに登録された文化・自然遺産。構成資産が複数自治体にまたがる場合は、数え方（遺産地数・構成資産数）を確認する。"], ["文化財", "文化財保護法等に基づき指定・登録された建造物・史跡・天然記念物など。件数は指定の有無で決まり、価値の大小を直接示すものではない。"], ["道の駅", "道路利用者の休憩・情報発信・地域連携の拠点として登録された施設。"], ["FIT", "再生可能エネルギーの固定価格買取制度。認定容量は制度の認定を受けた設備容量で、実際に運転している導入容量とは違う。"], ["認定容量", "FIT/FIP制度で認定を受けた発電設備の容量。認定されても建設・運転に至らない場合があるため、導入容量と分けて読む。"], ["導入容量", "実際に導入（運転開始等）された発電設備の容量。認定容量より小さいのが通常。"], ["太陽光導入容量密度", "太陽光発電の導入容量を自治体面積で割った値。設備が占める土地の面積割合ではない。"], ["雇用都市圏", "通勤の結びつきをもとに、中心都市とその通勤圏を一体の都市圏として捉えた区分（UEA）。行政区域より実際の都市の広がりに近い。"], ["連携中枢都市圏", "中心市と近隣市町村が連携協約を結び、圏域全体の活性化を図る枠組み。"], ["定住自立圏", "中心市と周辺市町村が協定を結び、生活機能を圏域で確保する枠組み。"], ["大都市圏", "国勢調査で、中心市への通勤・通学の結びつきが強い周辺市町村まで含めた圏域。中心市単体より広い都市の実態を示す。"], ["都市圏所属回数", "複数の都市圏・圏域区分に重なって属している回数。多いほど複数の中心都市と結びついている。"], ["管轄分割方式数", "その自治体が、管轄区分の方式（税務署・ハローワーク等）ごとにいくつの管轄に分かれているかの合計。多いほど行政の管轄が細切れになっている。"], ["延べ被覆率", "複数の区域種別の被覆率を単純に合計した値。重なった部分を二重に数えるため100%を超えることがある。"], ["増減率", "変化量を元の値で割って百分率にした値。元の値が小さいと率が跳ねやすいため、増減数と併せて読む。"], ["変化率", "元の値に対してどれだけ増減したかの割合。倍率（1.2倍など）と百分率（20%増）の表し方があるため単位を確認する。"], ["倍率", "対象の値を基準の値で割った値。1なら同水準、2なら2倍、0.5なら半分。"], ["割合", "全体に占める部分の大きさ。分母が何かで意味が変わるため、定義欄の分母を必ず確認する。"], ["構成比", "内訳の各項目が全体に占める割合。合計はおおむね100%になる（丸めでずれる場合がある）。"], ["1人当たり", "総量を人口で割った値。自治体の規模の違いを取り除いて比べるための換算。人口の時点（分母の年次）が分子とずれる場合がある。"], ["人口1万人当たり", "施設数などを人口1万人当たりに換算した値。小さい自治体では施設1件で値が大きく跳ねる。"], ["単純平均", "自治体ごとの値をそのまま平均した値。人口の多い自治体も少ない自治体も同じ重みで数えるため、全体の水準とはずれることがある。"], ["秘匿", "統計の公表で、対象が少なく個別の値が分かってしまう場合などに値を伏せる処理。秘匿は0ではなくデータなしとして扱う。"], ["欠測", "データが得られていない状態。0とは意味が違うため、地図では無色・対象外表示になる。"], ["推計", "実測ではなく、仮定や按分などの計算で求めた値。誤差を含むため、実測値と同列に比べない。"], ["標本", "全体の一部を抽出して調べたもの。標本点の平均・最大などは、調べた点の範囲での値であり自治体全体の実測ではない。"], ["確率", "将来の出来事が起こる可能性を百分率などで示した値。30年確率などは「30年の間に少なくとも1回起こる確率」で、毎年の確率ではない。"], ["集中度", "構成比の二乗和（HHIなど）で、特定の産業・用途などにどれだけ偏っているかを示す。一つの区分が独占するほど大きく、均等に分かれるほど小さい。"], ["有効学区数", "学区面積集中度の逆数で、面積の偏りを均した「実質的な学区の数」。学区が均等なら実際の学区数に近づき、一つの学区が支配的だと1に近づく。"], ["民生費", "福祉・子育て・生活保護など、住民生活の支援にかかる費用。歳出の目的別分類の一つで、高齢化・子育て支援で増えやすい。"], ["土木費", "道路・橋・河川・都市計画など、社会基盤の整備・維持にかかる費用。"], ["衛生費", "保健・清掃・環境衛生などにかかる費用。"], ["商工費", "商工業・観光の振興にかかる費用。"], ["農林水産業費", "農業・林業・水産業の振興にかかる費用。"], ["消防費", "消防・救急・防災にかかる費用。"], ["教育費", "学校教育・社会教育・文化・スポーツにかかる費用。"], ["総務費", "庁舎管理・人事・企画など、自治体運営の全般にかかる費用。"], ["議会費", "議会の運営にかかる費用。"], ["再掲", "内訳を分かりやすくするために、すでに数えたものを再度掲げた値。合計に足すと二重計上になる。"], ["存続率", "前回調査でも今回調査でも活動していた事業所の割合。事業所の新陳代謝を見る指標。"], ["新規把握率", "今回調査で新たに把握された事業所の割合。新規開業だけでなく、前回調査で捉えられなかった事業所も含む場合があるため定義を確認する。", ["認知件数", "警察が発生を確認した件数。実際の発生総数ではなく、届出・相談のしやすさや警察活動の影響を受ける。「犯罪発生率」として読まない。"], ["検挙率", "検挙件数を認知件数で割った割合。その年に認知された事件だけの解決割合ではなく、100％を超える場合がある。"], ["普及率", "対象人口のうち、そのサービスを受けられる（処理区域に入っている）人口の割合。実際に使っている割合とは限らない。"], ["保護率", "人口千人当たりの被保護人員（‰、パーミル）。生活保護を受けている人の人口に対する割合。"], ["被保護", "生活保護を受けている状態。被保護実人員は実際に保護を受けた人の数、被保護世帯はその世帯数。"], ["ゼロカーボンシティ", "2050年までに二酸化炭素排出量を実質ゼロにすることを表明した自治体。表明の有無は取り組みの優劣そのものではない。"], ["搬送人員", "救急車で搬送された人数。病気・けがの発生総数ではなく、救急要請と搬送の判断の影響を受ける。"], ["公害苦情", "住民等から行政に寄せられた公害に関する苦情。件数は相談窓口の周知・受付体制の影響を受け、汚染の深刻さそのものではない。"]]];
var EXCLUDE={yearSel:1,unitSel:1,valSel:1,gPrefSel:1,gCitySel:1,gWardSel:1,cmpPref:1,cmpMuni:1,
 gxPref:1,gxCity:1,gxWard:1,prefFocus:1,didPrefFocus:1,medPref:1,medMuni:1,orgPref:1,
 luYear:1,lpYear:1,medYear:1,metroYear:1,gChartType:1,cityDesigType:1,cityDesigMetric:1,typeFilter:1};
var INCLUDE={scheme:1,schemeMetric:1,urbanKind:1,metroMetric:1,desig:1,haz:1,hazMode:1,fac:1,facMode:1,
 covR:1,ds:1,dmode:1,limGroup:1,limTable:1,cons:1,a29Cat:1,lpSrc:1,powerMode:1,areaDefSel:1,gLuCat:1};
function isMetricSelect(el){
  if(!el||el.tagName!=='SELECT'||EXCLUDE[el.id])return false;
  return INCLUDE[el.id]||/metric/i.test(el.id);
}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){
  return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function cleanLabel(s){
  return String(s||'').replace(/\s*[［\[]\s*[12]次(データ)?\s*[］\]]\s*$/,'').trim();
}
// ---- 既存データから定義・出典・時点を探す（転記のみ） ----
function metricsIndex(){
  var idx={};
  // parent: metrics が meta の中にある形（energy_fit / energy_power 等）では
  // 出典は container(=meta) 側、年次 years は親側にあるため両方保持する。
  function addMetrics(container,parent){
    if(!container||typeof container!=='object')return;
    var ms=container.metrics;
    if(!ms||typeof ms!=='object')return;
    var list=Array.isArray(ms)?ms:Object.keys(ms).map(function(k){return ms[k];});
    list.forEach(function(m){
      if(m&&m.label&&!idx[m.label])idx[m.label]={metric:m,container:container,parent:parent||null};
    });
  }
  Object.keys(window).forEach(function(k){
    if(k==='localStorage'||k==='sessionStorage')return;
    try{
      var v=window[k];
      if(!v||typeof v!=='object'||Array.isArray(v))return;
      addMetrics(v,null);
      // FAC67 / BIDX のような1段ネスト
      Object.keys(v).slice(0,60).forEach(function(k2){
        var v2=v[k2];
        if(v2&&typeof v2==='object'&&!Array.isArray(v2))addMetrics(v2,v);
      });
    }catch(e){/* アクセス不可のグローバルは無視 */}
  });
  return idx;
}
function limitedLookup(label){
  var roots=[];
  if(window.LIMITED_INDEX)roots.push(window.LIMITED_INDEX);
  Object.keys(window).forEach(function(k){ if(/^BIDX_/.test(k))roots.push(window[k]); });
  var found=null;
  function walk(o,depth){
    if(found||!o||typeof o!=='object'||depth>4)return;
    if(Array.isArray(o.tables)){
      o.tables.forEach(function(t){ if(!found&&t&&t.label===label)found=t; });
    }
    Object.keys(o).forEach(function(k){
      var v=o[k]; if(v&&typeof v==='object')walk(v,depth+1);
    });
  }
  roots.forEach(function(r){walk(r,0);});
  return found;
}
function selectedYearText(){
  var ids=['yearSel','medYear','luYear','lpYear','metroYear'];
  for(var i=0;i<ids.length;i++){
    var el=document.getElementById(ids[i]);
    if(el&&el.selectedIndex>=0&&el.options[el.selectedIndex]){
      var t=el.options[el.selectedIndex].textContent.trim();
      if(t)return {id:ids[i],text:t,value:el.value};
    }
  }
  return null;
}
function lookup(label){
  var info={label:label,def:'',tag:null,unit:'',group:'',source:'',date:'',note:''};
  var reg=window.DTAG_REG||{};
  var r=reg[label];
  if(r){info.tag=r.t||null;info.def=r.def||'';}
  var hit=metricsIndex()[label];
  if(hit){
    var m=hit.metric,c=hit.container,p=hit.parent||{};
    // データセット単位の meta（metrics が meta の中にある形では container 自身が meta）
    var meta=(c.meta&&typeof c.meta==='object')?c.meta
      :((p.meta&&typeof p.meta==='object')?p.meta:{});
    if(m.def)info.def=m.def;
    else if(m.definition)info.def=m.definition;
    if(m.tag)info.tag=m.tag;
    info.unit=m.unit||meta.unit||''; info.group=m.group||'';
    var yr=selectedYearText();
    var ymc=c.yearMeta||p.yearMeta;
    var ym=ymc&&(yr?(ymc[yr.value]||ymc[yr.text]):null);
    if(!ym&&ymc){var ks=Object.keys(ymc); if(ks.length)ym=ymc[ks[ks.length-1]];}
    if(ym){info.source=ym.survey||'';info.date=ym.date||'';info.note=ym.note||'';}
    // 指標自身・meta が出典/時点を持っているのに不明と出ていた分を読む（2026-12-29）。
    // 優先順位は年次別 yearMeta ＞ 指標 m.source/time ＞ meta.source/time ＞ container/親。
    if(!info.source)info.source=m.source||m.src||'';
    if(!info.source)info.source=meta.source||meta.src||'';
    if(!info.source&&c.source)info.source=c.source;
    if(!info.source&&p.source)info.source=p.source;
    if(!info.date)info.date=m.time||m.date||m.as_of||'';
    if(!info.date)info.date=meta.time||meta.date||meta.as_of||'';
    if(!info.date&&(c.year||p.year))info.date=String(c.year||p.year);
    var yrs=(Array.isArray(c.years)&&c.years.length)?c.years
      :((Array.isArray(p.years)&&p.years.length)?p.years:null);
    if(!info.date&&yrs){
      var ys=yrs.slice().sort(function(a,b){return a-b;});
      info.date=ys.length===1?(ys[0]+'年')
        :(ys[0]+'〜'+ys[ys.length-1]+'年（表示中の年次で時点が変わる）');
    }
    if(!info.note)info.note=m.note||meta.note||'';
    // meta.definition はデータセット全体の定義のため、指標定義の代わりにはせず注釈に回す
    if(!info.def&&meta.definition)
      info.note=[info.note,'データセット定義：'+meta.definition].filter(Boolean).join(' ');
    if(m.method)
      info.note=[info.note,'算出方法：'+m.method].filter(Boolean).join(' ');
    if(c.label&&c.label!==label)info.group=info.group||c.label;
  }
  if(!info.source){
    var lim=limitedLookup(label);
    if(lim){
      info.source=lim.src||'';
      if(lim.years)info.date=(Array.isArray(lim.years)?lim.years.join('・'):String(lim.years))+'年';
      info.note=[lim.scope?('対象範囲: '+lim.scope):'',lim.note||''].filter(Boolean).join('。');
      if(!info.tag)info.tag=1;
    }
  }
  return info;
}
// ---- かみ砕き説明 ----
function glossFor(label){
  var hits=[];
  GLOSSARY.forEach(function(g){
    if(label.indexOf(g[0])>=0)hits.push(g);
  });
  var GENERIC={'割合':1,'構成比':1,'増減率':1,'変化率':1,'倍率':1,'指数':1,'推計':1,'標本':1,'確率':1,'欠測':1,'秘匿':1};
  hits.sort(function(a,b){
    var ga=GENERIC[a[0]]?1:0,gb=GENERIC[b[0]]?1:0;
    return ga-gb||b[0].length-a[0].length;});
  // 長い用語に含まれる短い用語は重複表示しない
  var out=[];
  hits.forEach(function(g){
    if(out.length>=2)return;
    if(out.some(function(o){return o[0].indexOf(g[0])>=0;}))return;
    out.push(g);
  });
  return out;
}
function patternFor(label,info){
  if(/率$|率（|割合|シェア/.test(label))
    return '全体（分母）に対して対象（分子）がどれだけの割合かを示す。分母が何かで意味が変わるため、定義欄の分母を確認して読む。';
  if(/密度/.test(label))
    return '面積当たりの量。山地・森林・水域の広い自治体では小さく出るため、人が住む場所の実感とはずれることがある。';
  if(/当たり/.test(label))
    return '総量を人口や施設数などで割って、規模の違いを取り除いた値。小さい自治体では1件の増減で大きく跳ねる。';
  if(/増減|変化/.test(label))
    return 'ある期間の変化を示す。増減数（絶対量）と増減率（割合）は見え方が違うため、元の規模と併せて読む。';
  if(/平均/.test(label))
    return '合計を件数・人数で割った値。極端に大きい・小さい値に引っ張られるため、中央値があれば併せて読む。';
  if(/指数/.test(label))
    return '基準となる値との比較を数値化したもの。基準が何か（100か1か、どの年か）で読み方が変わるため定義欄を確認する。';
  if(/数$|人口$|世帯$|面積$|額$|量$/.test(label)||info.tag===1)
    return '数えた・測った実数（または公表値）。自治体の規模が大きいほど大きくなりやすいため、割合・1人当たり・密度などの相対指標と併せて読む。';
  return '指標名と定義欄の分母・分子・対象範囲を確認して読む。対象外・欠測の自治体は0ではない。';
}
function buildHtml(label,lookupLabel){
  var info=lookup(lookupLabel||label);
  var gloss=glossFor(label);
  var plain=gloss.length
    ? gloss.map(function(g){return '<b>'+esc(g[0])+'</b>：'+esc(g[1]);}).join('<br>')
    : esc(patternFor(label,info));
  var def=info.def?esc(info.def)
    :'既存注記に指標単位の定義が分離されていないため不明。指標名と、このページの「データについて」の定義・注意点で確認すること（定義を推測で補っていない）。';
  var source=info.source?esc(info.source)
    :'指標単位の出典は既存データに分離されていないため不明。このページの「データについて」の出典欄が原典一覧である（出典を推測で補っていない）。';
  var yr=selectedYearText();
  var date=info.date?esc(info.date)
    :(yr?('表示中の年次は「'+esc(yr.text)+'」。原典の調査時点は指標単位では不明のため、「データについて」で確認すること。')
        :'指標単位の時点は既存データに分離されていないため不明。「データについて」で確認すること（時点を推測で補っていない）。');
  var tagNum=(info.tag===1||info.tag==='1'||info.tag==='1次')?1:
    ((info.tag===2||info.tag==='2'||info.tag==='2次')?2:null);
  var calc;
  if(tagNum===1)calc='1次データ。公表値そのまま（単位換算・組替がある場合は定義欄に明記された範囲）。サイト側で割合等への再計算はしていない。';
  else if(tagNum===2)calc='2次データ。材料データからサイト側で計算した値。分子・分母・按分方法は定義欄の式のとおりで、分母を取り違えると意味が変わる。';
  else calc='1次／2次の区分が既存登録にないため不明。定義欄と「データについて」で確認すること。';
  if(info.unit)calc+=' 単位は「'+esc(info.unit)+'」。';
  var unitText=(info.unit||'')+' '+label, unitGloss='';
  if(/千kWh/.test(unitText))unitGloss='千kWhは電力量（使った・送った量。1千kWh＝1,000kWh）。';
  else if(/kWh/.test(unitText))unitGloss='kWhは電力量（使った・送った量）で、設備の大きさ（kW）とは別。';
  else if(/MWh/.test(unitText))unitGloss='MWhは電力量（1MWh＝1,000kWh）。';
  else if(/\bMW\b|\(MW\)/.test(unitText))unitGloss='MWは設備の大きさ（1MW＝1,000kW）。';
  else if(/kW/.test(unitText))unitGloss='kWは設備の大きさ（瞬間の出力）で、発電した量（kWh）とは別。';
  else if(/TJ/.test(unitText))unitGloss='TJ（テラジュール）はエネルギーの熱量の単位。';
  else if(/GJ/.test(unitText))unitGloss='GJ（ギガジュール）はエネルギーの熱量の単位（1TJ＝1,000GJ）。';
  else if(/t-CO2/.test(unitText))unitGloss='t-CO2はCO2排出量の重さ（千t-CO2＝1,000t）。';
  if(unitGloss)calc+=' '+unitGloss;
  var note='欠測・秘匿・対象外は0ではない（無色・「対象外」表示）。年代や分母の違う指標とは単純比較しない。';
  if(info.group)note='分類：'+esc(info.group)+'。'+note;
  if(info.note)note=esc(info.note)+' '+note;
  var tagChip=tagNum?(' <span class="geoExplainTag">'+tagNum+'次データ</span>'):'';
  return '<summary>ⓘ この指標：'+esc(label)+tagChip+
    '<span class="geoExplainHint">（かみ砕き・定義・出典・時点・計算方法・注釈）</span></summary>'+
    '<dl class="geoDoc geoExplainDoc">'+
    '<dt>かみ砕くと</dt><dd>'+plain+'</dd>'+
    '<dt>定義</dt><dd>'+def+'</dd>'+
    '<dt>出典</dt><dd>'+source+'</dd>'+
    '<dt>時点</dt><dd>'+date+'</dd>'+
    '<dt>計算方法</dt><dd>'+esc(calc)+'</dd>'+
    '<dt>注釈</dt><dd>'+note+'</dd></dl>';
}
// ---- 表示 ----
var box=null,currentLabel='';
function ensureBox(){
  if(box&&document.body.contains(box))return box;
  if(!document.getElementById('geoExplainStyle')){
    var st=document.createElement('style');st.id='geoExplainStyle';
    // flex で伸ばさない: 左パネルは縦flexのため flex:1 1 100% だと
    // 閉じていても残り高さを全部占有して巨大な空箱になる（2026-12-16実機報告）。
    // 横flexの #bar 内でも width:100% で1行を占める。開いた説明は dl 内部スクロール。
    st.textContent='#geoMetricExplain{flex:none;align-self:stretch;width:100%;height:auto;min-height:0;max-height:min(48dvh,430px);overflow-y:auto;margin:4px 0;padding:5px 10px;border:1px solid rgba(128,160,200,.45);'+
      'border-radius:6px;background:rgba(90,130,180,.10);font-size:12px;line-height:1.6;max-width:min(100%,calc(100vw - 12px));box-sizing:border-box}'+
      '#geoMetricExplain summary{cursor:pointer;font-weight:bold}'+
      '#geoMetricExplain .geoExplainHint{font-weight:normal;opacity:.75;font-size:11px}'+
      '#geoMetricExplain .geoExplainVer{font-weight:normal;opacity:.55;font-size:10px}'+
      '#geoMetricExplain .geoExplainTag{font-size:11px;border:1px solid rgba(128,160,200,.6);border-radius:3px;padding:0 4px}'+
      '#geoMetricExplain dl{display:grid;grid-template-columns:5.6em 1fr;gap:2px 10px;margin:6px 0 2px;max-height:min(36dvh,320px);overflow-y:auto;overscroll-behavior:contain;padding-right:4px}'+
      '#geoMetricExplain dt{font-weight:bold;opacity:.85}'+
      '#geoMetricExplain dd{margin:0;min-width:0;overflow-wrap:anywhere}'+
      '@media (max-width:720px){#geoMetricExplain{margin:4px 0;font-size:12px;width:100%}'+
      '#geoMetricExplain dl{grid-template-columns:4.9em 1fr}}';
    document.head.appendChild(st);
  }
  box=document.createElement('details');
  box.id='geoMetricExplain';
  var anchor=document.getElementById('legend')||document.getElementById('dtagBar')||
             document.getElementById('bar');
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor.nextSibling);
  else document.body.insertBefore(box,document.body.firstChild);
  return box;
}

// 巨大化ガードの最終防衛: インライン!importantで高さ・flexを固定する。
// 外部CSSや旧版スタイルが残っていても、閉じた箱が残り高さを占有しない。
function enforceBox(b){
  if(!b)return;
  var st=b.style;
  st.setProperty('flex','none','important');
  st.setProperty('flex-grow','0','important');
  st.setProperty('flex-shrink','0','important');
  st.setProperty('flex-basis','auto','important');
  st.setProperty('height','auto','important');
  st.setProperty('min-height','0','important');
  st.setProperty('max-height','min(48dvh,430px)','important');
  st.setProperty('overflow-y','auto','important');
  var dl=b.querySelector('dl');
  if(dl){
    dl.style.setProperty('max-height','min(36dvh,320px)','important');
    dl.style.setProperty('overflow-y','auto','important');
  }
}
function isVisible(el){
  if(!el)return false;
  if(el.checkVisibility){
    try{return el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});}catch(e){}
  }
  var n=el;
  while(n&&n!==document.body){
    var st=getComputedStyle(n);
    if(st.display==='none'||st.visibility==='hidden')return false;
    n=n.parentElement;
  }
  return el.offsetParent!==null||getComputedStyle(el).position==='fixed';
}
function showForSelect(el,force){
  /* force時は格納中（モバイルの操作パネル内）でも作り直し、開いた時に前の説明が残らないようにする */
  if(!isMetricSelect(el)||(!force&&!isVisible(el)))return;
  var opt=el.options&&el.options[el.selectedIndex];
  if(!opt)return;
  var label=cleanLabel(opt.textContent);
  var lookupLabel=opt.getAttribute('data-lookup')||label;
  var dsEl=document.getElementById('ds');
  var key=label+'|'+lookupLabel+'|'+(dsEl?dsEl.value:'');
  if(!label||(!force&&key===currentLabel&&box))return;
  currentLabel=key;
  var b=ensureBox();
  // 説明は指標セレクトの直下に置く（操作パネル下部に埋もれないため）
  var anchor=(el.closest&&el.closest('.ctl'))||el;
  if(anchor&&anchor.parentNode&&b.previousElementSibling!==anchor)
    anchor.parentNode.insertBefore(b,anchor.nextSibling);
  var wasOpen=b.open;
  b.innerHTML=buildHtml(label,lookupLabel);
  b.open=wasOpen;
  enforceBox(b);
}
function refresh(){
  if(box)enforceBox(box);
  var sels=Array.prototype.slice.call(document.querySelectorAll('select'));
  /* 「データ」選択（ds）より「指標」選択を優先する。dsが先にあるページで
     前の小タブのデータ名の説明が残る不具合（2026-12-30 都市環境監査）の対策。 */
  sels.sort(function(a,b){
    var pa=(a.id==='metric'||a.id==='r26-metric')?0:1, pb=(b.id==='metric'||b.id==='r26-metric')?0:1;
    return pa-pb;
  });
  for(var i=0;i<sels.length;i++){
    var el=sels[i];
    if(isMetricSelect(el)&&el.options.length&&isVisible(el)){showForSelect(el);return;}
  }
  /* 表示中の指標セレクトが無いときは、非表示セレクトの指標（平均標高など）を
     説明に出さない。初期表示のままにして、表示された時点で作り直す。 */
}
document.addEventListener('change',function(ev){showForSelect(ev.target);},true);
ensureBox().innerHTML='<summary>ⓘ この指標<span class="geoExplainHint">（指標が読み込まれると、かみ砕き・定義・出典・時点・計算方法・注釈を表示します）</span></summary>';
refresh();
// 小タブ切替で指標セレクトがプログラム的に差し替わるページがあるため、
// 表示中の指標ラベルが変わったときだけ軽く追随する（1.5秒間隔・セレクト走査のみ）。
setInterval(refresh,1500);
window.GeoExplain={showForSelect:showForSelect,refresh:refresh,lookup:lookup,glossary:GLOSSARY,version:'20261229t1'};
})();
