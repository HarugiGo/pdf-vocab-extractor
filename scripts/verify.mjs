// 端到端验证第2刀:上传 PDF → 选水平 → 检查分级筛词+释义+例句+导出。
import { chromium } from 'playwright';
import path from 'node:path';

const pdfPath = path.resolve(process.argv[2] || 'test/ir-sample.pdf');
const level = process.argv[3] || 'cet6';
const URL = 'http://localhost:8765/index.html';

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.selectOption('#levelSelect', level);
await page.setInputFiles('#fileInput', pdfPath);

try {
  await page.waitForSelector('#results:not([hidden]) .word-card', { timeout: 20000 });
} catch {
  console.log('❌ 超时'); console.log('status:', await page.textContent('#status').catch(() => ''));
  console.log('errors:', errors); await browser.close(); process.exit(1);
}

console.log('=== 水平:', level, '===');
console.log(await page.textContent('#status'));
const cards = await page.$$eval('.word-card', (els) =>
  els.slice(0, 20).map((el) => ({
    word: el.querySelector('.word-text')?.textContent,
    trans: el.querySelector('.word-trans')?.textContent,
    tags: [...el.querySelectorAll('.tag')].map((t) => t.textContent).join('/'),
    count: el.querySelector('.word-count')?.textContent,
    hasSentence: !!el.querySelector('.word-sentence'),
    highlighted: !!el.querySelector('.word-sentence mark'),
  }))
);
console.log(`\n共 ${cards.length} 张卡片(取前20):`);
for (const c of cards) {
  console.log(`• ${c.word} ${c.count} ${c.tags ? '['+c.tags+']' : ''}`);
  console.log(`    ${c.trans}`);
  console.log(`    例句:${c.hasSentence ? (c.highlighted ? '有✓ 高亮✓' : '有,未高亮') : '无'}`);
}

// 检查专有名词是否被过滤
const allWords = await page.$$eval('.word-text', (els) => els.map((e) => e.textContent));
const leaked = allWords.filter((w) => ['alexander', 'kissinger', 'wendt', 'beijing', 'moscow', 'washington', 'morgenthau', 'waltz'].includes(w));
console.log('\n专有名词泄漏检查:', leaked.length ? '❌ 泄漏 ' + leaked.join(',') : '✓ 无泄漏');

// 检查词形归并:states/powers 不应作为独立词出现(应归并到 state/power)
const dupCheck = allWords.filter((w) => ['states', 'powers', 'negotiating', 'negotiated', 'scholars'].includes(w));
console.log('词形归并检查:', dupCheck.length ? '❌ 未归并 ' + dupCheck.join(',') : '✓ 已归并');

// 测试导出:点 CSV,拦截下载
const [dl] = await Promise.all([
  page.waitForEvent('download', { timeout: 5000 }).catch(() => null),
  page.click('#exportCsv'),
]);
console.log('CSV 导出:', dl ? '✓ 触发下载 ' + dl.suggestedFilename() : '❌ 未触发');

if (errors.length) { console.log('\n页面错误:'); errors.forEach((e) => console.log('  ' + e)); }
await browser.close();
console.log('\n✅ 第2刀验证完成');
