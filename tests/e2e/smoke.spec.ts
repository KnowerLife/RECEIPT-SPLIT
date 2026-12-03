import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('receiptsplit:lang', 'ru');
    localStorage.setItem('receiptsplit:theme', 'light');
  });
});

test('home page renders core sections', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Разделить чек/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Участники' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Импорт' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Позиции' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Итог' })).toBeVisible();
});

test('can add participant and manual item', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Разделить чек/ })).toBeVisible();
  await page.getByLabel('Имя').fill('Тест');
  await page
    .getByRole('heading', { name: 'Участники' })
    .locator('..')
    .getByRole('button', { name: 'Добавить' })
    .click();
  await expect(page.getByText('Тест', { exact: true })).toBeVisible();

  const itemsSection = page.getByRole('heading', { name: 'Позиции' }).locator('..');
  await itemsSection.getByLabel('Название позиции').fill('Кофе');
  await itemsSection.getByLabel('Цена за ед.').fill('100');
  await itemsSection.getByRole('button', { name: 'Добавить' }).click();
  await expect(page.getByRole('textbox', { name: 'Название Кофе' })).toBeVisible();
});
