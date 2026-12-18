import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), '../reports/ui-prototype/screenshots');

const SCREENS = [
  { id: '01-dashboard', route: '/', name: 'Dashboard' },
  { id: '02-learning-map', route: '/map', name: 'Learning Map' },
  { id: '03-flashcards', route: '/flashcards', name: 'Vocabulary Flashcard' },
  { id: '04-dictionary', route: '/dictionary', name: 'Dictionary' },
  { id: '05-translation', route: '/translation', name: 'Translation Practice' },
  { id: '06-grammar', route: '/grammar', name: 'Grammar Detail' },
  { id: '07-lesson-result', route: '/result', name: 'Lesson Result' },
] as const;

const VIEWPORTS = [
  { key: 'desktop', width: 1280, height: 800 },
  { key: 'mobile', width: 390, height: 844 },
] as const;

const THEMES = ['light', 'dark'] as const;

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

for (const screen of SCREENS) {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      test(`capture ${screen.id} [${vp.key} ${vp.width}x${vp.height} ${theme}]`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`${screen.route}?theme=${theme}`, { waitUntil: 'networkidle' });

        // Verify theme class applied cleanly
        const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
        expect(isDark).toBe(theme === 'dark');

        // Verify ZERO horizontal overflow
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);

        const outPath = path.join(SCREENSHOT_DIR, `${screen.id}-${vp.key}-${theme}.png`);
        await page.screenshot({ path: outPath, fullPage: true });
      });
    }
  }
}

test('responsive overflow check at 360px, 768px (tablet) and 1440px across all 7 routes', async ({ page }) => {
  const widths = [360, 768, 1440];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const screen of SCREENS) {
      await page.goto(`${screen.route}?theme=light`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow detected on ${screen.route} at ${width}px`,
      ).toBeLessThanOrEqual(overflow.clientWidth + 1);
    }
  }
});

test('keyboard navigation (Ctrl+K, Escape, Tab) and prefers-reduced-motion work cleanly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?theme=light', { waitUntil: 'networkidle' });

  // Ctrl+K opens command palette
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog', { name: /Tìm nhanh lệnh/i })).toBeVisible();

  // Escape closes it
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /Tìm nhanh lệnh/i })).toBeHidden();

  // Tab focuses skip link
  await page.keyboard.press('Tab');
  const focusedText = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
  expect(focusedText).toContain('Chuyển thẳng tới nội dung chính');
});
