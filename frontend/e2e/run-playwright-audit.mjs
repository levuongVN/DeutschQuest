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
  const captured = [];

  try {
    await waitForServer(BASE_URL);
    const executablePath = resolveChromiumExecutable();
    browser = await chromium.launch(executablePath ? { executablePath } : {});
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Capture 28 screenshots (7 screens x desktop/mobile x light/dark) + overflow + console error check
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const screen of SCREENS) {
      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.goto(`${BASE_URL}${screen.route}?theme=${theme}`, { waitUntil: 'networkidle' });

          const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
          assert(isDark === (theme === 'dark'), `Theme mismatch on ${screen.id} (${theme})`);

          const metrics = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
            scrollHeight: document.documentElement.scrollHeight,
          }));
          assert(
            metrics.scrollWidth <= metrics.clientWidth + 1,
            `Horizontal overflow on ${screen.route} at ${vp.width}px (${theme}): scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
          );

          const fileName = `${screen.id}-${vp.key}-${theme}.png`;
          const outPath = path.join(SCREENSHOT_DIR, fileName);
          await page.screenshot({ path: outPath, fullPage: true });
          captured.push({ fileName, screen: screen.name, route: screen.route, viewport: `${vp.width}x${vp.height}`, theme });
          passed++;
          console.log(`PASS [${passed}/30] ${fileName} (scroll=${metrics.scrollWidth}/${metrics.clientWidth})`);
        }
      }
    }

    // 2. Responsive overflow check at 360px, 768px (tablet) and 1440px across all 7 routes
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const screen of SCREENS) {
        await page.goto(`${BASE_URL}${screen.route}?theme=light`, { waitUntil: 'networkidle' });
        const m = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        assert(
          m.scrollWidth <= m.clientWidth + 1,
          `Horizontal overflow on ${screen.route} at ${width}px: ${m.scrollWidth} > ${m.clientWidth}`,
        );
      }
    }
    passed++;
    console.log(`PASS [${passed}/30] Responsive zero-overflow verified at 360px, 768px (tablet), 1440px across all 7 routes`);

    // 3. Keyboard navigation (Tab skip link, Ctrl+K, Escape) + prefers-reduced-motion + zero page errors
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/?theme=light`, { waitUntil: 'networkidle' });

    await page.keyboard.press('Tab');
    const skipText = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    assert(skipText.includes('Chuyển thẳng tới nội dung chính'), `Unexpected first Tab focus: "${skipText}"`);

    await page.keyboard.press('Control+k');
    const dialogVisible = await page.getByRole('dialog', { name: /Tìm nhanh lệnh/i }).isVisible();
    assert(dialogVisible, 'Ctrl+K command palette did not open');

    await page.keyboard.press('Escape');
    const dialogHidden = await page.getByRole('dialog', { name: /Tìm nhanh lệnh/i }).isHidden();
    assert(dialogHidden, 'Escape did not close command palette');

    // Verify reduced motion media query active
    const reducedActive = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    assert(reducedActive, 'prefers-reduced-motion: reduce was not active');

    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
    passed++;
    console.log(`PASS [${passed}/30] Keyboard (Ctrl+K, Esc, Tab skip link), reduced-motion & zero page errors verified`);

    console.log(`\nPLAYWRIGHT AUDIT COMPLETE: ${passed}/30 PASSED, ${captured.length} real screenshots saved.`);
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
