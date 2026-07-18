// 分词 + 词频统计。第1刀:只做最基础的切词、去停用词、按频次排序。
// 词形归并、专有名词过滤、分级筛词在第2刀加。

// 常见英语停用词(功能词),这些不该进生词表
const STOPWORDS = new Set(`
a about above after again against all am an and any are aren't as at be because been
before being below between both but by can't cannot could couldn't did didn't do does
doesn't doing don't down during each few for from further had hadn't has hasn't have
haven't having he he'd he'll he's her here here's hers herself him himself his how how's
i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my
myself no nor not of off on once only or other ought our ours ourselves out over own same
shan't she she'd she'll she's should shouldn't so some such than that that's the their
theirs them themselves then there there's these they they'd they'll they're they've this
those through to too under until up very was wasn't we we'd we'll we're we've were weren't
what what's when when's where where's which while who who's whom why why's with won't would
wouldn't you you'd you'll you're you've your yours yourself yourselves
also may might must shall will can just now new one two three first second may many much
`.trim().split(/\s+/));

// 把一段文本切成规范化的单词列表
export function tokenize(text) {
  const raw = text.toLowerCase().match(/[a-z][a-z'-]*[a-z]|[a-z]/g) || [];
  const words = [];
  for (let w of raw) {
    w = w.replace(/^['-]+|['-]+$/g, ''); // 去掉首尾的连字符/撇号
    if (w.length < 3) continue;          // 太短的丢掉(a, an, is 等)
    if (STOPWORDS.has(w)) continue;
    words.push(w);
  }
  return words;
}

// 统计词频,返回按频次降序的 [{word, count}]
export function countWords(words) {
  const map = new Map();
  for (const w of words) map.set(w, (map.get(w) || 0) + 1);
  return [...map.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}
