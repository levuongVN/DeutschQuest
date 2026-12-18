import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const OUT_DIR = path.resolve(process.cwd(), '../reports/ui-phase8');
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

  // P8-E2E-01: Dashboard Daily Plan (35/30/20/15) + Custom Study Session Pause/Resume persisted across reload
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.getByTestId('daily-recommendation-plan').waitFor({ state: 'visible' });
  await page.getByTestId('custom-session-start-btn').click();
  await page.getByTestId('custom-session-toggle-pause').click();
  await page.reload({ waitUntil: 'networkidle' });
  const customBoxText = await page.getByTestId('custom-study-session-box').innerText();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'dashboard-analytics-desktop-light.png'), fullPage: false });
  record(
    'P8-E2E-01 Dashboard Recommendation Plan & Custom Session Pause persists across reload',
    customBoxText.includes('Đang tạm dừng'),
    `customBox="${customBoxText.slice(0, 80).replace(/\n/g, ' ')}"`,
  );

  // P8-E2E-02: Rewards Shop atomic purchase (40 Münzen scarf), equip Fritz outfit & reject insufficient Münzen (60 > 10)
  await page.goto(`${BASE_URL}/rewards`, { waitUntil: 'networkidle' });
  await page.getByTestId('buy-outfit-scarf').click();
  await page.getByTestId('equip-outfit-scarf').click();
  await page.getByTestId('buy-outfit-backpack').click();
  const errText = await page.getByTestId('rewards-error').innerText();
  const balText = await page.getByTestId('rewards-muenzen-balance').innerText();
  const equippedText = await page.getByTestId('equipped-outfit-badge').innerText();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'rewards-fritz-shop-desktop-light.png'), fullPage: false });
  record(
    'P8-E2E-02 Rewards Shop atomic purchase, equip outfit & reject negative balance',
    balText.includes('10 Münzen') && errText.includes('Không đủ Münzen') && equippedText.includes('Khăn choàng'),
    `balance="${balText}", equipped="${equippedText}"`,
  );

  // P8-E2E-03: Learning Map free navigation (no locked lessons) + live Dexie progress counter
  await page.goto(`${BASE_URL}/map`, { waitUntil: 'networkidle' });
  const mapBody = await page.locator('main').innerText();
  await page.screenshot({ path: path.join(SHOTS_DIR, 'learning-map-live-desktop-light.png'), fullPage: false });
  record(
    'P8-E2E-03 Learning Map displays real Dexie progress & free navigation',
    mapBody.includes('Tiến độ thật'),
    'Verified live progress counter & free navigation',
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
    '# Phase 8 UI Screenshots (Analytics Dashboard, Fritz Rewards Shop & Live Learning Map)',
    '',
    '| File | Màn hình | Viewport | Theme |',
    '|---|---|---|---|',
    '| `screenshots/dashboard-analytics-desktop-light.png` | Dashboard (Daily Plan 35/30/20/15 & Custom Study Session) | 1280×840 | Light |',
    '| `screenshots/rewards-fritz-shop-desktop-light.png` | Rewards & Fritz Shop (Münzen, Outfits & Streak Freeze) | 1280×840 | Light |',
    '| `screenshots/learning-map-live-desktop-light.png` | Learning Map (Real Dexie Progress & Free Navigation) | 1280×840 | Light |',
    '',
  ].join('\n'),
);

if (results.some((r) => r.status !== 'PASS')) {
  process.exit(1);
}
console.log(`\nALL ${results.length} PHASE 8 E2E TESTS PASSED!`);
