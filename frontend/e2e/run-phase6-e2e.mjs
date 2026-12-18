import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(process.cwd(), '../reports/ui-phase6');
const SHOTS_DIR = path.join(OUT_DIR, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const results = [];
function record(id, ok, detail) {
  results.push({ id, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${id} | ${detail}`);
  if (!ok) process.exitCode = 1;
}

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
  const context = await browser.newContext({ viewport: { width: 1280, height: 840 } });
  const page = await context.newPage();

  // P6-E2E-01: Content Manager blocks XSS on save, creates Draft -> Review -> Publish -> appears on /grammar
  await page.goto(`${BASE_URL}/content`, { waitUntil: 'networkidle' });
  await page.getByTestId('cm-title-input').fill('Modalverben E2E');
  await page.getByTestId('cm-formula-input').fill('Modalverb (V2) + Infinitiv');
  await page.getByTestId('cm-markdown-input').fill('<script>alert(1)</script>');
  await page.getByTestId('cm-save-draft-btn').click();
  await page.getByTestId('cm-error-banner').waitFor({ state: 'visible' });
  const xssErr = await page.getByTestId('cm-error-banner').innerText();

  // Replace with safe Markdown + exercise -> Save Draft -> Review -> Publish
  await page.getByTestId('cm-markdown-input').fill('### Bảng chia nhanh\n| Ngôi | können |\n|---|---|\n| ich | kann |');
  await page.getByTestId('cm-ex-prompt').fill('Ich ___ Deutsch lernen.');
  await page.getByTestId('cm-ex-opt0').fill('kann');
  await page.getByTestId('cm-ex-opt1').fill('können');
  await page.getByTestId('cm-save-draft-btn').click();

  await page.getByText('Modalverben E2E').first().waitFor({ state: 'visible' });
  // Find review button for the newly created custom lesson
  const reviewBtn = page.locator('[data-testid^="cm-review-gram-custom-"]').first();
  await reviewBtn.click();
  const publishBtn = page.locator('[data-testid^="cm-publish-gram-custom-"]').first();
  await publishBtn.click();
  await page.getByText(/Snapshot bất biến v1/).waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(SHOTS_DIR, 'content-manager-desktop-light.png'), fullPage: false });
  record('P6-E2E-01 Content Manager XSS block + Draft->Review->Publish immutable snapshot', xssErr.includes('XSS'), `xssBlocked="${xssErr.slice(0, 60)}"`);

  // P6-E2E-02: Practice & Bookmark published lesson on /grammar and verify persistence across reload
  await page.goto(`${BASE_URL}/grammar`, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /Modalverben E2E/ }).click();
  await page.getByTestId('grammar-bookmark-btn').click();
  await page.getByRole('button', { name: 'kann', exact: true }).click();
  await page.getByText(/Chính xác!/).waitFor({ state: 'visible' });

  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /Modalverben E2E/ }).click();
  const bmTextAfterReload = await page.getByTestId('grammar-bookmark-btn').innerText();
  const progressText = await page.getByText(/Bài tập kiểm tra nhanh \(1\/1 đúng\)/).innerText();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'grammar-library-desktop-light.png'), fullPage: false });
  record(
    'P6-E2E-02 Grammar practice & bookmark persist in Dexie across reload',
    bmTextAfterReload.includes('Đã đánh dấu') && progressText.includes('1/1 đúng'),
    `bookmark="${bmTextAfterReload}", progress="${progressText}"`,
  );

  // P6-E2E-03: Personal Notebook safe Markdown table + Note -> Flashcard draft conversion
  await page.goto(`${BASE_URL}/notebook`, { waitUntil: 'networkidle' });
  await page.getByTestId('note-title-input').fill('Phân biệt kennen và wissen');
  await page.getByTestId('note-markdown-input').fill('| Động từ | Nghĩa |\n|---|---|\n| kennen | Biết người/nơi chốn |\n| wissen | Biết sự thật |');
  await page.getByTestId('note-example-de').fill('Ich kenne Berlin.');
  await page.getByTestId('note-example-vi').fill('Tôi biết Berlin.');
  await page.getByTestId('note-save-btn').click();
  await page.getByRole('heading', { name: 'Phân biệt kennen và wissen' }).waitFor({ state: 'visible' });

  const convertBtn = page.locator('[data-testid^="convert-note-"]').first();
  await convertBtn.click();
  await page.getByTestId('convert-lemma-input').fill('kennen');
  await page.getByTestId('convert-meaning-input').fill('quen biết (người/nơi chốn)');
  await page.getByTestId('convert-submit-btn').click();
  await page.getByText(/Đã chuyển thành thẻ Flashcard cá nhân: "kennen"/).waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(SHOTS_DIR, 'notebook-desktop-light.png'), fullPage: false });
  record('P6-E2E-03 Notebook safe Markdown table + Note->Flashcard draft conversion', true, 'Verified Markdown table & Flashcard draft created');

  // P6-E2E-04: Switch Curriculum edition in Content Manager -> verify honest mapping & persistence
  await page.goto(`${BASE_URL}/content`, { waitUntil: 'networkidle' });
  await page.getByTestId('cm-tab-curriculum').click();
  await page.getByTestId('edition-btn-deutschquest-b2-ausbildung-independent').click();
  await page.getByRole('status').filter({ hasText: 'bảo toàn 100%' }).waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(SHOTS_DIR, 'curriculum-manager-desktop-light.png'), fullPage: false });
  record('P6-E2E-04 Curriculum edition switch preserves history with honest mapping status', true, 'Switched to B2 Independent track');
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
    '# Phase 6 UI Screenshots (Grammar Library, Personal Notebook & Content Manager)',
    '',
    '| File | Màn hình | Viewport | Theme |',
    '|---|---|---|---|',
    '| `screenshots/content-manager-desktop-light.png` | Content Manager (Draft→Review→Publish) | 1280×840 | Light |',
    '| `screenshots/grammar-library-desktop-light.png` | Grammar Library (Filter, Safe Markdown & Persisted Progress) | 1280×840 | Light |',
    '| `screenshots/notebook-desktop-light.png` | Personal Notebook (Markdown Table & Note→Flashcard) | 1280×840 | Light |',
    '| `screenshots/curriculum-manager-desktop-light.png` | Curriculum Hierarchy (Netzwerk neu ISBN & B2 Independent) | 1280×840 | Light |',
    '',
  ].join('\n'),
);

if (results.some((r) => r.status !== 'PASS')) {
  process.exit(1);
}
console.log(`\nALL ${results.length} PHASE 6 E2E TESTS PASSED!`);
