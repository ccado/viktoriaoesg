/* Prüfungen am Quelltext, ohne Browser */
const test = require('node:test'), assert = require('node:assert');
const { execSync } = require('child_process'), fs = require('fs'), path = require('path');
const w = path.join(__dirname, '..');
const lies = (f) => fs.readFileSync(path.join(w, f), 'utf8');
const dateien = execSync('git ls-files -co --exclude-standard', { cwd: w, encoding: 'utf8' }).split('\n').filter((f) => f && fs.existsSync(path.join(w, f)));

test('keine geheimen Schlüssel im Repo', () => {
  const muster = [/sb_secret_[A-Za-z0-9_-]{10,}/, /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bAKIA[0-9A-Z]{16}\b/];
  for (const f of dateien.filter((x) => !/\.(png|woff2)$|package-lock/.test(x))) {
    const t = lies(f);
    muster.forEach((m) => assert.ok(!m.test(t), `Schlüssel in ${f}`));
    for (const m of t.matchAll(/eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\./g)) {
      assert.equal(JSON.parse(Buffer.from(m[1], 'base64url')).role, 'anon', `Nur der öffentliche Schlüssel ist erlaubt (${f})`);
    }
  }
  assert.ok(!dateien.some((f) => /(^|\/)\.env/.test(f)), '.env-Datei im Repo');
});
test('HTML lädt Skripte, Styles und Schriften nur von der eigenen Seite', () => {
  for (const f of ['index.html', 'admin.html']) {
    const h = lies(f);
    assert.match(h, /Content-Security-Policy" content="default-src 'none'; script-src 'self';/);
    for (const m of h.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"[^>]*>/g)) {
      if (/rel="(preconnect|canonical)"/.test(m[0])) continue;
      assert.ok(!/^https?:/.test(m[1]), `${f}: ${m[1]}`);
      assert.ok(fs.existsSync(path.join(w, m[1])), `${f}: ${m[1]} fehlt`);
    }
    assert.ok(!/<script(?![^>]*src=)|\son\w+="/.test(h), 'kein Inline-Skript');
  }
});
test('Datenbankadresse und Content-Security-Policy passen zusammen', () => {
  const url = lies('supabase-config.js').match(/url: '([^']+)'/)[1];
  ['index.html', 'admin.html'].forEach((f) => assert.ok(lies(f).includes(url), f));
});
test('Startseite bleibt schlank', () => {
  assert.ok(fs.statSync(path.join(w, 'logo.png')).size < 60000, 'Logo zu groß');
  const skripte = [...lies('index.html').matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(!skripte.some((f) => f.startsWith('vendor/')), 'Die Website braucht keine Bibliothek');
  assert.ok(skripte.reduce((n, f) => n + fs.statSync(path.join(w, f)).size, 0) < 100000, 'Skripte der Website zu groß');
});
test('ausgelieferte Supabase-Bibliothek ist unverändert', () => {
  const version = JSON.parse(lies('package.json')).devDependencies['@supabase/supabase-js'];
  assert.ok(lies(`vendor/supabase-${version}.js`) === lies('node_modules/@supabase/supabase-js/dist/umd/supabase.js'), 'Datei weicht vom Original ab');
});
test('Vorschau beim Teilen, Fehlerseite und Domain passen zusammen', () => {
  assert.ok(lies('index.html').includes('/vorschau.png') && fs.existsSync(path.join(w, 'vorschau.png')));
  const domain = 'https://' + lies('CNAME').trim();
  for (const f of ['index.html', 'robots.txt', 'sitemap.xml']) {
    const adressen = [...lies(f).matchAll(/https:\/\/(?:www\.)?oesg08[^/"<\s]*/g)].map((m) => m[0]);
    assert.ok(adressen.length && adressen.every((a) => a === domain), f);
  }
  for (const m of lies('404.html').matchAll(/(?:href|src)="\/([^"]+)"/g)) assert.ok(fs.existsSync(path.join(w, m[1])), m[1]);
});
test('Admin-Bereich: alle Dateien eingebunden, keine wird wieder zu groß', () => {
  const da = fs.readdirSync(path.join(w, 'admin')).sort();
  const html = [...lies('admin.html').matchAll(/(?:href|src)="admin\/([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(html, da);
  for (const f of da) {
    assert.ok(lies('admin/' + f).split('\n').length < 350, f + ' ist zu lang, bitte aufteilen');
    for (const m of lies('admin/' + f).matchAll(/from '\.\/([^']+)'/g)) assert.ok(da.includes(m[1]), `${f}: ${m[1]} fehlt`);
  }
});
