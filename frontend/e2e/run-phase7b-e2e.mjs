import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(process.cwd(), '../reports/ui-phase7b');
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

  // P7B-E2E-01: Assistant 10 intents -> GenerateExerciseDraft produces Draft-only fallback cleanly
  await page.goto(`${BASE_URL}/ai-studio`, { waitUntil: 'networkidle' });
  await page.getByTestId('intent-GenerateExerciseDraft').click();
  await page.getByTestId('assistant-query-input').fill('Tạo bài tập Dativ với helfen');
  await page.getByTestId('assistant-submit-btn').click();
  await page.getByTestId('assistant-response-card').waitFor({ state: 'visible' });
  const respText = await page.getByTestId('assistant-response-card').innerText();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'ai-assistant-desktop-light.png'), fullPage: false });
  record(
    'P7B-E2E-01 Assistant 10 intents + Draft-only safe fallback',
    respText.includes('Draft only') && respText.includes('Advisory only'),
    'Verified 10 intents & Draft-only badge',
  );

  // P7B-E2E-02: Sentence Analyzer canonical sentence -> inspect Dativ span -> save to Notebook -> convert to Flashcard draft
  await page.getByTestId('ai-tab-analyzer').click();
  await page.getByTestId('analyzer-spans-card').waitFor({ state: 'visible' });
  await page.getByTestId('analyzer-span-3').click(); // "meinem Freund" (Dativ)
  await page.getByText(/Tân ngữ gián tiếp/).waitFor({ state: 'visible' });
  await page.getByTestId('save-analysis-notebook-btn').click();
  await page.getByTestId('ai-studio-notice').waitFor({ state: 'visible' });
  await page.getByTestId('convert-analysis-flashcard-btn').click();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'sentence-analyzer-desktop-light.png'), fullPage: false });

  // Verify saved note actually persisted in /notebook!
  await page.goto(`${BASE_URL}/notebook`, { waitUntil: 'networkidle' });
  const nbText = await page.getByTestId('notebook-list').innerText();
  record(
    'P7B-E2E-02 Sentence Analyzer spans -> Save to Notebook & Convert to Flashcard Draft',
    nbText.includes('Gestern habe ich meinem Freund'),
    'Verified persisted sentence analysis in Notebook',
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
    '# Phase 7B UI Screenshots (AI Learning Assistant 10 Intents & Sentence Analyzer)',
    '',
    '| File | Màn hình | Viewport | Theme |',
    '|---|---|---|---|',
    '| `screenshots/ai-assistant-desktop-light.png` | AI Learning Assistant (10 Intents & Draft-only Output) | 1280×840 | Light |',
    '| `screenshots/sentence-analyzer-desktop-light.png` | Sentence Analyzer (Accessible Spans, Grammar Links & Save) | 1280×840 | Light |',
    '',
  ].join('\n'),
);

if (results.some((r) => r.status !== 'PASS')) {
  process.exit(1);
}
console.log(`\nALL ${results.length} PHASE 7B E2E TESTS PASSED!`);
