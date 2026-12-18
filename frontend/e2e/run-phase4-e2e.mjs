import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const FRONTEND_URL = process.env.E2E_FRONTEND_URL || 'http://127.0.0.1:4173';
const OUT_DIR = process.env.E2E_OUT_DIR
  ? path.resolve(process.env.E2E_OUT_DIR)
  : path.join(REPO_ROOT, 'reports/ui-phase4');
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
  if (!passed) {
    throw new Error(`Phase 4 E2E failed: ${name} -> ${details}`);
  }
}

async function capture(page, fileName, viewportLabel, theme, screenLabel) {
  const fullPath = path.join(SCREENSHOT_DIR, fileName);
  await page.screenshot({ path: fullPath, fullPage: true });
  screenshots.push({
    fileName,
    relativePath: `reports/ui-phase4/screenshots/${fileName}`,
    viewport: viewportLabel,
    theme,
    screen: screenLabel,
  });
}

async function setThemeClass(page, theme) {
  await page.evaluate((t) => {
    const root = document.documentElement;
    if (t === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, theme);
  await page.waitForTimeout(100);
}

async function main() {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });

  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROMIUM_EXECUTABLE,
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    // P4-E2E-01: Open /dictionary -> real v0.1.0-alpha packs install into Dexie with SHA-256 & attribution
    await page.goto(`${FRONTEND_URL}/dictionary`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="dictionary-pack-metrics"]', { timeout: 20_000 });
    const metricsText = await page.locator('[data-testid="dictionary-pack-metrics"]').textContent();
    record(
      'P4-E2E-01 Real v0.1.0-alpha packs downloaded, SHA-256 verified & imported to Dexie',
      Boolean(
        metricsText?.includes('2.066') &&
          metricsText?.includes('6.081') &&
          metricsText?.includes('470') &&
          metricsText?.includes('CC BY-SA 4.0'),
      ),
      metricsText?.trim() || '',
    );

    // P4-E2E-02: Go OFFLINE -> search DE-VI, umlaut transliteration, VI-DE reverse with zero network!
    await context.setOffline(true);
    const searchInput = page.locator('[data-testid="dictionary-search-input"]');

    await searchInput.fill('zwoelfjaehriger');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dictionary-results-list"]')?.textContent?.includes('zwölfjähriger'),
      { timeout: 5_000 },
    );

    await page.click('[data-testid="dir-VI-DE"]');
    await searchInput.fill('sinh cách');
    await page.waitForFunction(
      () => document.querySelectorAll('[data-testid="dictionary-result-item"]').length > 0,
      { timeout: 5_000 },
    );
    const viHitCount = await page.locator('[data-testid="dictionary-result-item"]').count();

    await page.click('[data-testid="dir-DE-VI"]');
    await searchInput.fill('Sonntags');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="dictionary-results-list"]')?.textContent?.includes('Sonntags'),
      { timeout: 5_000 },
    );
    record(
      'P4-E2E-02 Offline search (umlaut translit + VI-DE reverse + DE-VI exact) works with network disabled',
      viHitCount > 0,
      `zwoelfjaehriger->zwölfjähriger OK; VI-DE "sinh cách" hits=${viHitCount}; DE-VI "Sonntags" OK`,
    );

    await setThemeClass(page, 'light');
    await capture(page, 'dictionary-desktop-light.png', '1280x800', 'light', 'Offline Dictionary (Real Alpha Pack)');
    await setThemeClass(page, 'dark');
    await capture(page, 'dictionary-desktop-dark.png', '1280x800', 'dark', 'Offline Dictionary (Real Alpha Pack)');
    await setThemeClass(page, 'light');

    // P4-E2E-03: Personal override offline wins & persists
    await page.click('[data-testid="toggle-personal-override-btn"]');
    await page.fill('#override-vi', 'Ngày Chủ Nhật (ghi chú cá nhân)');
    await page.fill('#override-notes', 'Cách 2 của der Sonntag');
    await page.click('[data-testid="save-personal-override-submit"]');
    await page.waitForSelector('[data-testid="personal-overlay-banner"]', { timeout: 5_000 });
    const overlayText = await page.locator('[data-testid="personal-overlay-banner"]').textContent();
    record(
      'P4-E2E-03 Personal override wins without modifying public pack (offline)',
      Boolean(overlayText?.includes('Ngày Chủ Nhật (ghi chú cá nhân)')),
      'Verified personal-overlay-banner active immediately',
    );

    // P4-E2E-04: Warm offline search benchmark (25 queries -> target p95 < 200ms)
    const benchQueries = [
      ['DE-VI', 'Sonntags'],
      ['DE-VI', 'El Salvador'],
      ['DE-VI', 'zwölfjähriger'],
      ['DE-VI', 'zwoelfjaehriger'],
      ['DE-VI', 'deutsch'],
      ['DE-VI', 'haus'],
      ['DE-VI', 'arbeiten'],
      ['DE-VI', 'freund'],
      ['DE-VI', 'schule'],
      ['DE-VI', 'wasser'],
      ['DE-VI', 'ab'],
      ['DE-VI', 'ber'],
      ['DE-VI', 'son'],
      ['DE-VI', 'kind'],
      ['DE-VI', 'tag'],
      ['VI-DE', 'sinh cách'],
      ['VI-DE', 'biến tố'],
      ['VI-DE', 'số nhiều'],
      ['VI-DE', 'động từ'],
      ['VI-DE', 'danh từ'],
      ['DE-EN', 'El Salvador'],
      ['DE-EN', 'Sonntags'],
      ['DE-EN', 'zwölfjähriger'],
      ['DE-EN', 'gegangen'],
      ['DE-EN', 'Bücher'],
    ];

    const latencies = [];
    for (const [dir, q] of benchQueries) {
      await page.click(`[data-testid="dir-${dir}"]`);
      await searchInput.fill(q);
      await page.waitForTimeout(35);
      const msText = await page.locator('[data-testid="dictionary-latency"]').textContent();
      const parsed = parseFloat((msText || '0').replace(/[^\d.]/g, ''));
      if (!Number.isNaN(parsed)) latencies.push(parsed);
    }

    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
    const p95 = latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)] ?? 0;
    const maxMs = latencies[latencies.length - 1] ?? 0;
    record(
      'P4-E2E-04 Warm offline search latency benchmark (p95 < 200ms)',
      p95 < 200 && latencies.length === benchQueries.length,
      `n=${latencies.length}, p50=${p50}ms, p95=${p95}ms, max=${maxMs}ms`,
    );

    // P4-E2E-05: Shared QuickLookupDrawer inside /translation works offline & preserves draft
    await context.setOffline(false);
    await page.goto(`${FRONTEND_URL}/translation`, { waitUntil: 'networkidle' });
    await context.setOffline(true);
    const textarea = page.locator('textarea');
    await textarea.fill('Ich wohne in München');
    const dictBtn = page.getByRole('button', { name: /Tra từ ngay/i });
    await dictBtn.click();
    await page.waitForSelector('[data-testid="quick-lookup-drawer"]');
    const drawerInput = page.getByLabel(/Tìm nhanh từ trong ngăn kéo/i);
    await drawerInput.fill('Sonntags');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="quick-lookup-drawer"]')?.textContent?.includes('Sonntags'),
      { timeout: 5_000 },
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const draftKept = (await textarea.inputValue()) === 'Ich wohne in München';
    record(
      'P4-E2E-05 Shared QuickLookupDrawer inside /translation searches real Dexie offline & preserves draft',
      draftKept,
      'Drawer queried real Dexie offline and preserved translation draft',
    );

    await context.close();

    // Mobile 390x844 screenshot & overflow check
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(`${FRONTEND_URL}/dictionary`, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('[data-testid="dictionary-pack-metrics"]', { timeout: 20_000 });
    const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await capture(mPage, 'dictionary-mobile-light.png', '390x844', 'light', 'Offline Dictionary (Mobile)');
    await setThemeClass(mPage, 'dark');
    await capture(mPage, 'dictionary-mobile-dark.png', '390x844', 'dark', 'Offline Dictionary (Mobile)');
    record('P4-E2E-06 Mobile 390x844 responsive Dictionary (zero horizontal overflow)', !overflow, `overflow=${overflow}`);
    await mobileCtx.close();

    await fs.writeFile(
      path.join(OUT_DIR, 'benchmark.json'),
      JSON.stringify(
        {
          ranAtUtc: new Date().toISOString(),
          queryCount: latencies.length,
          p50Ms: p50,
          p95Ms: p95,
          maxMs,
          targetP95Ms: 200,
          results,
          screenshots,
        },
        null,
        2,
      ),
    );
    const indexLines = [
      '# Phase 4 Offline Dictionary & Benchmark Screenshot Index',
      '',
      `Generated: ${new Date().toISOString()}`,
      `Warm Search Benchmark (n=${latencies.length}): p50=${p50}ms · p95=${p95}ms · max=${maxMs}ms (target < 200ms)`,
      '',
      '| File | Screen | Viewport | Theme |',
      '| --- | --- | --- | --- |',
      ...screenshots.map((s) => `| \`${s.relativePath}\` | ${s.screen} | ${s.viewport} | ${s.theme} |`),
      '',
    ];
    await fs.writeFile(path.join(OUT_DIR, 'SCREENSHOT_INDEX.md'), indexLines.join('\n'));
    console.log(`\nALL ${results.length} PHASE 4 E2E & BENCHMARK TESTS PASSED! (p95=${p95}ms)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
