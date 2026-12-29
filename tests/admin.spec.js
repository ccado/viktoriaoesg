const { test, expect } = require('@playwright/test');
const { start, inhalt, profil, ICH } = require('./helfer');
const antrag = (x) => ({ id: 's1', created_at: '2026-12-01T10:00:00Z', type: 'Mitgliedsantrag', dept: 'Boxen', name: 'Neu Person', email: 'neu@test.invalid', status: 'neu', payload: { Vorname: 'Neu', Nachname: 'Person', Geburtsdatum: '2000-01-01', IBAN: 'DE89370400440532013000' }, ...x });
const offen = async (page, hash = '') => { await page.goto('admin.html' + hash); await expect(page.locator('.topbar')).toBeVisible(); };

test('ohne Anmeldung nur das Login, keine Registrierung, kein Zugangscode', async ({ page }) => {
  const s = await start(page);
  await page.goto('admin.html');
  await expect(page.locator('#mail')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Registrieren');
  await expect(page.locator('#pin')).toHaveCount(0);
  expect(s.anfragen.filter((a) => a.pfad.includes('/rest/'))).toEqual([]);
});
test('ohne Bibliothek: Hinweis statt Admin-Bereich', async ({ page }) => {
  await start(page, { ohneBibliothek: true });
  await page.goto('admin.html');
  await expect(page.locator('#fReload')).toBeVisible();
});
test('nicht freigeschaltet: keine Daten werden geladen', async ({ page }) => {
  const s = await start(page, { angemeldet: true, profil: { approved: false } });
  await page.goto('admin.html');
  await expect(page.locator('body')).toContainText('Warten auf Freischaltung');
  expect(s.anfragen.filter((a) => /submissions|members/.test(a.pfad))).toEqual([]);
});
for (const [name, opt] of Object.entries({
  'Ladefehler': { antwort: ({ pfad }) => pfad.endsWith('site_content') && { status: 500, body: { message: 'x' } } },
  'leere Antwort': { db: { site_content: [] } }
})) test(`Inhalte, ${name}: Hinweis und kein Schreibzugriff`, async ({ page }) => {
  const s = await start(page, { angemeldet: true, ...opt });
  await page.goto('admin.html');
  await expect(page.locator('#fReload')).toBeVisible();
  expect(s.schreiben('site_content')).toEqual([]);
});
test('Öffnen speichert nichts, Bearbeiten speichert einmal und erhält andere Felder', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#teams');
  expect(s.schreiben('site_content')).toEqual([]);
  await page.click('[data-edit]');
  await page.fill('[name=coaches]', 'Neue Trainerin');
  await page.click('#mSave');
  await expect(page.locator('#toast')).toHaveText('Gespeichert');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.schreiben('site_content')).toHaveLength(1);
  const t = s.db.site_content[0].data.teams[0];
  expect(t.coaches).toBe('Neue Trainerin');
  expect(t.roster).toEqual([{ nr: '1', name: 'Tor Wart' }]);
  expect(JSON.stringify(s.db.site_content[0].data)).not.toContain('adminPin');
  expect(s.fehler).toEqual([]);
});
test('Zwei Personen gleichzeitig: fremde Änderung bleibt, Eingabe bleibt, zweiter Versuch klappt', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#news');
  await page.click('[data-edit]');
  await page.fill('[name=title]', 'Mein Titel');
  s.db.site_content[0].updated_at = '2026-06-01T00:00:00+00:00';
  s.db.site_content[0].data.faq = [{ id: 'f', q: 'Fremd', a: 'x' }];
  await page.click('#mSave');
  await expect(page.locator('#toast')).toContainText('Jemand anderes');
  expect(s.db.site_content[0].data.news[0].title).toBe('Echter Beitrag');
  await expect(page.locator('[name=title]')).toHaveValue('Mein Titel');
  await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.db.site_content[0].data.news[0].title).toBe('Mein Titel');
  expect(s.db.site_content[0].data.faq[0].q).toBe('Fremd');
});
test('Speichern scheitert: keine Erfolgsmeldung, Fenster bleibt offen', async ({ page }) => {
  await start(page, { angemeldet: true, antwort: ({ methode }) => methode === 'PATCH' && 'abbruch' });
  await offen(page, '#news');
  await page.click('[data-edit]'); await page.fill('[name=title]', 'X'); await page.click('#mSave');
  await expect(page.locator('#toast')).toContainText('Nicht gespeichert');
  await expect(page.locator('[name=title]')).toHaveValue('X');
  await expect(page.locator('.t-title').first()).toHaveText('Echter Beitrag');
});
test('Doppelklick auf Speichern legt einen Eintrag nur einmal an', async ({ page }) => {
  const s = await start(page, { angemeldet: true, antwort: async ({ methode }) => { if (methode === 'PATCH') await new Promise((r) => setTimeout(r, 200)); } });
  await offen(page, '#news');
  await page.click('#addBtn'); await page.fill('[name=title]', 'Echt'); await page.dblclick('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.db.site_content[0].data.news).toHaveLength(2);
  expect(s.db.site_content[0].data.news[1].slug).toBe('echt-2');
});
test('eingeschleuster Code in Anfragen und Inhalten wird nur angezeigt', async ({ page }) => {
  const x = '"><img src=x onerror="window.boese=1">';
  const s = await start(page, { angemeldet: true, inhalt: inhalt({ news: [{ id: x, slug: x, title: x, category: x, date: x }] }), db: { submissions: [antrag({ name: x, type: x, dept: x, status: x, created_at: x, payload: { [x]: x } })] } });
  await offen(page, '#anfragen');
  await page.click('[data-tab=archiv]'); await page.click('[data-sub]'); await page.waitForTimeout(100); await page.click('#mClose');
  await page.evaluate(() => { location.hash = 'news'; }); await page.click('[data-edit]'); await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.boese)).toBeUndefined();
  expect(s.fehler).toEqual([]);
});
test('Antrag als Mitglied übernehmen, nur einmal möglich', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await page.click('[data-sub]'); await page.click('#mTake');
  await expect(page.locator('#toast')).toHaveText('Als Mitglied angelegt');
  expect(s.db.members).toHaveLength(1);
  expect(s.db.members[0]).toMatchObject({ dept: 'boxen', first_name: 'Neu', birthdate: '2000-01-01' });
  expect(s.db.submissions[0]).toMatchObject({ status: 'angenommen', member_id: 'neu-1' });
  await expect(page.locator('#aText')).toHaveValue(/herzlich willkommen/);
  await page.click('#mCancel'); await page.click('[data-tab=archiv]'); await page.click('[data-sub]');
  await expect(page.locator('#mTake')).toHaveCount(0);
});
test('Nur-Lesen-Zugang hat keine Knöpfe zum Ändern', async ({ page }) => {
  await start(page, { angemeldet: true, profil: { role: 'lesen' }, db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await expect(page.locator('#clearDone, [data-st], #importBtn')).toHaveCount(0);
  await page.click('[data-sub]');
  await expect(page.locator('#modal [data-st], #mTake')).toHaveCount(0);
});
test('Bearbeitete löschen fragt nach und lässt neue Anfragen stehen', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag(), antrag({ id: 's2', status: 'abgelehnt' }), antrag({ id: 's3', status: 'angenommen' }), antrag({ id: 's4', status: 'angenommen', member_id: 'm' })] } });
  await offen(page, '#anfragen');
  await expect(page.locator('#clearDone')).toHaveCount(0);
  await page.click('[data-tab=archiv]');
  page.once('dialog', (d) => d.dismiss()); await page.click('#clearDone');
  expect(s.db.submissions).toHaveLength(4);
  page.once('dialog', (d) => { expect(d.message()).toContain('2 Anfragen aus dem Archiv'); expect(d.message()).toContain('1 angenommene'); d.accept(); }); await page.click('#clearDone');
  await expect.poll(() => s.db.submissions.map((x) => x.id)).toEqual(['s1', 's3']);
});
test('Import: kaputte Datei ändert nichts, gültige landet in der Datenbank, Anfragen bleiben unberührt', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page);
  const lade = (o) => page.setInputFiles('#fileIn', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)) });
  for (const x of ['kein json', { content: { news: [] } }, { content: null }]) { await lade(x); await expect(page.locator('#toast')).toContainText('nichts geändert'); }
  expect(s.schreiben('site_content')).toEqual([]);
  page.once('dialog', (d) => d.accept());
  await lade({ content: inhalt({ news: [] }), submissions: [antrag()] });
  await expect(page.locator('#toast')).toContainText('importiert');
  expect(s.db.site_content[0].data.news).toEqual([]);
  expect(s.schreiben('submissions')).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('DE89');
});
test('eigener Zugang lässt sich nicht versehentlich sperren, Admin-Rechte nur nach Rückfrage', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { profiles: [profil(), profil({ id: 'zwei', email: 'zwei@test.invalid', role: 'redaktion' })] } });
  await offen(page, '#zugaenge');
  await expect(page.locator(`[data-appr="${ICH.id}"], [data-delp="${ICH.id}"]`)).toHaveCount(0);
  await page.click(`[data-editp="${ICH.id}"]`); await page.fill('[name=funktion]', 'Kasse'); await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.schreiben('profiles')[0].daten).toMatchObject({ funktion: 'Kasse' });
  expect(Object.keys(s.schreiben('profiles')[0].daten)).not.toEqual(expect.arrayContaining(['role']));
  s.anfragen.length = 0;
  page.once('dialog', (d) => d.dismiss()); await page.click('[data-role="zwei"]');
  expect(s.schreiben('profiles')).toEqual([]);
  page.once('dialog', (d) => d.accept()); await page.click('[data-role="zwei"]');
  await expect.poll(() => s.schreiben('profiles').length).toBe(1);
});
test('Passwort vergessen: Link öffnet die Seite für ein neues Passwort', async ({ page }) => {
  const s = await start(page, { angemeldet: 'link' });
  const t = s.token;
  await page.goto(`admin.html#access_token=${t.access_token}&refresh_token=r&expires_in=3600&expires_at=${t.expires_at}&token_type=bearer&type=recovery`);
  await expect(page.locator('#pw1')).toBeVisible();
  await page.fill('#pw1', 'kurz'); await page.fill('#pw2', 'kurz'); await page.click('[type=submit]');
  await expect(page.locator('#pwErr')).toContainText('mindestens');
  await page.fill('#pw1', 'nur-ein-test-123'); await page.fill('#pw2', 'anders-test-123'); await page.click('[type=submit]');
  await expect(page.locator('#pwErr')).toContainText('verschieden');
  await page.fill('#pw2', 'nur-ein-test-123'); await page.click('[type=submit]');
  await expect(page.locator('.topbar')).toBeVisible();
  expect(s.anfragen.filter((a) => a.methode === 'PUT' && a.pfad === '/auth/v1/user')).toHaveLength(1);
  expect(page.url()).not.toContain('access_token');
});
test('abgelaufener Link wird erklärt', async ({ page }) => {
  await start(page);
  await page.goto('admin.html#error=access_denied&error_code=otp_expired&error_description=x');
  await expect(page.locator('#lerr')).toContainText('abgelaufen');
});
test('alle Bereiche öffnen ohne Fehler', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await offen(page);
  for (const v of await page.locator('#nav button').evaluateAll((b) => b.map((x) => x.dataset.v))) {
    await page.click(`#nav [data-v=${v}]`);
    await expect(page.locator('#content h1').first()).toBeVisible();
  }
  expect(s.fehler).toEqual([]);
});
test('Aufbau: Datei-Upload nur für erlaubte Typen', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#news'); await page.click('[data-edit]');
  await page.setInputFiles('[data-up=image]', { name: 'x.html', mimeType: 'text/html', buffer: Buffer.from('x') });
  await expect(page.locator('.uprow small')).toContainText('Nur JPG');
  expect(s.anfragen.filter((a) => a.pfad.includes('/storage/'))).toEqual([]);
});
test('Einstellungen bei gleichzeitiger Änderung: Eingabe bleibt, fremde Änderung auch', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#settings');
  await page.fill('[name=phone]', '0231 1');
  s.db.site_content[0].updated_at = '2026-06-01T00:00:00+00:00'; s.db.site_content[0].data.settings.city = 'Fremd';
  await page.click('#setForm [type=submit]');
  await expect(page.locator('#toast')).toContainText('Jemand anderes');
  await expect(page.locator('[name=phone]')).toHaveValue('0231 1');
  await page.click('#setForm [type=submit]');
  await expect(page.locator('#toast')).toHaveText('Einstellungen gespeichert');
  expect(s.db.site_content[0].data.settings).toMatchObject({ phone: '0231 1', city: 'Fremd' });
});
test('Kader: fremde Änderung an derselben Mannschaft wird nicht überschrieben', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#teams'); await page.click('[data-kader]');
  s.db.site_content[0].updated_at = '2026-06-01T00:00:00+00:00'; s.db.site_content[0].data.teams[0].roster.push({ nr: '9', name: 'Fremd' });
  await page.click('#mSave');
  await expect(page.locator('#toast')).toContainText('neu öffnen');
  await expect(page.locator('#mSave')).toBeDisabled();
  expect(s.db.site_content[0].data.teams[0].roster).toHaveLength(2);
});
test('voller Browser-Speicher: nacheinander gespeicherte Änderungen bleiben alle erhalten', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#faq');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('voll'); }; });
  for (const q of ['Eins', 'Zwei']) {
    await page.click('#addBtn'); await page.fill('[name=q]', q); await page.click('#mSave');
    await expect(page.locator('#modal')).toBeHidden();
  }
  expect(s.db.site_content[0].data.faq.map((x) => x.q)).toEqual(['Eins', 'Zwei']);
});
test('vorhandene Adresse einer Mannschaft bleibt beim Bearbeiten unverändert', async ({ page }) => {
  const s = await start(page, { angemeldet: true, inhalt: inhalt({ teams: [{ id: 't', slug: 'F_Junioren', name: 'F', dept: 'Fußball', group: 'Junioren' }] }) });
  await offen(page, '#teams'); await page.click('[data-edit]'); await page.fill('[name=name]', 'F neu'); await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.db.site_content[0].data.teams[0]).toMatchObject({ slug: 'F_Junioren', name: 'F neu' });
});
test('Passwort-Link auf der Startseite führt in den Admin-Bereich', async ({ page }) => {
  const s = await start(page, { angemeldet: 'link' });
  await page.goto(`index.html#access_token=${s.token.access_token}&refresh_token=r&expires_in=3600&expires_at=${s.token.expires_at}&token_type=bearer&type=recovery`);
  await expect(page.locator('#pw1')).toBeVisible();
});
test('Handy: Admin ohne Überbreite', async ({ page }) => {
  await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await page.setViewportSize({ width: 375, height: 700 });
  await offen(page, '#aufgaben');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(() => { location.hash = 'anfragen'; }); await page.click('[data-sub]');
  const b = await page.locator('#mTake').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(375);
});
test('Kader: fremde Änderung an anderer Stelle sperrt das Fenster nicht', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#teams'); await page.click('[data-kader]');
  const z = s.db.site_content[0];
  z.updated_at = '2026-06-01T00:00:00+00:00'; z.data.teams[0].roster = [{ name: 'Tor Wart', nr: '1' }]; // andere Feldreihenfolge
  await page.click('#mSave');
  await expect(page.locator('#toast')).toContainText('noch einmal speichern');
  await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
});
test('hochgeladene Dateien bekommen eine nicht erratbare Adresse', async ({ page }) => {
  const s = await start(page, { angemeldet: true, antwort: ({ pfad }) => pfad.includes('/storage/') && { status: 200, body: { Key: 'x', Id: 'x' } } });
  await offen(page, '#news'); await page.click('[data-edit]');
  await page.setInputFiles('[data-up=image]', { name: 'Bild 1.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(page.locator('.uprow small')).toHaveText('Hochgeladen');
  expect(s.anfragen.find((a) => a.pfad.includes('/storage/')).pfad).toMatch(/\/[0-9a-f]{8}-[0-9a-f-]{27}-bild-1\.png$/);
});
test('Passwort vergessen: Doppelklick schickt eine Mail, zu häufiges Anfordern wird erklärt', async ({ page }) => {
  let zuOft = false;
  const s = await start(page, { antwort: async ({ pfad, methode }) => {
    if (!pfad.endsWith('/recover') || methode !== 'POST') return;
    await new Promise((r) => setTimeout(r, 200));
    if (zuOft) return { status: 429, body: { code: 429, error_code: 'over_email_send_rate_limit', msg: 'x' } };
  } });
  const mails = () => s.anfragen.filter((a) => a.pfad.endsWith('/recover')).length;
  await page.goto('admin.html'); await page.fill('#mail', 'a@test.invalid');
  await page.dblclick('#forgot');
  await expect(page.locator('#lerr')).toContainText('unterwegs');
  await expect(page.locator('#forgot')).toBeDisabled();
  expect(mails()).toBe(1);
  zuOft = true;
  await page.reload(); await page.fill('#mail', 'a@test.invalid'); await page.click('#forgot');
  await expect(page.locator('#lerr')).toContainText('Gerade schon');
});
test('Anfragen: passende Knöpfe, Erledigte unten, wieder öffnen möglich', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag({ id: 'p', type: 'Probetraining', payload: null, name: 'Pia Probe' }), antrag()] } });
  await offen(page, '#anfragen');
  const zeile = (n) => page.locator('#content tr', { hasText: n });
  await expect(zeile('Pia Probe').locator('[data-st]')).toHaveText(['Erledigt']);
  await expect(zeile('Neu Person').locator('[data-st]')).toHaveText(['Annehmen', 'Ablehnen']);
  await zeile('Pia Probe').locator('[data-st=erledigt]').dblclick();
  await expect(page.locator('#aText')).toHaveValue(/Hallo Pia Probe,[\s\S]*Probetraining \(Boxen\)[\s\S]*Termin: \[eintragen\]/);
  await expect(page.locator('#modal')).toContainText('nur dann eine Nachricht, wenn du diese Mail abschickst');
  expect(s.schreiben('submissions')).toHaveLength(1);
  await page.click('#mCancel');
  await expect(zeile('Pia Probe')).toHaveCount(0);
  await page.click('[data-tab=archiv]');
  await expect(zeile('Pia Probe').locator('[data-st]')).toHaveText(['Wieder öffnen']);
  await zeile('Pia Probe').locator('[data-st]').click();
  await expect(zeile('Pia Probe')).toHaveCount(0);
  await page.click('[data-tab=neu]');
  await expect(zeile('Pia Probe').locator('.pill')).toHaveText('neu');
  await expect(page.locator('#modal')).toBeHidden();
});
test('Antwort: Platzhalter müssen ergänzt sein, Text landet vollständig im Mailprogramm', async ({ page }) => {
  await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await page.click('[data-st=abgelehnt]');
  await page.click('#aOpen');
  await expect(page.locator('#toast')).toContainText('eckigen Klammern');
  await page.fill('#aText', 'ä'.repeat(1000)); await page.click('#aOpen');
  await expect(page.locator('#toast')).toContainText('zu lang');
  await page.fill('#aText', 'Hallo & tschüss\nZeile 2?');
  // Die Adresse abfangen, im Test gibt es kein Mailprogramm
  await page.evaluate(() => navigation.addEventListener('navigate', (e) => { window.ziel = e.destination.url; }));
  await page.click('#aOpen');
  await expect.poll(() => page.evaluate(() => window.ziel || '')).toContain('mailto:neu@test.invalid?subject=Dein%20Mitgliedsantrag');
  expect(await page.evaluate(() => window.ziel)).toContain('body=Hallo%20%26%20tsch%C3%BCss%0D%0AZeile%202%3F');
});
test('Bearbeitete löschen: inzwischen geänderte Anfragen bleiben erhalten', async ({ page }) => {
  const viele = Array.from({ length: 230 }, (_, i) => antrag({ id: 'v' + i, status: 'erledigt', type: 'Probetraining' }));
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag({ id: 'a', status: 'abgelehnt' }), antrag({ id: 'b', status: 'abgelehnt' }), ...viele] } });
  await offen(page, '#anfragen');
  await page.click('[data-tab=archiv]');
  s.db.submissions[0].status = 'neu'; s.db.submissions[1].status = 'angenommen'; // jemand anderes, nach dem Laden
  page.once('dialog', (d) => d.accept()); await page.click('#clearDone');
  await expect(page.locator('#toast')).toContainText('230 Anfragen gelöscht. 2 blieben erhalten');
  expect(s.db.submissions.map((x) => x.id)).toEqual(['a', 'b']);
  expect(s.schreiben('submissions')).toHaveLength(3);
});
test('Suche in den Anfragen', async ({ page }) => {
  await start(page, { angemeldet: true, db: { submissions: [antrag({ id: 'p', type: 'Probetraining', name: 'Pia Probe', dept: 'Tischtennis' }), antrag()] } });
  await offen(page, '#anfragen');
  await page.fill('#subSuche', 'TISCH pia');
  await expect(page.locator('#content tbody tr:visible')).toHaveCount(1);
  await page.fill('#subSuche', 'gibtsnicht');
  await expect(page.locator('#keinTreffer')).toBeVisible();
});
test('Abgleich: neue Anfragen erscheinen von allein, offene Fenster bleiben', async ({ page }) => {
  await page.clock.install();
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await page.fill('#subSuche', 'neu');
  s.db.submissions.unshift(antrag({ id: 'z', name: 'Neu Zwei' }));
  await page.clock.runFor(61000);
  await expect(page.locator('#toast')).toHaveText('Eine neue Anfrage ist eingegangen');
  await expect(page.locator('#content tbody tr')).toHaveCount(2);
  await expect(page.locator('#subSuche')).toBeFocused();
  await expect(page.locator('#subSuche')).toHaveValue('neu');
  await page.evaluate(() => { location.hash = 'news'; });
  await page.click('[data-edit]'); await page.fill('[name=title]', 'In Arbeit');
  s.db.site_content[0].updated_at = '2026-06-01T00:00:00+00:00'; s.db.site_content[0].data.news[0].title = 'Fremd';
  s.db.submissions.unshift(antrag({ id: 'y' }));
  await page.clock.runFor(61000);
  await expect(page.locator('#nav .count')).toHaveText('3');
  await expect(page.locator('[name=title]')).toHaveValue('In Arbeit');
  await page.click('#mSave');
  await expect(page.locator('#toast')).toContainText('Jemand anderes');
  await page.click('#mCancel');
  s.db.site_content[0].updated_at = '2026-07-01T00:00:00+00:00'; s.db.site_content[0].data.news[0].title = 'Fremd 2';
  await page.clock.runFor(61000);
  await expect(page.locator('.t-title').first()).toHaveText('Fremd 2');
});
test('Antwort direkt senden: nur nach Rückfrage, einmal, mit Verlauf', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  const gesendet = () => s.anfragen.filter((a) => a.pfad.endsWith('/antwort_senden'));
  await offen(page, '#anfragen');
  await page.click('[data-st=angenommen]');
  await page.click('#aSend');
  await expect(page.locator('#toast')).toContainText('eckigen Klammern');
  await page.fill('#aText', 'Willkommen <b>!</b>');
  page.once('dialog', (d) => d.dismiss()); await page.click('#aSend');
  expect(gesendet()).toEqual([]);
  page.once('dialog', (d) => { expect(d.message()).toContain('neu@test.invalid'); d.accept(); });
  await page.click('#aSend');
  await expect(page.locator('#aSend')).toBeDisabled();
  await expect(page.locator('#toast')).toHaveText('Mail an Neu Person verschickt');
  await expect(page.locator('#modal')).toBeHidden();
  expect(gesendet()).toHaveLength(1);
  // Die Adresse bestimmt die Datenbank, nicht der Browser
  expect(Object.keys(gesendet()[0].daten).sort()).toEqual(['anfrage', 'betreff', 'nachricht']);
  await page.click('[data-tab=archiv]'); await page.click('[data-sub]');
  await expect(page.locator('.verlauf')).toContainText('Willkommen <b>!</b>');
});
test('Antwort senden scheitert: Text bleibt stehen, keine Erfolgsmeldung', async ({ page }) => {
  await start(page, { angemeldet: true, mailstatus: 'fehler', db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await page.click('[data-st=angenommen]'); await page.fill('#aText', 'Hallo');
  page.once('dialog', (d) => d.accept()); await page.click('#aSend');
  await expect(page.locator('#toast')).toContainText('Nicht gesendet');
  await expect(page.locator('#aText')).toHaveValue('Hallo');
  await expect(page.locator('#aSend')).toBeEnabled();
});
test('Abgleich: langsame Antwort macht eigene Änderungen nicht rückgängig', async ({ page }) => {
  await page.clock.install();
  let halten = false, frei = [];
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] }, antwort: async ({ methode, pfad, s: z }) => {
    if (!halten || methode !== 'GET' || !/submissions|site_content/.test(pfad)) return;
    const alt = JSON.parse(JSON.stringify(z.db[pfad.split('/').pop()]));
    await new Promise((r) => frei.push(r));
    return { status: 200, body: alt };
  } });
  // Mitglied übernehmen, während der Abgleich noch läuft
  await offen(page, '#anfragen');
  halten = true; await page.clock.runFor(61000); await expect.poll(() => frei.length).toBe(2); halten = false;
  await page.click('[data-sub]'); await page.click('#mTake');
  await expect(page.locator('#toast')).toHaveText('Als Mitglied angelegt');
  frei.forEach((f) => f()); frei = [];
  await page.click('#mCancel'); await page.waitForTimeout(200);
  await expect(page.locator('[data-tab=neu] span')).toHaveText('0');
  // Dasselbe mit einem News-Titel
  await page.evaluate(() => { location.hash = 'news'; });
  halten = true; await page.clock.runFor(61000); await expect.poll(() => frei.length).toBe(2); halten = false;
  await page.click('[data-edit]'); await page.fill('[name=title]', 'Mein neuer Titel'); await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  frei.forEach((f) => f()); await page.waitForTimeout(200);
  await expect(page.locator('.t-title').first()).toHaveText('Mein neuer Titel');
  expect(s.db.members).toHaveLength(1);
});
test('Abgleich: abgelaufene Anmeldung leert die Liste nicht', async ({ page }) => {
  await page.clock.install();
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await page.evaluate(() => localStorage.clear()); s.db.submissions = [];
  await page.clock.runFor(61000);
  await expect(page.locator('#toast')).toContainText('nicht mehr angemeldet');
  await expect(page.locator('#content tbody tr')).toHaveCount(1);
});
for (const [name, antwort] of Object.entries({ 'Verbindungsabbruch': 'abbruch', 'Zeitüberschreitung': { status: 504, body: { message: 'gateway timeout' } } }))
  test(`Antwort senden, ${name}: kein zweiter Versand, Hinweis auf das Postfach`, async ({ page }) => {
    await start(page, { angemeldet: true, db: { submissions: [antrag()] }, antwort: ({ pfad }) => pfad.endsWith('/antwort_senden') && antwort });
    await offen(page, '#anfragen');
    await page.click('[data-st=angenommen]'); await page.fill('#aText', 'Hallo');
    page.once('dialog', (d) => d.accept()); await page.click('#aSend');
    await expect(page.locator('#toast')).toContainText('unklar');
    await expect(page.locator('#aSend')).toBeDisabled();
    await expect(page.locator('#aText')).toHaveValue('Hallo');
  });
test('Antwort senden: Ablehnung der Datenbank wird genannt, im Verlauf steht der Zustand', async ({ page }) => {
  await start(page, { angemeldet: true, db: { submissions: [antrag()], antworten: [{ id: 'x', submission_id: 's1', created_at: '2026-12-01T10:00:00Z', betreff: 'Alt', nachricht: 'x', status: 'fehler' }] },
    antwort: ({ pfad }) => pfad.endsWith('/antwort_senden') && { status: 400, body: { code: 'P0001', message: 'Keine Berechtigung' } } });
  await offen(page, '#anfragen');
  await page.click('[data-sub]');
  await expect(page.locator('.verlauf')).toContainText('NICHT verschickt');
  await page.click('#mMail'); await page.fill('#aText', 'Hallo');
  page.once('dialog', (d) => d.accept()); await page.click('#aSend');
  await expect(page.locator('#toast')).toHaveText('Nicht gesendet: Keine Berechtigung');
  await expect(page.locator('#aSend')).toBeEnabled();
});
test('Verlauf: offene Rückmeldung wird beim Öffnen nachgeholt', async ({ page }) => {
  await start(page, { angemeldet: true, db: { submissions: [antrag()], antworten: [{ id: 'x', submission_id: 's1', created_at: '2026-12-01T10:00:00Z', betreff: 'Alt', nachricht: 'x', status: 'offen' }] } });
  await offen(page, '#anfragen');
  await page.click('[data-sub]');
  await expect(page.locator('.verlauf summary .t-sub')).toHaveText(/^verschickt/);
});
const geraet = (id) => ({ id, factor_type: 'totp', friendly_name: 'Handy ' + id, status: 'verified', created_at: '2026-01-01T00:00:00Z' });
test('Zwei-Faktor: ohne Code wird nichts geladen, falscher Code abgelehnt, zweites Gerät passt', async ({ page }) => {
  const s = await start(page, { angemeldet: true, faktoren: [geraet('fa'), geraet('fb')], falschesGeraet: 'fa', db: { submissions: [antrag()] } });
  await page.goto('admin.html');
  await expect(page.locator('#zfCode')).toBeVisible();
  expect(s.anfragen.filter((a) => a.pfad.startsWith('/rest/'))).toEqual([]);
  await page.fill('#zfCode', '000000'); await page.click('#zf [type=submit]');
  await expect(page.locator('#zfErr')).toContainText('stimmt nicht');
  await page.fill('#zfCode', '123 456'); await page.click('#zf [type=submit]');
  await expect(page.locator('.topbar')).toBeVisible();
});
test('Zwei-Faktor: neues Passwort erst nach dem Code', async ({ page }) => {
  const s = await start(page, { angemeldet: 'link', faktoren: [geraet('fa')] }), t = s.token;
  await page.goto(`admin.html#access_token=${t.access_token}&refresh_token=r&expires_in=3600&expires_at=${t.expires_at}&token_type=bearer&type=recovery`);
  await expect(page.locator('#zfCode')).toBeVisible();
  await expect(page.locator('#pw1')).toHaveCount(0);
  await page.fill('#zfCode', '123456'); await page.click('#zf [type=submit]');
  await expect(page.locator('#pw1')).toBeVisible();
});
test('Zwei-Faktor: einrichten, abbrechen, ausschalten', async ({ page }) => {
  const s = await start(page, { angemeldet: true });
  await offen(page, '#meinerechte');
  await page.click('#zfNeu');
  await expect(page.locator('#zfQr')).toHaveJSProperty('complete', true);
  expect(await page.locator('#zfQr').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  await page.click('#zfAb');
  await expect(page.locator('#zfNeu')).toBeVisible();
  expect(s.faktoren).toHaveLength(0);
  await page.click('#zfNeu'); await page.fill('#zfCode', '123456'); await page.click('#zfForm [type=submit]');
  await expect(page.locator('#zfKarte')).toContainText('eingeschaltet');
  expect(s.faktoren[0].status).toBe('verified');
  page.once('dialog', (d) => d.accept()); await page.click('[data-zfweg]');
  await expect(page.locator('#zfKarte')).toContainText('ausgeschaltet');
  expect(s.fehler).toEqual([]);
});
test('Zwei-Faktor: am anderen Gerät eingeschaltet, Liste bleibt stehen und Hinweis erscheint', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { submissions: [antrag()] } });
  await offen(page, '#anfragen');
  await expect(page.locator('[data-sub]')).toHaveCount(1);
  s.faktoren.push(geraet('fa')); s.db.submissions = [];
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#toast')).toContainText('Code aus der Authenticator-App');
  await expect(page.locator('[data-sub]')).toHaveCount(1);
});
test('Zwei-Faktor: benutztes Gerät entfernt, danach wird der Code des anderen verlangt', async ({ page }) => {
  await start(page, { angemeldet: true, faktoren: [geraet('fa'), geraet('fb')] });
  await page.goto('admin.html#meinerechte');
  await page.fill('#zfCode', '123456'); await page.click('#zf [type=submit]');
  page.once('dialog', (d) => d.accept()); await page.click('[data-zfweg="fa"]');
  await expect(page.locator('#zf #zfCode')).toBeVisible();
});
test('Datei des Admin-Bereichs fehlt: Hinweis statt leerer Seite', async ({ page }) => {
  await start(page, { angemeldet: true });
  await page.route('**/admin/kalender.js', (r) => r.abort());
  await page.goto('admin.html');
  await expect(page.locator('body')).toContainText('neu laden');
});
test('Bankdaten: Admin sieht sie getrennt, Redaktion nicht', async ({ page, context }) => {
  const db = { submissions: [antrag({ payload: { Vorname: 'Neu', IBAN: 'DE-ALT' } })], bankdaten: [{ id: 'b1', submission_id: 's1', daten: { IBAN: 'DE-GETRENNT' } }] };
  await start(page, { angemeldet: true, db });
  await offen(page, '#anfragen'); await page.click('[data-sub]');
  await expect(page.locator('[data-bank]')).toContainText('DE-GETRENNT');
  await expect(page.locator('#modal')).not.toContainText('DE-ALT');
  const zwei = await context.newPage();
  const s = await start(zwei, { angemeldet: true, profil: { role: 'redaktion', alle_bereiche: true }, db });
  await offen(zwei, '#anfragen'); await zwei.click('[data-sub]');
  await expect(zwei.locator('[data-bank]')).toHaveText('Sehen nur Admins.');
  await expect(zwei.locator('#modal')).not.toContainText('DE-');
  expect(s.anfragen.filter((a) => a.pfad.endsWith('/bankdaten') && a.suche.includes('daten'))).toEqual([]);
});
test('Mitglied bearbeiten: Bankdaten werden nur bei Änderung gespeichert', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { members: [{ id: 'm1', dept: 'fussball', first_name: 'A', last_name: 'B', status: 'aktiv' }], bankdaten: [{ id: 'b1', member_id: 'm1', daten: { IBAN: 'DE1' } }] } });
  await offen(page, '#mitglieder');
  await page.click('[data-iedit]');
  await expect(page.locator('[name="bank:IBAN"]')).toHaveValue('DE1');
  await page.click('#mSave'); await expect(page.locator('#modal')).toBeHidden();
  expect(s.schreiben('bankdaten')).toEqual([]);
  await page.click('[data-iedit]'); await expect(page.locator('[name="bank:IBAN"]')).toHaveValue('DE1');
  await page.fill('[name="bank:IBAN"]', 'DE2'); await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.schreiben('bankdaten')[0].daten).toMatchObject({ member_id: 'm1', daten: { IBAN: 'DE2' } });
});
test('Zugang ohne Bereich: Warnung vor dem Speichern, Auswahl „Alle Bereiche“ wird gespeichert', async ({ page }) => {
  const s = await start(page, { angemeldet: true, db: { profiles: [profil(), profil({ id: 'zwei', email: 'zwei@test.invalid', role: 'redaktion' })] } });
  await offen(page, '#zugaenge');
  await expect(page.locator('#content')).toContainText('noch kein Bereich');
  await page.click('[data-editp="zwei"]');
  page.once('dialog', (d) => d.dismiss()); await page.click('#mSave');
  expect(s.schreiben('profiles')).toEqual([]);
  await page.check('[name=alle_bereiche]'); await page.click('#mSave');
  await expect(page.locator('#modal')).toBeHidden();
  expect(s.schreiben('profiles')[0].daten.alle_bereiche).toBe(true);
});
test('Sicherung enthält für Admins die Bankdaten', async ({ page }) => {
  await start(page, { angemeldet: true, db: { bankdaten: [{ id: 'b1', submission_id: 's1', daten: { IBAN: 'DE-TEST' } }] } });
  await offen(page, '#dashboard');
  const [datei] = await Promise.all([page.waitForEvent('download'), page.click('#exportBtn')]);
  expect(JSON.parse(require('fs').readFileSync(await datei.path(), 'utf8')).bankdaten[0].daten.IBAN).toBe('DE-TEST');
});
