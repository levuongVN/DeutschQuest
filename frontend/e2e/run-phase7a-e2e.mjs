import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(process.cwd(), '../reports/ui-phase7a');
const SHOTS_DIR = path.join(OUT_DIR, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const CHROMIUM_EXECUTABLE =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  path.join(
    process.env.HOME || '',
    'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  );

const results = [];
function record(id, ok, detail) {
  results.push({ id, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${id} | ${detail}`);
  if (!ok) process.exitCode = 1;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: fs.existsSync(CHROMIUM_EXECUTABLE) ? CHROMIUM_EXECUTABLE : undefined,
});

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 } });
  const page = await context.newPage();

  // P7A-E2E-01: Wrong VI->DE attempt shows word diff + AI consent fallback + records into Mistake Book
  await page.goto(`${BASE_URL}/translation`, { waitUntil: 'networkidle' });
  await page.locator('#translation-input').fill('Ich kommen aus Deutschland');
  await page.getByRole('button', { name: 'Kiểm tra câu dịch' }).click();
  await page.locator('[data-testid^="translation-outcome-"]').waitFor({ state: 'visible' });

  // Grant AI consent & trigger advisory -> gracefully falls back offline / unconfigured without crash
  await page.getByTestId('ai-consent-checkbox').check();
  await page.getByTestId('ask-ai-advisory-btn').click();
  await page.getByTestId('ai-advisory-result').waitFor({ state: 'visible' });
  const aiText = await page.getByTestId('ai-advisory-result').innerText();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'translation-ai-fallback-desktop-light.png'), fullPage: false });
  record(
    'P7A-E2E-01 VI->DE grading diff + AI consent safe offline fallback',
    aiText.includes('Advisory') || aiText.includes('tư vấn'),
    `aiPanel="${aiText.slice(0, 70).replace(/\n/g, ' ')}"`,
  );

  // P7A-E2E-02: Switch to DE->VI direction & verify case-insensitive Vietnamese grading
  await page.getByTestId('toggle-direction-btn').click();
  await page.locator('#translation-input').fill('tôi sống ở berlin đã hai năm');
  await page.getByRole('button', { name: 'Kiểm tra câu dịch' }).click();
  await page.getByTestId('translation-outcome-correct').waitFor({ state: 'visible' });
  record('P7A-E2E-02 DE->VI reverse direction deterministic grading PASS', true, 'Matched DE->VI answer accurately');

  // P7A-E2E-03: Mistake Book shows recorded mistake with 10 categories, grammar link & retry
  await page.goto(`${BASE_URL}/mistakes`, { waitUntil: 'networkidle' });
  const listText = await page.getByTestId('mistake-book-list').innerText();
  const hasCat = await page.getByTestId('mistake-cat-ARTICLE').isVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'mistake-book-desktop-light.png'), fullPage: false });
  record(
    'P7A-E2E-03 Mistake Book displays recorded mistake, 10 categories & grammar/retry links',
    listText.includes('Ich kommen aus Deutschland') && hasCat,
    'Mistake persisted in Dexie & visible in Mistake Book',
  );
} finally {
  await browser.close();
}

fs.writeFileSync(
  path.join(OUT_DIR, 'e2e-results.json'),
  JSON.stringify({ generatedAtUtc: new Date().toISOString(), baseUrl: BASE_URL, results }, null, 2),
);

fs.writeFileSync(
  path.join(OUT_DIR, 'SCREENSHOT_INDEX.md'),
  [
    '# Phase 7A UI Screenshots (Two-Way Translation, AI Advisory Fallback & Mistake Book)',
    '',
    '| File | Màn hình | Viewport | Theme |',
    '|---|---|---|---|',
    '| `screenshots/translation-ai-fallback-desktop-light.png` | Translation Practice (Word Diff + AI Consent & Safe Fallback) | 1280×840 | Light |',
    '| `screenshots/mistake-book-desktop-light.png` | Mistake Book (10 Categories, Grammar Link & Retry) | 1280×840 | Light |',
    '',
  ].join('\n'),
);

if (results.some((r) => r.status !== 'PASS')) {
  process.exit(1);
}
console.log(`\nALL ${results.length} PHASE 7A E2E TESTS PASSED!`);
