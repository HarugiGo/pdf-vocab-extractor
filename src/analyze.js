// 分级筛词核心:把候选词还原成原形,查词典,按英语水平筛掉"你该会的",
// 过滤专有名词,保留真正的生词并附上释义。
import { tokenize } from './tokenize.js';

let DICT = null;   // {word: [translation, pos, freqRank, tagBits]}
let LEMMA = null;  // {inflected: baseForm}

export async function loadData() {
  if (DICT && LEMMA) return;
  const [d, l] = await Promise.all([
    fetch('src/data/dict.json').then((r) => r.json()),
    fetch('src/data/lemma.json').then((r) => r.json()),
  ]);
  DICT = d;
  LEMMA = l;
}

// 考纲标签位
const TAG = { zk: 1, gk: 2, cet4: 4, cet6: 8, ky: 16, toefl: 32, ielts: 64, gre: 128 };

// 英语水平预设:低于该词频排名的词视为"你已掌握",直接滤掉。
// 数字越大=认识越多词=筛出的生词越少越难。null 表示不用词频线、只靠标签。
export const LEVELS = {
  cet4:   { name: '四级',   knownRank: 4000,  label: '四级水平' },
  cet6:   { name: '六级',   knownRank: 7000,  label: '六级水平' },
  kaoyan: { name: '考研',   knownRank: 9000,  label: '考研水平' },
  ielts:  { name: '雅思',   knownRank: 12000, label: '雅思水平' },
  toefl:  { name: '托福',   knownRank: 15000, label: '托福水平' },
  gre:    { name: 'GRE',    knownRank: 20000, label: 'GRE 水平' },
};

// 还原词形:优先查映射表,查不到就退回原词
function lemmatize(word) {
  return LEMMA[word] || word;
}

// 判断是否专有名词:原文中该词只以大写形式出现 => 很可能是人名/地名/机构名
function buildProperNounSet(rawText) {
  const proper = new Set();
  const lowerSeenMid = new Set(); // 出现在句中且小写的词
  const tokens = rawText.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  const capCount = new Map();
  const lowCount = new Map();
  for (const t of tokens) {
    const lw = t.toLowerCase();
    if (t[0] === t[0].toUpperCase() && t.slice(1) !== t.slice(1).toUpperCase()) {
      capCount.set(lw, (capCount.get(lw) || 0) + 1);
    } else if (t === lw) {
      lowCount.set(lw, (lowCount.get(lw) || 0) + 1);
    }
  }
  // 只以首字母大写出现、从不以小写出现的 => 判为专有名词
  for (const [w, c] of capCount) {
    if (!lowCount.has(w) && c >= 1) proper.add(w);
  }
  return proper;
}

// 主分析:rawText 是抽出的原文,levelKey 是英语水平
export function analyze(rawText, levelKey) {
  const level = LEVELS[levelKey] || LEVELS.cet6;
  const proper = buildProperNounSet(rawText);
  const words = tokenize(rawText);

  // 按原形聚合词频,并记住一个原文例句
  const agg = new Map(); // base -> {count, sentence}
  const sentences = rawText.split(/(?<=[.!?])\s+/);

  for (const w of words) {
    const base = lemmatize(w);
    if (proper.has(w) || proper.has(base)) continue; // 专有名词
    if (!agg.has(base)) agg.set(base, { count: 0, sentence: '' });
    agg.get(base).count++;
  }

  const results = [];
  for (const [base, info] of agg) {
    const entry = DICT[base];
    if (!entry) continue; // 词典里没有 => 可能是拼写噪音/超生僻,跳过

    const [translation, pos, freqRank, tagBits] = entry;
    // 按水平筛:太常见的(排名在"已掌握线"内)滤掉
    if (freqRank > 0 && freqRank <= level.knownRank) continue;

    // 附一个包含该词的原文例句
    const sentence = findSentence(sentences, base) || '';

    results.push({
      word: base,
      count: info.count,
      translation,
      pos,
      freqRank,
      tags: tagBitsToNames(tagBits),
      sentence,
    });
  }

  // 排序:先按考纲难度(越高越靠前)再按词频
  results.sort((a, b) => b.freqRank - a.freqRank);
  return { words: results, levelLabel: level.label, total: agg.size };
}

function tagBitsToNames(bits) {
  const names = [];
  const map = { cet4: '四级', cet6: '六级', ky: '考研', toefl: '托福', ielts: '雅思', gre: 'GRE' };
  for (const [k, v] of Object.entries(TAG)) {
    if (bits & v && map[k]) names.push(map[k]);
  }
  return names;
}

function findSentence(sentences, base) {
  const re = new RegExp('\\b' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*\\b', 'i');
  for (const s of sentences) {
    if (re.test(s)) return s.trim().replace(/\s+/g, ' ').slice(0, 200);
  }
  return '';
}
