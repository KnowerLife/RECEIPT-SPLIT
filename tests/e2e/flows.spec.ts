import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('receiptsplit:lang', 'ru');
    localStorage.setItem('receiptsplit:theme', 'light');
    localStorage.removeItem('receiptsplit:v1');
    localStorage.removeItem('receiptsplit:v2');
  });
});

test('mobile viewport renders without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Разделить чек/ })).toBeVisible();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
  );
  expect(hasOverflow).toBeFalsy();
});

test('keyboard-only can reach add participant and add item', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Разделить чек/ })).toBeVisible();
  const nameInput = page.getByLabel('Имя');
  await nameInput.focus();
  await nameInput.fill('Клавиатура');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Клавиатура', { exact: true })).toBeVisible();

  const itemsSection = page.getByRole('heading', { name: 'Позиции' }).locator('..');
  const itemName = itemsSection.getByLabel('Название позиции');
  await itemName.focus();
  await itemName.fill('Чай');
  await page.keyboard.press('Tab'); // qty
  await page.keyboard.press('Tab'); // price
  await page.keyboard.type('100');
  await page.keyboard.press('Tab'); // add button
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Название Чай' })).toBeVisible();
});

test('share summary copies and shows notice', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Разделить чек/ })).toBeVisible();
  await page.getByRole('button', { name: 'Копировать итог' }).click();
  await expect(page.getByRole('status')).toBeVisible();
});

test('sessions modal opens and can save session', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Сессии' }).click();
  await expect(page.getByRole('dialog', { name: 'Сессии и шаблоны' })).toBeVisible();
  await page.getByLabel('Название сессии').fill('Моя сессия');
  await page.getByRole('button', { name: 'Сохранить сессию' }).click();
  await expect(page.getByText('Моя сессия')).toBeVisible();
});

test('a11y: no critical axe violations on home', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  const critical = results.violations.filter((v) => v.impact === 'critical');
  expect(critical, JSON.stringify(critical, null, 2)).toEqual([]);
});
