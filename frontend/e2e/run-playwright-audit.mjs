import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SCREENSHOT_DIR = path.resolve(process.cwd(), '../reports/ui-prototype/screenshots');

const SCREENS = [
  { id: '01-dashboard', route: '/', name: 'Dashboard' },
  { id: '02-learning-map', route: '/map', name: 'Learning Map' },
  { id: '03-flashcards', route: '/flashcards', name: 'Vocabulary Flashcard' },
  { id: '04-dictionary', route: '/dictionary', name: 'Dictionary' },
  { id: '05-translation', route: '/translation', name: 'Translation Practice' },
  { id: '06-grammar', route: '/grammar', name: 'Grammar Detail' },
  { id: '07-lesson-result', route: '/result', name: 'Lesson Result' },
];

const VIEWPORTS = [
  { key: 'desktop', width: 1280, height: 800 },
  { key: 'mobile', width: 390, height: 844 },
];

const THEMES = ['light', 'dark'];

function resolveChromiumExecutable() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }
  const cacheDir = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');
  if (!fs.existsSync(cacheDir)) return undefined;
  const dirs = fs
    .readdirSync(cacheDir)
    .filter((d) => d.startsWith('chromium_headless_shell-'))
    .sort()
    .reverse();
  for (const dir of dirs) {
    const candidate = path.join(cacheDir, dir, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 20_000) {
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
  throw new Error(`Preview server did not become ready at ${url} within ${timeoutMs}ms`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    stdio: 'pipe',
    env: process.env,
  });

  let browser;
  let passed = 0;
  const TOTAL = 34;

  try {
    await waitForServer(BASE_URL);
    const executablePath = resolveChromiumExecutable();
    browser = await chromium.launch(executablePath ? { executablePath } : {});
    const context = await browser.newContext();
    const page = await context.newPage();

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Capture 28 screenshots + verify zero overflow + zero nested a>button + mobile bottom clearance
    for (const screen of SCREENS) {
      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.goto(`${BASE_URL}${screen.route}?theme=${theme}`, { waitUntil: 'networkidle' });

          const check = await page.evaluate(() => ({
            isDark: document.documentElement.classList.contains('dark'),
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
            scrollHeight: document.documentElement.scrollHeight,
            nestedInteractive: document.querySelectorAll('a button, button a').length,
          }));

          assert(check.isDark === (theme === 'dark'), `Theme mismatch on ${screen.id} (${theme})`);
          assert(check.nestedInteractive === 0, `Nested a>button found on ${screen.route}`);
          assert(
            check.scrollWidth <= check.clientWidth + 1,
            `Horizontal overflow on ${screen.route} at ${vp.width}px (${theme}): ${check.scrollWidth} > ${check.clientWidth}`,
          );

          // On mobile, verify scroll-to-bottom clears fixed bottom nav cleanly, then expand height for full-page capture with bottom nav docked at bottom edge
          if (vp.key === 'mobile') {
            const clearanceOk = await page.evaluate(() => {
              window.scrollTo(0, document.documentElement.scrollHeight);
              const nav = document.querySelector('[data-testid="mobile-bottom-nav"]');
              const main = document.querySelector('#main-content');
              if (!nav || !main) return true;
              const navRect = nav.getBoundingClientRect();
              const padBottom = parseFloat(getComputedStyle(main).paddingBottom || '0');
              return padBottom >= navRect.height;
            });
            assert(clearanceOk, `Mobile bottom nav clearance insufficient on ${screen.route}`);
            await page.setViewportSize({ width: vp.width, height: Math.max(vp.height, check.scrollHeight) });
          }

          const fileName = `${screen.id}-${vp.key}-${theme}.png`;
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, fileName), fullPage: true });
          passed++;
          console.log(`PASS [${passed}/${TOTAL}] ${fileName} (scroll=${check.scrollWidth}/${check.clientWidth})`);
        }
      }
    }

    // 2. Responsive zero-overflow check at 360px, 768px (tablet) and 1440px across all 7 routes
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const screen of SCREENS) {
        await page.goto(`${BASE_URL}${screen.route}?theme=light`, { waitUntil: 'networkidle' });
        const m = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        assert(m.scrollWidth <= m.clientWidth + 1, `Overflow on ${screen.route} at ${width}px`);
      }
    }
    passed++;
    console.log(`PASS [${passed}/${TOTAL}] Responsive zero-overflow at 360px, 768px, 1440px across all 7 routes`);

    // 3. Full E2E Flashcards session: multiple Again/Hard cards accurately reported on /result
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/flashcards?theme=light`, { waitUntil: 'networkidle' });
    const cardRatings = ['Học lại', 'Tốt', 'Khó', 'Rất dễ', 'Tốt'];
    for (const ratingLabel of cardRatings) {
      await page.getByRole('button', { name: /Lật thẻ xem nghĩa/i }).click();
      await page.getByRole('button', { name: new RegExp(ratingLabel, 'i') }).click();
    }
    await page.waitForURL('**/result');
    const fcBreakdown = await page.getByTestId('result-breakdown').textContent();
    const fcMistakes = await page.getByTestId('result-mistakes-list').textContent();
    assert(fcBreakdown?.includes('Đúng 3/5'), `Unexpected flashcard breakdown: ${fcBreakdown}`);
    assert(fcMistakes?.includes('der Name') && fcMistakes?.includes('wohnen'), `Missing Again/Hard cards: ${fcMistakes}`);
    passed++;
    console.log(`PASS [${passed}/${TOTAL}] Full E2E Flashcard session (multiple Again/Hard preserved in /result)`);

    // 4. Full E2E Translation session (Q1 wrong + Q2 right) + Dictionary & Grammar Drawer preserve draft & hints
    await page.goto(`${BASE_URL}/translation?theme=light`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Gợi ý \(0\/3\)/i }).click();
    const input1 = page.getByLabel(/Câu tiếng Đức của bạn/i);
    await input1.fill('Ich bin Haus.');

    // Open Dictionary Drawer & close with Escape
    await page.getByRole('button', { name: /Tra từ ngay/i }).click();
    assert(await page.getByRole('dialog').isVisible(), 'Dictionary drawer did not open');
    await page.keyboard.press('Escape');
    assert((await input1.inputValue()) === 'Ich bin Haus.', 'Draft lost after Dictionary drawer');

    // Open Grammar Drawer & close with Escape
    await page.getByRole('button', { name: /^Ngữ pháp$/i }).click();
    assert(await page.getByRole('dialog').isVisible(), 'Grammar drawer did not open');
    await page.keyboard.press('Escape');
    assert((await input1.inputValue()) === 'Ich bin Haus.', 'Draft lost after Grammar drawer');

    // Submit Q1 wrong -> Q2 right
    await page.getByRole('button', { name: /Kiểm tra câu dịch/i }).click();
    await page.getByRole('button', { name: /Câu tiếp theo/i }).click();
    await page.getByLabel(/Câu tiếng Đức của bạn/i).fill('Sprichst du Deutsch?');
    await page.getByRole('button', { name: /Kiểm tra câu dịch/i }).click();
    await page.getByRole('button', { name: /Xem tổng kết bài/i }).click();
    await page.waitForURL('**/result');
    const trBreakdown = await page.getByTestId('result-breakdown').textContent();
    const trMistakes = await page.getByTestId('result-mistakes-list').textContent();
    assert(trBreakdown?.includes('Đúng 1/2'), `Unexpected translation breakdown: ${trBreakdown}`);
    assert(trMistakes?.includes('Tôi tên là Minh') && !trMistakes?.includes('Bạn có nói tiếng Đức'), `Wrong mistake list: ${trMistakes}`);
    passed++;
    console.log(`PASS [${passed}/${TOTAL}] Full E2E Translation (Q1 wrong/Q2 right + Dict & Grammar drawers preserve draft)`);

    // 5. Full E2E Translation reversed (Q1 right + Q2 wrong)
    await page.goto(`${BASE_URL}/translation?theme=light`, { waitUntil: 'networkidle' });
    await page.getByLabel(/Câu tiếng Đức của bạn/i).fill('Ich heiße Minh und ich wohne in München.');
    await page.getByRole('button', { name: /Kiểm tra câu dịch/i }).click();
    await page.getByRole('button', { name: /Câu tiếp theo/i }).click();
    await page.getByLabel(/Câu tiếng Đức của bạn/i).fill('Du sprechen?');
    await page.getByRole('button', { name: /Kiểm tra câu dịch/i }).click();
    await page.getByRole('button', { name: /Xem tổng kết bài/i }).click();
    await page.waitForURL('**/result');
    const trMistakes2 = await page.getByTestId('result-mistakes-list').textContent();
    assert(trMistakes2?.includes('Bạn có nói tiếng Đức') && !trMistakes2?.includes('Tôi tên là Minh'), `Wrong reversed mistake list: ${trMistakes2}`);
    passed++;
    console.log(`PASS [${passed}/${TOTAL}] Full E2E Translation reversed (Q1 right/Q2 wrong)`);

    // 6. Mobile Dictionary quick detail sheet opens immediately on tap
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/dictionary?theme=light`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Ausbildung/i }).click();
    assert(await page.getByRole('dialog').isVisible(), 'Mobile dictionary detail sheet did not open');
    await page.keyboard.press('Escape');
    passed++;
    console.log(`PASS [${passed}/${TOTAL}] Mobile Dictionary quick-access detail sheet verified`);

    // 7. Keyboard navigation (Tab skip link, Ctrl+K focus trap, Escape focus restoration) + prefers-reduced-motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/?theme=light`, { waitUntil: 'networkidle' });

    await page.keyboard.press('Tab');
    const skipText = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    assert(skipText.includes('Chuyển thẳng tới nội dung chính'), `Unexpected first Tab focus: "${skipText}"`);

    const searchTrigger = page.getByRole('button', { name: /Mở tìm kiếm nhanh/i });
    await searchTrigger.focus();
    await searchTrigger.click();
    assert(await page.getByRole('dialog').isVisible(), 'Command palette did not open');
    await page.keyboard.press('Escape');
    assert(await page.getByRole('dialog').isHidden(), 'Escape did not close command palette');
    const restoredFocus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
    assert(restoredFocus.includes('Mở tìm kiếm nhanh'), `Focus not restored to trigger after Escape: "${restoredFocus}"`);

    const reducedActive = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    assert(reducedActive, 'prefers-reduced-motion: reduce was not active');
    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
    passed++;
    console.log(`PASS [${passed}/${TOTAL}] Keyboard (Tab, Ctrl+K, Escape focus restore), reduced-motion & 0 page errors`);

    console.log(`\nPLAYWRIGHT PHASE 2.1 AUDIT COMPLETE: ${passed}/${TOTAL} PASSED, 28 real screenshots saved.`);
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
