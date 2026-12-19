/* 地域分析AI 自由文振り分け・数値検証・言い換え中継クライアント
   (2026-12-19, ai-nlp v1219c) 手順6。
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
  var VERSION = 'ai-nlp v1219c';

  var TYPE_LABELS = {
    features: '自治体の特徴', compare2: '2自治体比較',
    position: '指標の全国分布と位置', correlation: '相関の探索',
    similar: '似た自治体', timeseries: '時系列変化',
    condition: '条件抽出と共通点', focus: 'フォーカス範囲内の特徴'
  };
  /* 型ごとに実行へ必要な項目。geo_ai_qa.js の QUESTION_TYPES.needs と対応。 */
  var TYPE_NEEDS = {
    features: ['code'], compare2: ['code', 'code2'],
    position: ['code', 'indicator'], correlation: ['indicator'],
    similar: ['code'], timeseries: ['code', 'indicator'],
    condition: ['condA', 'condB'], focus: ['code', 'indicator']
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
  function compact(s) { return normalizeText(s).replace(/[\s・･]/g, ''); }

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
    '収入': 'economy_municipal_data:income_per_capita'
  };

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
        if (stem !== m.name) addMuni(stem, m); /* 水戸 → 水戸市 */
      }
    });
    /* 指標エイリアス: ラベル全体と括弧書きを除いた核。市区町村単位を優先する。 */
    var indAlias = {};
    function addInd(alias, ind, strength) {
      alias = compact(alias);
      if (alias.length < 3) return;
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
      if (ind) addInd(word, ind, 4);
    });
    /* 同名指標の優先順位: 既定セット相当（国勢調査等）を先に置くための順位付け。
       1次 > 2次 > 推計、市区町村単位であることは上で絞り込み済み。 */
    function indRank(ind) {
      var r = ind.tag === 'primary' ? 0 : ind.tag === 'secondary' ? 1 : 2;
      if (ind.datasetId === 'census2020') r -= 2;
      return r;
    }
    Object.keys(indAlias).forEach(function (alias) {
      indAlias[alias].sort(function (a, b) {
        return b.strength - a.strength || indRank(a.ind) - indRank(b.ind);
      });
      /* 同じ指標の重複を除く */
      var seen = {};
      indAlias[alias] = indAlias[alias].filter(function (e) {
        if (seen[e.ind.id]) return false;
        seen[e.ind.id] = 1; return true;
      });
    });
    dictCache = { muniAlias: muniAlias, indAlias: indAlias };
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
    { type: 'features', weight: 3, words: ['特徴', 'プロフィール', 'どんな自治体', 'どんな市', 'どんな町', '概要'] }
  ];

  function dirOf(segment) {
    if (/(小さ|低い|低く|少ない|少なく|減っ|減る|下回)/.test(segment)) return 'low';
    if (/(大きい|大きく|高い|高く|多い|多く|増え|増える|上回)/.test(segment)) return 'high';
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

    /* 自治体 */
    var muniHits = findMatches(norm, dict.muniAlias);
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
    if (resolvedMunis.length >= 2) scores.compare2 += 4;
    if (resolvedMunis.length === 1 && indicators.length >= 1) scores.position += 1;
    if (resolvedMunis.length === 1 && indicators.length === 0) scores.features += 2;
    if (resolvedMunis.length === 0 && indicators.length >= 2) scores.condition += 2;
    if (resolvedMunis.length === 0 && indicators.length === 1) scores.correlation += 1;

    var ranked = Object.keys(scores).map(function (t) {
      return { type: t, label: TYPE_LABELS[t], score: scores[t] };
    }).sort(function (a, b) { return b.score - a.score; });
    var type = ranked[0].score > 0 ? ranked[0].type : null;
    /* 同点首位が複数なら曖昧として未確定にする（構造加点で差が付く場合は除く） */
    var tie = ranked.length > 1 && ranked[0].score > 0 && ranked[0].score === ranked[1].score;

    /* params 組み立て */
    var params = {
      code: resolvedMunis[0] ? resolvedMunis[0].code : null,
      code2: resolvedMunis[1] ? resolvedMunis[1].code : null,
      indicatorId: indicators[0] ? indicators[0].id : null,
      indicatorIds: indicators.map(function (i) { return i.id; }),
      candidateIds: indicators.slice(1).map(function (i) { return i.id; }),
      condA: null, condB: null
    };
    if (type === 'condition' && indicators.length >= 2) {
      /* 指標の出現位置の間の文で大小の向きを読む */
      var segA = norm.slice(indicators[0].start, indicators[1].start);
      var segB = norm.slice(indicators[1].start);
      params.condA = { indicatorId: indicators[0].id, dir: dirOf(segA) };
      params.condB = { indicatorId: indicators[1].id, dir: dirOf(segB) };
      params.indicatorIds = []; /* 特徴セットは既定に戻す */
    }
    if (type === 'correlation') params.indicatorIds = [];
    if (type === 'position' || type === 'timeseries' || type === 'focus') {
      params.indicatorIds = [];
    }

    /* 未確定項目 */
    if (!raw.trim()) {
      unresolved.push({ field: 'text', message: '質問文が空です', candidates: [] });
    }
    if (!type) {
      unresolved.push({
        field: 'type',
        message: '質問の型を判定できませんでした。下の質問の型から選んでください',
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
      if (needs.indexOf('code') >= 0 && !params.code &&
          !municipalities.some(function (m) { return m.ambiguous; })) {
        unresolved.push({ field: 'code', message: '自治体名が見つかりませんでした', candidates: [] });
      }
      if (needs.indexOf('code2') >= 0 && !params.code2) {
        unresolved.push({ field: 'code2', message: '比べる2つ目の自治体名が見つかりませんでした', candidates: [] });
      }
      if (needs.indexOf('indicator') >= 0 && !params.indicatorId) {
        unresolved.push({ field: 'indicator', message: '指標名が見つかりませんでした', candidates: [] });
      }
      if (type === 'condition') {
        if (!params.condA || !params.condB) {
          unresolved.push({ field: 'cond', message: '条件の指標が2つ見つかりませんでした', candidates: [] });
        } else {
          if (!params.condA.dir) unresolved.push({
            field: 'condA', message: '条件1（' + indicators[0].label + '）が大きい／小さいのどちらか分かりません',
            candidates: [{ dir: 'low', label: '小さい' }, { dir: 'high', label: '大きい' }] });
          if (!params.condB.dir) unresolved.push({
            field: 'condB', message: '条件2（' + indicators[1].label + '）が大きい／小さいのどちらか分かりません',
            candidates: [{ dir: 'low', label: '小さい' }, { dir: 'high', label: '大きい' }] });
        }
      }
      if (type === 'timeseries' && params.indicatorId) {
        var ind = catalog.indicatorById[params.indicatorId];
        var years = ind && ind.time ? ind.time.years : [];
        if (!years || years.length < 2) {
          unresolved.push({
            field: 'indicator',
            message: '「' + (ind ? ind.label : '') + '」は年次のある指標ではないため時系列にできません',
            candidates: [] });
        }
      }
    }

    /* 確信度: 意図の明確さ・自治体・指標の確定度から 0..1 */
    var confidence = 0;
    if (type) confidence += Math.min(0.45, 0.15 + ranked[0].score * 0.06);
    if (tie) confidence -= 0.15;
    if (resolvedMunis.length) confidence += 0.25;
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
      unresolved: unresolved,
      candidates: {
        types: ranked.slice(0, 3),
        municipalities: municipalities.reduce(function (acc, m) {
          return acc.concat(m.ambiguous ? m.candidates : []);
        }, []),
        indicators: indicators.reduce(function (acc, i) {
          return acc.concat(i.alternatives || []);
        }, [])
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
