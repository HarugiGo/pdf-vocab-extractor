// 主流程:PDF → 抽字 → 分级筛词(含词形归并/专名过滤/本地释义) → 卡片展示 → 导出
import { extractText } from './pdf.js';
import { loadData, analyze } from './analyze.js';

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const statusEl = document.getElementById('status');
const resultsEl = document.getElementById('results');
const wordListEl = document.getElementById('wordList');
const resultsCountEl = document.getElementById('resultsCount');
const levelSelect = document.getElementById('levelSelect');

let lastResult = null;   // 最近一次分析结果,供导出与重新筛选用
let lastText = null;     // 最近一次抽出的原文

function showStatus(msg, kind = 'info') {
  statusEl.hidden = false;
  statusEl.className = `status status-${kind}`;
  statusEl.textContent = msg;
}

async function handleFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    showStatus('请选择一个 PDF 文件', 'error');
    return;
  }
  resultsEl.hidden = true;
  showStatus(`正在读取「${file.name}」…`, 'info');

  try {
    await loadData();
    const { text, numPages, hasTextLayer } = await extractText(file, (p, total) => {
      showStatus(`正在抽取文字… 第 ${p}/${total} 页`, 'info');
    });
    if (!hasTextLayer) {
      showStatus('这份 PDF 似乎是扫描版(没有文字层),暂时无法提取文字。可先用其他工具 OCR 后再试。', 'error');
      return;
    }
    lastText = text;
    runAnalysis(numPages);
  } catch (err) {
    console.error(err);
    showStatus(`处理出错:${err.message}`, 'error');
  }
}

function runAnalysis(numPages) {
  if (!lastText) return;
  const result = analyze(lastText, levelSelect.value);
  lastResult = result;
  const pagePart = numPages ? `共 ${numPages} 页,` : '';
  showStatus(`${pagePart}按${result.levelLabel}筛出 ${result.words.length} 个生词(已过滤常见词和专有名词)。`, 'ok');
  renderWords(result.words);
}

function renderWords(list) {
  wordListEl.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const item of list) {
    const li = document.createElement('li');
    li.className = 'word-card';
    const tagsHtml = item.tags.map((t) => `<span class="tag">${t}</span>`).join('');
    const sentHtml = item.sentence
      ? `<p class="word-sentence">${highlight(item.sentence, item.word)}</p>`
      : '';
    li.innerHTML = `
      <label class="word-pick">
        <input type="checkbox" class="pick" checked data-word="${item.word}" />
      </label>
      <div class="word-body">
        <div class="word-head">
          <span class="word-text">${item.word}</span>
          <span class="word-meta">${tagsHtml}<span class="word-count">×${item.count}</span></span>
        </div>
        <p class="word-trans">${item.translation}</p>
        ${sentHtml}
      </div>`;
    frag.appendChild(li);
  }
  wordListEl.appendChild(frag);
  resultsCountEl.textContent = `${list.length} 个生词`;
  resultsEl.hidden = false;
}

function highlight(sentence, word) {
  const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const esc = sentence.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  return esc.replace(new RegExp(`\\b(${safe}\\w*)`, 'ig'), '<mark>$1</mark>');
}

// —— 导出 ——
function selectedWords() {
  const picks = [...document.querySelectorAll('.pick:checked')].map((c) => c.dataset.word);
  const set = new Set(picks);
  return (lastResult?.words || []).filter((w) => set.has(w.word));
}

function download(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(s) {
  return `"${String(s).replace(/"/g, '""')}"`;
}

function exportCSV() {
  const words = selectedWords();
  if (!words.length) return showStatus('没有勾选任何单词', 'error');
  const header = 'word,translation,tags,count,sentence\n';
  const rows = words
    .map((w) => [w.word, w.translation, w.tags.join('/'), w.count, w.sentence].map(csvCell).join(','))
    .join('\n');
  download('vocab.csv', '﻿' + header + rows, 'text/csv');
}

function exportAnki() {
  // Anki 用制表符分隔:正面=单词(+例句),背面=释义。
  const words = selectedWords();
  if (!words.length) return showStatus('没有勾选任何单词', 'error');
  const rows = words
    .map((w) => {
      const front = w.sentence ? `${w.word}<br><small>${w.sentence}</small>` : w.word;
      const back = `${w.translation}${w.tags.length ? ' 〔' + w.tags.join('/') + '〕' : ''}`;
      return `${front.replace(/\t/g, ' ')}\t${back.replace(/\t/g, ' ')}`;
    })
    .join('\n');
  download('vocab-anki.txt', rows, 'text/plain');
}

// —— 事件绑定 ——
dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
levelSelect.addEventListener('change', () => { if (lastText) runAnalysis(); });
document.getElementById('exportCsv').addEventListener('click', exportCSV);
document.getElementById('exportAnki').addEventListener('click', exportAnki);

['dragenter', 'dragover'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('dragging'); })
);
['dragleave', 'drop'].forEach((ev) =>
  dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('dragging'); })
);
dropzone.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));
