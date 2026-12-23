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

/** A finger that can be put down and lifted independently of the mouse. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const centre = async (loc: Locator) => {
    const b = (await loc.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  return {
    centre,
    /** Put fingers down at these points (those already down stay down). */
    down: async (...ats: { x: number; y: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: ats.map((at, i) => ({ ...at, id: i })),
      }),
    up: async () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    cancel: async () => cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }),
    /** Move fingers; each is named by the id it had in `down` (its position in that call). */
    move: async (...ats: { x: number; y: number; id: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ats }),
    /** Lift just these fingers, leaving the others down. */
    lift: async (...ats: { x: number; y: number; id: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: ats }),
  };
}

const lifeLabel = (page: Page, id: string) => lifeOf(page, id).getAttribute('aria-label');

test.describe('a held +/- button', () => {
  test('repeats while held, and looks pressed only while held', async ({ page }) => {
    const f = await finger(page);
    const minus = page.getByRole('button', { name: 'Blue lose 1 life' });
    await f.down(await f.centre(minus));
    await expect(minus).toHaveAttribute('data-pressed', '');
    await page.waitForTimeout(1200);
    await f.up();
    await expect(minus).not.toHaveAttribute('data-pressed');
    const after = await lifeLabel(page, 'p1');
    expect(after).not.toMatch(/^Blue: (40|39) life/); // it repeated, not just one tap
    await page.waitForTimeout(1200);
    expect(await lifeLabel(page, 'p1')).toBe(after); // and stopped on release
  });

  test('stays pressed while the finger drifts, as fingers do', async ({ page }) => {
    const f = await finger(page);
    const minus = page.getByRole('button', { name: 'Blue lose 1 life' });
    const start = await f.centre(minus);
    await f.down(start);
    // Drift well beyond a tap's wobble but still on the button, in small steps like a real finger.
    for (let i = 1; i <= 8; i++) {
      await f.move({ x: start.x, y: start.y + i * 5, id: 0 });
      await page.waitForTimeout(20);
    }
    await page.waitForTimeout(1000);
    await expect(minus).toHaveAttribute('data-pressed', ''); // not cancelled by the browser
    await f.up();
    await expect(minus).not.toHaveAttribute('data-pressed');
    expect(await lifeLabel(page, 'p1')).not.toMatch(/^Blue: (40|39) life/); // and it repeated
  });

  test('every press element keeps the browser from taking the touch over', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Blue lose 1 life' })).toHaveCSS('touch-action', 'none');
    await expect(page.getByRole('button', { name: 'Green gain 1 life' })).toHaveCSS('touch-action', 'none');
    await expect(lifeOf(page, 'p1')).toHaveCSS('touch-action', 'none');
    await lifeOf(page, 'p1').click();
    await expect(page.getByRole('button', { name: 'Increase ☣ Poison' })).toHaveCSS('touch-action', 'none');
    await expect(page.getByRole('button', { name: /Impact Tremors/ })).toHaveCSS('touch-action', 'none');
  });

  test('stops when its button is removed mid-press', async ({ page }) => {
    // Finger 1 holds −; a second pointer (the mouse) expands the player, which removes the button.
    const f = await finger(page);
    await f.down(await f.centre(page.getByRole('button', { name: 'Blue lose 1 life' })));
    await page.waitForTimeout(700);
    await lifeOf(page, 'p1').click();
    await expect(page.getByRole('button', { name: 'Close player controls' })).toBeVisible();
    await f.up();
    await page.getByRole('button', { name: 'Close player controls' }).click();
    const settled = await lifeLabel(page, 'p1');
    await page.waitForTimeout(1500);
    expect(await lifeLabel(page, 'p1')).toBe(settled);
  });

  test('stops when the page is hidden mid-press, with the finger still down', async ({ page }) => {
    const f = await finger(page);
    const minus = page.getByRole('button', { name: 'Blue lose 1 life' });
    await f.down(await f.centre(minus));
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(minus).not.toHaveAttribute('data-pressed');
    const settled = await lifeLabel(page, 'p1');
    await page.waitForTimeout(1500);
    expect(await lifeLabel(page, 'p1')).toBe(settled);
  });

  test('stops when the browser cancels the touch', async ({ page }) => {
    const f = await finger(page);
    const minus = page.getByRole('button', { name: 'Blue lose 1 life' });
    await f.down(await f.centre(minus));
    await page.waitForTimeout(700);
    await f.cancel();
    await expect(minus).not.toHaveAttribute('data-pressed');
    const settled = await lifeLabel(page, 'p1');
    await page.waitForTimeout(1500);
    expect(await lifeLabel(page, 'p1')).toBe(settled);
  });
});

test.describe('typing in a life total', () => {
  const holdOnLifeTotal = async (page: Page, id = 'p1') => {
    const box = (await lifeOf(page, id).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const dialog = page.getByRole('dialog', { name: 'Set life total' });
    await expect(dialog).toBeVisible({ timeout: 3000 });
    await page.mouse.up();
    return dialog;
  };
  const typeOnPad = async (dialog: Locator, digits: string) => {
    for (const d of digits) await dialog.getByRole('button', { name: d, exact: true }).click();
  };

  test('holding a life total opens a number pad to type a (big) total', async ({ page }) => {
    const dialog = await holdOnLifeTotal(page);
    // Holding is not a tap: the panel did not expand.
    await expect(page.getByRole('button', { name: 'Close player controls' })).toHaveCount(0);
    // It starts on the current total, which the first digit replaces.
    await expect(dialog.getByLabel('Life total')).toHaveText('40');
    await typeOnPad(dialog, '1234567');
    await expect(dialog.getByLabel('Life total')).toHaveText('1234567');
    await dialog.getByRole('button', { name: /^Set Blue to 1234567/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/1234567 life/);
    // A long total still fits inside the player's own section.
    const [area, digits] = await Promise.all([
      seat(page, 'p1').boundingBox(),
      lifeOf(page, 'p1').getByText('1234567').boundingBox(),
    ]);
    expect(digits!.x).toBeGreaterThanOrEqual(area!.x - 1);
    expect(digits!.y).toBeGreaterThanOrEqual(area!.y - 1);
    expect(digits!.x + digits!.width).toBeLessThanOrEqual(area!.x + area!.width + 1);
    expect(digits!.y + digits!.height).toBeLessThanOrEqual(area!.y + area!.height + 1);
  });

  test('can type a negative total, correct mistakes, and cannot set an empty one', async ({ page }) => {
    const dialog = await holdOnLifeTotal(page);
    const display = dialog.getByLabel('Life total');
    const set = dialog.getByRole('button', { name: /^Set Blue/ });
    await dialog.getByRole('button', { name: 'Backspace' }).click(); // clears the current total first
    await expect(display).toHaveText('—');
    await expect(set).toBeDisabled();
    await typeOnPad(dialog, '57');
    await dialog.getByRole('button', { name: 'Backspace' }).click();
    await typeOnPad(dialog, '0');
    await dialog.getByRole('button', { name: 'Change sign' }).click();
    await expect(display).toHaveText('-50');
    await set.click();
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/-50 life/);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
  });

  test('a physical keyboard works too', async ({ page }) => {
    const dialog = await holdOnLifeTotal(page);
    await page.keyboard.type('250');
    await expect(dialog.getByLabel('Life total')).toHaveText('250');
    await page.keyboard.press('Enter');
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/250 life/);
  });

  test('the pad faces the player, with the dialog', async ({ page }) => {
    // Blue sits on the left, so its dialog (and the pad inside it) is turned a quarter turn.
    const dialog = await holdOnLifeTotal(page, 'p1');
    const pad = dialog.getByRole('button', { name: '1', exact: true });
    const d = (await dialog.boundingBox())!;
    const k = (await pad.boundingBox())!;
    expect(d.width).toBeLessThan(d.height); // turned: taller than wide, on a portrait phone
    expect(k.x + k.width).toBeLessThanOrEqual(d.x + d.width + 1); // and the keys are inside it
  });

  test.describe('on a narrow phone', () => {
    test.use({ viewport: { width: 360, height: 700 } });

    test('the turned pad fits without scrolling, with its action in view', async ({ page }) => {
      const dialog = await holdOnLifeTotal(page, 'p1');
      await expect(dialog.getByRole('button', { name: /^Set Blue/ })).toBeInViewport({ ratio: 1 });
      expect(await dialog.getByTestId('modal-body').evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    });
  });
});

test.describe('multi-touch with the +/- buttons', () => {
  test('a +/- button touched together with another player counts as touching that player', async ({ page }) => {
    const f = await finger(page);
    const redTotal = await f.centre(lifeOf(page, 'p2'));
    const greenPlus = await f.centre(page.getByRole('button', { name: 'Green gain 1 life' }));
    await f.down(redTotal, greenPlus);
    await f.up();
    const dialog = page.getByRole('dialog', { name: 'Affect players' });
    await expect(dialog).toBeVisible();
    for (const [name, on] of [['Blue', 'false'], ['Red', 'true'], ['Green', 'true'], ['Purple', 'false']]) {
      await expect(dialog.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', on);
    }
    // The button did not do its own thing (+1 for Green).
    await dialog.getByRole('button', { name: /Apply 1 damage to 2 players/ }).click();
    await expect(lifeOf(page, 'p2')).toHaveAccessibleName(/39 life/);
    await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/39 life/);
  });

  test('a +/- button already held (even past its repeat delay) does nothing once another player is touched', async ({ page }) => {
    const f = await finger(page);
    const redTotal = await f.centre(lifeOf(page, 'p2'));
    const greenPlus = await f.centre(page.getByRole('button', { name: 'Green gain 1 life' }));
    await f.down(greenPlus);
    await page.waitForTimeout(250);
    await f.down(greenPlus, redTotal);
    await page.waitForTimeout(1200); // long enough for a hold to have started repeating
    await expect(page.getByRole('dialog')).toHaveCount(0); // not a hold on Red's total either
    await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/40 life/);
    await f.up();
    await expect(page.getByRole('dialog', { name: 'Affect players' })).toBeVisible();
    await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/40 life/);
  });

  test('a +/- finger can drift in a multi-touch without losing it, even when it is the last one down', async ({ page }) => {
    const f = await finger(page);
    const redTotal = await f.centre(lifeOf(page, 'p2'));
    const greenPlus = await f.centre(page.getByRole('button', { name: 'Green gain 1 life' }));
    await f.down(redTotal, greenPlus);
    await f.lift({ ...redTotal, id: 0 }); // the life-total finger lifts first
    for (let i = 1; i <= 8; i++) {
      await f.move({ x: greenPlus.x, y: greenPlus.y + i * 5, id: 1 }); // the button finger drifts
      await page.waitForTimeout(20);
    }
    await f.lift({ x: greenPlus.x, y: greenPlus.y + 40, id: 1 });
    const dialog = page.getByRole('dialog', { name: 'Affect players' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Red', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: 'Green', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/40 life/); // the button did nothing itself
  });

  test('fingers that are all on +/- buttons can move (like a pinch) without losing the multi-touch', async ({ page }) => {
    const f = await finger(page);
    const redPlus = await f.centre(page.getByRole('button', { name: 'Red gain 1 life' }));
    const greenMinus = await f.centre(page.getByRole('button', { name: 'Green lose 1 life' }));
    await f.down(redPlus, greenMinus);
    for (let i = 1; i <= 8; i++) {
      // Spread the two fingers apart, staying on their buttons.
      await f.move({ x: redPlus.x, y: redPlus.y - i * 4, id: 0 }, { x: greenMinus.x, y: greenMinus.y + i * 4, id: 1 });
      await page.waitForTimeout(20);
    }
    await f.lift({ x: redPlus.x, y: redPlus.y - 32, id: 0 }, { x: greenMinus.x, y: greenMinus.y + 32, id: 1 });
    const dialog = page.getByRole('dialog', { name: 'Affect players' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Red', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('button', { name: 'Green', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(lifeOf(page, 'p2')).toHaveAccessibleName(/40 life/);
    await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/40 life/);
  });

  test('a lone +/- button still taps and repeats as before', async ({ page }) => {
    await page.getByRole('button', { name: 'Green gain 1 life' }).click();
    await expect(lifeOf(page, 'p3')).toHaveAccessibleName(/41 life/);
  });
});

test('the expanded screen has life and counters, but not commander damage', async ({ page }) => {
  await lifeOf(page, 'p1').click();
  const panel = page.getByTestId('expanded-controls');
  await panel.getByRole('button', { name: 'Increase Life' }).click();
  await panel.getByRole('button', { name: 'Increase ☣ Poison' }).click();
  await expect(page.getByTestId('life-section').locator('output')).toHaveText('41');
  await expect(page.getByText('Commander damage taken')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close player controls' }).click();
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/41 life/);
  await expect(seat(page, 'p1').getByTitle('Poison')).toHaveText('☣1');
});

/** Touch these players' life totals at once with separate fingers, then lift. */
async function touchTogetherAndLift(page: Page, ids: string[]) {
  const f = await finger(page);
  const points = await Promise.all(ids.map((id) => f.centre(lifeOf(page, id))));
  await f.down(...points);
  await f.up();
}

test.describe('Impact Tremors', () => {
  test('a tap deals 1 damage to each other player, as one undo step', async ({ page }) => {
    await lifeOf(page, 'p1').click();
    await page.getByRole('button', { name: /Impact Tremors/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0); // a tap does not open anything
    await page.getByRole('button', { name: 'Close player controls' }).click();
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
    for (const id of ['p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/39 life/);
    await page.getByRole('button', { name: 'Undo' }).click();
    for (const id of ['p1', 'p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/40 life/);
  });

  test('several quick taps are one undo step', async ({ page }) => {
    await lifeOf(page, 'p1').click();
    const button = page.getByRole('button', { name: /Impact Tremors/ });
    await button.click();
    await button.click();
    await button.click();
    await page.getByRole('button', { name: 'Close player controls' }).click();
    for (const id of ['p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/37 life/);
    await page.getByRole('button', { name: 'Undo' }).click();
    for (const id of ['p1', 'p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/40 life/);
  });

  test('holding it opens the multi-player window with the other players chosen', async ({ page }) => {
    await lifeOf(page, 'p1').click();
    await page.waitForTimeout(500); // let the expand animation finish before aiming at the button
    const button = page.getByRole('button', { name: /Impact Tremors/ });
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const dialog = page.getByRole('dialog', { name: 'Affect players' });
    await expect(dialog).toBeVisible({ timeout: 3000 });
    await page.mouse.up();
    for (const [name, on] of [['Blue', 'false'], ['Red', 'true'], ['Green', 'true'], ['Purple', 'true']]) {
      await expect(dialog.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', on);
    }
    await expect(dialog.getByRole('button', { name: /^✸ Damage$/ })).toHaveAttribute('aria-pressed', 'true');
    // Holding is not also a tap: nothing has happened yet.
    await dialog.getByRole('button', { name: 'Increase amount' }).click();
    await dialog.getByRole('button', { name: /Apply 2 damage to 3 players/ }).click();
    await page.getByRole('button', { name: 'Close player controls' }).click();
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
    for (const id of ['p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/38 life/);
  });
});

test.describe('the damage mode of the multi-player window', () => {
  test('is the default, and damage is a plain amount that cannot go below 0', async ({ page }) => {
    await touchTogetherAndLift(page, ['p2', 'p3', 'p4']);
    const dialog = page.getByRole('dialog', { name: 'Affect players' });
    await expect(dialog.getByRole('button', { name: /^✸ Damage$/ })).toHaveAttribute('aria-pressed', 'true');
    const apply = dialog.getByRole('button', { name: /^Apply/ });
    await expect(apply).toHaveText('Apply 1 damage to 3 players');
    await dialog.getByRole('button', { name: 'Decrease amount' }).click();
    await expect(apply).toHaveText('Apply 0 damage to 3 players');
    await expect(apply).toBeDisabled();
    await dialog.getByRole('button', { name: 'Decrease amount' }).click(); // cannot go negative
    await expect(apply).toHaveText('Apply 0 damage to 3 players');
    for (let i = 0; i < 3; i++) await dialog.getByRole('button', { name: 'Increase amount' }).click();
    await expect(apply).toHaveText('Apply 3 damage to 3 players');
    await apply.click();
    for (const id of ['p2', 'p3', 'p4']) await expect(lifeOf(page, id)).toHaveAccessibleName(/37 life/);
    await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveAttribute('title', /Red, Green, Purple: −3 life/);
  });

  test('life mode is still signed, and switching modes resets the amount', async ({ page }) => {
    await touchTogetherAndLift(page, ['p2', 'p3']);
    const dialog = page.getByRole('dialog', { name: 'Affect players' });
    await dialog.getByRole('button', { name: 'Increase amount' }).click(); // damage 2
    await dialog.getByRole('button', { name: /^♥ Life$/ }).click();
    await expect(dialog.getByRole('button', { name: /^Apply −1 life to 2 players/ })).toBeVisible();
    for (let i = 0; i < 3; i++) await dialog.getByRole('button', { name: 'Increase amount' }).click(); // −1 → +2
    await dialog.getByRole('button', { name: /^Apply \+2 life to 2 players/ }).click();
    await expect(lifeOf(page, 'p2')).toHaveAccessibleName(/42 life/);
  });
});

test('the expanded screen fills its space without needing to scroll', async ({ page }) => {
  await lifeOf(page, 'p1').click();
  const controls = page.getByTestId('expanded-controls');
  await expect(controls).toBeVisible();
  await page.waitForTimeout(500); // let the expand animation finish
  const [c, life, counters] = await Promise.all([
    controls.boundingBox(),
    page.getByTestId('life-section').boundingBox(),
    page.getByTestId('counters-section').boundingBox(),
  ]);
  // The sections tile nearly all of the panel (the rest is the close button row).
  const area = (b: { width: number; height: number }) => b.width * b.height;
  expect((area(life!) + area(counters!)) / area(c!)).toBeGreaterThan(0.75);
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

test('drags from a +/- button to another player for commander damage', async ({ page }) => {
  await dragBetween(page, page.getByRole('button', { name: 'Blue lose 1 life' }), lifeOf(page, 'p3'));
  await expect(page.getByRole('dialog', { name: 'Commander damage' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Commander damage' }).getByRole('button', { name: 'Done' }).click();
  // The drag was not a tap on the button.
  await expect(lifeOf(page, 'p1')).toHaveAccessibleName(/40 life/);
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
  await dialog.getByRole('button', { name: /Apply 1 damage to 3 players/ }).click();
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
  await dialog.getByRole('button', { name: /Apply 1 damage to 2 players/ }).click();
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
  // Undo lives next to the menu button, not in the menu.
  await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /Undo/ })).toHaveCount(0);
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

test('a random pick highlights one player at once, without saying what it is for', async ({ page }) => {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Pick random player' }).click();
  // No animation to wait for: exactly one player is highlighted straight away, with no label.
  await expect(page.locator('[data-picked]')).toHaveCount(1, { timeout: 500 });
  await expect(page.getByText('Goes first')).toHaveCount(0);
  // And the highlight goes away by itself.
  await expect(page.locator('[data-picked]')).toHaveCount(0, { timeout: 6000 });
});

test.describe('memes', () => {
  // A stand-in for the YouTube IFrame Player API, so the test needs no network.
  // Its clock moves 1 s of video for every 100 ms of real time while playing.
  const fakeYouTube = `
    window.__yt = { calls: [] };
    window.YT = { Player: class {
      constructor(el, opts) {
        this.opts = opts; this.t = 0; this.state = -1;
        const frame = document.createElement('iframe'); frame.title = 'fake player';
        el.replaceWith(frame); this.frame = frame;
        window.__yt.player = this;
        setTimeout(() => opts.events.onReady({ target: this }), 50);
      }
      set(state) { this.state = state; this.opts.events.onStateChange({ data: state, target: this }); }
      playVideo() { window.__yt.calls.push('play'); this.at = Date.now(); this.set(1); }
      pauseVideo() { window.__yt.calls.push('pause'); this.t = this.getCurrentTime(); this.set(2); }
      seekTo(s) { window.__yt.calls.push('seek ' + s); this.t = s; this.at = Date.now(); }
      getCurrentTime() { return this.state === 1 ? this.t + (Date.now() - this.at) / 100 : this.t; }
      destroy() { window.__yt.calls.push('destroy'); this.frame.remove(); }
    } };
    window.onYouTubeIframeAPIReady();
  `;

  test.beforeEach(async ({ page }) => {
    await page.route('https://www.youtube.com/iframe_api', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: fakeYouTube }),
    );
  });

  test('plays a clip from the list, pauses it, and stops at the clip end', async ({ page }) => {
    await page.getByRole('button', { name: 'Memes' }).click();
    const dialog = page.getByRole('dialog', { name: 'Memes' });
    await dialog.getByRole('button', { name: /Wake Me Up Before You Combo/ }).click();

    const pause = dialog.getByRole('button', { name: 'Pause' });
    await expect(pause).toBeVisible();
    const vars = await page.evaluate(() => (window as any).__yt.player.opts);
    expect(vars.videoId).toBe('5nwtHai3fMc');

    await pause.click();
    await expect(dialog.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Play', exact: true }).click();

    // The fake runs at 10x, so the ~20 s clip ends in about 2 s.
    const again = dialog.getByRole('button', { name: 'Play again' });
    await expect(again).toBeVisible({ timeout: 5000 });
    await again.click();
    await expect(pause).toBeVisible();
    const seeks = (await page.evaluate(() => (window as any).__yt.calls as string[])).filter((c) => c.startsWith('seek'));
    expect(seeks).toEqual(['seek 36.6', 'seek 36.6']); // once on load, once on replay

    // The bar seeks: setting it 10 s in jumps there, relative to the clip's own start.
    const start = 36.6;
    await dialog.getByRole('slider', { name: 'Position in the clip' }).fill('10');
    const jumped = await page.evaluate(() => (window as any).__yt.calls.filter((c: string) => c.startsWith('seek')).at(-1));
    expect(Number(jumped.slice(5))).toBeCloseTo(start + 10, 2);

    // Another clip replaces the first, and it starts where its own cut starts.
    await dialog.getByRole('button', { name: /Genie in a Bottle/ }).click();
    await expect(pause).toBeVisible();
    expect(await page.evaluate(() => (window as any).__yt.player.opts.videoId)).toBe('FCvxbuOiO_c');
    expect(await page.evaluate(() => (window as any).__yt.calls.filter((c: string) => c.startsWith('seek')).at(-1))).toBe('seek 40');

    await dialog.getByRole('button', { name: 'Close' }).click();
    expect(await page.evaluate(() => (window as any).__yt.calls.at(-1))).toBe('destroy');
  });
});
