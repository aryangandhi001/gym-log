import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : Promise.resolve();

const done = async (page: Page) => {
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  // Longer than the double-tap guard.
  await page.clock.runFor(700);
};
const typeWeight = async (page: Page, digits: string) => {
  await page.getByRole('button', { name: /^weight:/ }).tap();
  for (const k of digits) await page.getByRole('dialog').getByRole('button', { name: k, exact: true }).tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Set', exact: true }).tap();
};
const setCount = (page: Page, text: string) => expect(page.getByLabel(/sets done$/)).toHaveText(text);

test('full Monday workout offline, closed and reopened, then repeated next week', async ({ page: first, context }) => {
  let page = first;
  const errors: string[] = [];
  const watch = (p: Page) => p.on('pageerror', (e) => errors.push(String(e)));
  watch(page);
  // 00:30 on Monday in India, still Sunday in New York and UTC.
  await context.clock.install({ time: new Date('2026-12-28T00:30:00+05:30') });
  await page.goto('./');
  await expect(page.getByText('Monday, 28 Dec')).toBeVisible();
  await expect(page.getByText('Week 1 of 12')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await shot(page, '1-today');

  // From here on: airplane mode.
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Start workout' }).tap();
  await expect(page.getByRole('button', { name: 'weight: 67.5, tap to type' })).toBeVisible();
  await shot(page, '2-first-set');

  await page.getByRole('button', { name: 'More reps' }).tap();
  await done(page);
  await setCount(page, '1/21');
  await expect(page.getByRole('timer')).toHaveText(/^(3:00|2:5\d)$/);
  await shot(page, '3-resting');
  await page.getByRole('button', { name: '2 reps left' }).tap();
  await expect(page.getByText('2 left')).toBeVisible();

  // Time away from the app still counts.
  await page.clock.fastForward(60_000);
  await expect(page.getByRole('timer')).toHaveText(/^1:5\d$/);
  await page.getByRole('button', { name: '15 seconds more' }).tap();
  await expect(page.getByRole('timer')).toHaveText(/^2:1\d|2:0\d$/);
  await page.clock.fastForward(200_000);
  await expect(page.getByRole('timer')).toHaveText('Rest over');

  // Close the app completely with a half-changed set.
  await page.getByRole('button', { name: 'More weight' }).tap();
  await expect(page.getByRole('button', { name: 'weight: 70, tap to type' })).toBeVisible();
  await page.close();
  page = await context.newPage();
  watch(page);
  await page.goto('./');
  await setCount(page, '1/21');
  await expect(page.getByRole('button', { name: 'weight: 70, tap to type' })).toBeVisible();

  for (let i = 0; i < 3; i++) await done(page);
  const weights: [string, string][] = [
    ['Wide-grip row', '50'], ['Overhead press', '40'], ['Lat pulldown', '45'], ['Lateral raise', '7.5'], ['Cable curl', '20'], ['Triceps pushdown', '25'],
  ];
  const sets = [4, 3, 3, 3, 2, 2];
  for (const [i, [name, w]] of weights.entries()) {
    const dock = page.getByRole('region', { name: 'Current set' });
    await expect(dock.getByText(name, { exact: true })).toBeVisible();
    await typeWeight(page, w);
    if (name === 'Lateral raise') { await expect(dock.getByText('kg per hand')).toBeVisible(); await shot(page, '4-dumbbell'); }
    for (let n = 0; n < sets[i]!; n++) await done(page);
  }
  await setCount(page, '21/21');
  await expect(page.getByText('how many were left?')).toBeVisible();
  await shot(page, '5-cardio');
  await page.getByRole('button', { name: 'Save cardio' }).tap();
  await page.getByRole('button', { name: 'Finish workout' }).first().tap();
  await page.getByRole('button', { name: 'Finish and save' }).tap();
  await expect(page.getByText(/^Finished\..*21 sets\./)).toBeVisible();
  await shot(page, '6-summary');
  await page.reload();
  await expect(page.getByText(/^Finished\..*21 sets\./)).toBeVisible();

  // Next Monday: repeating last week's set is one tap.
  await page.close();
  page = await context.newPage();
  watch(page);
  await page.clock.setSystemTime(new Date('2027-01-04T07:00:00+05:30'));
  await page.goto('./');
  await expect(page.getByText('Week 2 of 12')).toBeVisible();
  await page.getByRole('button', { name: 'Start workout' }).tap();
  await expect(page.getByRole('button', { name: 'weight: 67.5, tap to type' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'reps: 5, tap to type' })).toBeVisible();
  await shot(page, '7-week2');
  await done(page);
  await setCount(page, '1/21');
  // Set 2 was 70 kg last week.
  await expect(page.getByRole('button', { name: 'weight: 70, tap to type' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('warm-up, skip, swap, note, pain, other day and touch sizes', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-30T18:00:00+05:30') });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Rest' })).toBeVisible();
  await page.getByRole('button', { name: 'Do another session' }).tap();
  await page.getByRole('button', { name: /Tuesday/ }).tap();
  await page.getByRole('button', { name: 'Start workout' }).tap();

  await page.getByRole('button', { name: 'Warm-up', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'weight: 40, tap to type' })).toBeVisible();
  await page.getByRole('button', { name: 'Pain', exact: true }).tap();
  await expect(page.getByText('see a professional')).toBeVisible();
  await page.getByRole('button', { name: 'Note', exact: true }).tap();
  await page.getByRole('textbox', { name: 'Note' }).fill('Left knee');
  await page.getByRole('button', { name: 'Close' }).tap();
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.getByText('Left knee')).toBeVisible();

  await page.getByRole('button', { name: 'Swap', exact: true }).tap();
  await shot(page, '8-swap');
  await page.getByRole('button', { name: 'Leg press' }).tap();
  await expect(page.getByText('Instead of Squat, today only')).toBeVisible();
  await page.getByRole('button', { name: 'Skip', exact: true }).tap();
  await expect(page.getByText('Skipped')).toBeVisible();

  const small = await page.locator('button:visible').evaluateAll((els) =>
    els.map((e) => ({ t: e.textContent, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })).filter((b) => b.h < 48 || b.w < 48));
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
