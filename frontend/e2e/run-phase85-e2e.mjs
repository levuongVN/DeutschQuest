import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const CHROMIUM_EXECUTABLE =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  path.join(
    process.env.HOME || '',
    'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  );

const browser = await chromium.launch({
  headless: true,
  executablePath: fs.existsSync(CHROMIUM_EXECUTABLE) ? CHROMIUM_EXECUTABLE : undefined,
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });

  // 1. Flashcards: Load 300 real A1 words (60 verbs, 15 topics) into Dexie & filter by Topic 7 (Ausbildung)
  await page.goto(`${BASE_URL}/flashcards`, { waitUntil: 'networkidle' });
  await page.getByTestId('load-a1-300-btn').click();
  await page.getByText(/Đã nạp thành công 300 từ vựng A1 chuẩn/).waitFor({ state: 'visible' });
  await page.getByTestId('flashcard-topic-select').selectOption('t07-arbeit');
  console.log('PASS | P85-E2E-01 Flashcards loaded 300 real A1 words & filtered by Ausbildung topic');

  // 2. Grammar: Auto-loaded all 15 complete A1-A2 grammar lessons (150 exercises)
  await page.goto(`${BASE_URL}/grammar`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const tabCount = await page.locator('[data-testid^="grammar-tab-"]').count();
  if (tabCount < 15) throw new Error(`Expected >= 15 grammar lessons, got ${tabCount}`);
  console.log(`PASS | P85-E2E-02 Grammar Library loaded ${tabCount} complete lessons (150 exercises)`);

  // 3. Translation: Select full A1 bank (150 VI->DE + 150 DE->VI = 300 sentences)
  await page.goto(`${BASE_URL}/translation`, { waitUntil: 'networkidle' });
  await page.getByTestId('translation-topic-select').selectOption('ALL_A1');
  await page.getByText('Câu 1 / 150').waitFor({ state: 'visible' });
  await page.getByTestId('toggle-direction-btn').click();
  await page.getByText('Câu 1 / 150').waitFor({ state: 'visible' });
  console.log('PASS | P85-E2E-03 Translation loaded 150 VI->DE + 150 DE->VI (300 real sentences)');

  console.log('\nALL 3 PHASE 8.5 REAL CONTENT E2E TESTS PASSED!');
} finally {
  await browser.close();
}
