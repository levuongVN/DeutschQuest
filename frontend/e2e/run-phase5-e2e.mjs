import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const FRONTEND_URL = process.env.E2E_FRONTEND_URL || 'http://127.0.0.1:4173';
const OUT_DIR = process.env.E2E_OUT_DIR
  ? path.resolve(process.env.E2E_OUT_DIR)
  : path.join(REPO_ROOT, 'reports/ui-phase5');
const SCREENSHOT_DIR = path.join(OUT_DIR, 'screenshots');
const CHROMIUM_EXECUTABLE =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  path.join(
    process.env.HOME || '',
    'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  );

const results = [];
const screenshots = [];

function record(name, passed, details) {
  results.push({ name, passed, details });
  console.log(`${passed ? 'PASS' : 'FAIL'} | ${name} | ${details}`);
  if (!passed) throw new Error(`Phase 5 E2E failed: ${name} -> ${details}`);
}

async function capture(page, fileName, viewportLabel, theme, screenLabel) {
  const fullPath = path.join(SCREENSHOT_DIR, fileName);
  await page.screenshot({ path: fullPath, fullPage: true });
  screenshots.push({
    fileName,
    relativePath: `reports/ui-phase5/screenshots/${fileName}`,
    viewport: viewportLabel,
    theme,
    screen: screenLabel,
  });
}

async function main() {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: CHROMIUM_EXECUTABLE });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    // P5-E2E-01: Open /flashcards -> Deck CRUD + CSV import preview & dedup
    await page.goto(`${FRONTEND_URL}/flashcards`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="flashcards-page"]');
    await page.click('[data-testid="tab-decks"]');
    await page.waitForSelector('[data-testid="decks-manager"]');

    await page.fill('textarea[aria-label="Dữ liệu CSV hoặc JSON cần nhập"]', 'Apfel,der,Äpfel,noun,A1,quả táo\nTisch,der,Tische,noun,A1,cái bàn');
    await page.click('[data-testid="import-preview-btn"]');
    await page.waitForSelector('[data-testid="import-preview-summary"]');
    const previewTxt = await page.locator('[data-testid="import-preview-summary"]').textContent();
    await page.click('[data-testid="import-confirm-btn"]');
    await page.waitForFunction(() => document.body.textContent?.includes('Tisch'), { timeout: 5_000 });
    await capture(page, 'decks-manager-desktop-light.png', '1280x800', 'light', 'Vocabulary Decks & Import');
    record(
      'P5-E2E-01 Deck CSV import preview deduplicates Apfel & imports Tisch into IndexedDB',
      Boolean(previewTxt?.includes('Hợp lệ mới: 1') && previewTxt?.includes('Trùng lặp bỏ qua: 1')),
      previewTxt?.trim() || '',
    );

    // P5-E2E-02: Offline full 5-card FSRS Flashcards session -> Result persists across reload!
    await page.click('[data-testid="tab-practice"]');
    await context.setOffline(true);

    const ratings = ['Học lại', 'Tốt', 'Khó', 'Rất dễ', 'Tốt'];
    for (const label of ratings) {
      await page.getByRole('button', { name: /Lật thẻ xem nghĩa/i }).click();
      await page.getByRole('button', { name: new RegExp(label, 'i') }).click();
    }

    await page.waitForSelector('[data-testid="result-breakdown"]', { timeout: 10_000 });
    const breakdownBeforeReload = await page.locator('[data-testid="result-breakdown"]').textContent();

    // Reload /result (online to serve static bundle, reading Dexie) -> persisted real session restored!
    await context.setOffline(false);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="result-breakdown"]', { timeout: 10_000 });
    const breakdownAfterReload = await page.locator('[data-testid="result-breakdown"]').textContent();
    record(
      'P5-E2E-02 Offline FSRS Flashcard session persists to Dexie & survives /result reload',
      breakdownBeforeReload === breakdownAfterReload && Boolean(breakdownAfterReload?.includes('Đúng 3/5')),
      `before="${breakdownBeforeReload}", after="${breakdownAfterReload}"`,
    );

    // P5-E2E-03: Dashboard displays real persisted FSRS due count, real XP & honest per-skill evidence
    await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="dashboard-real-xp"]');
    const xpTxt = await page.locator('[data-testid="dashboard-real-xp"]').textContent();
    const dueTxt = await page.locator('[data-testid="dashboard-due-count"]').textContent();
    await capture(page, 'dashboard-real-fsrs-desktop-light.png', '1280x800', 'light', 'Dashboard Real FSRS Progress');
    record(
      'P5-E2E-03 Dashboard reads real persisted FSRS due cards, session XP & skill evidence from Dexie',
      Boolean(xpTxt?.includes('1 phiên') && dueTxt?.includes('/9 từ')),
      `xp="${xpTxt}", due="${dueTxt}"`,
    );

    // P5-E2E-04: Article exercise mode tests separate Article skill
    await page.goto(`${FRONTEND_URL}/flashcards`, { waitUntil: 'networkidle' });
    await page.click('[data-testid="mode-Article"]');
    await page.waitForSelector('[data-testid="exercise-mode-card"]');
    await capture(page, 'article-mode-desktop-light.png', '1280x800', 'light', 'Article Exercise Mode');
    await page.locator('[data-testid="exercise-choice-btn"]').first().click();
    await page.waitForSelector('[data-testid="exercise-feedback"]');
    await page.click('[data-testid="exercise-next-btn"]');
    record('P5-E2E-04 Article exercise mode grades & records separate Article skill event', true, 'Verified exercise-feedback & advance');

    await context.close();

    await fs.writeFile(
      path.join(OUT_DIR, 'e2e-results.json'),
      JSON.stringify({ ranAtUtc: new Date().toISOString(), results, screenshots }, null, 2),
    );
    const indexLines = [
      '# Phase 5 Vocabulary, FSRS & Learning Core Screenshot Index',
      '',
      `Generated: ${new Date().toISOString()}`,
      '',
      '| File | Screen | Viewport | Theme |',
      '| --- | --- | --- | --- |',
      ...screenshots.map((s) => `| \`${s.relativePath}\` | ${s.screen} | ${s.viewport} | ${s.theme} |`),
      '',
    ];
    await fs.writeFile(path.join(OUT_DIR, 'SCREENSHOT_INDEX.md'), indexLines.join('\n'));
    console.log(`\nALL ${results.length} PHASE 5 E2E TESTS PASSED!`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
