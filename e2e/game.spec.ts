import { expect, test, type Locator, type Page } from '@playwright/test';

const seat = (page: Page, id: string) => page.locator(`[data-player-id="${id}"]`);
const lifeOf = (page: Page, id: string) => seat(page, id).getByRole('button', { name: /life\. Tap/ });

async function dragBetween(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 30, a.y + a.height / 2 + 30, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('adjusts life with the quick buttons and survives a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Blue lose 1 life' }).click();
  await page.getByRole('button', { name: 'Blue lose 1 life' }).click();
  await page.getByRole('button', { name: 'Red gain 1 life' }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/38 life/);
  await expect(lifeOf(page, 'p2')).toHaveAccessibleName(/41 life/);

  await page.reload();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/38 life/);
});

test('expands a player for advanced controls', async ({ page }) => {
  await lifeOf(page, 'p1').click();
  await page.getByRole('button', { name: 'Each opponent loses 1' }).click();
  await page.getByRole('button', { name: 'Increase ☣ Poison' }).click();
  await expect(lifeOf(page, 'p2')).toHaveAccessibleName(/39 life/);
  await page.getByRole('button', { name: 'Close player controls' }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
  await expect(seat(page, 'p1').getByTitle('Poison')).toHaveText('☣1');
});

test('drags from one player to another for commander damage', async ({ page }) => {
  await dragBetween(page, lifeOf(page, 'p1'), lifeOf(page, 'p3'));
  const dialog = page.getByRole('dialog', { name: 'Commander damage' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 3; i++) await dialog.getByRole('button', { name: 'Increase Total' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/37 life/);
  await expect(seat(page, 'p3').getByTitle('Commander damage from Blue')).toHaveText('⚔3');
});

test('takes commander damage from your own commander', async ({ page }) => {
  await lifeOf(page, 'p1').click();
  await page.getByRole('button', { name: 'Increase commander damage from Blue (own)' }).click();
  await page.getByRole('button', { name: 'Increase commander damage from Blue (own)' }).click();
  await page.getByRole('button', { name: 'Close player controls' }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/38 life/);
  await expect(seat(page, 'p1').getByTitle('Commander damage from Blue (own commander)')).toHaveText('⚔2');
});

test('undo and new game from the menu', async ({ page }) => {
  await page.getByRole('button', { name: 'Blue lose 1 life' }).click();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);

  await page.getByRole('button', { name: 'New game…' }).click();
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: '30', exact: true }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.locator('[data-player-id]')).toHaveCount(3);
  await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/30 life/);
});

test('picks a random first player', async ({ page }) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Pick random player' }).click();
  await expect(page.getByText('Goes first!')).toBeVisible({ timeout: 5000 });
});
