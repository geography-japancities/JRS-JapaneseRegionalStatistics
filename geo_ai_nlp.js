/* 地域分析AI 自由文振り分け・数値検証・言い換え中継クライアント
   (2026-12-22, ai-nlp v1222a) 手順6。
   v1222a: 自由文の無回答経路対策。2文字の指標同義語（人口・所得等）が
   辞書生成で落ちていた問題、都道府県名の中の自治体名誤検出（東京都→京都等）、
   平仮名・片仮名表記、ランキング型質問・都道府県全体の質問への誘導理由、
   時系列に使える同名指標への切替、候補指標の提示を追加。
   - 自由文 → 質問型8件 (features/compare2/position/correlation/similar/
     timeseries/condition/focus) への振り分けを、辞書マッチ＋意図キーワードで
     ローカル実装する。外部APIなしで動く。曖昧な場合は決めつけず、
     未確定項目と候補提示用データを返す。
   - verifyNumbers: 言い換え文中の数値が元の回答（文・表・根拠）に
     存在する数値だけから成るか突合する。未知数値があれば不合格。
   - rewriteParagraphs: 中継URL未設定なら完全にローカル動作（原文のまま）。
     設定時のみ中継へ送り、応答は必ず verifyNumbers を通し、
     不合格・失敗・時間切れでは原文へフォールバックする。
   ブラウザ (window.GeoAINLP) と Node (module.exports) の両方で使える。 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.GeoAINLP = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var VERSION = 'ai-nlp v1227a2';

  var TYPE_LABELS = {
    features: '自治体の特徴', compare2: '2自治体比較',
    position: '指標の全国分布と位置', correlation: '相関の探索',
    similar: '似た自治体', timeseries: '時系列変化',
    condition: '条件抽出と共通点', focus: 'フォーカス範囲内の特徴',
    ranking: 'ランキング', fiscal: '財政の位置'
  };
  /* 型ごとに実行へ必要な項目。geo_ai_qa.js の QUESTION_TYPES.needs と対応。 */
  var TYPE_NEEDS = {
    features: ['code'], compare2: ['code', 'code2'],
    position: ['code', 'indicator'], correlation: ['indicator'],
    similar: ['code'], timeseries: ['code', 'indicator'],
    condition: ['condA', 'condB'], focus: ['code', 'indicator'],
    ranking: ['indicator'], fiscal: ['code']
  };

  /* ---------- 正規化 ---------- */
  function normalizeText(s) {
    s = String(s == null ? '' : s);
    /* 全角英数字・記号 → 半角 */
    s = s.replace(/[！-～]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    });
    s = s.replace(/　/g, ' ');
    /* ヶ/ケ・ヵ/カ の表記ゆれ（自治体名の照合漏れ対策） */
    s = s.replace(/ヶ/g, 'ケ').replace(/ヵ/g, 'カ');
    /* 長音・中黒のゆれは自治体名・指標名の照合では無視する */
    return s;
  }
  /* 照合用: 空白・中黒を除き、片仮名を平仮名へ寄せる（ツクバ→つくば等。
     辞書側・入力側の両方に同じ変換を掛けるので、片仮名を含む自治体名・
     指標名もそのまま照合できる）。 */
  function compact(s) {
    return normalizeText(s).replace(/[\s・･]/g, '')
      .replace(/[ァ-ヶ]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0x60);
      });
  }

  /* ---------- 辞書生成（カタログから） ---------- */
  /* 指標の言い換え辞書: 日常語 → 優先する指標ID（カタログに無い場合は無視）。
     ここに無い語は指標ラベルの部分一致で拾う。 */
  var INDICATOR_SYNONYMS = {
    '高齢化率': 'census2020:age_65plus_share_pct',
    '高齢者割合': 'census2020:age_65plus_share_pct',
    '高齢化': 'census2020:age_65plus_share_pct',
    '子ども割合': 'census2020:age_under15_share_pct',
    '子供割合': 'census2020:age_under15_share_pct',
    '年少人口': 'census2020:age_under15_share_pct',
    '一人暮らし割合': 'census2020:single_person_share_pct',
    '単身世帯割合': 'census2020:single_person_share_pct',
    '人口': 'census2020:population',
    '人口が減': 'census2020:population_change_rate_2015_2020_pct',
    '人口減少率': 'census2020:population_change_rate_2015_2020_pct',
    '空家率': 'housing_graph_data:vacant_rate',
    '空き家': 'housing_graph_data:vacant_rate',
    '所得': 'economy_municipal_data:income_per_capita',
    '収入': 'economy_municipal_data:income_per_capita',
    '人口減少': 'census2020:population_change_rate_2015_2020_pct',
    '人口増加': 'census2020:population_change_rate_2015_2020_pct',
    '世帯数': 'census2020:households_total',
    /* 平仮名表記（漢字の自治体名までは読みを引けないため、指標と意図だけでも拾う） */
    'こうれいかりつ': 'census2020:age_65plus_share_pct',
    'こうれいか': 'census2020:age_65plus_share_pct',
    'ろうねんじんこうわりあい': 'census2020:age_65plus_share_pct',
    'ねんしょうじんこう': 'census2020:age_under15_share_pct',
    'ひとりぐらし': 'census2020:single_person_share_pct',
    'たんしんせたい': 'census2020:single_person_share_pct',
    'じんこうみつど': 'census2020:population_density_per_km2',
    'じんこうげんしょうりつ': 'census2020:population_change_rate_2015_2020_pct',
    'じんこうげんしょう': 'census2020:population_change_rate_2015_2020_pct',
    'じんこうぞうげんりつ': 'census2020:population_change_rate_2015_2020_pct',
    'じんこう': 'census2020:population',
    'そうじんこう': 'census2020:population',
    'あきや': 'housing_graph_data:vacant_rate',
    'くうきや': 'housing_graph_data:vacant_rate',
    'しょとく': 'economy_municipal_data:income_per_capita',
    'しゅうにゅう': 'economy_municipal_data:income_per_capita',
    /* 医療: 人口当たりで比べる（実数は人口規模に引っ張られるため） */
    '医者': 'medical_doctors_data:doc_p100k',
    'お医者さん': 'medical_doctors_data:doc_p100k',
    '医師': 'medical_doctors_data:doc_p100k',
    'いしゃ': 'medical_doctors_data:doc_p100k',
    '歯医者': 'medical_doctors_data:dent_p100k',
    '病院': 'medical_facility_data:hosp_p100k',
    '病床': 'medical_facility_data:beds_total_p100k',
    /* 財政の個別指標（「財政」全般は fiscal 型で扱う） */
    '借金': 'finance_zaimu_data:liabilities',
    '負債': 'finance_zaimu_data:liabilities',
    /* 人口の変化 */
    '人口が増え': 'census2020:population_change_rate_2015_2020_pct',
    '人口が減っ': 'census2020:population_change_rate_2015_2020_pct',
    '空き家率': 'housing_graph_data:vacant_rate'
  };

  /* 主要都市の読み仮名 → 市名（政令市は区の候補として展開する）。
     2文字の読みは「みとめる」等の部分一致誤検出を避けるため、
     裸の読みは3文字以上だけ登録し、2文字以下は「〜し」形だけ登録する。
     全自治体の読みはカタログに無いため、ここに無い自治体は漢字表記か
     下の選択欄へ誘導する（決めつけて答えない）。 */
  var MUNI_READINGS = {
    'みと': '水戸市', 'ひたち': '日立市', 'つちうら': '土浦市', 'こが': '古河市',
    'さっぽろ': '札幌市', 'はこだて': '函館市', 'あさひかわ': '旭川市',
    'くしろ': '釧路市', 'おびひろ': '帯広市', 'きたみ': '北見市',
    'あおもり': '青森市', 'もりおか': '盛岡市', 'せんだい': '仙台市',
    'あきた': '秋田市', 'やまがた': '山形市', 'ふくしま': '福島市',
    'うつのみや': '宇都宮市', 'まえばし': '前橋市', 'さいたま': 'さいたま市',
    'ちば': '千葉市', 'よこはま': '横浜市', 'かわさき': '川崎市',
    'にいがた': '新潟市', 'とやま': '富山市', 'かなざわ': '金沢市',
    'ふくい': '福井市', 'こうふ': '甲府市', 'ながの': '長野市',
    'ぎふ': '岐阜市', 'しずおか': '静岡市', 'なごや': '名古屋市',
    'つ': '津市', 'おおつ': '大津市', 'きょうと': '京都市',
    'おおさか': '大阪市', 'こうべ': '神戸市', 'なら': '奈良市',
    'わかやま': '和歌山市', 'とっとり': '鳥取市', 'まつえ': '松江市',
    'おかやま': '岡山市', 'ひろしま': '広島市', 'やまぐち': '山口市',
    'とくしま': '徳島市', 'たかまつ': '高松市', 'まつやま': '松山市',
    'こうち': '高知市', 'ふくおか': '福岡市', 'さが': '佐賀市',
    'ながさき': '長崎市', 'くまもと': '熊本市', 'おおいた': '大分市',
    'みやざき': '宮崎市', 'かごしま': '鹿児島市', 'なは': '那覇市'
  };

  /* 指標が決まらないときに候補ボタンとして出す代表指標 */
  var SUGGESTED_INDICATOR_IDS = [
    'census2020:population_density_per_km2',
    'census2020:age_65plus_share_pct',
    'census2020:population',
    'housing_graph_data:vacant_rate',
    'economy_municipal_data:income_per_capita',
    'census2020:population_change_rate_2015_2020_pct'
  ];

  var dictCache = null, dictCacheCatalog = null;
  function buildDictionary(catalog) {
    if (dictCache && dictCacheCatalog === catalog) return dictCache;
    /* 自治体エイリアス: alias -> [muni,...]（同名自治体・政令市区は複数入る） */
    var muniAlias = {};
    function addMuni(alias, muni) {
      alias = compact(alias);
      if (alias.length < 2) return;
      (muniAlias[alias] = muniAlias[alias] || []).push(muni);
    }
    catalog.municipalities.forEach(function (m) {
      addMuni(m.prefecture + m.name, m);
      addMuni(m.name, m);
      var ward = m.name.match(/^(.+市)(.+区)$/);
      if (ward) {
        /* 政令指定都市の区: 「札幌市」だけでは区が決まらないので候補として持つ */
        addMuni(ward[1], m);
        addMuni(ward[1].replace(/市$/, ''), m);
      } else {
        var stem = m.name.replace(/(市|町|村)$/, '');
        /* 2文字以下の平仮名語幹（いの町→いの等）は「高いのは」等の
           文中部分一致で誤検出するため登録しない（正式名では引ける） */
        if (stem !== m.name &&
            !(stem.length <= 2 && /^[ぁ-ん]+$/.test(stem))) {
          addMuni(stem, m); /* 水戸 → 水戸市 */
        }
      }
    });
    /* 主要都市の読み仮名 */
    Object.keys(MUNI_READINGS).forEach(function (reading) {
      var city = MUNI_READINGS[reading];
      catalog.municipalities.forEach(function (m) {
        if (m.name === city ||
            (m.name.indexOf(city) === 0 && /区$/.test(m.name))) {
          if (reading.length >= 3) addMuni(reading, m);
          addMuni(reading + 'し', m);
        }
      });
    });
    /* 都道府県名（都道府県全体を聞かれたときの検出と、
       都道府県名の中にある自治体名の誤検出除去に使う） */
    var prefectures = [];
    catalog.municipalities.forEach(function (m) {
      if (prefectures.indexOf(m.prefecture) < 0) prefectures.push(m.prefecture);
    });
    /* 指標エイリアス: ラベル全体と括弧書きを除いた核。市区町村単位を優先する。 */
    var indAlias = {};
    function addInd(alias, ind, strength, allowShort) {
      alias = compact(alias);
      /* ラベル由来は2文字以下を誤検出防止で除くが、同義語辞書の
         「人口」「所得」「収入」は意図的に登録した語なので通す
         （旧版はここで落ちて同義語が死んでいた） */
      if (alias.length < 3 && !allowShort) return;
      if (alias.length < 2) return;
      var list = indAlias[alias] = indAlias[alias] || [];
      list.push({ ind: ind, strength: strength });
    }
    catalog.indicators.forEach(function (ind) {
      if (!ind.coverage || !ind.coverage.municipality) return;
      addInd(ind.label, ind, 3);
      var core = ind.label.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
      if (core !== ind.label) addInd(core, ind, 2);
      /* 「人口増減率 2015→2020」のような年次付きラベルの核 */
      var core2 = core.replace(/\s*\d{4}.*$/, '').trim();
      if (core2 && core2 !== core) addInd(core2, ind, 2);
    });
    Object.keys(INDICATOR_SYNONYMS).forEach(function (word) {
      var ind = catalog.indicatorById[INDICATOR_SYNONYMS[word]];
      if (ind) addInd(word, ind, 4, true);
    });
    /* 同名指標の優先順位: 既定セット相当（国勢調査等）を先に置くための順位付け。
       1次 > 2次 > 推計、市区町村単位であることは上で絞り込み済み。 */
    function indRank(ind) {
      var r = ind.tag === 'primary' ? 0 : ind.tag === 'secondary' ? 1 : 2;
      if (ind.datasetId === 'census2020') r -= 2;
      return r;
    }
    Object.keys(indAlias).forEach(function (alias) {
      /* 強さだけでなく出典の格も効かせる: 「老年人口割合」は2次データの
         完全一致ラベル（強さ3）より、1次・国勢調査2020の核一致（強さ2、
         ラベルは「老年人口割合（65歳以上）」）を優先する。カタログ追加で
         同名指標が増えても、既定セット相当の指標が黙って入れ替わらないため。 */
      indAlias[alias].sort(function (a, b) {
        var sa = a.strength - indRank(a.ind), sb = b.strength - indRank(b.ind);
        return sb - sa || b.strength - a.strength;
      });
      /* 同じ指標の重複を除く */
      var seen = {};
      indAlias[alias] = indAlias[alias].filter(function (e) {
        if (seen[e.ind.id]) return false;
        seen[e.ind.id] = 1; return true;
      });
    });
    dictCache = { muniAlias: muniAlias, indAlias: indAlias, prefectures: prefectures };
    dictCacheCatalog = catalog;
    return dictCache;
  }

  /* テキスト中のエイリアス出現を、長い順・重なりなしで拾う */
  function findMatches(text, aliasMap) {
    var hits = [];
    Object.keys(aliasMap).forEach(function (alias) {
      var at = text.indexOf(alias);
      while (at >= 0) {
        hits.push({ alias: alias, start: at, end: at + alias.length, entries: aliasMap[alias] });
        at = text.indexOf(alias, at + 1);
      }
    });
    hits.sort(function (a, b) {
      return (b.end - b.start) - (a.end - a.start) || a.start - b.start;
    });
    var accepted = [], occupied = [];
    hits.forEach(function (h) {
      var overlap = occupied.some(function (o) { return h.start < o.end && o.start < h.end; });
      if (overlap) return;
      occupied.push(h); accepted.push(h);
    });
    accepted.sort(function (a, b) { return a.start - b.start; });
    return accepted;
  }

  /* ---------- 意図キーワード ---------- */
  var INTENT_RULES = [
    { type: 'fiscal', weight: 5, words: ['財政は健全', '財政が健全', '財政健全', '財政状況', '財政は', '財政が', '財政を', '財政の', 'ざいせい'] },
    { type: 'ranking', weight: 4, words: ['ランキング', '上位', '下位', 'トップ', 'ワースト', '一番高い', '一番低い', '最も高い', '最も低い', '一番多い', '一番少ない', '最も多い', '最も少ない'] },
    { type: 'condition', weight: 3, words: ['条件抽出', '共通点', '条件を満たす', '満たす自治体', '抽出して'] },
    { type: 'correlation', weight: 3, words: ['相関', '関係の強い', '関係が強い', '関連の強い', '連動'] },
    { type: 'correlation', weight: 2, words: ['関係がある', '関係する', '関連する', '関係'] },
    { type: 'similar', weight: 3, words: ['似た自治体', '似ている自治体', '似た市', '似た町', '類似'] },
    { type: 'similar', weight: 2, words: ['似た', '似ている'] },
    { type: 'timeseries', weight: 3, words: ['時系列', '推移', '経年', '年次変化'] },
    { type: 'timeseries', weight: 2, words: ['変化してきた', 'どう変わ', '変わってきた', '増えてきた', '減ってきた', '過去'] },
    { type: 'compare2', weight: 3, words: ['比較', '比べて', '比べる', '違い', 'どっち', 'どちらが', 'vs', '対決'] },
    { type: 'focus', weight: 5, words: ['フォーカス', '県内', '同県', '県の中', '範囲内', '地域内'] },
    { type: 'position', weight: 3, words: ['何位', '順位', '全国分布', '分布の中', 'どの位置', '位置づけ'] },
    { type: 'position', weight: 2, words: ['全国で', '全国平均と', '全国と比べ'] },
    { type: 'features', weight: 3, words: ['特徴', 'プロフィール', 'どんな自治体', 'どんな市', 'どんな町', '概要'] },
    /* 平仮名表記 */
    { type: 'condition', weight: 3, words: ['きょうつうてん', 'じょうけんをみたす'] },
    { type: 'correlation', weight: 3, words: ['そうかん', 'かんけいのつよい', 'かんけいがつよい'] },
    { type: 'correlation', weight: 2, words: ['かんけいがある', 'かんけい'] },
    { type: 'similar', weight: 3, words: ['にたじちたい', 'にているじちたい'] },
    { type: 'similar', weight: 2, words: ['にている'] },
    { type: 'timeseries', weight: 3, words: ['じけいれつ', 'すいい'] },
    { type: 'timeseries', weight: 2, words: ['どうへんか', 'かわってきた', 'ふえてきた', 'へってきた'] },
    { type: 'compare2', weight: 3, words: ['くらべて', 'くらべる', 'ひかく', 'ちがい', 'どっち', 'どちらが'] },
    { type: 'focus', weight: 5, words: ['けんない', 'どうけん'] },
    { type: 'position', weight: 3, words: ['なんい', 'じゅんい'] },
    { type: 'features', weight: 3, words: ['とくちょう', 'どんなじちたい', 'どんなし', 'どんなまち'] }
  ];

  function dirOf(segment) {
    if (/(小さ|低い|低く|少ない|少なく|減っ|減る|下回|ちいさ|ひくい|すくない|へっ|へる)/.test(segment)) return 'low';
    if (/(大きい|大きく|高い|高く|多い|多く|増え|増える|上回|おおきい|たかい|おおい|ふえ|ふえる)/.test(segment)) return 'high';
    return null;
  }

  /* ---------- 自由文 → 質問型振り分け ----------
     戻り値:
     { ok, type, typeLabel, confidence(0..1), confidenceLabel,
       params: GeoAIQA.run へそのまま渡せる形,
       municipalities: [{code,name,prefecture,matchedText,ambiguous,candidates}],
       indicators: [{id,label,matchedText}],
       intent: {matchedKeywords:[], scores:{type:点}},
       unresolved: [{field,message,candidates}],
       candidates: {types:[{type,label,score}], municipalities:[], indicators:[]},
       message, normalizedText }
     ok=false のときは実行せず、unresolved と candidates で誘導する。 */
  function parse(catalog, text) {
    var raw = String(text == null ? '' : text);
    var norm = compact(raw);
    var dict = buildDictionary(catalog);
    var unresolved = [];
    var notes = [];

    /* 都道府県名の出現位置。都道府県名の中にある自治体名
       （東京都の中の「京都」、茨城県の中の「茨城」等）は誤検出として除く。
       都道府県全体を聞かれた場合は、自治体単位では答えられない理由を出す。 */
    var prefHits = [];
    (dict.prefectures || []).forEach(function (pref) {
      var p = compact(pref), at = norm.indexOf(p);
      while (at >= 0) {
        prefHits.push({ name: pref, start: at, end: at + p.length });
        at = norm.indexOf(p, at + 1);
      }
    });
    var prefectures = prefHits.map(function (h) { return h.name; })
      .filter(function (v, i, a) { return a.indexOf(v) === i; });

    /* 自治体 */
    var muniHits = findMatches(norm, dict.muniAlias).filter(function (h) {
      return !prefHits.some(function (p) {
        return h.start >= p.start && h.end <= p.end && h.alias !== compact(p.name);
      });
    });
    var municipalities = muniHits.map(function (h) {
      var cands = h.entries;
      /* 都道府県名が文中にあれば同名自治体を絞る */
      if (cands.length > 1) {
        var byPref = cands.filter(function (m) { return norm.indexOf(compact(m.prefecture)) >= 0; });
        if (byPref.length === 1) cands = byPref;
      }
      var ambiguous = cands.length > 1;
      return {
        code: ambiguous ? null : cands[0].code,
        name: ambiguous ? null : cands[0].name,
        prefecture: ambiguous ? null : cands[0].prefecture,
        matchedText: h.alias, start: h.start, ambiguous: ambiguous,
        candidates: cands.map(function (m) {
          return { code: m.code, name: m.name, prefecture: m.prefecture };
        })
      };
    });
    /* 同じ自治体の重複出現を除く（曖昧なものは残す） */
    var seenCode = {};
    municipalities = municipalities.filter(function (m) {
      if (!m.code) return true;
      if (seenCode[m.code]) return false;
      seenCode[m.code] = 1; return true;
    });

    /* 指標 */
    var indHits = findMatches(norm, dict.indAlias);
    var indicators = [];
    var seenInd = {};
    indHits.forEach(function (h) {
      var top = h.entries[0];
      if (!top || seenInd[top.ind.id]) return;
      seenInd[top.ind.id] = 1;
      indicators.push({
        id: top.ind.id, label: top.ind.label, matchedText: h.alias, start: h.start,
        /* 同名・同強度の別指標がある場合は候補として残す（決めつけ表示用） */
        alternatives: h.entries.slice(1, 4).map(function (e) {
          return { id: e.ind.id, label: e.ind.label };
        })
      });
    });

    /* 意図スコア */
    var scores = {}, matchedKeywords = [];
    Object.keys(TYPE_LABELS).forEach(function (t) { scores[t] = 0; });
    INTENT_RULES.forEach(function (rule) {
      rule.words.forEach(function (w) {
        if (norm.indexOf(compact(w)) >= 0) {
          scores[rule.type] += rule.weight;
          matchedKeywords.push(w);
        }
      });
    });
    /* 構造からの加点 */
    var resolvedMunis = municipalities.filter(function (m) { return m.code; });
    /* 政令指定都市名だけの曖昧候補（全候補が同じ市の区）は市全体として扱う */
    var cityAggregate = null;
    municipalities.forEach(function (m) {
      if (!m.ambiguous || cityAggregate) return;
      var cityNames = m.candidates.map(function (c) {
        var mm = c.name.match(/^(.+市)(.+区)$/); return mm ? mm[1] : null;
      });
      if (cityNames[0] && cityNames.every(function (n) { return n === cityNames[0]; })) {
        cityAggregate = { name: cityNames[0],
          prefecture: m.candidates[0].prefecture,
          codes: m.candidates.map(function (c) { return c.code; }) };
      }
    });
    var hasPlace = resolvedMunis.length > 0 || !!cityAggregate;
    /* ランキング意図: 指標＋（高い/低い/多い/少ない/増えている等）＋
       （どこ/地域/自治体/市町村/県内/一番等）、または都道府県＋変化の聞き方 */
    var orderWord = /(高い|高く|多い|多く|増え|上位|トップ|最高)/.test(norm) ? 'desc'
      : /(低い|低く|少ない|少なく|減っ|下位|ワースト|最低)/.test(norm) ? 'asc' : null;
    var rankingIntent = indicators.length >= 1 && !hasPlace &&
      (/(ランキング|上位|下位|トップ|ワースト|一番|いちばん|最も|もっとも|最高|最低)/.test(norm) ||
       (orderWord && /(どこ|地域|自治体|市町村|市区町村|県内|県で|県の)/.test(norm)));
    if (rankingIntent) scores.ranking += 5;
    if (resolvedMunis.length >= 2) scores.compare2 += 4;
    if (hasPlace && indicators.length >= 1 && !rankingIntent) scores.position += 1;
    /* 自治体名だけでは「特徴」に決めつけない。主題（財政・住みやすさ等）が
       読み取れない質問を一般的な特徴で代用すると、答えたように見えてしまう。
       特徴は意図キーワードがあるか、自治体名ほぼだけの質問のときだけにする。 */
    var featuresKeyword = /(特徴|プロフィール|どんな自治体|どんな市|どんな町|概要|とくちょう|どんなじちたい)/.test(norm);
    var bareMuni = hasPlace && indicators.length === 0 &&
      norm.replace(/は|の|について|教えて|ください|です|か|？|\?/g, '').length <=
        Math.max.apply(null, municipalities.map(function (m) { return m.matchedText.length; }).concat([0])) + 2;
    if (hasPlace && indicators.length === 0 && (featuresKeyword || bareMuni) &&
        scores.fiscal === 0) scores.features += 2;
    if (!hasPlace && indicators.length >= 2 && !rankingIntent) scores.condition += 1;
    if (!hasPlace && indicators.length === 1 && !rankingIntent &&
        /(関係|関連|相関|そうかん|かんけい)/.test(norm)) scores.correlation += 1;
    if (resolvedMunis.length >= 3) {
      notes.push('自治体が3つ以上見つかりました。2自治体比較では最初の2つだけを使います。');
    }
    if (/(なぜ|理由|原因|将来|予測|今後どう)/.test(norm)) {
      notes.push('理由・原因・将来予測には答えられません。数値の位置・変化・関係の強さだけを示します（相関は因果関係を示しません）。');
    }
    if (/(暮らしやす|住みやす|治安|おすすめ|一番いい|いい市|良い市)/.test(norm)) {
      notes.push('暮らしやすさ・治安・おすすめそのものの指標はありません。近い統計指標の値と位置で示します。');
    }

    var ranked = Object.keys(scores).map(function (t) {
      return { type: t, label: TYPE_LABELS[t], score: scores[t] };
    }).sort(function (a, b) { return b.score - a.score; });
    var type = ranked[0].score > 0 ? ranked[0].type : null;
    /* 同点首位が複数なら曖昧として未確定にする（構造加点で差が付く場合は除く） */
    var tie = ranked.length > 1 && ranked[0].score > 0 && ranked[0].score === ranked[1].score;

    /* 時系列: 選んだ指標に年次が無くても、同名の候補に年次のある指標が
       あればそちらへ切り替える（例: 老年人口割合は2020年単年の1次指標と
       2000〜2020年の2次指標がある）。切替は注記で明示する。 */
    if (type === 'timeseries' && indicators.length &&
        (indicators[0].id === 'census2020:population' ||
         indicators[0].id === 'economy_municipal_data:population')) {
      var longInd = catalog.indicatorById['census_graph_population:population'];
      if (longInd) {
        notes.push('人口の推移は国勢調査の長期系列（1980〜2020年、2020年自治体単位への組替値）で示します。');
        indicators[0] = { id: longInd.id, label: longInd.label,
          matchedText: indicators[0].matchedText, start: indicators[0].start,
          alternatives: indicators[0].alternatives };
      }
    }
    if (type === 'timeseries' && indicators.length) {
      var cur = catalog.indicatorById[indicators[0].id];
      var curYears = cur && cur.time ? (cur.time.years || []) : [];
      if (curYears.length < 2) {
        var alt = (indicators[0].alternatives || []).filter(function (a) {
          var ai = catalog.indicatorById[a.id];
          return ai && ai.time && (ai.time.years || []).length >= 2;
        })[0];
        if (alt) {
          notes.push('「' + indicators[0].label + '」は年次のある指標ではないため、' +
            '年次データのある同名指標「' + alt.label + '」で時系列を示します。');
          indicators[0] = { id: alt.id, label: alt.label,
            matchedText: indicators[0].matchedText, start: indicators[0].start,
            alternatives: indicators[0].alternatives };
        }
      }
    }

    /* params 組み立て */
    var limitMatch = norm.match(/(?:上位|下位|トップ|ワースト)?\s*(\d{1,2})\s*(?:位|件|自治体|市町村)/);
    var prefEntry = (catalog.prefectures || []).filter(function (pf) {
      return prefectures.indexOf(pf.name) >= 0;
    })[0];
    var params = {
      code: resolvedMunis[0] ? resolvedMunis[0].code : null,
      code2: resolvedMunis[1] ? resolvedMunis[1].code : null,
      indicatorId: indicators[0] ? indicators[0].id : null,
      indicatorIds: indicators.map(function (i) { return i.id; }),
      candidateIds: indicators.slice(1).map(function (i) { return i.id; }),
      condA: null, condB: null,
      order: orderWord || 'desc',
      limit: limitMatch ? Math.max(1, Math.min(50, parseInt(limitMatch[1], 10))) : 10,
      prefectureCode: type === 'ranking' && prefEntry ? prefEntry.code : null,
      prefectureName: type === 'ranking' && prefEntry ? prefEntry.name : null,
      filterPositive: /増えている|増えてる/.test(norm),
      filterNegative: /減っている|減ってる/.test(norm),
      city: cityAggregate
    };
    if (type === 'ranking' && params.prefectureName) {
      notes.push('母数は' + params.prefectureName + '内の市区町村に限ります。');
    }
    if (cityAggregate && (type === 'position' || type === 'timeseries' || type === 'fiscal')) {
      notes.push(cityAggregate.name + 'は政令指定都市のため、市全体（区の合計、' +
        '合計できない指標は区ごと）で答えます。');
    }
    if (type === 'condition' && indicators.length >= 2) {
      /* 指標の出現位置の間の文で大小の向きを読む */
      var segA = norm.slice(indicators[0].start, indicators[1].start);
      var segB = norm.slice(indicators[1].start);
      params.condA = { indicatorId: indicators[0].id, dir: dirOf(segA) };
      params.condB = { indicatorId: indicators[1].id, dir: dirOf(segB) };
      params.indicatorIds = []; /* 特徴セットは既定に戻す */
    }
    if (type === 'correlation') params.indicatorIds = [];
    if (type === 'position' || type === 'timeseries' || type === 'focus' ||
        type === 'ranking' || type === 'fiscal') {
      params.indicatorIds = [];
    }


    /* 年の指定チェック（H-02, 2026-12-27）: 未来年・未収録年を聞かれたら、
       過去の値をその年の値として黙って出さず、収録最新年を明示して聞き返す。
       指標が決まっている場合はその指標の収録年（time.years）と比べる。
       指標名・時点文に含まれる年（例: 人口増減率 2015→2020 の2015）は
       指標の説明の一部なので、未収録として扱わない。 */
    var yearIssue = null;
    var mentionedYears = [];
    (normalizeText(raw).match(/(?:19|20)\d{2}\s*年/g) || []).forEach(function (m) {
      var y = parseInt(m, 10);
      if (mentionedYears.indexOf(y) < 0) mentionedYears.push(y);
    });
    /* 「来年」「将来」等の未来表現も未来年の指定として扱う。
       ただし指標名自体に「将来」を含む場合（将来負担比率等）は除く。 */
    var futureWord = norm.indexOf('将来負担') >= 0 ? null : norm.match(/再来年|来年|将来|今後/);
    if (futureWord) {
      var fwInd = params.indicatorId ? catalog.indicatorById[params.indicatorId] : null;
      if (!(fwInd && (fwInd.label || '').indexOf('将来') >= 0)) {
        var fy = new Date().getFullYear() + (futureWord[0] === '再来年' ? 2 : 1);
        if (mentionedYears.indexOf(fy) < 0) mentionedYears.push(fy);
      }
    }
    if (mentionedYears.length) {
      var yearInd = params.indicatorId ? catalog.indicatorById[params.indicatorId] : null;
      var availYears = yearInd && yearInd.time ? (yearInd.time.years || []) : [];
      var labelYears = [];
      if (yearInd) {
        ((yearInd.label || '') + ' ' + ((yearInd.time && yearInd.time.dateText) || ''))
          .replace(/(?:19|20)\d{2}/g, function (m) {
            var y = parseInt(m, 10);
            if (labelYears.indexOf(y) < 0) labelYears.push(y);
            return m;
          });
      }
      if (type === 'fiscal' && !yearInd) {
        /* 財政の位置は最新年度ファイル（2024年度）のみで答える */
        availYears = [2024];
      }
      var badYears = mentionedYears.filter(function (y) {
        if (labelYears.indexOf(y) >= 0) return false;
        if (availYears.length) return availYears.indexOf(y) < 0;
        return true; /* 年を指定されても、その年で答える仕組みが無い型 */
      });
      if (badYears.length) {
        var latestYear = availYears.length ? Math.max.apply(null, availYears) : null;
        var indName = yearInd ? yearInd.label : (type === 'fiscal' ? '財政指標' : 'この質問');
        var availText = availYears.length
          ? '収録しているのは' + availYears.join('・') + '年で、最新は' + latestYear + '年です。'
          : '年を指定して答えることはできません（収録最新年は指標ごとに異なります）。';
        yearIssue = {
          requestedYears: badYears, latestYear: latestYear,
          availableYears: availYears.slice(), indicatorLabel: indName,
          message: badYears.join('・') + '年の「' + indName + '」のデータはありません。' +
            availText +
            (latestYear
              ? latestYear + '年の値で答えてよい場合は、下の「' + latestYear + '年で答える」を押してください。'
              : '収録されている最新年で答えてよい場合は、下のボタンを押してください。')
        };
        unresolved.push({ field: 'year', message: yearIssue.message, candidates: [] });
      }
    }

    /* 未確定項目 */
    if (!raw.trim()) {
      unresolved.push({ field: 'text',
        message: '質問文が空です。例文ボタンを押すか、自治体名と指標名を入れてください',
        candidates: [] });
    }
    if (!type) {
      unresolved.push({
        field: 'type',
        message: '質問の型を判定できませんでした。自治体名と指標名を含めるか、下の候補・質問の型から選んでください（例：水戸市の老年人口割合は全国で何位？）',
        candidates: ranked.slice(0, 3)
      });
    } else if (tie) {
      unresolved.push({
        field: 'type',
        message: '質問の型の候補が同点です。型を選んでください',
        candidates: ranked.filter(function (r) { return r.score === ranked[0].score; })
      });
    }
    municipalities.forEach(function (m) {
      if (m.ambiguous && cityAggregate &&
          (type === 'position' || type === 'timeseries' || type === 'fiscal')) return;
      if (m.ambiguous) {
        unresolved.push({
          field: 'code',
          message: '「' + m.matchedText + '」は複数の自治体に当たります。選んでください',
          candidates: m.candidates
        });
      }
    });
    if (type) {
      var needs = TYPE_NEEDS[type];
      if (needs.indexOf('code') >= 0 && !params.code && !cityAggregate &&
          !municipalities.some(function (m) { return m.ambiguous; })) {
        unresolved.push({ field: 'code',
          message: prefectures.length
            ? '「' + prefectures.join('・') + '」全体は自治体単位の質問の型では扱えません。県内の自治体名を入れるか、下の選択欄で自治体を選んでください'
            : '自治体名が見つかりませんでした。自治体名を入れるか、下の選択欄で選んでください（例：水戸市）',
          candidates: [] });
      }
      if (needs.indexOf('code2') >= 0 && !params.code2 &&
          !municipalities.some(function (m) { return m.ambiguous; })) {
        unresolved.push({ field: 'code2',
          message: '比べる2つ目の自治体名が見つかりませんでした（例：水戸市とつくば市を比べて）。下の選択欄でも選べます',
          candidates: [] });
      }
      if (needs.indexOf('indicator') >= 0 && !params.indicatorId) {
        unresolved.push({ field: 'indicator',
          message: '指標名が見つかりませんでした。下の候補から選ぶか、指標名を入れてください（例：人口密度、老年人口割合、空き家率、所得）',
          candidates: [] });
      }
      if (type === 'condition') {
        if (!params.condA || !params.condB) {
          unresolved.push({ field: 'cond',
            message: '条件の指標が2つ見つかりませんでした（例：人口増減率が小さく、老年人口割合が大きい自治体の共通点）。下の選択欄でも条件を選べます',
            candidates: [] });
        } else {
          if (!params.condA.dir) unresolved.push({
            field: 'condA', message: '条件1（' + indicators[0].label + '）が大きい／小さいのどちらか分かりません',
            candidates: [{ dir: 'low', label: '小さい' }, { dir: 'high', label: '大きい' }] });
          if (!params.condB.dir) unresolved.push({
            field: 'condB', message: '条件2（' + indicators[1].label + '）が大きい／小さいのどちらか分かりません',
            candidates: [{ dir: 'low', label: '小さい' }, { dir: 'high', label: '大きい' }] });
        }
      }
      /* 都道府県名だけがあって自治体が無い相関・条件は、全国計算に黙って
         化けないよう未確定にする（画面で「全国で実行」を選べば実行できる） */
      if (prefectures.length && !resolvedMunis.length && type !== 'ranking' &&
          needs.indexOf('code') < 0) {
        unresolved.push({ field: 'prefecture',
          message: '「' + prefectures.join('・') + '」の中だけに限る計算はできません。全国を母数にして実行するか、自治体名を入れてください',
          candidates: [] });
      }
      if (type === 'timeseries' && params.indicatorId) {
        var ind = catalog.indicatorById[params.indicatorId];
        var years = ind && ind.time ? ind.time.years : [];
        if (!years || years.length < 2) {
          unresolved.push({
            field: 'indicator',
            message: '「' + (ind ? ind.label : '') + '」は年次のある指標ではないため時系列にできません。下の候補から年次のある指標を選んでください',
            candidates: [] });
        }
      }
    }

    /* 曖昧な評価語だけでは指標の組を決められない。点数も付けない。
       主題が読み取れないまま一般的な特徴で代用せず、聞き返す。 */
    if (/(住みやす|暮らしやす|子育て|治安|おすすめ|一番いい|いい市|良い市)/.test(norm) &&
        !indicators.length && type !== 'fiscal') {
      unresolved.push({ field: 'indicator',
        message: '「住みやすさ」「子育てしやすさ」のような言葉は、使う指標の組を決めないと答えられません。' +
          '総合点数は付けていません。下の候補指標から選ぶか、指標名（例：老年人口割合、人口密度、所得、空き家率）を入れてください',
        candidates: [] });
    }
    /* 自治体はあるが主題が読み取れない質問も聞き返す（特徴で代用しない） */
    if (!type && hasPlace && !indicators.length && scores.fiscal === 0 &&
        !unresolved.some(function (u) { return u.field === 'indicator'; })) {
      unresolved.push({ field: 'indicator',
        message: '自治体名は分かりましたが、何について聞きたいか読み取れませんでした。' +
          '一般的な特徴で代用はしません。指標名や「特徴」「財政」「人口の推移」などを入れてください',
        candidates: [] });
    }

    /* 確信度: 意図の明確さ・自治体・指標の確定度から 0..1 */
    var confidence = 0;
    if (type) confidence += Math.min(0.45, 0.15 + ranked[0].score * 0.06);
    if (tie) confidence -= 0.15;
    if (resolvedMunis.length || cityAggregate) confidence += 0.25;
    if (indicators.length) confidence += 0.2;
    if (municipalities.some(function (m) { return m.ambiguous; })) confidence -= 0.2;
    if (!unresolved.length) confidence += 0.1;
    confidence = Math.max(0, Math.min(1, confidence));

    var ok = !!type && !tie && unresolved.length === 0;
    return {
      version: VERSION, ok: ok, type: type,
      typeLabel: type ? TYPE_LABELS[type] : null,
      confidence: Math.round(confidence * 100) / 100,
      confidenceLabel: confidence >= 0.75 ? '高' : confidence >= 0.5 ? '中' : '低',
      params: params, municipalities: municipalities, indicators: indicators,
      intent: { matchedKeywords: matchedKeywords, scores: scores },
      unresolved: unresolved, notes: notes, prefectures: prefectures, city: cityAggregate,
      yearIssue: yearIssue,
      candidates: {
        types: ranked.slice(0, 3),
        municipalities: municipalities.reduce(function (acc, m) {
          return acc.concat(m.ambiguous ? m.candidates : []);
        }, []),
        indicators: indicators.reduce(function (acc, i) {
          return acc.concat(i.alternatives || []);
        }, []).filter(function (v, i, a) {
          return a.findIndex(function (x) { return x.id === v.id; }) === i;
        }),
        /* 指標が決まらない・時系列に使えないときの候補ボタン用 */
        suggestedIndicators: SUGGESTED_INDICATOR_IDS
          .filter(function (id) {
            var ind = catalog.indicatorById[id];
            if (!ind || id === params.indicatorId) return false;
            if (type === 'timeseries' &&
                (!ind.time || (ind.time.years || []).length < 2)) return false;
            return true;
          })
          .map(function (id) {
            return { id: id, label: catalog.indicatorById[id].label };
          })
      },
      message: ok
        ? TYPE_LABELS[type] + 'として回答します'
        : (unresolved[0] ? unresolved[0].message : '判定できませんでした'),
      normalizedText: norm
    };
  }

  /* ---------- 数値抽出・検証 ---------- */
  /* 抽出対象: 半角/全角数字、カンマ区切り、小数、符号、%、位・件等の単位、
     万・億の倍率（26.6万人 = 266000）。千は「千円」等の単位と紛れるため倍率にしない。
     丸め許容範囲: 言い換え側の数値の末尾桁の半分まで。
       例: 元 265,692人 に対して「26.6万人」(末尾桁=0.1万=1000、許容±500) は合格、
           「30万人」(許容±5000でも差が大きい) は不合格。
           「28.5%」は元の 28.5（%表示）または 0.285（割合表示）のどちらとも一致可。
     元の回答に無い数値（「3つの特徴」の3等）も未知数値として不合格にする。
     言い換え側は数値を追加・変更しないことが前提（中継のプロンプト制約と対）。 */
  var TOLERANCE_RULE =
    '言い換え側の数値の末尾桁の半分までを丸めとして許容する' +
    '（例: 26.6万人は末尾桁1000人分の半分=±500人まで。%は割合表示0.285との一致も可）';

  function extractNumbers(input) {
    var texts = Array.isArray(input) ? input : [input];
    var out = [];
    texts.forEach(function (t) {
      var s = normalizeText(t == null ? '' : t)
        .replace(/−/g, '-').replace(/－/g, '-');
      var re = /([+-]?\d[\d,]*(?:\.\d+)?)\s*(億|万)?\s*(%|位|件|人|円|歳|年|世帯|戸|km2|km²|km|倍|ポイント|pt)?/g;
      var m;
      while ((m = re.exec(s)) !== null) {
        var rawNum = m[1].replace(/,/g, '');
        var base = parseFloat(rawNum);
        if (!isFinite(base)) continue;
        var mult = m[2] === '億' ? 1e8 : m[2] === '万' ? 1e4 : 1;
        var decimals = rawNum.indexOf('.') >= 0 ? rawNum.split('.')[1].length : 0;
        out.push({
          raw: m[0].trim(), value: base * mult, baseValue: base,
          multiplier: mult, decimals: decimals,
          /* 末尾桁の大きさ（倍率込み） */
          lastDigitUnit: Math.pow(10, -decimals) * mult,
          percent: m[3] === '%', unit: m[3] || '',
          context: s.slice(Math.max(0, m.index - 12), m.index + m[0].length + 12)
        });
      }
    });
    return out;
  }

  /* 元回答から許容数値集合を作る。コード・指標ID等の識別子中の数字は除く
     （自治体コード08201の8201等を許容値にしないため）。 */
  function allowedNumbers(answer) {
    var texts = [];
    if (!answer) return [];
    if (answer.title) texts.push(answer.title);
    (answer.paragraphs || []).forEach(function (p) { texts.push(p); });
    if (answer.table) {
      if (answer.table.caption) texts.push(answer.table.caption);
      (answer.table.head || []).forEach(function (h) { texts.push(h); });
      (answer.table.rows || []).forEach(function (row) {
        (row || []).forEach(function (c) { texts.push(c); });
      });
    }
    (answer.sources || []).forEach(function (s) {
      texts.push(s.label, s.source, s.time, s.definition, s.unit);
      if (typeof s.n === 'number') texts.push(String(s.n));
      if (typeof s.missingCount === 'number') texts.push(String(s.missingCount));
      if (typeof s.scopeCount === 'number') texts.push(String(s.scopeCount));
    });
    (answer.cautions || []).forEach(function (c) { texts.push(c); });
    var nums = extractNumbers(texts);
    /* evidence / chart の数値そのもの（文字列中のIDは拾わない） */
    function walk(v, key) {
      if (key === 'indicatorId' || key === 'indicatorIds' || key === 'candidateIds' || key === 'id' || key === 'code' ||
          key === 'code2' || key === 'version') return;
      if (typeof v === 'number' && isFinite(v)) {
        nums.push({ raw: String(v), value: v, baseValue: v, multiplier: 1,
          decimals: 0, lastDigitUnit: 0, percent: false, unit: '', context: 'evidence/chart' });
      } else if (typeof v === 'string') {
        extractNumbers([v]).forEach(function (n) { nums.push(n); });
      } else if (Array.isArray(v)) {
        v.forEach(function (x) { walk(x, key); });
      } else if (v && typeof v === 'object') {
        Object.keys(v).forEach(function (k) { walk(v[k], k); });
      }
    }
    if (answer.evidence) walk(answer.evidence, '');
    if (answer.chart) walk(answer.chart, '');
    return nums;
  }

  function verifyNumbers(answer, rewrittenParagraphs) {
    var allowed = allowedNumbers(answer);
    var checked = extractNumbers(rewrittenParagraphs || []).map(function (n) {
      var tol = n.lastDigitUnit / 2 + 1e-9;
      var hit = null, via = null;
      for (var i = 0; i < allowed.length; i++) {
        var a = allowed[i];
        if (Math.abs(n.value - a.value) <= tol) { hit = a; via = 'exact-or-rounded'; break; }
        /* %表示と割合表示の換算（28.5% ⇔ 0.285） */
        if (n.percent && Math.abs(n.value / 100 - a.value) <= tol / 100) {
          hit = a; via = 'percent-to-ratio'; break;
        }
        if (a.percent && Math.abs(n.value - a.value / 100) <= tol) {
          hit = a; via = 'ratio-to-percent'; break;
        }
      }
      return {
        raw: n.raw, value: n.value, unit: n.unit, context: n.context,
        matched: !!hit, matchedSource: hit ? hit.raw : null,
        matchedVia: via, tolerance: tol
      };
    });
    var unknown = checked.filter(function (c) { return !c.matched; });
    return {
      ok: unknown.length === 0,
      unknown: unknown, checked: checked,
      allowedCount: allowed.length,
      toleranceRule: TOLERANCE_RULE
    };
  }

  /* ---------- 言い換え中継クライアント（フォールバック必須） ----------
     opts: { relayUrl, fetchImpl, timeoutMs }
     relayUrl 未設定 → mode:'local' で原文をそのまま返す（外部通信なし）。
     設定時 → POST {title, paragraphs}、応答 {paragraphs:[...]} を
     verifyNumbers で検証し、合格時のみ mode:'relay'。
     不合格・HTTPエラー・時間切れ・形式不正はすべて mode:'fallback' で原文。
     例外は投げない。 */
  function rewriteParagraphs(answer, opts) {
    opts = opts || {};
    var original = (answer && answer.paragraphs) || [];
    if (!opts.relayUrl) {
      return Promise.resolve({
        mode: 'local', paragraphs: original.slice(),
        verified: true, reason: '中継URL未設定のためローカル動作（原文のまま）'
      });
    }
    var fetchImpl = opts.fetchImpl ||
      (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchImpl) {
      return Promise.resolve({
        mode: 'fallback', paragraphs: original.slice(),
        verified: true, reason: 'fetchが使えないため原文を表示'
      });
    }
    var timeoutMs = opts.timeoutMs || 15000;
    var timer = null;
    var timeout = new Promise(function (_, reject) {
      timer = setTimeout(function () { reject(new Error('timeout')); }, timeoutMs);
    });
    var request = Promise.resolve(fetchImpl(opts.relayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: answer.title || '', paragraphs: original })
    })).then(function (res) {
      if (!res || !res.ok) throw new Error('relay HTTP ' + (res && res.status));
      return res.json();
    }).then(function (data) {
      var paras = data && data.paragraphs;
      if (!Array.isArray(paras) || !paras.length ||
          paras.some(function (p) { return typeof p !== 'string'; })) {
        throw new Error('relay response format');
      }
      var v = verifyNumbers(answer, paras);
      if (!v.ok) {
        return {
          mode: 'fallback', paragraphs: original.slice(), verified: false,
          reason: '言い換え文に元の回答に無い数値があったため原文を表示: ' +
            v.unknown.map(function (u) { return u.raw; }).join('、'),
          verification: v
        };
      }
      return { mode: 'relay', paragraphs: paras, verified: true, verification: v,
        reason: '中継で言い換え、数値検証に合格' };
    });
    return Promise.race([request, timeout]).then(function (r) {
      clearTimeout(timer); return r;
    }).catch(function (e) {
      clearTimeout(timer);
      return {
        mode: 'fallback', paragraphs: original.slice(), verified: true,
        reason: '中継が使えなかったため原文を表示（' + e.message + '）'
      };
    });
  }

  return {
    VERSION: VERSION, TYPE_LABELS: TYPE_LABELS, TYPE_NEEDS: TYPE_NEEDS,
    TOLERANCE_RULE: TOLERANCE_RULE,
    normalizeText: normalizeText, buildDictionary: buildDictionary,
    parse: parse, extractNumbers: extractNumbers,
    allowedNumbers: allowedNumbers, verifyNumbers: verifyNumbers,
    rewriteParagraphs: rewriteParagraphs
  };
});
