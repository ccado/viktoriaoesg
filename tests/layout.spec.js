/* Darstellung des Admin-Bereichs am Handy */
const { test, expect } = require('@playwright/test');
const { start } = require('./helfer.js');
const antrag = () => ({ id: 's1', created_at: '2026-12-01T10:00:00Z', type: 'Mitgliedsantrag', dept: 'Boxen', name: 'Neu Person', email: 'neu@test.invalid', status: 'neu', payload: {} });

test('Handy: Menü klappt auf und zu, Knöpfe in Listen sind ohne seitliches Schieben erreichbar', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await page.goto('admin.html');
  await expect(page.locator('#nav')).toBeHidden();
  await page.click('#menue'); await page.click('#nav [data-v=anfragen]');
  await expect(page.locator('#nav')).toBeHidden();
  for (const b of await page.locator('td.actions button').all()) { const k = await b.boundingBox(); expect(k.x + k.width).toBeLessThanOrEqual(375); }
});
