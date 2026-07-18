# 把 63MB 的 ECDICT 精简成能进网页的紧凑数据。
# 产出两个文件:
#   dict.json  —— {word: [translation, pos, frq, tagBits]} 释义/词性/词频/考纲标签
#   lemma.json —— {inflected: base} 词形还原表 (powers->power, negotiating->negotiate)
# 只保留:有考纲标签(cet4/6/考研/托福/雅思/gre) 或 词频足够高的词,控制体积。
import csv, json, sys

csv.field_size_limit(sys.maxsize)

# 考纲标签 -> 位标记(用一个整数存多个标签,省体积)
TAG_BITS = {
    'zk': 1, 'gk': 2, 'cet4': 4, 'cet6': 8,
    'ky': 16, 'toefl': 32, 'ielts': 64, 'gre': 128,
}

# 词形还原:exchange 里 "0:base" 表示这个词的原形是 base
def parse_lemma(word, exchange):
    pairs = {}
    for seg in exchange.split('/'):
        if ':' in seg:
            k, v = seg.split(':', 1)
            pairs[k] = v
    return pairs.get('0')  # 0 = 该词的原形

# exchange 里 s/p/d/i/3 等是"由原形派生出的变形",反向映射回原形
DERIV_KEYS = ('s', 'p', 'd', 'i', '3', 'r', 't')

def first_translation(tr):
    # 只取中文释义主体,去掉 [网络]/[计]/[法] 等附注,压缩空白
    tr = tr.replace('\\n', '; ')
    lines = [x.strip() for x in tr.split(';') if x.strip()]
    keep = [x for x in lines if not x.startswith('[')]
    return '; '.join(keep[:3])[:120] if keep else tr[:120]

def main():
    dict_out = {}
    lemma_out = {}
    kept = 0
    with open('data/ecdict.csv', encoding='utf-8') as f:
        for row in csv.DictReader(f):
            word = row['word'].strip().lower()
            if not word or not word.isascii() or not word.isalpha():
                continue
            tag = row['tag'] or ''
            frq = int(row['frq']) if row['frq'].isdigit() else 0
            bnc = int(row['bnc']) if row['bnc'].isdigit() else 0

            tag_bits = 0
            for t in tag.split():
                tag_bits |= TAG_BITS.get(t, 0)

            # 词形还原表:无论去留都记录(还原后才好查词典)
            exch = row['exchange'] or ''
            base = parse_lemma(word, exch)
            if base and base != word:
                lemma_out[word] = base.lower()
            # 记录原形派生出的变形 -> 原形
            pairs = {}
            for seg in exch.split('/'):
                if ':' in seg:
                    k, v = seg.split(':', 1)
                    pairs[k] = v
            for k in DERIV_KEYS:
                if k in pairs:
                    infl = pairs[k].strip().lower()
                    if infl and infl != word and infl.isalpha():
                        lemma_out.setdefault(infl, word)

            # 词典主体:保留有考纲标签的,或较高频的(frq/bnc 排名靠前)
            freq_rank = min([r for r in (frq, bnc) if r > 0], default=0)
            keep = tag_bits > 0 or (freq_rank and freq_rank <= 25000)
            if not keep:
                continue
            tr = first_translation(row['translation'] or '')
            if not tr:
                continue
            dict_out[word] = [tr, (row['pos'] or '')[:20], freq_rank, tag_bits]
            kept += 1

    with open('src/data/dict.json', 'w', encoding='utf-8') as f:
        json.dump(dict_out, f, ensure_ascii=False, separators=(',', ':'))
    with open('src/data/lemma.json', 'w', encoding='utf-8') as f:
        json.dump(lemma_out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'dict 词条: {kept}')
    print(f'lemma 词形映射: {len(lemma_out)}')

if __name__ == '__main__':
    main()
