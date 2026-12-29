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
  await expect(page.locator('#menue')).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#nav')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#nav')).toBeHidden();
  for (const b of await page.locator('td.actions button').all()) { const k = await b.boundingBox(); expect(k.x + k.width).toBeLessThanOrEqual(375); }
});
for (const breite of [768, 1024, 1280])
  test(`Knöpfe in Listen sind bei ${breite} px vollständig sichtbar`, async ({ page }) => {
    await page.setViewportSize({ width: breite, height: 800 });
    await start(page, { angemeldet: true, db: { submissions: [Object.assign(antrag(), { name: 'Maximiliane Langername-Doppelname', email: 'maximiliane.langername-doppelname@test.invalid' })] } });
    for (const v of ['anfragen', 'teams', 'zugaenge']) {
      await page.goto('admin.html#' + v); await page.reload(); await page.waitForSelector('td.actions button');
      expect(await page.locator('.content .card').evaluateAll((k) => k.map((x) => x.scrollWidth - x.clientWidth).filter((x) => x > 0))).toEqual([]);
    }
  });
test('Handy: Kader-Fenster bleibt im Bildschirm', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await start(page, { angemeldet: true });
  await page.goto('admin.html#teams'); await page.click('[data-kader]');
  expect(await page.locator('#modal').evaluate((m) => m.scrollWidth - m.clientWidth)).toBeLessThanOrEqual(0);
});
test('Dashboard zeigt, was ansteht', async ({ page }) => {
  await start(page, { angemeldet: true, db: { submissions: [antrag()], tasks: [{ id: 't1', dept: 'fussball', title: 'Trikots waschen', status: 'offen', due_date: '2099-05-01' }] } });
  await page.goto('admin.html');
  await expect(page.locator('h1')).toHaveText('Hallo Test');
  await expect(page.locator('.tiles')).toContainText('1Offene Aufgabe');
  await expect(page.locator('.liste')).toContainText('Trikots waschen');
});
test('Langes Fenster: Felder liegen bei Tastaturbedienung nicht unter der Fußleiste', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await start(page, { angemeldet: true });
  await page.goto('admin.html#teams'); await page.click('[data-edit]');
  for (const feld of await page.locator('.sheet__body input:not([type=file]), .sheet__body textarea').all()) {
    await feld.focus(); await page.waitForTimeout(30);
    const unten = await feld.evaluate((x) => x.getBoundingClientRect().bottom - document.querySelector('.sheet__foot').getBoundingClientRect().top);
    expect(unten).toBeLessThanOrEqual(1);
  }
});
test('Dashboard-Diagramme zeigen die richtigen Zahlen', async ({ page }) => {
  const d = new Date(); d.setDate(1);
  const eintrag = (id, x) => Object.assign(antrag(), { id, created_at: d.toISOString() }, x);
  await start(page, { angemeldet: true, db: { submissions: [eintrag('1'), eintrag('2', { type: 'Probetraining', status: 'erledigt' }), eintrag('3', { type: '<img src=x>', dept: '<b>x</b>' }), eintrag('4', { type: 'Probetraining', dept: 'constructor' })] } });
  await page.goto('admin.html');
  await expect(page.locator('.saeulen li')).toHaveCount(6);
  await expect(page.locator('.saeulen li').last()).toHaveAttribute('aria-label', /4 Anfragen, 2 Probetraining, 1 Mitgliedsantrag, 1 Sonstige/);
  await expect(page.locator('.balken')).toContainText('<b>x</b>');
  await expect(page.locator('.balken')).not.toContainText('native code');
  await expect(page.locator('.ring')).toContainText('25 %');
  await page.locator('.saeulen li').last().focus();
  await expect(page.locator('.tipp').last()).toBeVisible();
  expect(await page.locator('.diagramm').first().evaluate((k) => getComputedStyle(k).overflowY)).toBe('visible');
  const zahl = await page.locator('.plot b').last().boundingBox(), saeule = await page.locator('.saeule').last().boundingBox();
  expect(zahl.y + zahl.height).toBeLessThanOrEqual(saeule.y + 1);
  await expect(page.locator('#nav .sym')).toHaveCount(19);
});
