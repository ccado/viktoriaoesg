const { test, expect } = require('@playwright/test');
const Axe = require('@axe-core/playwright').default;
const { start, inhalt } = require('./helfer');
const IBAN = 'DE89 3704 0044 0532 0130 00'; // öffentliche Beispiel-IBAN

async function antrag(page, x = {}) {
  await page.goto('index.html#/mitglied-werden');
  await expect(page.locator('#antragForm')).toBeVisible();
  await page.selectOption('#aDept', 'Boxen');
  const w = { vorname: 'Test', nachname: 'Person', geburtsdatum: '1990-01-01', strasse: 'Weg 1', plzOrt: '44143 Dortmund', email: 't@test.invalid', telefon: '0', ktoInhaber: 'Test', iban: IBAN, ...x };
  for (const [k, v] of Object.entries(w)) await page.fill(`#antragForm [name=${k}]`, v);
  for (const k of ['sepa', 'satzung', 'privacy']) await page.check(`#antragForm [name=${k}]`);
}
async function kontakt(page) {
  await page.goto('index.html#/kontakt');
  await page.fill('#anfrageForm [name=name]', 'Test Person');
  await page.fill('#anfrageForm [name=email]', 't@test.invalid');
  await page.check('#anfrageForm [name=privacy]');
}

test('alle Seiten laden ohne Fehler, mit eigenem Titel und ohne unerwartete Dienste', async ({ page }) => {
  const s = await start(page);
  const titel = new Set();
  const seiten = ['', '#/verein', '#/abteilungen', '#/abteilung/boxen', '#/mannschaften', '#/mannschaft/erste', '#/news', '#/news/echt', '#/termine', '#/faq', '#/dokumente', '#/kontakt', '#/mitglied-werden', '#/impressum', '#/datenschutz', '#/gibtsnicht'];
  await page.goto('index.html');
  for (const h of seiten) {
    await page.evaluate((x) => { location.hash = x; }, h);
    await expect(page.locator('#app h1')).toBeVisible();
    await page.waitForTimeout(50);
    titel.add(await page.title());
  }
  expect(titel.size).toBeGreaterThanOrEqual(14);
  expect(s.fehler).toEqual([]);
  expect([...s.extern].filter((h) => !/supabase\.co$|^images\.unsplash\.com$|^maps\.google\.com$/.test(h))).toEqual([]);
});
test('Interaktive Karte ist ohne Klick da, der Browser darf sie anzeigen', async ({ page }) => {
  const s = await start(page, { inhalt: null });
  await page.goto('index.html#/kontakt');
  await page.locator('.contact__map').scrollIntoViewIfNeeded();
  await expect(page.locator('.contact__map iframe')).toHaveAttribute('src', /maps\.google\.com.*Hallesche/);
  await expect.poll(() => s.extern.has('maps.google.com')).toBe(true);
  expect(s.fehler).toEqual([]);
});
test('Inhalte kommen aus der Datenbank, eingeschleuster Code wird nur angezeigt', async ({ page }) => {
  const boese = '<img src=x onerror="window.boese=1">';
  const s = await start(page, { inhalt: inhalt({ news: [{ id: 'x', slug: 'x', title: boese, category: boese, date: boese, excerpt: boese, body: boese }], partners: [{ id: 'p', name: 'P', url: 'javascript:alert(1)' }], docs: [{ id: 'd', title: 'D', category: 'K', url: ' javascript:alert(1)' }, { id: 'e', title: 'E', category: 'K', url: '\u0001java\tscript:alert(1)' }] }) });
  await page.goto('index.html');
  await expect(page.locator('.news h3')).toHaveText(boese);
  await page.goto('index.html#/dokumente');
  await expect(page.locator('.doc')).toHaveCount(2);
  await expect(page.locator('a.doc')).toHaveCount(0);
  expect(await page.locator('a[href*="javascript"]').count()).toBe(0);
  expect(await page.evaluate(() => window.boese)).toBeUndefined();
  expect(s.fehler).toEqual([]);
});
test('vergangene Termine werden ausgeblendet', async ({ page }) => {
  await start(page, { inhalt: inhalt({ events: [{ id: '1', title: 'Alt', date: '2020-01-01' }, { id: '2', title: 'Neu', date: '2999-01-01' }] }) });
  await page.goto('index.html#/termine');
  await expect(page.locator('.ev')).toHaveCount(1);
  await expect(page.locator('.ev')).toContainText('Neu');
});
test('Kontakt: Doppelklick ergibt genau einen Eintrag', async ({ page }) => {
  const s = await start(page, { antwort: async ({ methode }) => { if (methode === 'POST') await new Promise((r) => setTimeout(r, 300)); } });
  await kontakt(page);
  await page.dblclick('#anfrageForm [type=submit]');
  await expect(page.locator('#formNote')).toContainText('Danke');
  expect(s.schreiben('submissions')).toHaveLength(1);
  expect(s.db.submissions[0]).toMatchObject({ name: 'Test Person', status: 'neu' });
});
for (const [name, opt] of Object.entries({
  'Datenbank meldet Fehler': { antwort: ({ methode }) => methode === 'POST' && { status: 500, body: { message: 'x' } } },
  'keine Verbindung': { antwort: ({ methode }) => methode === 'POST' && 'abbruch' }
})) test(`Antrag, ${name}: Fehler statt Danke, Eingaben bleiben, nichts im Browser gespeichert`, async ({ page }) => {
  await start(page, opt);
  await antrag(page);
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toContainText('nicht geklappt');
  await expect(page.locator('[name=iban]')).toHaveValue(IBAN);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('3704');
});
for (const x of ['IBAN de89-3704-0044-0532-0130-00', 'AT61 1904 3002 3457 3201'])
  test(`Antrag: Schreibweise ${x} geht durch`, async ({ page }) => {
    const s = await start(page);
    await antrag(page, { iban: x });
    await page.click('#antragForm [type=submit]');
    await expect(page.locator('#antragNote')).toContainText('Danke');
    expect(s.db.submissions[0].payload.IBAN).toMatch(/^(DE89370400440532013000|AT611904300234573201)$/);
  });
test('Antrag: vollständig, IBAN ohne Leerzeichen', async ({ page }) => {
  const s = await start(page);
  await antrag(page);
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toContainText('Danke');
  expect(s.db.submissions[0].payload.IBAN).toBe('DE89370400440532013000');
  await expect(page.locator('[name=iban]')).toHaveValue('');
});
test('Antrag: Tippfehler werden abgefangen', async ({ page }) => {
  const s = await start(page);
  await antrag(page, { iban: 'DE89 3704 0044 0532 0130 01' });
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toContainText('IBAN');
  await page.fill('[name=iban]', IBAN); await page.fill('#antragForm [name=email]', 'keine-adresse');
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toContainText('E-Mail');
  await page.fill('#antragForm [name=email]', 't@test.invalid'); await page.fill('[name=geburtsdatum]', '2999-01-01');
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toHaveClass(/err/);
  expect(s.schreiben('submissions')).toHaveLength(0);
});
test('Antrag: unter 18 nur mit Erziehungsberechtigten', async ({ page }) => {
  const s = await start(page);
  await antrag(page, { geburtsdatum: `${new Date().getFullYear() - 10}-01-01` });
  await expect(page.locator('#aMinor')).toBeVisible();
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toContainText('Erziehungsberechtigte');
  await page.fill('[name=ebName]', 'Eltern'); await page.fill('[name=ebTelefon]', '1');
  await page.click('#antragForm [type=submit]');
  await expect(page.locator('#antragNote')).toContainText('Danke');
  expect(s.db.submissions[0].payload['Erziehungsberechtigte(r)']).toBe('Eltern');
});
test('nachgeladene Inhalte löschen keine begonnenen Eingaben', async ({ page }) => {
  let weiter; const warte = new Promise((r) => { weiter = r; });
  await start(page, { antwort: async ({ pfad }) => { if (pfad.endsWith('site_content')) await warte; } });
  await page.goto('index.html#/kontakt');
  await page.fill('#anfrageForm [name=name]', 'Angefangen');
  weiter();
  await expect(page.locator('.footer-bottom')).toContainText('ÖSG');
  await expect(page.locator('.footer-col a[href^=mailto]')).toHaveText('verein@test.invalid');
  await expect(page.locator('#anfrageForm [name=name]')).toHaveValue('Angefangen');
});
test('gesperrter Browser-Speicher: Seite zeigt trotzdem aktuelle Inhalte', async ({ page }) => {
  const s = await start(page);
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('gesperrt'); }; });
  await page.goto('index.html#/news');
  await expect(page.locator('.news h3')).toHaveText('Echter Beitrag');
  expect(s.fehler).toEqual([]);
});
test('Handy: Menü bedienbar, keine Überbreite', async ({ page }) => {
  await start(page);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const h of ['#/', '#/kontakt', '#/mitglied-werden', '#/datenschutz']) {
    await page.goto('index.html' + h);
    await expect(page.locator('#app h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h).toBeLessThanOrEqual(0);
  }
  await page.click('#burger');
  await expect(page.locator('#closeMenu')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#burger')).toBeFocused();
});
for (const h of ['#/', '#/verein', '#/mannschaften', '#/kontakt', '#/mitglied-werden', '#/dokumente'])
  test(`Barrierefreiheit, automatische Prüfung: ${h}`, async ({ page }) => {
    await start(page, { inhalt: undefined });
    await page.goto('index.html' + h);
    await expect(page.locator('#app h1')).toBeVisible();
    const r = await new Axe({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ') + ' ' + ((n.any[0] || {}).message || '')).join(' | ')}`)).toEqual([]);
  });
test('Datenbank nicht erreichbar: mitgelieferte Inhalte bleiben sichtbar', async ({ page }) => {
  const s = await start(page, { antwort: ({ methode }) => methode === 'GET' && 'abbruch' });
  await page.goto('index.html');
  await expect(page.locator('#app h1')).toBeVisible();
  expect(s.fehler).toEqual([]);
});
test('Einladungslink auf der Website führt in den Admin-Bereich', async ({ page }) => {
  await start(page);
  await page.goto('index.html#access_token=x&refresh_token=r&token_type=bearer&type=invite');
  await expect(page).toHaveURL(/admin\.html/);
});
test('Computer: Startseite ist nicht breiter als der Bildschirm, Abschnitte beginnen auf einer Linie', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await start(page);
  await page.goto('index.html');
  await expect(page.locator('.section-title').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  expect(new Set(await page.locator('.hero h1, .section-title').evaluateAll((x) => x.filter((h) => h.getBoundingClientRect().left < 400).map((h) => Math.round(h.getBoundingClientRect().left)))).size).toBe(1);
});
test('Interner Hinweis zu Trainingszeiten steht nicht öffentlich', async ({ page }) => {
  const { inhalt } = require('./helfer.js');
  await start(page, { inhalt: inhalt({ depts: [{ id: 'd1', slug: 'tt', name: 'Tischtennis', order: 1, times: 'Trainingszeiten bitte im Admin-Bereich ergänzen' }] }) });
  await page.goto('index.html#/abteilungen');
  await expect(page.locator('#app')).toContainText('auf Anfrage');
  await expect(page.locator('#app')).not.toContainText('Admin-Bereich');
});
test('Sehr schmales Handy: Abteilung und Mannschaft ohne Überbreite', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page, { inhalt: null });
  for (const h of ['#/abteilung/fussball', '#/mannschaften', '#/verein', '#/kontakt']) {
    await page.goto('index.html' + h); await expect(page.locator('#app h1')).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll('#app .factbox, #app .wrap')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length), h).toBe(0);
  }
});
test('Mannschaften: Filter nach Altersklasse', async ({ page }) => {
  await start(page, { inhalt: null });
  await page.goto('index.html#/mannschaften');
  const sichtbar = page.locator('.team-card:visible');
  await expect(sichtbar).toHaveCount(20);
  await page.click('#teamFilter [data-k="C-Jugend"]');
  await expect(sichtbar).toHaveCount(2);
  await expect(page.locator('.team-gruppe:visible')).toHaveCount(1);
  await expect(page.locator('#teamFilter [aria-pressed=true]')).toHaveText('C-Jugend');
  await page.locator('.team-card:visible').first().click(); await expect(page.locator('h1')).toHaveText('C1-Junioren');
  await page.goBack(); await expect(sichtbar).toHaveCount(2);
  await page.goto('index.html#/news'); await page.click('header nav a[href="#/mannschaften"]'); await expect(sichtbar).toHaveCount(20);
  await page.click('#teamFilter [data-k="C-Jugend"]');
  await page.click('#teamFilter >> text=Alle');
  await expect(sichtbar).toHaveCount(20);
});
test('Seitenwechsel springt sofort nach oben', async ({ page }) => {
  await start(page, { inhalt: null });
  await page.goto('index.html#/mannschaften'); await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }));
  await page.evaluate(() => { location.hash = '#/news'; });
  await expect(page.locator('h1')).toHaveText('News');
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
test('Mannschaftskarte zeigt das hochgeladene Teamfoto', async ({ page }) => {
  const { inhalt } = require('./helfer.js');
  await start(page, { inhalt: inhalt({ teams: [{ id: 't1', slug: 'x', name: 'C1-Junioren', ageClass: 'C-Jugend', image: 'logo.png' }] }) });
  await page.goto('index.html#/mannschaften');
  await expect(page.locator('.team-card img')).toHaveAttribute('src', 'logo.png');
});
test('Mannschaftskarte und Mannschaftsseite nennen, was die Angaben bedeuten', async ({ page }) => {
  await start(page, { inhalt: null });
  await page.goto('index.html#/mannschaften');
  await expect(page.locator('.team-card').first()).toContainText(/Trainer.*Training.*Kader & Spielplan/s);
  await page.locator('.team-card').first().click();
  await expect(page.locator('#app')).toContainText('Unser Team');
  await expect(page.locator('#app')).toContainText('Nächste Spiele');
});
