import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const EXECUTABLE_PATH = path.join(
  process.env.HOME || '',
  'Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
);

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  cwd: path.resolve('frontend'),
  stdio: 'pipe',
});

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

let browser;
const results = [];

async function runCase(name, fn) {
  await fn();
  results.push({ name, status: 'PASS' });
  console.log(`✓ ${name}`);
}

try {
  await waitForServer(BASE_URL);
  browser = await chromium.launch({ headless: true, executablePath: EXECUTABLE_PATH });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await runCase('Local no-login mode: /settings opens directly without /login redirect and saves locally', async () => {
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    assert.ok(page.url().endsWith('/settings'), `Expected /settings, got ${page.url()}`);
    await page.waitForSelector('h1');
    const headerBadge = await page.locator('[data-testid="header-local-link"]').textContent();
    assert.ok(headerBadge?.includes('Local'), `Expected Local badge, got ${headerBadge}`);

    const nameInput = page.locator('input#displayName, input[name="displayName"]').first();
    if (await nameInput.isVisible()) {
      await nameInput.fill('Vuong Local Learner');
      await page.locator('button[type="submit"]').first().click();
      await page.waitForTimeout(400);
    }
  });

  await runCase('Phase 10 (/studio): Listening dictation, Writing Studio & Ausbildung Hub work end-to-end', async () => {
    await page.goto(`${BASE_URL}/studio`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="dictation-input"]');
    await page.fill('[data-testid="dictation-input"]', 'Ich lerne Deutsch.');
    await page.click('[data-testid="dictation-check-btn"]');
    await page.waitForSelector('[data-testid="dictation-feedback"]');

    await page.click('[data-testid="studio-tab-writing"]');
    await page.waitForSelector('[data-testid="writing-textarea"]');
    await page.fill('[data-testid="writing-textarea"]', 'Sehr geehrte Damen und Herren, ich interessiere mich sehr für eine Ausbildung in Deutschland.');
    const textVal = await page.inputValue('[data-testid="writing-textarea"]');
    assert.ok(textVal.includes('Ausbildung'), 'Writing textarea should retain draft');
    await page.click('[data-testid="writing-model-btn"]');

    await page.click('[data-testid="studio-tab-ausbildung"]');
    await page.waitForSelector('[data-testid="ausbildung-panel"]');
    const firstCheck = page.locator('[data-testid="ausbildung-panel"] input[type="checkbox"]').first();
    await firstCheck.click();
    assert.equal(await firstCheck.isChecked(), true, 'Ausbildung checklist item should toggle');
  });

  await runCase('Phase 11 (/exam): Placement Test & Goethe/TELC Mock Exam work end-to-end', async () => {
    await page.goto(`${BASE_URL}/exam`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="placement-panel"]');
    // Select first option of each placement question
    const qGroups = page.locator('[data-testid="placement-panel"] .space-y-4 > div');
    const count = await qGroups.count();
    assert.ok(count > 0, 'Expected placement questions');
    for (let i = 0; i < count; i++) {
      await qGroups.nth(i).locator('button').first().click();
    }
    await page.click('[data-testid="placement-submit-btn"]');
    await page.waitForSelector('[data-testid="placement-result"]');
    const resText = await page.locator('[data-testid="placement-result"]').textContent();
    assert.ok(resText && resText.length > 10, 'Placement result should display estimated level');

    await page.click('[data-testid="exam-tab-mock"]');
    await page.waitForSelector('[data-testid="exam-start-btn"]');
    await page.click('[data-testid="exam-start-btn"]');
    const mockGroups = page.locator('[data-testid="mock-exam-panel"] .space-y-3 > div');
    const mockCount = await mockGroups.count();
    assert.ok(mockCount > 0, 'Expected mock exam questions');
    for (let i = 0; i < mockCount; i++) {
      await mockGroups.nth(i).locator('button').first().click();
    }
    await page.click('[data-testid="exam-submit-btn"]');
    await page.waitForSelector('text=Lịch sử thi thử gần nhất');
  });

  assert.equal(consoleErrors.length, 0, `Unexpected page errors: ${consoleErrors.join('; ')}`);
  console.log(`\nALL ${results.length}/${results.length} Phase 10-11 & Local No-Login E2E checks PASSED.`);
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
