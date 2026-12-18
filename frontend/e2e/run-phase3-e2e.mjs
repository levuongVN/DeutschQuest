import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const FRONTEND_URL = process.env.E2E_FRONTEND_URL || 'http://127.0.0.1:4173';
const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:5080';
const AUTH_EMU_URL = process.env.E2E_AUTH_EMU_URL || 'http://127.0.0.1:9099';
const PROJECT_ID = process.env.E2E_PROJECT_ID || 'demo-deutschquest';
const OUT_DIR = process.env.E2E_OUT_DIR
  ? path.resolve(process.env.E2E_OUT_DIR)
  : path.join(REPO_ROOT, 'reports/ui-phase3');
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
    throw new Error(`E2E assertion failed: ${name} -> ${details}`);
  }
}

async function seedEmulatorAccount(localId, email, password, displayName) {
  const res = await fetch(
    `${AUTH_EMU_URL}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner',
      },
      body: JSON.stringify({ localId, email, password, displayName, emailVerified: true }),
    },
  );
  if (!res.ok) {
    const txt = await res.text();
    if (!txt.includes('EMAIL_EXISTS') && !txt.includes('DUPLICATE_LOCAL_ID')) {
      throw new Error(`Failed seeding ${email}: ${res.status} ${txt}`);
    }
  }
}

async function capture(page, fileName, viewportLabel, theme, screenLabel) {
  const fullPath = path.join(SCREENSHOT_DIR, fileName);
  await page.screenshot({ path: fullPath, fullPage: true });
  screenshots.push({
    fileName,
    relativePath: `reports/ui-phase3/screenshots/${fileName}`,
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
  await page.waitForTimeout(120);
}

async function loginAs(page, email, password) {
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="emulator-login-form"]');
  await page.fill('#emu-email', email);
  await page.fill('#emu-password', password);
  await page.click('[data-testid="emulator-signin-submit"]');
}

async function main() {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });

  // Seed deterministic UIDs into Firebase Auth Emulator matching backend Firebase:AllowedUids
  await seedEmulatorAccount('uid-test-user-a', 'usera@deutschquest.local', 'DeutschQuest123!', 'Test User A');
  await seedEmulatorAccount('uid-test-user-b', 'userb@deutschquest.local', 'DeutschQuest123!', 'Test User B');
  await seedEmulatorAccount('uid-unlisted-outsider', 'unlisted@deutschquest.local', 'DeutschQuest123!', 'Unlisted User');

  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROMIUM_EXECUTABLE,
  });

  try {
    // 1. Desktop context (1280x800)
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    // Capture Login screenshots (Desktop Light & Dark)
    await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="login-page"]');
    await setThemeClass(page, 'light');
    await capture(page, 'login-desktop-light.png', '1280x800', 'light', 'Login (Emulator)');
    await setThemeClass(page, 'dark');
    await capture(page, 'login-desktop-dark.png', '1280x800', 'dark', 'Login (Emulator)');
    await setThemeClass(page, 'light');

    // E2E 1: Login via Firebase Auth Emulator as User A -> reaches Settings
    await loginAs(page, 'usera@deutschquest.local', 'DeutschQuest123!');
    await page.waitForSelector('[data-testid="settings-page"]', { timeout: 15_000 });
    const uidText = await page.locator('[data-testid="settings-page"]').textContent();
    record('E2E-01 Login via Firebase Auth Emulator (User A)', uidText?.includes('uid-test-user-a'), 'Loaded /settings for uid-test-user-a');

    // E2E 2: Edit Settings -> Save -> Reload -> Persisted in Firestore Emulator
    await page.fill('#displayName', 'Minh Emulator A');
    await page.fill('#dailyTargetMinutes', '35');
    await page.fill('#learningGoal', 'Ausbildung Điều dưỡng B2');
    await page.selectOption('#activeLevel', 'B1');
    await page.click('[data-testid="settings-save-button"]');
    await page.waitForSelector('[data-testid="settings-save-feedback"]', { timeout: 10_000 });
    await page.waitForFunction(
      () => document.querySelector('[data-testid="pending-outbox-count"]')?.textContent?.trim() === '0',
      { timeout: 10_000 },
    );

    // Reload page and confirm Firestore Emulator persistence
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="settings-page"]', { timeout: 15_000 });
    const reloadedName = await page.inputValue('#displayName');
    const reloadedMinutes = await page.inputValue('#dailyTargetMinutes');
    record(
      'E2E-02 Settings edit persisted across full reload (Firestore Emulator)',
      reloadedName === 'Minh Emulator A' && reloadedMinutes === '35',
      `displayName=${reloadedName}, dailyTargetMinutes=${reloadedMinutes}`,
    );

    // Capture Settings screenshots (Desktop Light & Dark)
    await setThemeClass(page, 'light');
    await capture(page, 'settings-desktop-light.png', '1280x800', 'light', 'Settings & Sync');
    await setThemeClass(page, 'dark');
    await capture(page, 'settings-desktop-dark.png', '1280x800', 'dark', 'Settings & Sync');
    await setThemeClass(page, 'light');

    // E2E 3: Offline edit -> Online reconnect sync
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.fill('#displayName', 'Minh Offline Queued');
    await page.fill('#dailyTargetMinutes', '45');
    await page.click('[data-testid="settings-save-button"]');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="pending-outbox-count"]')?.textContent?.trim() === '1',
      { timeout: 10_000 },
    );
    await capture(page, 'settings-offline-desktop-light.png', '1280x800', 'light', 'Settings Offline Outbox');

    // Reconnect online -> automatic sync drains outbox to Firestore Emulator
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForFunction(
      () => document.querySelector('[data-testid="pending-outbox-count"]')?.textContent?.trim() === '0',
      { timeout: 15_000 },
    );
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="settings-page"]');
    const syncedName = await page.inputValue('#displayName');
    record(
      'E2E-03 Offline edit -> online sync persisted to Firestore Emulator',
      syncedName === 'Minh Offline Queued',
      `After offline queue & reconnect reload: displayName=${syncedName}`,
    );

    // E2E 4: Lost ACK retry (server applies first push, client drops response, client retries with SAME operationId -> DuplicateReplay!)
    const seenOpIds = [];
    let droppedOnce = false;
    await page.route(`${API_URL}/api/v1/sync/push`, async (route) => {
      const req = route.request();
      const postData = req.postDataJSON();
      const opId = postData?.operations?.[0]?.operationId;
      if (opId) seenOpIds.push(opId);

      if (!droppedOnce) {
        droppedOnce = true;
        // Forward to REAL backend so backend commits receipt, then abort client response to simulate lost ACK!
        await fetch(req.url(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: req.headers()['authorization'] || '',
          },
          body: req.postData() || '{}',
        });
        await route.abort('failed');
        return;
      }
      await route.continue();
    });

    await page.fill('#displayName', 'Minh Lost ACK Safe');
    await page.click('[data-testid="settings-save-button"]');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="pending-outbox-count"]')?.textContent?.trim() === '0',
      { timeout: 15_000 },
    );
    await page.unroute(`${API_URL}/api/v1/sync/push`);
    record(
      'E2E-04 Retry after lost ACK uses identical operationId (idempotent DuplicateReplay)',
      seenOpIds.length >= 2 && seenOpIds[0] === seenOpIds[1],
      `Captured operationIds: ${seenOpIds.join(', ')}`,
    );

    // E2E 5: Backup Export + Restore Dry-Run Preview (zero mutation on dry-run)
    await page.click('[data-testid="backup-export-button"]');
    await page.waitForSelector('[data-testid="backup-export-summary"]', { timeout: 10_000 });
    await page.fill('#displayName', 'Minh Temporary Before Preview');
    await page.click('[data-testid="settings-save-button"]');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="pending-outbox-count"]')?.textContent?.trim() === '0',
      { timeout: 10_000 },
    );
    await page.click('[data-testid="restore-preview-button"]');
    await page.waitForSelector('[data-testid="restore-preview-result"]', { timeout: 10_000 });
    const previewText = await page.locator('[data-testid="restore-preview-result"]').textContent();
    await capture(page, 'backup-preview-desktop-light.png', '1280x800', 'light', 'Backup & Restore Preview');
    await setThemeClass(page, 'dark');
    await capture(page, 'backup-preview-desktop-dark.png', '1280x800', 'dark', 'Backup & Restore Preview');
    await setThemeClass(page, 'light');

    // Reload to prove dry-run made ZERO writes to Firestore
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="settings-page"]');
    const afterDryRunName = await page.inputValue('#displayName');
    record(
      'E2E-05 Backup export & Restore dry-run preview (zero DB mutation)',
      Boolean(previewText?.includes('Hợp lệ') && previewText?.includes('Minh Lost ACK Safe')) &&
        afterDryRunName === 'Minh Temporary Before Preview',
      `Preview valid with diff; post-reload displayName=${afterDryRunName}`,
    );

    // E2E 5b: Confirmed Restore (mode=replace, confirmed=true) from UI actually restores Firestore Emulator state!
    await page.click('[data-testid="backup-export-button"]');
    await page.waitForSelector('[data-testid="backup-export-summary"]', { timeout: 10_000 });
    await page.fill('#displayName', 'Minh Will Be Reverted');
    await page.fill('#dailyTargetMinutes', '15');
    await page.click('[data-testid="settings-save-button"]');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="pending-outbox-count"]')?.textContent?.trim() === '0',
      { timeout: 10_000 },
    );
    await page.locator('input[name="restoreMode"]').nth(1).check();
    await page.click('[data-testid="restore-preview-button"]');
    await page.waitForSelector('[data-testid="restore-confirm-checkbox"]', { timeout: 10_000 });
    await page.check('[data-testid="restore-confirm-checkbox"]');
    await page.click('[data-testid="restore-execute-button"]');
    await page.waitForSelector('[data-testid="restore-success-msg"]', { timeout: 10_000 });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="settings-page"]');
    const afterConfirmedRestore = await page.inputValue('#displayName');
    const afterConfirmedMinutes = await page.inputValue('#dailyTargetMinutes');
    record(
      'E2E-05b Confirmed Restore (replace, confirmed=true) persists restored settings in Firestore Emulator',
      afterConfirmedRestore === 'Minh Temporary Before Preview' && afterConfirmedMinutes === '45',
      `Post-restore reload displayName=${afterConfirmedRestore}, dailyTargetMinutes=${afterConfirmedMinutes}`,
    );

    // E2E 6: Switch User A -> User B -> zero cross-UID data leak!
    await page.click('[data-testid="settings-logout-button"]');
    await page.waitForSelector('[data-testid="login-page"]', { timeout: 10_000 });
    await loginAs(page, 'userb@deutschquest.local', 'DeutschQuest123!');
    await page.waitForSelector('[data-testid="settings-page"]', { timeout: 15_000 });
    const userBName = await page.inputValue('#displayName');
    const userBBody = await page.locator('[data-testid="settings-page"]').textContent();
    record(
      'E2E-06 Account switch User A -> User B isolates cache & Firestore data',
      Boolean(userBBody?.includes('uid-test-user-b')) && !userBName.includes('Minh'),
      `User B displayName=${userBName}`,
    );

    // E2E 7: Non-allowlisted user receives 403 Access Denied screen
    await page.click('[data-testid="settings-logout-button"]');
    await page.waitForSelector('[data-testid="login-page"]', { timeout: 10_000 });
    await loginAs(page, 'unlisted@deutschquest.local', 'DeutschQuest123!');
    await page.waitForSelector('[data-testid="access-denied-view"]', { timeout: 15_000 });
    await capture(page, 'access-denied-desktop-light.png', '1280x800', 'light', 'Access Denied (403)');
    await setThemeClass(page, 'dark');
    await capture(page, 'access-denied-desktop-dark.png', '1280x800', 'dark', 'Access Denied (403)');
    await setThemeClass(page, 'light');
    record('E2E-07 Non-allowlisted UID renders 403 Access Denied view', true, 'Verified access-denied-view');
    await page.click('[data-testid="access-denied-logout"]');
    await page.waitForSelector('[data-testid="login-page"]', { timeout: 10_000 });

    // E2E 8: Phase 2.1 regressions on Desktop (Edit after grade invalidation + Focus restoration for Dictionary & Grammar drawers)
    await page.goto(`${FRONTEND_URL}/translation`, { waitUntil: 'networkidle' });
    const textarea = page.locator('textarea');
    await textarea.fill('Ich heiße Minh und ich wohne in München.');
    await page.getByRole('button', { name: /Kiểm tra câu dịch/i }).click();
    await page.waitForSelector('[data-testid="translation-outcome-correct"]');
    await textarea.fill('Ich bin Haus.');
    const staleStillVisible = await page.locator('[data-testid="translation-outcome-correct"]').isVisible();
    const nextStillVisible = await page.getByRole('button', { name: /Câu tiếp theo/i }).isVisible();
    record(
      'E2E-08a Phase 2.1 regression: edit after grading invalidates old outcome',
      !staleStillVisible && !nextStillVisible,
      'Old outcome & Next button hidden until re-graded',
    );

    const dictBtn = page.getByRole('button', { name: /Tra từ ngay/i });
    await dictBtn.click();
    await page.waitForSelector('[role="dialog"]');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const dictFocused = await dictBtn.evaluate((el) => document.activeElement === el);

    const gramBtn = page.getByRole('button', { name: /^Ngữ pháp$/i });
    await gramBtn.click();
    await page.waitForSelector('[role="dialog"]');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const gramFocused = await gramBtn.evaluate((el) => document.activeElement === el);
    record(
      'E2E-08b Phase 2.1 regression: Dictionary & Grammar Drawer focus restoration',
      dictFocused && gramFocused,
      `dictFocused=${dictFocused}, gramFocused=${gramFocused}`,
    );

    await context.close();

    // 2. Mobile context (390x844) screenshots & responsive verification
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobileCtx.newPage();

    await mPage.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('[data-testid="login-page"]');
    const loginOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await capture(mPage, 'login-mobile-light.png', '390x844', 'light', 'Login (Mobile)');
    await setThemeClass(mPage, 'dark');
    await capture(mPage, 'login-mobile-dark.png', '390x844', 'dark', 'Login (Mobile)');
    await setThemeClass(mPage, 'light');

    await loginAs(mPage, 'usera@deutschquest.local', 'DeutschQuest123!');
    await mPage.waitForSelector('[data-testid="settings-page"]', { timeout: 15_000 });
    const settingsOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await capture(mPage, 'settings-mobile-light.png', '390x844', 'light', 'Settings & Sync (Mobile)');
    await setThemeClass(mPage, 'dark');
    await capture(mPage, 'settings-mobile-dark.png', '390x844', 'dark', 'Settings & Sync (Mobile)');
    await setThemeClass(mPage, 'light');

    record(
      'E2E-09 Mobile 390x844 responsive check (zero horizontal overflow on Login & Settings)',
      !loginOverflow && !settingsOverflow,
      `loginOverflow=${loginOverflow}, settingsOverflow=${settingsOverflow}`,
    );

    await mobileCtx.close();

    // Write screenshot index & JSON results
    await fs.writeFile(
      path.join(OUT_DIR, 'e2e-results.json'),
      JSON.stringify({ ranAtUtc: new Date().toISOString(), results, screenshots }, null, 2),
    );

    const indexLines = [
      '# Phase 3 UI & Full-Stack E2E Screenshot Index',
      '',
      `Generated: ${new Date().toISOString()}`,
      '',
      '| File | Screen | Viewport | Theme |',
      '| --- | --- | --- | --- |',
      ...screenshots.map((s) => `| \`${s.relativePath}\` | ${s.screen} | ${s.viewport} | ${s.theme} |`),
      '',
    ];
    await fs.writeFile(path.join(OUT_DIR, 'SCREENSHOT_INDEX.md'), indexLines.join('\n'));
    console.log(`\nALL ${results.length} PHASE 3 E2E TESTS PASSED! Captured ${screenshots.length} screenshots.`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
