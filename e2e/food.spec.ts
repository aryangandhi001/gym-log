import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : Promise.resolve();
const closed = (page: Page) => expect(page.locator('dialog')).toHaveCount(0);
const kcal = (page: Page) => page.getByTestId('kcal-total');
const typeAmount = async (page: Page, digits: string) => {
  await page.getByRole('button', { name: /^amount:/ }).tap();
  const pad = page.getByRole('dialog', { name: 'Amount' });
  for (const k of digits) await pad.getByRole('button', { name: k, exact: true }).tap();
  await pad.getByRole('button', { name: 'Set', exact: true }).tap();
};
const checkSizes = async (page: Page) => {
  const small = await page.locator('button:visible').evaluateAll((els) =>
    els.map((e) => ({ t: e.textContent, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })).filter((b) => b.h < 48 || b.w < 48));
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
};

test('my test day offline, then recents, edit, swipe, undo and midnight', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await context.clock.install({ time: new Date('2026-12-28T08:00:00+05:30') });
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Food', exact: true }).tap();
  await expect(page.getByText('Today, 28 Dec')).toBeVisible();
  await expect(kcal(page)).toContainText('2,150kcal left');
  await checkSizes(page);

  await page.getByRole('button', { name: 'Add to Breakfast' }).tap();
  await shot(page, 'food-1-add');
  await checkSizes(page);
  const add = async (search: string, food: RegExp, amount: string) => {
    await page.getByRole('searchbox').fill(search);
    await page.getByRole('button', { name: food }).first().tap();
    await typeAmount(page, amount);
    await page.getByRole('button', { name: 'Add to Breakfast' }).last().tap();
    await expect(page.locator('dialog')).toHaveCount(1);
  };
  await add('panner', /^Amul Malai Paneer, raw/, '200');
  await add('pintola', /^Pintola/, '75');
  await page.getByRole('searchbox').fill('taaza');
  await page.getByRole('button', { name: /^Amul Taaza/ }).first().tap();
  await page.getByRole('button', { name: 'ml', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'amount: 250, tap to type' })).toBeVisible();
  await typeAmount(page, '300');
  await shot(page, 'food-2-amount');
  await page.getByRole('button', { name: 'Add to Breakfast' }).last().tap();
  await add('tel', /^Oil/, '2');
  await shot(page, 'food-3-search');
  await page.getByRole('button', { name: 'Close' }).tap();
  await closed(page);
  await expect(kcal(page)).toContainText('946kcal left');
  await expect(kcal(page)).toContainText('1,204 of 2,150');
  await expect(page.getByTestId('protein-total')).toContainText('68 of 145 g');
  await shot(page, 'food-4-day');

  // Edit an amount.
  await page.getByRole('button', { name: /^Oil/ }).tap();
  await page.getByRole('button', { name: 'Less amount' }).tap();
  await page.getByRole('button', { name: 'Less amount' }).tap();
  await page.getByRole('button', { name: 'Save', exact: true }).tap();
  await expect(kcal(page)).toContainText('1,159 of 2,150');

  // Swipe to delete, then undo.
  const box = (await page.getByRole('button', { name: /^Oil/ }).boundingBox())!;
  await page.mouse.move(box.x + 250, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 20, { steps: 3 });
  await page.mouse.move(box.x + 60, box.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(kcal(page)).toContainText('1,114 of 2,150');
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(kcal(page)).toContainText('1,159 of 2,150');

  // An unknown value is reported, not counted as zero.
  await page.getByRole('button', { name: 'Add to Post-workout' }).tap();
  await page.getByRole('searchbox').fill('amul whey');
  await page.getByRole('button', { name: 'Add Amul Whey Protein, plain' }).tap();
  await page.getByRole('button', { name: 'Close' }).tap();
  await closed(page);
  await expect(kcal(page)).toContainText('Incomplete: 1 food has no kcal value');

  // Past midnight in India the diary moves to the new day, and yesterday is one tap back.
  await page.clock.setSystemTime(new Date('2026-12-29T00:00:30+05:30'));
  await page.clock.runFor(16_000);
  await expect(page.getByText('Today, 29 Dec')).toBeVisible();
  await expect(kcal(page)).toContainText('2,150kcal left');

  // Two taps repeat yesterday's food with yesterday's amount.
  await page.getByRole('button', { name: 'Add to Breakfast' }).tap();
  await expect(page.getByRole('heading', { name: 'Recent and frequent' })).toBeVisible();
  await page.getByRole('button', { name: 'Add Amul Malai Paneer, raw' }).tap();
  await expect(page.getByText('Added Amul Malai Paneer')).toBeVisible();
  await shot(page, 'food-5-recents');
  await page.getByRole('button', { name: 'Close' }).tap();
  await closed(page);
  await expect(kcal(page)).toContainText('646 of 2,150');
  await page.getByRole('button', { name: 'Previous day' }).tap();
  await expect(kcal(page)).toContainText('1,159 of 2,150');
  expect(errors).toEqual([]);
});

test('new food, quick add, edited food, targets and meals', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-28T13:00:00+05:30') });
  await page.goto('./#food');
  await page.getByRole('button', { name: 'Add to Lunch' }).tap();
  await page.getByRole('searchbox').fill('Zeera cookie');
  await expect(page.getByText('No food matches')).toBeVisible();
  await page.getByRole('button', { name: 'New food' }).tap();
  const editor = page.getByRole('dialog', { name: 'New food' });
  await editor.getByLabel('kcal').fill('480');
  await editor.getByLabel('Protein, g').fill('6,5');
  await editor.getByLabel('Add a unit').selectOption('piece');
  await editor.getByLabel('piece', { exact: true }).fill('10');
  await shot(page, 'food-6-editor');
  await editor.getByRole('button', { name: 'Save food' }).tap();
  await page.getByRole('button', { name: 'piece', exact: true }).tap();
  await page.getByRole('button', { name: 'Add to Lunch' }).last().tap();
  await expect(page.getByText('Added Zeera cookie')).toBeVisible();

  await page.getByRole('button', { name: 'Quick add' }).tap();
  await page.getByRole('dialog', { name: 'Quick add' }).getByLabel('kcal').fill('300');
  await page.getByRole('dialog', { name: 'Quick add' }).getByRole('button', { name: 'Add to Lunch' }).tap();
  await expect(page.getByText('Added Quick add')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).tap();
  await closed(page);
  await expect(kcal(page)).toContainText('780 of 2,150');

  // Correcting the food leaves the logged entry alone.
  await page.getByRole('button', { name: 'Add to Dinner' }).tap();
  await page.getByRole('searchbox').fill('zeera');
  await page.getByRole('dialog').getByRole('button', { name: /^Zeera cookie/ }).tap();
  await page.getByRole('button', { name: "Edit this food's values" }).tap();
  await page.getByRole('dialog', { name: 'Edit Zeera cookie' }).getByLabel('kcal').fill('100');
  await page.getByRole('button', { name: 'Save food' }).tap();
  await expect(page.getByText('My own values. 100 kcal per 100 g.')).toBeVisible();
  await page.getByRole('button', { name: 'Add to Dinner' }).last().tap();
  await page.getByRole('button', { name: 'Close' }).tap();
  await closed(page);
  await expect(kcal(page)).toContainText('880 of 2,150');

  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByLabel('kcal').fill('800');
  await page.getByRole('button', { name: 'Hide Snacks' }).tap();
  await page.getByRole('textbox', { name: 'Name of Dinner' }).fill('Supper');
  await shot(page, 'food-7-settings');
  await page.getByRole('button', { name: 'Close' }).tap();
  await closed(page);
  await expect(kcal(page)).toContainText('80kcal over');
  await expect(page.getByRole('heading', { name: 'Snacks' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Supper' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Supper' })).toBeVisible();
});
