/* Nachgebauter Supabase-Server mit erfundenen Daten. Die Tests erreichen nie die echte Datenbank:
   Alles außerhalb des Testservers wird hier beantwortet oder abgebrochen. */
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const ICH = { id: '11111111-1111-4111-8111-111111111111', email: 'admin@test.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const profil = (x) => Object.assign({ id: ICH.id, email: ICH.email, name: 'Test Admin', role: 'admin', approved: true, scope_depts: [], scope_teams: [], alle_bereiche: false }, x);
const inhalt = (x) => Object.assign({
  settings: { clubName: 'ÖSG Test', email: 'verein@test.invalid' }, pages: {},
  news: [{ id: 'n1', slug: 'echt', title: 'Echter Beitrag', category: 'Boxen', date: '2026-01-01', excerpt: '', body: 'Text' }],
  events: [], teams: [{ id: 't1', slug: 'erste', name: 'Erste', dept: 'Fußball', group: 'Senioren', roster: [{ nr: '1', name: 'Tor Wart' }], matches: [] }],
  depts: [{ id: 'd1', slug: 'fussball', name: 'Fußball', order: 1 }, { id: 'd2', slug: 'boxen', name: 'Boxen', order: 2 }],
  docs: [], gallery: [], faq: [], partners: [], people: []
}, x);

async function start(page, opt = {}) {
  const db = {
    site_content: [{ id: 1, data: opt.inhalt === undefined ? inhalt() : opt.inhalt, updated_at: '2026-01-01T00:00:00+00:00' }],
    submissions: [], antworten: [], bankdaten: [], members: [], internal_docs: [], tasks: [], invites: [], rights_requests: [], profiles: [profil(opt.profil)],
    ...opt.db
  };
  const s = { db, anfragen: [], extern: new Set(), fehler: [], opt, faktoren: opt.faktoren || [] };
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = (aal) => `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: ICH.id, exp, role: 'authenticated', aal, amr: [] })}.c2ln`;
  page.on('pageerror', (e) => s.fehler.push(String(e)));
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) s.fehler.push(m.text()); });
  if (opt.angemeldet) {
    const token = { access_token: jwt('aal1'), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: ICH };
    s.token = token;
    if (opt.angemeldet !== 'link') await page.addInitScript((t) => localStorage.setItem('sb-eymttzjeyqlqrujxzpth-auth-token', JSON.stringify(t)), token);
  }
  await page.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.host === '127.0.0.1:8321') {
      if (opt.ohneBibliothek && url.pathname.startsWith('/vendor/')) return route.abort();
      return route.continue();
    }
    s.extern.add(url.host);
    if (!url.host.endsWith('.supabase.co')) return route.abort();
    const json = (status, body) => route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: body === undefined ? '' : JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return json(200, {});
    const daten = req.postData() && /json/.test(req.headers()['content-type'] || '') ? req.postDataJSON() : null;
    s.anfragen.push({ methode: req.method(), pfad: url.pathname, suche: url.search, daten });
    if (opt.antwort) { const a = await opt.antwort({ methode: req.method(), pfad: url.pathname, daten, s }); if (a) return a === 'abbruch' ? route.abort() : json(a.status, a.body); }
    if (opt.angemeldet && url.pathname.startsWith('/auth/v1/factors')) {
      const [, , , , id, was] = url.pathname.split('/'), f = s.faktoren.find((x) => x.id === id);
      if (!id) { const n = { id: 'f' + (s.faktoren.length + 1), factor_type: 'totp', friendly_name: daten.friendly_name, status: 'unverified', created_at: '2026-01-01T00:00:00Z' }; s.faktoren.push(n); return json(200, { ...n, type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"/>', secret: 'TESTSCHLUESSEL', uri: 'otpauth://x' } }); }
      if (req.method() === 'DELETE') { s.stufe = 'aal1'; s.faktoren.splice(s.faktoren.indexOf(f), 1); return json(200, { id }); }
      if (was === 'challenge') return json(200, { id: 'c1', type: 'totp', expires_at: 9999999999 });
      if (daten.code !== '123456' || id === opt.falschesGeraet) return json(422, { code: 'mfa_verification_failed', error_code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered' });
      f.status = 'verified'; s.stufe = 'aal2';
      return json(200, { ...s.token, access_token: jwt('aal2'), user: { ...ICH, factors: s.faktoren } });
    }
    if (opt.angemeldet && url.pathname === '/auth/v1/token') return json(200, { ...s.token, access_token: jwt(s.stufe || 'aal1'), user: { ...ICH, factors: s.faktoren } });
    if (opt.angemeldet && url.pathname.startsWith('/auth/v1/user')) return json(200, { ...ICH, factors: s.faktoren });
    if (url.pathname.startsWith('/auth/v1/user')) return opt.angemeldet ? json(200, ICH) : json(401, { message: 'x' });
    if (url.pathname.startsWith('/auth/')) return json(200, {});
    const name = url.pathname.split('/').pop(), t = db[name];
    if (url.pathname.includes('/rpc/antwort_senden')) {
      db.antworten.push({ id: 'aw' + db.antworten.length, submission_id: daten.anfrage, created_at: '2026-12-02T10:00:00Z', von: ICH.email, betreff: daten.betreff, nachricht: daten.nachricht, status: opt.mailstatus || 'verschickt' });
      return json(200, 'aw' + (db.antworten.length - 1));
    }
    if (url.pathname.includes('/rpc/antwort_status')) return json(200, opt.mailstatus || 'verschickt');
    if (!t) return json(404, { message: 'unbekannt' });
    // Oder-Bedingungen wie in PostgREST, nur die hier benutzten Vergleiche
    const oder = (z, ausdruck) => ausdruck.slice(1, -1).split(',').some((t) => {
      const [k, ...r] = t.split('.'), op = r.join('.');
      return op === 'is.null' ? z[k] == null : op === 'not.is.null' ? z[k] != null : op.startsWith('neq.') ? z[k] != null && String(z[k]) !== op.slice(4) : false;
    });
    const passt = (z) => [...url.searchParams].every(([k, v]) => ['select', 'order', 'limit', 'columns', 'on_conflict'].includes(k)
      || (k === 'or' && oder(z, v))
      || (k !== 'or' && (v.startsWith('eq.') ? String(z[k]) === v.slice(3) : v.startsWith('neq.') ? String(z[k]) !== v.slice(4) : v.startsWith('in.') ? v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')).includes(String(z[k])) : true)));
    const zurueck = /return=representation/.test(req.headers().prefer || '');
    if (req.method() === 'GET') return json(200, t.filter(passt));
    if (req.method() === 'POST') { const neu = [].concat(daten).map((x) => ({ id: 'neu-' + (t.length + 1), ...x })); t.push(...neu); return json(201, zurueck ? neu : undefined); }
    if (req.method() === 'PATCH') { const z = t.filter(passt); z.forEach((x) => Object.assign(x, daten)); return json(200, zurueck ? z : undefined); }
    if (req.method() === 'DELETE') { const raus = t.filter(passt); db[name] = t.filter((z) => !passt(z)); return json(200, zurueck ? raus : undefined); }
    return json(405, {});
  });
  s.schreiben = (tabelle) => s.anfragen.filter((a) => a.pfad.endsWith('/' + tabelle) && a.methode !== 'GET');
  return s;
}
module.exports = { start, inhalt, profil, ICH };
