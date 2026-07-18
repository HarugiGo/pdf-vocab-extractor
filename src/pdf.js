// PDF 文本抽取:用 pdf.js 在浏览器本地把 PDF 的文字层抠出来。
// 文件全程不上传,只在内存里处理。
import * as pdfjs from '../vendor/pdf.min.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;

// 读取一个 PDF File 对象,返回 { text, numPages, hasTextLayer }
export async function extractText(file, onProgress) {
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const parts = [];
  let charCount = 0;

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const pageText = content.items.map((it) => it.str).join(' ');
    parts.push(pageText);
    charCount += pageText.length;
    if (onProgress) onProgress(p, doc.numPages);
  }

  const text = parts.join('\n');
  // 文字层判断:平均每页字符数太低,基本是扫描版图片 PDF
  const hasTextLayer = charCount > 0 && charCount / doc.numPages > 50;
  return { text, numPages: doc.numPages, hasTextLayer };
}
