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

test('expands a player to show counters only', async ({ page }) => {
  await lifeOf(page, 'p1').click();
  await page.getByRole('button', { name: 'Increase ☣ Poison' }).click();
  await expect(page.getByRole('button', { name: 'Increase Life' })).toHaveCount(0);
  await expect(page.getByText('Commander damage taken')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close player controls' }).click();
  await expect(seat(page, 'p1').getByTitle('Poison')).toHaveText('☣1');
});

test('the expanded screen fills its space without needing to scroll', async ({ page }) => {
  await lifeOf(page, 'p1').click();
  const controls = page.getByTestId('expanded-controls');
  await expect(controls).toBeVisible();
  await page.waitForTimeout(500); // let the expand animation finish
  const [c, s] = await Promise.all([controls.boundingBox(), page.getByTestId('counters-section').boundingBox()]);
  // The counters section takes nearly all of the panel (the rest is the close button row).
  expect((s!.width * s!.height) / (c!.width * c!.height)).toBeGreaterThan(0.75);
  expect(await controls.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
});

test('drags from one player to another for commander damage', async ({ page }) => {
  await dragBetween(page, lifeOf(page, 'p1'), lifeOf(page, 'p3'));
  const dialog = page.getByRole('dialog', { name: 'Commander damage' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 3; i++) await dialog.getByRole('button', { name: 'Increase Total' }).click();
  await expect(dialog.getByText('Change: +3 (was 0)')).toBeVisible();
  await dialog.getByRole('button', { name: 'Decrease Total' }).click();
  await expect(dialog.getByText('Change: +2 (was 0)')).toBeVisible();
  await dialog.getByRole('button', { name: 'Increase Total' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/37 life/);
  await expect(seat(page, 'p3').getByTitle('Commander damage from Blue')).toHaveText('⚔3');
});

test('takes commander damage from your own commander by dragging within your own section', async ({ page }) => {
  const a = (await lifeOf(page, 'p1').boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 40, a.y + a.height / 2 + 40, { steps: 4 });
  await page.mouse.up();
  const dialog = page.getByRole('dialog', { name: 'Commander damage' });
  await expect(dialog.getByText('own commander')).toBeVisible();
  for (let i = 0; i < 2; i++) await dialog.getByRole('button', { name: 'Increase Total' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/38 life/);
  await expect(seat(page, 'p1').getByTitle('Commander damage from Blue (own commander)')).toHaveText('⚔2');
});

/** Touch several players' life totals with separate fingers at the same time, then lift. */
async function touchTogether(page: Page, ids: string[]) {
  const cdp = await page.context().newCDPSession(page);
  const touchPoints = await Promise.all(
    ids.map(async (id, i) => {
      const box = (await lifeOf(page, id).boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: i };
    }),
  );
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('touching several players at once applies an effect to all of them', async ({ page }) => {
  await touchTogether(page, ['p2', 'p3', 'p4']);
  const dialog = page.getByRole('dialog', { name: 'Affect players' });
  await expect(dialog).toBeVisible();
  // Only life and the counters that make sense against other players are offered.
  await expect(dialog.getByRole('button', { name: /Poison/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Energy|Experience|Cmdr tax/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: /Apply −1 life to 3 players/ }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
  for (const id of ['p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/39 life/);

  await touchTogether(page, ['p1', 'p2']);
  await dialog.getByRole('button', { name: /Poison/ }).click();
  await dialog.getByRole('button', { name: 'Increase amount' }).click();
  await dialog.getByRole('button', { name: /Apply \+2 poison to 2 players/ }).click();
  await expect(seat(page, 'p1').getByTitle('Poison')).toHaveText('☣2');
  await expect(seat(page, 'p2').getByTitle('Poison')).toHaveText('☣2');
  await expect(seat(page, 'p3').getByTitle('Poison')).toHaveCount(0);
});

test('the players in the effect dialog can be adjusted', async ({ page }) => {
  await touchTogether(page, ['p1', 'p2']);
  const dialog = page.getByRole('dialog', { name: 'Affect players' });
  await dialog.getByRole('button', { name: 'Green' }).click();
  await dialog.getByRole('button', { name: 'Blue' }).click();
  await dialog.getByRole('button', { name: /Apply −1 life to 2 players/ }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
  await expect(lifeOf(page, 'p2')).toHaveAccessibleName(/39 life/);
  await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/39 life/);
});

test('undo from the button next to the menu, and new game from the menu', async ({ page }) => {
  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeDisabled();
  await page.getByRole('button', { name: 'Blue lose 1 life' }).click();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
  await expect(undo).toBeDisabled();

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'New game…' }).click();
  // The whole dialog fits on the screen: nothing to scroll, and the action is in view.
  const newGame = page.getByRole('dialog', { name: 'New game' });
  await expect(page.getByRole('button', { name: 'Start game' })).toBeInViewport({ ratio: 1 });
  expect(await newGame.getByTestId('modal-body').evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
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
