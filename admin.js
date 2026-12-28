/* ÖSG Viktoria 08, Admin-Bereich: Inhalte pflegen, Anfragen bearbeiten */
(function () {
  const S = window.OSG.Store;
  const DB = window.OSGDB;
  let C = S.load();
  let subs = [];
  let view = location.hash.replace('#', '') || 'dashboard';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dt = (d) => { if (!d) return ','; const x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleDateString('de-DE'); };
  const dtt = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const slugify = (s) => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const STATUS = ['neu', 'angenommen', 'abgelehnt', 'erledigt'];
  const statusPille = (s) => `<span class="pill ${STATUS.indexOf(s) >= 0 ? s : 'wartet'}">${esc(String(s || '').slice(0, 20))}</span>`;
  const el = (id) => document.getElementById(id);

  /* ---------- Schemata der Sammlungen ---------- */
  const F = {
    text: (k, l, ph) => ({ k, l, t: 'text', ph }),
    area: (k, l, ph) => ({ k, l, t: 'area', ph }),
    date: (k, l) => ({ k, l, t: 'date' }),
    sel: (k, l, o) => ({ k, l, t: 'select', o }),
    num: (k, l) => ({ k, l, t: 'number' }),
    bool: (k, l) => ({ k, l, t: 'check' })
  };

  const COLLECTIONS = {
    news: {
      key: 'news', label: 'News', unit: 'Beiträge', add: 'Neuer Beitrag',
      cols: [
        { h: 'Titel', r: (x) => `<span class="t-title">${esc(x.title)}</span><span class="t-sub">/news/${esc(x.slug)}</span>` },
        { h: 'Kategorie', r: (x) => `<span class="pill">${esc(x.category)}</span>` },
        { h: 'Veröffentlicht', r: (x) => dt(x.date) }
      ],
      fields: [
        F.text('title', 'Titel'), F.text('slug', 'URL-Slug', 'wird automatisch erzeugt'),
        F.sel('category', 'Kategorie', ['Allgemein', 'Vereinsnews', 'Fußball', 'Boxen', 'Tischtennis', 'Gymnastik', 'Jugend']),
        F.date('date', 'Datum'), F.area('excerpt', 'Kurztext (Teaser)'), F.area('body', 'Text'),
        F.text('image', 'Bild-URL', 'z. B. bilder/news1.jpg')
      ],
      blank: () => ({ id: S.uid('n'), title: '', slug: '', category: 'Allgemein', date: heute(), excerpt: '', body: '', image: '' }),
      before: (x) => { if (!x.slug) x.slug = slugify(x.title); return x; },
      sort: (a, b) => (b.date || '').localeCompare(a.date || '')
    },
    events: {
      key: 'events', label: 'Termine', unit: 'Termine', add: 'Neuer Termin',
      cols: [
        { h: 'Termin', r: (x) => `<span class="t-title">${esc(x.title)}</span><span class="t-sub">${esc(x.place || '')}</span>` },
        { h: 'Datum', r: (x) => dt(x.date) + (x.time ? ' · ' + esc(x.time) : '') },
        { h: 'Kategorie', r: (x) => `<span class="pill">${esc(x.category || '')}</span>` }
      ],
      fields: [F.text('title', 'Titel'), F.date('date', 'Datum'), F.text('time', 'Uhrzeit', '15:00'), F.text('place', 'Ort'), F.sel('category', 'Kategorie', ['Fußball', 'Boxen', 'Tischtennis', 'Gymnastik', 'Jugend', 'Verein'])],
      blank: () => ({ id: S.uid('e'), title: '', date: heute(), time: '', place: '', category: 'Verein' }),
      sort: (a, b) => (a.date || '').localeCompare(b.date || '')
    },
    teams: {
      key: 'teams', label: 'Mannschaften', unit: 'Mannschaften', add: 'Neue Mannschaft',
      cols: [
        { h: 'Mannschaft', r: (x) => `<span class="t-title">${esc(x.name)}</span><span class="t-sub">${esc(x.league || '')}</span>` },
        { h: 'Gruppe', r: (x) => `<span class="pill">${esc(x.group || x.dept)}</span>` },
        { h: 'Trainer', r: (x) => esc(x.coaches || ',') }
      ],
      fields: [F.text('name', 'Name'), F.text('slug', 'URL-Slug', 'wird automatisch erzeugt'),
        F.sel('group', 'Gruppe', ['Senioren', 'Junioren']), F.sel('dept', 'Abteilung', ['Fußball', 'Boxen', 'Tischtennis', 'Gymnastik']),
        F.text('ageClass', 'Altersklasse', 'z. B. F-Jugend'), F.text('league', 'Liga'),
        F.text('coaches', 'Trainer/Betreuer'), F.text('contactEmail', 'Kontakt-E-Mail Trainer'), F.text('contactPhone', 'Telefon Trainer'),
        F.text('times', 'Trainingszeiten'), F.text('image', 'Mannschaftsfoto-URL'), F.num('order', 'Sortierung')],
      blank: () => ({ id: S.uid('t'), name: '', slug: '', group: 'Senioren', dept: 'Fußball', ageClass: '', league: '', coaches: '', contactEmail: '', times: '', image: '', order: 99, roster: [], matches: [] }),
      before: (x) => { if (!x.slug) x.slug = slugify(x.name); if (!x.roster) x.roster = []; if (!x.matches) x.matches = []; return x; },
      extraActions: (x) => `<button class="btn sm" data-kader="${esc(x.id)}">Kader & Spielplan</button>`,
      sort: (a, b) => (a.order || 0) - (b.order || 0)
    },
    depts: {
      key: 'depts', label: 'Abteilungen', unit: 'Abteilungen', add: 'Neue Abteilung',
      cols: [
        { h: 'Abteilung', r: (x) => `<span class="t-title">${esc(x.name)}</span><span class="t-sub">/abteilung/${esc(x.slug)}</span>` },
        { h: 'Training', r: (x) => esc(x.times || ',') },
        { h: 'Ort', r: (x) => esc(x.place || ',') }
      ],
      fields: [F.text('name', 'Name'), F.text('slug', 'URL-Slug'), F.area('teaser', 'Kurzbeschreibung'), F.area('body', 'Text'), F.text('times', 'Trainingszeiten'), F.text('place', 'Trainingsort'), F.text('image', 'Bild-URL'), F.num('order', 'Sortierung')],
      blank: () => ({ id: S.uid('d'), name: '', slug: '', teaser: '', body: '', times: '', place: '', image: '', order: 99 }),
      before: (x) => { if (!x.slug) x.slug = slugify(x.name); return x; },
      sort: (a, b) => (a.order || 0) - (b.order || 0)
    },
    gallery: {
      key: 'gallery', label: 'Galerie', unit: 'Bilder', add: 'Neues Bild',
      cols: [{ h: 'Titel', r: (x) => `<span class="t-title">${esc(x.title)}</span><span class="t-sub">${esc(x.url || 'keine Datei')}</span>` }, { h: 'Datum', r: (x) => dt(x.date) }],
      fields: [F.text('title', 'Titel'), F.text('url', 'Bild-URL'), F.date('date', 'Datum')],
      blank: () => ({ id: S.uid('g'), title: '', url: '', date: heute() })
    },
    docs: {
      key: 'docs', label: 'Dokumente', unit: 'Dokumente', add: 'Neues Dokument',
      cols: [
        { h: 'Titel', r: (x) => `<span class="t-title">${esc(x.title)}</span><span class="t-sub">${esc(x.url || 'Datei folgt')}</span>` },
        { h: 'Kategorie', r: (x) => `<span class="pill">${esc(x.category)}</span>` },
        { h: 'Hinzugefügt', r: (x) => dt(x.date) }
      ],
      fields: [F.text('title', 'Titel'), F.sel('category', 'Kategorie', ['Antragsformulare', 'Satzung & Ordnungen', 'Beiträge', 'Sonstiges']), F.text('url', 'Datei-URL (PDF)'), F.date('date', 'Datum')],
      blank: () => ({ id: S.uid('doc'), title: '', category: 'Sonstiges', url: '', date: heute() })
    },
    faq: {
      key: 'faq', label: 'FAQ', unit: 'Fragen', add: 'Neue Frage',
      cols: [{ h: 'Frage', r: (x) => `<span class="t-title">${esc(x.q)}</span>` }, { h: 'Antwort', r: (x) => esc(String(x.a).slice(0, 90)) + (String(x.a).length > 90 ? '…' : '') }],
      fields: [F.text('q', 'Frage'), F.area('a', 'Antwort')],
      blank: () => ({ id: S.uid('q'), q: '', a: '' })
    },
    partners: {
      key: 'partners', label: 'Partner', unit: 'Partner', add: 'Neuer Partner',
      cols: [
        { h: 'Logo', r: (x) => x.logo ? `<img class="logo-thumb" src="${esc(x.logo)}" alt="" />` : '<span class="pill wartet">fehlt</span>' },
        { h: 'Name', r: (x) => `<span class="t-title">${esc(x.name)}</span><span class="t-sub">${esc(x.url || '')}</span>` }
      ],
      fields: [F.text('name', 'Name'), F.text('url', 'Website'), F.text('logo', 'Logo-URL')],
      blank: () => ({ id: S.uid('p'), name: '', url: '', logo: '' })
    },
    people: {
      key: 'people', label: 'Ansprechpartner', unit: 'Personen', add: 'Neuer Ansprechpartner',
      cols: [
        { h: 'Person', r: (x) => `${x.photo ? `<img class="avatar-img" src="${esc(x.photo)}" alt="" />` : `<span class="avatar">${esc((x.name || '?').charAt(0))}</span>`}<span class="t-title" style="display:inline">${esc(x.name)}</span>` },
        { h: 'Funktion', r: (x) => esc(x.role) },
        { h: 'Bereich', r: (x) => `<span class="pill">${esc(x.area)}</span>` },
        { h: 'E-Mail', r: (x) => x.email ? esc(x.email) : '<span class="t-sub">,</span>' },
        { h: 'Öffentlich', r: (x) => x.publish === false ? '<span class="pill abgelehnt">nein</span>' : '<span class="pill angenommen">ja</span>' }
      ],
      fields: [F.text('name', 'Name'), F.text('role', 'Funktion'), F.sel('area', 'Bereich', ['Vorstand', 'Sport', 'Trainerteam', 'Abteilung Boxen', 'Abteilung Tischtennis', 'Abteilung Gymnastik']), F.text('email', 'E-Mail (optional)'), F.text('phone', 'Telefon (öffentlich)'), F.text('photo', 'Foto'), F.num('order', 'Sortierung'), F.bool('publish', 'Auf der Website anzeigen')],
      blank: () => ({ id: S.uid('pe'), name: '', role: '', area: 'Vorstand', email: '', phone: '', photo: '', order: 99, publish: true }),
      sort: (a, b) => (a.order || 0) - (b.order || 0)
    }
  };

  const NAV = [
    ['dashboard', 'Dashboard'], ['anfragen', 'Anfragen'], ['news', 'News'], ['events', 'Termine'],
    ['teams', 'Mannschaften'], ['depts', 'Abteilungen'], ['gallery', 'Galerie'], ['docs', 'Dokumente'],
    ['pages', 'Seiteninhalte'], ['faq', 'FAQ'], ['partners', 'Partner'], ['people', 'Ansprechpartner'],
    ['mitglieder', 'Mitglieder'], ['intern', 'Interne Ablage'], ['aufgaben', 'Aufgaben'], ['kalender', 'Kalender'],
    ['zugaenge', 'Zugänge'], ['meinerechte', 'Meine Rechte'], ['settings', 'Einstellungen']
  ];

  /* ---------- Login ---------- */
  const PW_MIN = 10;

  function loginBackend(hinweis) {
    document.body.innerHTML = `<div class="login"><form class="login__box" id="lf">
      <h1>Admin-Bereich</h1>
      <p>ÖSG Viktoria 08 e.V. Bitte mit deinem Vereinszugang anmelden. Neue Zugänge vergibt der Vorstand.</p>
      <div class="field"><label for="mail">E-Mail</label><input id="mail" type="email" autocomplete="username" required /></div>
      <div class="field"><label for="pw">Passwort</label><input id="pw" type="password" autocomplete="current-password" required /></div>
      <p class="login__err" id="lerr" role="status">${esc(hinweis || '')}</p>
      <button class="btn" type="submit">Anmelden</button>
      <button class="btn ghost" type="button" id="forgot">Passwort vergessen</button>
    </form></div>`;
    el('lf').addEventListener('submit', async (e) => {
      e.preventDefault();
      el('lerr').textContent = 'Anmeldung läuft...';
      const res = await DB.signIn(el('mail').value.trim(), el('pw').value);
      if (res.ok) location.reload();
      else el('lerr').textContent = 'Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.';
    });
    el('mail').addEventListener('input', () => { el('forgot').disabled = false; });
    el('forgot').addEventListener('click', async () => {
      const mail = el('mail').value.trim();
      if (!mail) { el('lerr').textContent = 'Bitte zuerst die E-Mail eintragen.'; return; }
      const knopf = el('forgot');
      knopf.disabled = true;
      el('lerr').textContent = 'E-Mail wird verschickt...';
      const res = await DB.resetPassword(mail);
      el('lerr').textContent = res.ok ? 'Falls es diesen Zugang gibt, ist eine E-Mail zum Zurücksetzen unterwegs. Bitte auch im Spam-Ordner nachsehen.'
        : res.zuOft ? 'Gerade schon angefordert, im Moment ist keine weitere E-Mail möglich. Bitte im Postfach und im Spam-Ordner nachsehen und es später noch einmal versuchen.'
        : 'Die E-Mail konnte nicht verschickt werden. Bitte wende dich an einen Admin.';
      // Supabase erlaubt nur eine Mail pro Minute
      if (res.ok || res.zuOft) setTimeout(() => { knopf.disabled = false; }, 60000); else knopf.disabled = false;
    });
  }

  /* Neues Passwort: über den Link aus der Mail oder angemeldet unter "Meine Rechte" */
  const passwortFelder = `<div class="field"><label for="pw1">Neues Passwort (mindestens ${PW_MIN} Zeichen)</label><input id="pw1" type="password" autocomplete="new-password" required /></div>
      <div class="field"><label for="pw2">Passwort wiederholen</label><input id="pw2" type="password" autocomplete="new-password" required /></div>
      <p class="login__err" id="pwErr" role="status"></p>
      <button class="btn" type="submit">Passwort speichern</button>`;
  function wirePasswort(form, fertig) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const neu = el('pw1').value;
      if (neu.length < PW_MIN) { el('pwErr').textContent = 'Das Passwort braucht mindestens ' + PW_MIN + ' Zeichen.'; return; }
      if (neu !== el('pw2').value) { el('pwErr').textContent = 'Die beiden Eingaben sind verschieden.'; return; }
      const res = await DB.setPassword(neu);
      if (res.ok) fertig(); else el('pwErr').textContent = 'Nicht gespeichert: ' + res.error;
    });
  }
  function passwortScreen() {
    document.body.innerHTML = `<div class="login"><form class="login__box" id="pf"><h1>Neues Passwort</h1>${passwortFelder}</form></div>`;
    wirePasswort(el('pf'), () => { location.replace(location.pathname); });
  }

  /* Zweiter Schritt der Anmeldung: Code aus der Authenticator-App. Bei mehreren Geräten passt jeder Code */
  const codeFeld = '<div class="field"><label for="zfCode">6-stelliger Code aus der App</label><input id="zfCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required /></div><p class="login__err" id="zfErr" role="status"></p>';
  async function codePruefen(ids) {
    const code = el('zfCode').value.replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) { el('zfErr').textContent = 'Der Code hat 6 Ziffern.'; return false; }
    el('zfErr').textContent = 'Wird geprüft...';
    let res;
    for (const id of ids) { res = await DB.faktorPruefen(id, code); if (res.ok || !res.falsch) break; }
    if (!res.ok) { el('zfErr').textContent = res.falsch ? 'Der Code stimmt nicht oder ist abgelaufen. Bitte den aktuellen Code eingeben.' : 'Die Prüfung hat nicht geklappt. Bitte gleich noch einmal versuchen.'; el('zfCode').select(); }
    return res.ok;
  }
  function codeScreen(geraete) {
    return new Promise((fertig) => {
      document.body.innerHTML = `<div class="login"><form class="login__box" id="zf"><h1>Code eingeben</h1>
        <p>Öffne die Authenticator-App auf deinem Handy.</p>${codeFeld}
        <button class="btn" type="submit">Weiter</button>
        <button class="btn ghost" type="button" id="zfOut">Abmelden</button></form></div>`;
      el('zfCode').focus();
      el('zf').addEventListener('submit', async (e) => {
        e.preventDefault();
        const knopf = el('zf').querySelector('[type=submit]');
        if (knopf.disabled) return;
        knopf.disabled = true;
        if (await codePruefen(geraete.map((g) => g.id))) fertig(); else knopf.disabled = false;
      });
      el('zfOut').addEventListener('click', async () => { await DB.signOut(); location.reload(); });
    });
  }

  function setupScreen(p) {
    document.body.innerHTML = `<div class="login"><div class="login__box">
      <h1>Zugangsverwaltung fehlt</h1>
      <p>Angemeldet als <b>${esc(p.email || '')}</b>. Die Tabelle für Zugänge ist noch nicht angelegt.
      Bitte die Datei <b>supabase-zugaenge.sql</b> im Supabase SQL Editor ausführen und diese Seite neu laden.</p>
      <p class="t-sub">Meldung: ${esc(p.fehler || '')}</p>
      <button class="btn" type="button" id="sReload">Neu laden</button>
      <button class="btn ghost" type="button" id="sOut">Abmelden</button>
    </div></div>`;
    el('sReload').addEventListener('click', () => location.reload());
    el('sOut').addEventListener('click', async () => { await DB.signOut(); location.reload(); });
  }

  function fehlerScreen(text, mitAbmelden) {
    document.body.innerHTML = `<div class="login"><div class="login__box">
      <h1>Gerade nicht verfügbar</h1>
      <p>${esc(text)}</p>
      <p class="t-sub">Es wurde nichts geändert.</p>
      <button class="btn" type="button" id="fReload">Neu laden</button>
      ${mitAbmelden ? '<button class="btn ghost" type="button" id="fOut">Abmelden</button>' : ''}
    </div></div>`;
    el('fReload').addEventListener('click', () => location.reload());
    if (mitAbmelden) el('fOut').addEventListener('click', async () => { await DB.signOut(); location.reload(); });
  }

  function pendingScreen(p) {
    document.body.innerHTML = `<div class="login"><div class="login__box">
      <h1>Warten auf Freischaltung</h1>
      <p>Angemeldet als <b>${esc(p.email || '')}</b>. Ein Vorstandsmitglied mit Admin-Rechten muss den Zugang noch freischalten.</p>
      <button class="btn ghost" type="button" id="pOut">Abmelden</button>
    </div></div>`;
    el('pOut').addEventListener('click', async () => { await DB.signOut(); location.reload(); });
  }

  /* ---------- Shell ---------- */
  function shell() {
    document.body.innerHTML = `<div class="layout">
      <aside class="side">
        <div class="side__brand"><b>ÖSG Viktoria 08</b><span>Verwaltung</span></div>
        <nav class="side__nav" id="nav"></nav>
        <div class="side__foot">
          <button id="exportBtn">Inhalte exportieren (JSON)</button>
          ${isAdminRole() ? '<button id="importBtn">Inhalte importieren</button>' : ''}
          <button id="logout">Abmelden</button>
        </div>
      </aside>
      <div class="main">
        <div class="topbar"><b>Admin-Bereich</b><span class="spacer"></span>
          ${canEdit() ? '' : '<span class="badge-db local">Nur-Lesen-Zugang</span>'}
          <a class="view" href="index.html" target="_blank" rel="noopener">Website ansehen ↗</a></div>
        <div class="content" id="content"></div>
      </div>
    </div>
    <div class="modal" id="modal" role="dialog" aria-modal="true" aria-label="Bearbeiten" hidden></div>
    <div class="toast" id="toast" role="status" hidden></div>
    <input type="file" id="fileIn" accept="application/json" hidden />`;
    el('logout').addEventListener('click', async () => {
      await DB.signOut();
      location.reload();
    });
    el('exportBtn').addEventListener('click', exportJson);
    if (el('importBtn')) el('importBtn').addEventListener('click', () => el('fileIn').click());
    el('fileIn').addEventListener('change', importJson);
  }

  function nav() {
    const open = subs.filter((s) => s.status === 'neu').length;
    const items = NAV.filter(([k]) => k !== 'zugaenge' || isAdminRole());
    el('nav').innerHTML = items.map(([k, l]) => `<button data-v="${k}" class="${view === k ? 'active' : ''}">${l}${k === 'anfragen' && open ? `<span class="count">${open}</span>` : ''}</button>`).join('');
    el('nav').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { view = b.dataset.v; location.hash = view; render(); }));
  }

  function toast(msg) { const t = el('toast'); t.textContent = msg; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, Math.max(2200, msg.length * 70)); }

  /* Einziger Weg, Inhalte zu ändern: erst speichern, dann anzeigen.
     Schlägt es fehl, bleibt alles beim alten Stand und offene Fenster behalten ihre Eingaben. */
  const geaenderteEinstellungen = () => {
    const out = {};
    if (el('setForm')) new FormData(el('setForm')).forEach((v, k) => { if (typeof v === 'string' && v !== String(C.settings[k] == null ? '' : C.settings[k])) out[k] = v; });
    return out;
  };
  let speichert = false;
  async function aendere(mutation, erfolg, beiKonflikt) {
    if (!canEdit()) { toast('Dein Zugang darf nur lesen'); return false; }
    if (speichert) { toast('Bitte kurz warten, es wird noch gespeichert'); return false; }
    speichert = true;
    try {
      const neu = JSON.parse(JSON.stringify(C));
      if (mutation(neu) === false) return false;
      const res = await DB.saveContent(neu);
      if (res.ok) {
        S.save(neu); C = S.load(); render(); toast(erfolg);
        return true;
      }
      if (res.konflikt) {
        const g = await DB.loadContent();
        // Die Einstellungen sind kein Fenster: geänderte Felder nach dem Neuzeichnen wieder einsetzen
        const eingaben = geaenderteEinstellungen();
        if (g.ok && g.content) { S.save(g.content); C = S.load(); render(); }
        Object.keys(eingaben).forEach((k) => { el('setForm').elements[k].value = eingaben[k]; });
        if (!(beiKonflikt && beiKonflikt())) toast('Nicht gespeichert: Jemand anderes hat gerade etwas geändert. Der neue Stand ist geladen, bitte noch einmal speichern.');
      } else toast('Nicht gespeichert: ' + res.error);
      return false;
    } finally { speichert = false; }
  }

  /* ---------- Views ---------- */
  function dashboard() {
    const open = subs.filter((s) => s.status === 'neu');
    return `<div class="head"><div><h1>Dashboard</h1><p>Willkommen im Verwaltungsbereich der ÖSG Viktoria 08 e.V. Dortmund.</p></div></div>
    <div class="tiles">
      <button class="tile brand" data-go="anfragen"><b>${open.length}</b><span>Offene Anfragen</span></button>
      <button class="tile" data-go="anfragen"><b>${subs.filter((s) => s.type === 'Mitgliedsantrag' && s.status === 'neu').length}</b><span>Neue Mitgliedsanträge</span></button>
      <button class="tile" data-go="news"><b>${C.news.length}</b><span>News-Beiträge</span></button>
      <button class="tile" data-go="events"><b>${C.events.length}</b><span>Termine</span></button>
      <button class="tile" data-go="teams"><b>${C.teams.length}</b><span>Mannschaften</span></button>
      <button class="tile" data-go="people"><b>${C.people.length}</b><span>Ansprechpartner</span></button>
      <button class="tile" data-go="docs"><b>${C.docs.length}</b><span>Dokumente</span></button>
    </div>
    <h2 class="head" style="margin:34px 0 14px"><span style="font-family:var(--disp);font-size:22px;font-weight:700">Neueste Anfragen</span></h2>
    <div class="card">${open.length ? table(
      ['Eingang', 'Anliegen', 'Person', 'Status', ''],
      open.slice(0, 5).map((s) => `<tr><td>${dtt(s.createdAt)}</td><td><span class="t-title">${esc(s.type)}</span><span class="t-sub">${esc(s.dept || '')}</span></td><td>${esc(s.name)}<span class="t-sub">${esc(s.email)}</span></td><td>${statusPille(s.status)}</td><td class="actions"><button class="btn sm ghost" data-sub="${esc(s.id)}">Ansehen</button></td></tr>`).join('')
    ) : '<div class="empty">Keine offenen Anfragen.</div>'}</div>`;
  }

  const table = (heads, rows) => `<table><thead><tr>${heads.map((h) => `<th${h === '' ? ' style="text-align:right"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;

  const istAntrag = (s) => s.type === 'Mitgliedsantrag';
  /* Knöpfe passend zu Art und Stand der Anfrage. Annehmen und Ablehnen gibt es nur bei Mitgliedsanträgen. */
  const statusKnoepfe = (s, klein) => {
    const k = (st, text, art) => `<button class="btn ${klein ? 'sm ' : ''}${art}" type="button" data-st="${st}" data-id="${esc(s.id)}">${text}</button>`;
    if (!canEdit()) return '';
    if (s.status !== 'neu') return k('neu', 'Wieder öffnen', 'ghost');
    return istAntrag(s) ? k('angenommen', 'Annehmen', 'ok') + ' ' + k('abgelehnt', 'Ablehnen', 'danger') : k('erledigt', 'Erledigt', 'ok');
  };
  const wireStatus = (root) => root.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
    root.querySelectorAll('[data-st]').forEach((x) => { x.disabled = true; });
    setStatus(b.dataset.id, b.dataset.st).then((ok) => { if (!ok) root.querySelectorAll('[data-st]').forEach((x) => { x.disabled = false; }); });
  }));

  /* Offene Anfragen stehen unter "Neue", alles Bearbeitete im Archiv. Gelöscht wird nichts von allein. */
  let subTab = 'neu';
  let subSuche = '';
  let abgleichZeit = null;
  function anfragen() {
    const offen = subs.filter((s) => s.status === 'neu'), archiv = subs.filter((s) => s.status !== 'neu');
    const liste = subTab === 'neu' ? offen : archiv;
    const reiter = (k, text, n) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${subTab === k}" class="${subTab === k ? 'active' : ''}">${text} <span>${n}</span></button>`;
    const rows = liste.map((s) => `<tr data-suche="${esc([s.name, s.email, s.phone, s.type, s.dept, s.team, dtt(s.createdAt), s.status].filter(Boolean).join(' ').toLowerCase())}">
      <td>${dtt(s.createdAt)}</td>
      <td><span class="t-title">${istAntrag(s) ? '★ ' : ''}${esc(s.type)}</span><span class="t-sub">${esc(s.dept || '')}${s.team ? ' · ' + esc(s.team) : ''}</span></td>
      <td><span class="t-title">${esc(s.name)}</span><span class="t-sub">${esc(s.email)}${s.phone ? ' · ' + esc(s.phone) : ''}</span></td>
      <td>${statusPille(s.status)}</td>
      <td class="actions">
        <button class="btn sm ghost" data-sub="${esc(s.id)}">Ansehen</button>
        ${statusKnoepfe(s, true)}
      </td></tr>`).join('');
    return `<div class="head"><div><h1>Anfragen & Anmeldungen</h1><p>Aktualisiert sich von allein<span id="abgleichZeit">${abgleichZeit ? ', zuletzt um ' + abgleichZeit + ' Uhr' : ''}</span></p></div>
      ${canEdit() && subTab === 'archiv' && archiv.length ? '<button class="btn ghost" id="clearDone">Archiv leeren</button>' : ''}</div>
      <div class="filter"><div class="tabs" role="tablist">${reiter('neu', 'Neue', offen.length)}${reiter('archiv', 'Archiv', archiv.length)}</div>
        <input id="subSuche" type="search" aria-label="Anfragen durchsuchen" placeholder="Suchen: Name, E-Mail, Abteilung" value="${esc(subSuche)}" /></div>
      <div class="card">${liste.length ? table(['Eingang', 'Anliegen', 'Person', 'Status', ''], rows)
        : `<div class="empty">${subTab === 'neu' ? 'Keine offenen Anfragen.' : 'Das Archiv ist leer. Bearbeitete Anfragen landen hier.'}</div>`}<div class="empty" id="keinTreffer" hidden>Nichts gefunden.</div></div>`;
  }
  function wireAnfragen(c) {
    c.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { subTab = b.dataset.tab; render(); }));
    const feld = el('subSuche');
    if (!feld) return;
    const filtern = () => {
      subSuche = feld.value;
      const woerter = subSuche.toLowerCase().split(/\s+/).filter(Boolean);
      let sichtbar = 0;
      const zeilen = c.querySelectorAll('tr[data-suche]');
      zeilen.forEach((z) => { z.hidden = !woerter.every((w) => z.dataset.suche.indexOf(w) >= 0); if (!z.hidden) sichtbar++; });
      el('keinTreffer').hidden = sichtbar > 0 || !zeilen.length;
    };
    feld.addEventListener('input', filtern);
    filtern();
  }

  /* Abgleich mit der Datenbank: jede Minute und beim Zurückkehren in den Tab.
     Offene Fenster und Formulare werden dabei nie neu gezeichnet. */
  let gleichtAb = false;
  /* Eigene Änderungen an Anfragen: währenddessen kein Abgleich, eine vorher gestartete Antwort wird verworfen */
  let schreibt = 0, stempel = 0;
  async function anfragenAendern(arbeit) {
    schreibt++; stempel++;
    try { return await arbeit(); } finally { schreibt--; stempel++; }
  }
  async function abgleich() {
    if (gleichtAb || speichert || schreibt || document.hidden) return;
    gleichtAb = true;
    try {
      // Ohne Sitzung liefert die Datenbank leere Listen statt eines Fehlers
      if (!(await DB.angemeldet())) { toast('Du bist nicht mehr angemeldet. Bitte die Seite neu laden und neu anmelden.'); return; }
      // Zwei-Faktor-Anmeldung inzwischen eingeschaltet: Ohne Code liefert die Datenbank ebenfalls leere Listen
      const faktor = await DB.zweiFaktor();
      if (!faktor) return;
      if (faktor.codeFehlt) { toast('Bitte die Seite neu laden und den Code aus der Authenticator-App eingeben.'); return; }
      const stempelVorher = stempel, standVorher = DB.stand;
      const [liste, inhalt] = await Promise.all([DB.listSubmissions(), DB.peekContent()]);
      const fensterOffen = !el('modal') || !el('modal').hidden;
      if (liste && !schreibt && stempel === stempelVorher) {
        const bekannt = new Set(subs.map((s) => s.id));
        const neue = liste.filter((s) => s.status === 'neu' && !bekannt.has(s.id)).length;
        const anders = JSON.stringify(liste) !== JSON.stringify(subs);
        subs = liste;
        abgleichZeit = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
        nav();
        if (!fensterOffen && anders && (view === 'anfragen' || view === 'dashboard')) {
          const suchtGerade = document.activeElement && document.activeElement.id === 'subSuche';
          render();
          if (suchtGerade) { const f = el('subSuche'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        }
        if (el('abgleichZeit')) el('abgleichZeit').textContent = ', zuletzt um ' + abgleichZeit + ' Uhr';
        if (neue) toast(neue === 1 ? 'Eine neue Anfrage ist eingegangen' : neue + ' neue Anfragen sind eingegangen');
      }
      // Inhalte nur übernehmen, wenn gerade nichts bearbeitet wird, sonst greift der Schutz beim Speichern
      if (inhalt && inhalt.content && DB.stand === standVorher && inhalt.stand !== DB.stand && !fensterOffen && !speichert && view !== 'settings') {
        DB.stand = inhalt.stand;
        S.save(inhalt.content); C = S.load();
        if (COLLECTIONS[view] || view === 'pages' || view === 'kalender' || view === 'dashboard') render();
      }
    } finally { gleichtAb = false; }
  }

  function collection(cfg) {
    const list = C[cfg.key].slice().sort(cfg.sort || (() => 0));
    const rows = list.map((x) => `<tr>${cfg.cols.map((c) => `<td>${c.r(x)}</td>`).join('')}
      <td class="actions">${itemEditable(cfg.key, x)
        ? `${cfg.extraActions ? cfg.extraActions(x) : ''}<button class="btn sm ghost" data-edit="${esc(x.id)}">Bearbeiten</button><button class="btn sm danger" data-del="${esc(x.id)}">Löschen</button>`
        : `${cfg.extraActions ? '<span class="t-sub">nur lesen</span>' : '<span class="t-sub">nur lesen</span>'}`}</td></tr>`).join('');
    return `<div class="head"><div><h1>${cfg.label} verwalten</h1><p>${list.length} ${cfg.unit}</p></div>
      ${sectionEditable(cfg.key) ? `<button class="btn" id="addBtn">+ ${cfg.add}</button>` : ''}</div>
      <div class="card">${list.length ? table(cfg.cols.map((c) => c.h).concat(['']), rows) : '<div class="empty">Noch keine Einträge.</div>'}</div>`;
  }

  function pages() {
    const keys = Object.keys(C.pages);
    const rows = keys.map((k) => `<tr>
      <td><span class="t-sub" style="font-size:13px">${esc(k)}</span></td>
      <td><span class="t-title">${esc(C.pages[k].title)}</span></td>
      <td>${esc((C.pages[k].heading || '').slice(0, 60))}</td>
      <td class="actions">${sectionEditable('pages') ? `<button class="btn sm ghost" data-page="${esc(k)}">Bearbeiten</button>` : '<span class="t-sub">nur lesen</span>'}</td></tr>`).join('');
    return `<div class="head"><div><h1>Seiteninhalte</h1><p>Statische Texte der Website bearbeiten, inkl. Impressum und Datenschutz.</p></div></div>
      <div class="card">${table(['Seite / Slug', 'Titel', 'Überschrift', ''], rows)}</div>`;
  }

  function settings() {
    const s = C.settings;
    const f = (k, l, t) => `<div class="field"><label>${l}</label><input name="${k}" type="${t || 'text'}" value="${esc(s[k])}" /></div>`;
    return `<div class="head"><div><h1>Einstellungen</h1><p>Vereinsdaten, Adressen und Erscheinungsbild.</p></div></div>
    <form class="card" id="setForm" style="padding:26px">
      <div class="grid2">
        ${f('clubName', 'Kurzname')}${f('legalName', 'Vereinsname (rechtlich)')}
        ${f('longName', 'Langname')}${f('founded', 'Gegründet')}
        ${f('members', 'Mitgliederzahl')}${f('district', 'Stadtteil')}
        ${f('street', 'Straße (Postanschrift)')}${f('zip', 'PLZ')}
        ${f('city', 'Ort')}${f('email', 'E-Mail')}
        ${f('phone', 'Telefon')}${f('instagramHandle', 'Instagram-Handle')}
        ${f('instagram', 'Instagram-URL')}${f('groundName', 'Sportplatz, Name')}
        ${f('groundAddress', 'Sportplatz, Adresse')}${f('hallName', 'Halle, Name')}
        ${f('hallAddress', 'Halle, Adresse')}
        <div class="field"><label>Hero-Bereich</label><select name="heroStyle"><option value="foto"${s.heroStyle === 'foto' ? ' selected' : ''}>Mit Foto</option><option value="farbe"${s.heroStyle === 'farbe' ? ' selected' : ''}>Ohne Foto (Farbfläche)</option></select></div>
        <div class="field"><label>Vereinslogo</label><input name="logoUrl" value="${esc(s.logoUrl || '')}" placeholder="Datei hochladen oder Adresse eintragen"${canEdit() ? '' : ' disabled'} />${canEdit() ? uploadRow('logoUrl') : ''}${s.logoUrl ? `<img src="${esc(s.logoUrl)}" alt="" style="max-height:70px;margin-top:8px" />` : '<small>Ohne Logo wird das Platzhalter-Wappen angezeigt</small>'}</div>
        <div class="field"><label>Farbvariante</label><select name="palette">${['rotblau', 'rot', 'blau', 'dezent'].map((p) => `<option value="${p}"${s.palette === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
        <div class="field"><label>Headline-Schrift</label><select name="headline">${['oswald', 'anton', 'archivo'].map((p) => `<option value="${p}"${s.headline === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
      </div>
      ${canEdit() ? `<div style="display:flex;gap:10px;margin-top:22px">
        <button class="btn" type="submit">Speichern</button>
        ${isAdminRole() ? '<button class="btn danger" type="button" id="resetAll">Alle Inhalte zurücksetzen</button>' : ''}
      </div>` : '<p class="t-sub" style="margin-top:22px">Dein Zugang darf Einstellungen nur ansehen.</p>'}
    </form>`;
  }

  let profiles = [];
  let invites = [];
  let requests = [];
  let myProfile = null;
  const canEdit = () => !!(myProfile && (myProfile.role === 'admin' || myProfile.role === 'redaktion'));
  const myScope = () => ({
    depts: (myProfile && myProfile.scope_depts) || [],
    teams: (myProfile && myProfile.scope_teams) || []
  });
  const unscoped = () => { const s = myScope(); return !s.depts.length && !s.teams.length; };
  /* Darf dieser Bereich überhaupt bearbeitet werden? */
  const sectionEditable = (key) => {
    if (!canEdit()) return false;
    if (isAdminRole() || unscoped()) return true;
    return ['news', 'events', 'teams', 'depts', 'gallery'].indexOf(key) >= 0;
  };
  /* Darf dieser einzelne Eintrag bearbeitet werden? */
  const itemEditable = (key, x) => {
    if (!canEdit()) return false;
    if (isAdminRole() || unscoped()) return true;
    const s = myScope();
    if (key === 'teams') return s.teams.indexOf(x.slug || x.id) >= 0;
    if (key === 'depts') return s.depts.indexOf(x.slug) >= 0;
    if (key === 'news' || key === 'events') {
      const dep = C.depts.find((d) => d.name === x.category);
      return !!dep && s.depts.indexOf(dep.slug) >= 0;
    }
    if (key === 'gallery') return true;
    return false;
  };
  const scopeText = () => {
    const s = myScope();
    if (unscoped()) return 'alle Bereiche';
    const dn = s.depts.map((x) => { const d = C.depts.find((y) => y.slug === x); return d ? d.name : x; });
    const tn = s.teams.map((x) => { const t = C.teams.find((y) => (y.slug || y.id) === x); return t ? t.name : x; });
    return [dn.join(', '), tn.join(', ')].filter(Boolean).join(' · ');
  };
  const isAdminRole = () => !!(myProfile && myProfile.role === 'admin');

  const ROLE_LABEL = { admin: 'Admin', redaktion: 'Redaktion', lesen: 'Nur lesen' };
  const ROLE_INFO = 'Admin: alles inklusive Zugänge. Redaktion: Inhalte und Anfragen pflegen. Nur lesen: alles ansehen, nichts ändern.';

  function zugaenge() {
    const admin = myProfile && myProfile.role === 'admin';
    const rows = profiles.map((p) => `<tr>
      <td>${p.avatar_url ? `<img class="avatar-img" src="${esc(p.avatar_url)}" alt="" />` : `<span class="avatar">${esc((p.name || p.email || '?').charAt(0).toUpperCase())}</span>`}
        <span class="t-title" style="display:inline">${esc(p.name || '(ohne Namen)')}</span>
        <span class="t-sub">${esc(p.email || '')}${p.phone ? ' · ' + esc(p.phone) : ''}</span></td>
      <td>${esc(p.funktion || '—')}</td>
      <td><span class="pill">${esc(ROLE_LABEL[p.role] || p.role)}</span></td>
      <td>${p.approved ? '<span class="pill angenommen">freigeschaltet</span>' : '<span class="pill wartet">wartet auf Freigabe</span>'}</td>
      <td class="actions">${admin && p.id === myProfile.id ? `<button class="btn sm ghost" data-editp="${esc(p.id)}">Bearbeiten</button>` : admin ? `
        <button class="btn sm ghost" data-editp="${esc(p.id)}">Bearbeiten</button>
        <button class="btn sm ghost" data-role="${esc(p.id)}">${p.role === 'admin' ? 'Zu Redaktion' : 'Zu Admin'}</button>
        <button class="btn sm ${p.approved ? 'ghost' : 'ok'}" data-appr="${esc(p.id)}">${p.approved ? 'Sperren' : 'Freischalten'}</button>
        <button class="btn sm danger" data-delp="${esc(p.id)}">Löschen</button>` : '<span class="t-sub">nur Admins</span>'}</td>
    </tr>`).join('');

    const invRows = invites.map((i) => `<tr>
      <td><span class="t-title">${esc(i.name || '(ohne Namen)')}</span><span class="t-sub">${esc(i.email)}${i.phone ? ' · ' + esc(i.phone) : ''}</span></td>
      <td>${esc(i.funktion || '—')}</td>
      <td><span class="pill">${esc(ROLE_LABEL[i.role] || i.role)}</span></td>
      <td><span class="pill wartet">Konto fehlt noch</span></td>
      <td class="actions">${admin ? `<button class="btn sm ghost" data-editi="${esc(i.email)}">Bearbeiten</button>
        <button class="btn sm danger" data-deli="${esc(i.email)}">Zurückziehen</button>` : ''}</td>
    </tr>`).join('');

    return `<div class="head"><div><h1>Zugänge</h1><p>${profiles.length} Konten${invites.length ? ', ' + invites.length + ' offene Einladungen' : ''}</p></div>
      ${admin ? '<button class="btn" id="newInvite">+ Zugang anlegen</button>' : ''}</div>
      <div class="card">${(profiles.length || invites.length)
        ? table(['Person', 'Funktion', 'Rechte', 'Status', ''], rows + invRows)
        : '<div class="empty">Noch keine Zugänge.</div>'}</div>
      <p class="t-sub" style="margin-top:14px">${ROLE_INFO}${admin ? '' : ' Freischalten und Rechte ändern dürfen nur Admins.'}</p>
      ${admin && requests.length ? `<h4 class="group-title" style="margin-top:30px">Rechteanfragen</h4>
      <div class="card">${table(['Person', 'Wunsch', 'Bereiche', 'Begründung', 'Status', ''], requests.map((r) => `<tr>
        <td><span class="t-title">${esc(r.name || r.email || '')}</span><span class="t-sub">${esc(r.email || '')}</span></td>
        <td>${esc(ROLE_LABEL[r.wish_role] || r.wish_role || '')}</td>
        <td>${esc(r.wish_scope || '')}</td>
        <td>${esc(String(r.reason || '').slice(0, 80))}</td>
        <td><span class="pill ${r.status === 'genehmigt' ? 'angenommen' : r.status === 'abgelehnt' ? 'abgelehnt' : 'wartet'}">${esc(r.status)}</span></td>
        <td class="actions">${r.status === 'offen' ? `<button class="btn sm ok" data-reqok="${esc(r.id)}">Genehmigen</button>
          <button class="btn sm danger" data-reqno="${esc(r.id)}">Ablehnen</button>` : ''}</td>
      </tr>`).join(''))}</div>
      <p class="t-sub" style="margin-top:10px">Genehmigen setzt die gewünschte Rechtestufe. Bereiche danach im Profil anhaken.</p>` : ''}`;
  }

  const hasScope = () => DB.features.scope;
  const hasRequests = () => DB.features.requests;

  function scopeFields(p) {
    if (!hasScope()) {
      return '<p class="t-sub">Zuständigkeiten pro Abteilung und Mannschaft sind noch nicht eingerichtet. Dafür einmal <b>supabase-zustaendigkeit.sql</b> im Supabase SQL Editor ausführen.</p>';
    }
    const sd = (p.scope_depts || []), st = (p.scope_teams || []);
    return `<div class="field"><label>Zuständig für Abteilungen</label>
        <div class="chips">${C.depts.map((d) => `<label class="chip"><input type="checkbox" name="scope_depts" value="${esc(d.slug)}"${sd.indexOf(d.slug) >= 0 ? ' checked' : ''} /> ${esc(d.name)}</label>`).join('')}</div></div>
      <div class="field"><label>Zuständig für Mannschaften</label>
        <div class="chips">${C.teams.map((t) => `<label class="chip"><input type="checkbox" name="scope_teams" value="${esc(t.slug || t.id)}"${st.indexOf(t.slug || t.id) >= 0 ? ' checked' : ''} /> ${esc(t.name)}</label>`).join('')}</div>
        <small>Nichts angehakt bedeutet: zuständig für alles. Mit Auswahl darf die Person nur diese Bereiche bearbeiten, alles andere nur ansehen.</small></div>`;
  }

  let zweiFaktor = { geraete: [], codeFehlt: false };
  function zweiFaktorKarte() {
    const g = zweiFaktor.geraete;
    return `<p><span class="pill ${g.length ? 'angenommen' : 'wartet'}">${g.length ? 'eingeschaltet' : 'ausgeschaltet'}</span></p>
      ${g.map((x) => `<p style="margin-top:12px">${esc(x.friendly_name || 'Gerät')} <span class="t-sub">seit ${dt(x.created_at)}</span>
        <button class="btn ghost sm" type="button" data-zfweg="${esc(x.id)}">Entfernen</button></p>`).join('')}
      ${g.length === 1 ? '<p class="t-sub" style="margin-top:12px">Tipp: Richte ein zweites Gerät ein. Geht das einzige verloren, kommst du sonst nicht mehr allein in deinen Zugang.</p>' : ''}
      ${g.length < 5 ? `<button class="btn" type="button" id="zfNeu" style="margin-top:14px">${g.length ? 'Weiteres Gerät einrichten' : 'Einrichten'}</button>` : ''}`;
  }
  function wireZweiFaktor() {
    const karte = el('zfKarte');
    if (!karte) return;
    const neu = async (text) => {
      zweiFaktor = (await DB.zweiFaktor()) || zweiFaktor;
      if (zweiFaktor.codeFehlt) { location.reload(); return; }
      if (!karte.isConnected) return;
      karte.innerHTML = zweiFaktorKarte(); wireZweiFaktor(); if (text) toast(text);
    };
    karte.querySelectorAll('[data-zfweg]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(zweiFaktor.geraete.length > 1 ? 'Dieses Gerät entfernen?' : 'Zwei-Faktor-Anmeldung ausschalten? Dann reicht wieder das Passwort allein.')) return;
      b.disabled = true;
      const res = await DB.faktorWeg(b.dataset.zfweg);
      await neu(res.ok ? 'Gerät entfernt' : 'Nicht entfernt: ' + res.error);
    }));
    const knopf = el('zfNeu');
    if (knopf) knopf.addEventListener('click', async () => {
      knopf.disabled = true;
      const f = await DB.faktorNeu('Gerät vom ' + new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'medium' }));
      if (!f.ok) { knopf.disabled = false; toast('Einrichten nicht möglich: ' + f.error); return; }
      if (!karte.isConnected) return;
      karte.innerHTML = `<form id="zfForm"><p>1. Scanne den Code mit einer Authenticator-App, zum Beispiel Google Authenticator.</p>
        <img id="zfQr" alt="QR-Code für die Authenticator-App" width="200" height="200" style="background:#fff;padding:10px;margin:14px 0" />
        <p class="t-sub">Am Handy ohne zweiten Bildschirm: Diesen Schlüssel in der App eintragen. Niemandem zeigen.<br><b style="overflow-wrap:anywhere">${esc(f.schluessel)}</b></p>
        <p style="margin:18px 0 10px">2. Gib den Code ein, den die App anzeigt.</p>${codeFeld}
        <button class="btn" type="submit">Einschalten</button> <button class="btn ghost" type="button" id="zfAb">Abbrechen</button></form>`;
      el('zfQr').src = f.qr;
      el('zfAb').addEventListener('click', async () => { await DB.faktorWeg(f.id); neu(); });
      el('zfForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const b = el('zfForm').querySelector('[type=submit]');
        if (b.disabled) return;
        b.disabled = true;
        if (await codePruefen([f.id])) neu('Zwei-Faktor-Anmeldung ist eingeschaltet'); else b.disabled = false;
      });
    });
  }
  function meineRechte() {
    const p = myProfile || {};
    const meine = requests.filter((r) => r.user_id === p.id);
    return `<div class="head"><div><h1>Meine Rechte</h1><p>Angemeldet als ${esc(p.email || '')}</p></div></div>
      <div class="tiles">
        <div class="tile"><b style="font-size:22px">${esc(ROLE_LABEL[p.role] || p.role || '')}</b><span>Rechtestufe</span></div>
        <div class="tile"><b style="font-size:22px">${esc(p.funktion || '—')}</b><span>Funktion im Verein</span></div>
        <div class="tile"><b style="font-size:18px">${esc(scopeText())}</b><span>Zuständig für</span></div>
      </div>
      <div class="head" style="margin:30px 0 14px"><div><h1 style="font-size:22px">Passwort ändern</h1></div></div>
      <form class="card" id="pwForm" style="padding:24px">${passwortFelder}</form>
      <div class="head" style="margin:30px 0 14px"><div><h1 style="font-size:22px">Zwei-Faktor-Anmeldung</h1>
        <p>Zusätzlich zum Passwort fragt die Anmeldung dann nach einem Code aus einer Authenticator-App.</p></div></div>
      <div class="card" id="zfKarte" style="padding:24px">${zweiFaktorKarte()}</div>
      <div class="head" style="margin:30px 0 14px"><div><h1 style="font-size:22px">Mehr Rechte anfragen</h1>
        <p>Die Anfrage geht an die Admins des Vereins.</p></div></div>
      ${!hasRequests() ? '<div class="card" style="padding:24px"><p>Rechteanfragen sind noch nicht eingerichtet. Dafür einmal <b>supabase-zustaendigkeit.sql</b> im Supabase SQL Editor ausführen.</p></div>' : `
      <form class="card" id="reqForm" style="padding:24px">
        <div class="grid2">
          <div class="field"><label>Gewünschte Rechtestufe</label><select name="wish_role">${Object.keys(ROLE_LABEL).map((r) => `<option value="${r}"${p.role === r ? ' selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Gewünschte Abteilungen</label>
          <div class="chips">${C.depts.map((d) => `<label class="chip"><input type="checkbox" name="wish_depts" value="${esc(d.name)}" /> ${esc(d.name)}</label>`).join('')}</div></div>
        <div class="field"><label>Gewünschte Mannschaften</label>
          <div class="chips">${C.teams.map((t) => `<label class="chip"><input type="checkbox" name="wish_teams" value="${esc(t.name)}" /> ${esc(t.name)}</label>`).join('')}</div>
          <small>Nichts auswählen bedeutet: Rechte für alle Bereiche.</small></div>
        <div class="field"><label>Begründung</label><textarea name="reason" style="min-height:90px" placeholder="Warum brauchst du die Rechte?"></textarea></div>
        <button class="btn" type="submit">Anfrage senden</button>
      </form>`}
      ${meine.length ? `<h4 class="group-title" style="margin-top:30px">Meine Anfragen</h4>
      <div class="card">${table(['Gestellt', 'Wunsch', 'Bereiche', 'Status'], meine.map((r) => `<tr>
        <td>${dt(r.created_at)}</td><td>${esc(ROLE_LABEL[r.wish_role] || r.wish_role || '')}</td>
        <td>${esc(r.wish_scope || '')}</td>
        <td><span class="pill ${r.status === 'genehmigt' ? 'angenommen' : r.status === 'abgelehnt' ? 'abgelehnt' : 'wartet'}">${esc(r.status)}</span></td>
      </tr>`).join(''))}</div>` : ''}`;
  }

  function editProfile(p) {
    const ich = p.id === myProfile.id; // eigene Rechte nicht ändern, sonst sperrt man sich aus
    const body = `<form id="profForm">
      <div class="grid2">
        <div class="field"><label>Name</label><input name="name" value="${esc(p.name || '')}" /></div>
        <div class="field"><label>Funktion im Verein</label><input name="funktion" value="${esc(p.funktion || '')}" placeholder="z. B. Jugendleiter" /></div>
        <div class="field"><label>E-Mail (Login)</label><input value="${esc(p.email || '')}" disabled /></div>
        <div class="field"><label>Telefon</label><input name="phone" value="${esc(p.phone || '')}" /></div>
        <div class="field"><label>Foto</label><input name="avatar_url" value="${esc(p.avatar_url || '')}" placeholder="Datei hochladen oder Adresse" />${uploadRow('avatar_url')}</div>
        ${ich ? '' : `<div class="field"><label>Rechte</label><select name="role">${Object.keys(ROLE_LABEL).map((r) => `<option value="${r}"${p.role === r ? ' selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></div>
        <label class="check" style="align-self:end"><input type="checkbox" name="approved"${p.approved ? ' checked' : ''} /> Zugang freigeschaltet</label>`}
      </div>
      ${ich ? '' : scopeFields(p)}
      <p class="t-sub">${ROLE_INFO}</p>
    </form>`;
    openModal('Zugang bearbeiten', body, '<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>');
    el('mCancel').addEventListener('click', closeModal);
    wireUploads('profForm', 'profile');
    el('mSave').addEventListener('click', async () => {
      const fd = new FormData(el('profForm'));
      const patch = {
        name: String(fd.get('name') || ''), funktion: String(fd.get('funktion') || ''),
        phone: String(fd.get('phone') || ''),
        avatar_url: String(fd.get('avatar_url') || '')
      };
      if (!ich) { patch.role = String(fd.get('role')); patch.approved = fd.get('approved') === 'on'; }
      if (!ich && hasScope()) {
        patch.scope_depts = fd.getAll('scope_depts').map(String);
        patch.scope_teams = fd.getAll('scope_teams').map(String);
      }
      const res = await DB.setProfile(p.id, patch);
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      profiles = (await DB.listProfiles()) || profiles;
      closeModal(); render(); toast('Zugang gespeichert');
    });
  }

  function editInvite(inv) {
    const isNew = !inv;
    const i = inv || { email: '', name: '', phone: '', funktion: '', role: 'redaktion' };
    const body = `<form id="invForm">
      <div class="grid2">
        <div class="field"><label>Name</label><input name="name" value="${esc(i.name || '')}" /></div>
        <div class="field"><label>Funktion im Verein</label><input name="funktion" value="${esc(i.funktion || '')}" placeholder="z. B. 2. Kassierer" /></div>
        <div class="field"><label>E-Mail</label><input name="email" type="email" value="${esc(i.email || '')}"${isNew ? '' : ' disabled'} /></div>
        <div class="field"><label>Telefon</label><input name="phone" value="${esc(i.phone || '')}" /></div>
        <div class="field"><label>Rechte</label><select name="role">${Object.keys(ROLE_LABEL).map((r) => `<option value="${r}"${i.role === r ? ' selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select></div>
      </div>
      ${scopeFields(i)}
      <p class="t-sub">So geht es weiter: 1. In Supabase unter Authentication, Users, „Add user“ ein Konto mit genau dieser E-Mail anlegen. 2. Danach hier auf „Freischalten“ klicken. Name, Funktion und Rechte werden übernommen.</p>
    </form>`;
    openModal(isNew ? 'Zugang anlegen' : 'Einladung bearbeiten', body,
      '<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>');
    el('mCancel').addEventListener('click', closeModal);
    el('mSave').addEventListener('click', async () => {
      const fd = new FormData(el('invForm'));
      const mail = String(fd.get('email') || i.email || '').trim();
      if (!mail) { toast('Bitte eine E-Mail eintragen'); return; }
      const res = await DB.addInvite({
        email: mail, name: String(fd.get('name') || ''), phone: String(fd.get('phone') || ''),
        funktion: String(fd.get('funktion') || ''), role: String(fd.get('role')),
        scope_depts: hasScope() ? fd.getAll('scope_depts').map(String) : [],
        scope_teams: hasScope() ? fd.getAll('scope_teams').map(String) : []
      });
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      invites = (await DB.listInvites()) || invites;
      closeModal(); render(); toast('Zugang vorbereitet');
    });
  }

  /* ---------- Interner Abteilungsbereich ---------- */
  let internRows = { members: [], internal_docs: [], tasks: [] };
  let internDept = '';
  let internTeam = '';

  const INTERN = {
    mitglieder: {
      table: 'members', label: 'Mitglieder', unit: 'Mitglieder', add: 'Neues Mitglied', order: 'last_name',
      cols: [
        { h: 'Name', r: (x) => `<span class="t-title">${esc(x.last_name)}, ${esc(x.first_name)}</span><span class="t-sub">${esc(x.email || '')}${x.phone ? ' · ' + esc(x.phone) : ''}</span>` },
        { h: 'Mannschaft', r: (x) => x.team ? esc(teamName(x.team)) : '<span class="t-sub">abteilungsweit</span>' },
        { h: 'Geburtsdatum', r: (x) => x.birthdate ? dt(x.birthdate) : '—' },
        { h: 'Mitglied seit', r: (x) => x.member_since ? dt(x.member_since) : '—' },
        { h: 'Status', r: (x) => `<span class="pill ${x.status === 'aktiv' ? 'angenommen' : x.status === 'ausgetreten' ? 'abgelehnt' : 'wartet'}">${esc(x.status)}</span>` }
      ],
      fields: [
        { k: 'first_name', l: 'Vorname', t: 'text' }, { k: 'last_name', l: 'Nachname', t: 'text' },
        { k: 'birthdate', l: 'Geburtsdatum', t: 'date' },
        { k: 'email', l: 'E-Mail', t: 'text' }, { k: 'phone', l: 'Telefon', t: 'text' },
        { k: 'address', l: 'Adresse', t: 'text' }, { k: 'member_since', l: 'Mitglied seit', t: 'date' },
        { k: 'status', l: 'Status', t: 'select', o: ['aktiv', 'passiv', 'ausgetreten'] },
        { k: 'fee_note', l: 'Beitrag / Hinweis', t: 'text' }, { k: 'notes', l: 'Notizen', t: 'area' }
      ]
    },
    intern: {
      table: 'internal_docs', label: 'Interne Ablage', unit: 'Dokumente', add: 'Neues Dokument', order: 'created_at',
      cols: [
        { h: 'Titel', r: (x) => `<span class="t-title">${esc(x.title)}</span><span class="t-sub">${esc(x.note || '')}</span>` },
        { h: 'Kategorie', r: (x) => `<span class="pill">${esc(x.category || 'Sonstiges')}</span>` },
        { h: 'Mannschaft', r: (x) => x.team ? esc(teamName(x.team)) : '<span class="t-sub">abteilungsweit</span>' },
        { h: 'Datei', r: (x) => !x.url ? '—'
          : String(x.url).indexOf('intern:') === 0
            ? `<button class="btn sm ghost" data-open="${esc(x.url)}">öffnen</button>`
            : `<a href="${esc(x.url)}" target="_blank" rel="noopener">öffnen</a>` },
        { h: 'Angelegt', r: (x) => dt(x.created_at) }
      ],
      fields: [
        { k: 'title', l: 'Titel', t: 'text' },
        { k: 'category', l: 'Kategorie', t: 'select', o: ['Protokolle', 'Verträge', 'Anträge', 'Abrechnungen', 'Trainingsplanung', 'Sonstiges'] },
        { k: 'url', l: 'Datei', t: 'text' }, { k: 'note', l: 'Notiz', t: 'area' }
      ]
    },
    aufgaben: {
      table: 'tasks', label: 'Aufgaben', unit: 'Aufgaben', add: 'Neue Aufgabe', order: 'due_date',
      cols: [
        { h: 'Aufgabe', r: (x) => `<span class="t-title">${esc(x.title)}</span><span class="t-sub">${esc(String(x.description || '').slice(0, 70))}</span>` },
        { h: 'Mannschaft', r: (x) => x.team ? esc(teamName(x.team)) : '<span class="t-sub">abteilungsweit</span>' },
        { h: 'Zuständig', r: (x) => esc(x.assignee || '—') },
        { h: 'Fällig', r: (x) => x.due_date ? dt(x.due_date) : '—' },
        { h: 'Status', r: (x) => `<span class="pill ${x.status === 'erledigt' ? 'angenommen' : x.status === 'in Arbeit' ? 'wartet' : 'neu'}">${esc(x.status)}</span>` }
      ],
      fields: [
        { k: 'title', l: 'Aufgabe', t: 'text' }, { k: 'assignee', l: 'Zuständig', t: 'text' },
        { k: 'due_date', l: 'Fällig bis', t: 'date' },
        { k: 'status', l: 'Status', t: 'select', o: ['offen', 'in Arbeit', 'erledigt'] },
        { k: 'priority', l: 'Priorität', t: 'select', o: ['normal', 'hoch', 'dringend'] },
        { k: 'description', l: 'Beschreibung', t: 'area' }
      ]
    }
  };

  const deptName = (slug) => { const d = C.depts.find((x) => x.slug === slug); return d ? d.name : slug; };
  const teamName = (slug) => { const t = C.teams.find((x) => (x.slug || x.id) === slug); return t ? t.name : slug; };
  const teamDeptSlug = (t) => { const d = C.depts.find((x) => x.name === t.dept); return d ? d.slug : ''; };

  /* Abteilungen, die dieser Zugang sehen darf, inklusive der Abteilungen eigener Mannschaften */
  const meineDepts = () => {
    const s = myScope();
    if (isAdminRole() || unscoped()) return C.depts.map((d) => d.slug);
    const ausTeams = C.teams.filter((t) => s.teams.indexOf(t.slug || t.id) >= 0).map(teamDeptSlug);
    return [...new Set(s.depts.concat(ausTeams).filter(Boolean))];
  };
  /* Mannschaften einer Abteilung, die dieser Zugang bearbeiten darf */
  const meineTeams = (deptSlug) => {
    const s = myScope();
    const inDept = C.teams.filter((t) => teamDeptSlug(t) === deptSlug);
    if (isAdminRole() || unscoped() || s.depts.indexOf(deptSlug) >= 0) return inDept.map((t) => t.slug || t.id);
    return inDept.filter((t) => s.teams.indexOf(t.slug || t.id) >= 0).map((t) => t.slug || t.id);
  };
  /* Darf der Zugang in dieser Abteilung auch abteilungsweite Einträge pflegen? */
  const darfAbteilungsweit = (deptSlug) => {
    const s = myScope();
    return isAdminRole() || unscoped() || s.depts.indexOf(deptSlug) >= 0;
  };

  function internView(key) {
    const cfg = INTERN[key];
    if (!DB.features.intern) {
      return `<div class="head"><div><h1>${cfg.label}</h1><p>Noch nicht eingerichtet. Bitte <b>supabase-abteilungen.sql</b> im Supabase SQL Editor ausführen.</p></div></div>`;
    }
    const depts = meineDepts();
    if (!internDept || depts.indexOf(internDept) < 0) internDept = depts[0] || '';
    const teams = meineTeams(internDept);
    const abteilungsweit = darfAbteilungsweit(internDept);
    if (internTeam && internTeam !== '__alle' && teams.indexOf(internTeam) < 0) internTeam = '';
    if (abteilungsweit && internTeam === '') internTeam = '__alle';
    if (!abteilungsweit) {
      if (internTeam === '__alle' || !internTeam) internTeam = teams[0] || '';
    }
    const rows = (internRows[cfg.table] || []).filter((x) => {
      if (x.dept !== internDept) return false;
      if (internTeam === '__alle') return true;
      if (internTeam) return (x.team || '') === internTeam;
      return !x.team;
    });
    const darf = canEdit() && (abteilungsweit || (internTeam && teams.indexOf(internTeam) >= 0));
    const body = rows.map((x) => `<tr>${cfg.cols.map((c) => `<td>${c.r(x)}</td>`).join('')}
      <td class="actions">${darf ? `<button class="btn sm ghost" data-iedit="${esc(x.id)}">Bearbeiten</button>
        <button class="btn sm danger" data-idel="${esc(x.id)}">Löschen</button>` : '<span class="t-sub">nur lesen</span>'}</td></tr>`).join('');
    return `<div class="head">
        <div><h1>${cfg.label}</h1><p>${rows.length} ${cfg.unit} · ${esc(deptName(internDept) || 'keine Abteilung')}${internTeam === '__alle' ? ', alle Mannschaften' : internTeam ? ', ' + esc(teamName(internTeam)) : ', abteilungsweit'} · nur intern, nicht auf der Website</p></div>
        <div style="display:flex;gap:10px;align-items:center">
          <select id="deptPick" class="deptpick">${depts.map((d) => `<option value="${esc(d)}"${d === internDept ? ' selected' : ''}>${esc(deptName(d))}</option>`).join('')}</select>
          <select id="teamPick" class="deptpick">
            ${abteilungsweit ? `<option value="__alle"${internTeam === '__alle' ? ' selected' : ''}>Alle Mannschaften</option>
            <option value=""${internTeam === '' ? ' selected' : ''}>Abteilung allgemein</option>` : ''}
            ${teams.map((t) => `<option value="${esc(t)}"${t === internTeam ? ' selected' : ''}>${esc(teamName(t))}</option>`).join('')}
          </select>
          ${key === 'aufgaben' ? `<button class="btn ghost" id="modeToggle">${boardMode === 'board' ? 'Als Liste' : 'Als Board'}</button>` : ''}
          ${darf ? `<button class="btn" id="internAdd">+ ${cfg.add}</button>` : ''}
        </div>
      </div>
      ${key === 'aufgaben' && boardMode === 'board'
        ? taskBoard(rows, darf)
        : `<div class="card">${rows.length ? table(cfg.cols.map((c) => c.h).concat(['']), body) : '<div class="empty">Noch keine Einträge in dieser Abteilung.</div>'}</div>`}`;
  }

  function internEdit(key, row) {
    const cfg = INTERN[key];
    const isNew = !row;
    const x = row || {};
    const f = (fd) => cfg.fields.map((fl) => {
      const v = x[fl.k] == null ? '' : x[fl.k];
      if (fl.t === 'area') return `<div class="field"><label>${fl.l}</label><textarea name="${fl.k}" style="min-height:90px">${esc(v)}</textarea></div>`;
      if (fl.t === 'select') return `<div class="field"><label>${fl.l}</label><select name="${fl.k}">${fl.o.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
      const up = fl.k === 'url' ? uploadRow('url') : '';
      return `<div class="field"><label>${fl.l}</label><input name="${fl.k}" type="${fl.t}" value="${esc(v)}" />${up}</div>`;
    }).join('');
    openModal(isNew ? cfg.add : cfg.label + ' bearbeiten',
      `<form id="internForm"><div class="grid2">${f()}</div>
        <div class="field"><label>Mannschaft</label><select name="__team">
          ${darfAbteilungsweit(internDept) ? `<option value=""${!(x.team || (internTeam !== '__alle' ? internTeam : '')) ? ' selected' : ''}>Abteilung allgemein</option>` : ''}
          ${meineTeams(internDept).map((t) => { const sel = (x.team || (internTeam !== '__alle' ? internTeam : '')) === t; return `<option value="${esc(t)}"${sel ? ' selected' : ''}>${esc(teamName(t))}</option>`; }).join('')}
        </select></div>
        <p class="t-sub">Abteilung: <b>${esc(deptName(internDept))}</b>. Diese Daten liegen nur im Admin-Bereich, Dateien in einem privaten Speicher mit zeitlich begrenzten Links.</p></form>`,
      '<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>');
    el('mCancel').addEventListener('click', closeModal);
    wireUploads('internForm', 'intern/' + cfg.table);
    el('mSave').addEventListener('click', async () => {
      const fd = new FormData(el('internForm'));
      const gewaehlt = String(fd.get('__team') || '');
      const patch = { dept: internDept, team: gewaehlt || null };
      cfg.fields.forEach((fl) => {
        const v = String(fd.get(fl.k) == null ? '' : fd.get(fl.k));
        patch[fl.k] = (fl.t === 'date' && !v) ? null : v;
      });
      const res = isNew
        ? await DB.addRow(cfg.table, patch)
        : await DB.updateRow(cfg.table, x.id, patch);
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      internRows[cfg.table] = (await DB.rows(cfg.table, cfg.order)) || internRows[cfg.table];
      closeModal(); render(); toast('Gespeichert');
    });
  }

  /* ---------- Aufgaben-Board ---------- */
  let boardMode = 'board';
  const SPALTEN = ['offen', 'in Arbeit', 'erledigt'];

  function taskBoard(rows, darf) {
    const karte = (t) => `<article class="tcard${t.priority === 'dringend' ? ' tcard--rot' : t.priority === 'hoch' ? ' tcard--gelb' : ''}"
        draggable="${darf ? 'true' : 'false'}" data-task="${esc(t.id)}">
      <strong>${esc(t.title)}</strong>
      ${t.description ? `<p>${esc(String(t.description).slice(0, 120))}</p>` : ''}
      <div class="tcard__meta">
        ${t.assignee ? `<span class="pill">${esc(t.assignee)}</span>` : ''}
        ${t.team ? `<span class="pill">${esc(teamName(t.team))}</span>` : ''}
        ${t.due_date ? `<span class="pill ${new Date(t.due_date) < new Date() && t.status !== 'erledigt' ? 'neu' : 'wartet'}">${dt(t.due_date)}</span>` : ''}
      </div>
      ${darf ? `<div class="tcard__act">
        <button class="btn sm ghost" data-iedit="${esc(t.id)}">Bearbeiten</button>
        ${SPALTEN.filter((s) => s !== t.status).map((s) => `<button class="btn sm ghost" data-move="${esc(t.id)}" data-to="${esc(s)}">→ ${esc(s)}</button>`).join('')}
      </div>` : ''}
    </article>`;

    return `<div class="board">${SPALTEN.map((s) => {
      const inSpalte = rows.filter((t) => (t.status || 'offen') === s);
      return `<section class="bcol" data-col="${esc(s)}">
        <header><b>${esc(s)}</b><span>${inSpalte.length}</span></header>
        <div class="bcol__body">${inSpalte.map(karte).join('') || '<p class="bcol__leer">keine Aufgaben</p>'}</div>
      </section>`;
    }).join('')}</div>`;
  }

  /* ---------- Terminkalender ---------- */
  let calMonth = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();

  function kalenderEintraege() {
    const list = [];
    (C.events || []).forEach((e) => list.push({ date: e.date, time: e.time, title: e.title, art: 'Termin', extra: e.place || '' }));
    (C.teams || []).forEach((t) => (t.matches || []).forEach((m) => {
      if (!m.date) return;
      list.push({
        date: m.date, time: m.time, art: 'Spiel', extra: t.name,
        title: (m.opponent || 'Gegner offen') + (m.home === 'auswaerts' ? ' (A)' : ' (H)')
      });
    }));
    (internRows.tasks || []).forEach((t) => {
      if (!t.due_date || t.status === 'erledigt') return;
      list.push({ date: t.due_date, time: '', art: 'Aufgabe', title: t.title, extra: t.assignee || '' });
    });
    return list;
  }

  function kalender() {
    const eintraege = kalenderEintraege();
    const erster = new Date(calMonth.y, calMonth.m, 1);
    const tage = new Date(calMonth.y, calMonth.m + 1, 0).getDate();
    const start = (erster.getDay() + 6) % 7;
    const monatsName = erster.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    const zellen = [];
    for (let i = 0; i < start; i++) zellen.push('<div class="cday cday--leer"></div>');
    for (let d = 1; d <= tage; d++) {
      const iso = calMonth.y + '-' + String(calMonth.m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const istHeute = iso === heute();
      const drin = eintraege.filter((x) => String(x.date).slice(0, 10) === iso);
      zellen.push(`<div class="cday${istHeute ? ' cday--heute' : ''}">
        <span class="cday__nr">${d}</span>
        ${drin.map((x) => `<span class="cev cev--${x.art === 'Spiel' ? 'spiel' : x.art === 'Aufgabe' ? 'aufgabe' : 'termin'}" title="${esc(x.art + ': ' + x.title + (x.extra ? ' · ' + x.extra : ''))}">
          ${x.time ? esc(x.time) + ' ' : ''}${esc(x.title)}</span>`).join('')}
      </div>`);
    }
    const kommend = eintraege.filter((x) => String(x.date) >= heute())
      .sort((a2, b2) => String(a2.date).localeCompare(String(b2.date))).slice(0, 8);
    return `<div class="head">
        <div><h1>Terminkalender</h1><p>Termine, Spiele und Aufgabenfristen an einem Ort</p></div>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="btn ghost sm" id="calPrev">←</button>
          <b style="min-width:170px;text-align:center">${esc(monatsName)}</b>
          <button class="btn ghost sm" id="calNext">→</button>
          <button class="btn ghost sm" id="calToday">Heute</button>
        </div>
      </div>
      <div class="card" style="padding:18px">
        <div class="cgrid cgrid--head">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<div>${t}</div>`).join('')}</div>
        <div class="cgrid">${zellen.join('')}</div>
        <div class="clegend"><span class="cev cev--termin">Termin</span><span class="cev cev--spiel">Spiel</span><span class="cev cev--aufgabe">Aufgabe</span></div>
      </div>
      <h4 class="group-title" style="margin-top:26px">Als Nächstes</h4>
      <div class="card">${kommend.length ? table(['Datum', 'Art', 'Was', 'Wer / Wo'], kommend.map((x) => `<tr>
        <td>${dt(x.date)}${x.time ? ' · ' + esc(x.time) : ''}</td>
        <td><span class="pill">${esc(x.art)}</span></td>
        <td><span class="t-title">${esc(x.title)}</span></td>
        <td>${esc(x.extra || '')}</td></tr>`).join('')) : '<div class="empty">Keine kommenden Einträge.</div>'}</div>`;
  }

  /* ---------- Kader und Spielplan ---------- */
  function kaderEditor(team) {
    const roster = (team.roster || []).slice();
    const matches = (team.matches || []).slice();

    const rosterRow = (p, i) => `<tr>
      <td><input value="${esc(p.nr || '')}" data-r="${i}" data-f="nr" style="width:60px" /></td>
      <td><input value="${esc(p.name || '')}" data-r="${i}" data-f="name" /></td>
      <td><input value="${esc(p.position || '')}" data-r="${i}" data-f="position" placeholder="Tor, Abwehr, Mittelfeld, Sturm" /></td>
      <td class="actions"><button class="btn sm danger" type="button" data-rdel="${i}">Entfernen</button></td>
    </tr>`;

    const matchRow = (m, i) => `<tr>
      <td><input type="date" value="${esc(m.date || '')}" data-m="${i}" data-f="date" /></td>
      <td><input value="${esc(m.time || '')}" data-m="${i}" data-f="time" placeholder="15:00" style="width:80px" /></td>
      <td><input value="${esc(m.opponent || '')}" data-m="${i}" data-f="opponent" placeholder="Gegner" /></td>
      <td><select data-m="${i}" data-f="home"><option value="heim"${m.home !== 'auswaerts' ? ' selected' : ''}>Heim</option><option value="auswaerts"${m.home === 'auswaerts' ? ' selected' : ''}>Auswärts</option></select></td>
      <td><input value="${esc(m.result || '')}" data-m="${i}" data-f="result" placeholder="3:1" style="width:80px" /></td>
      <td class="actions"><button class="btn sm danger" type="button" data-mdel="${i}">Entfernen</button></td>
    </tr>`;

    function draw() {
      el('kaderBody').innerHTML = `
        <h4 class="group-title" style="margin-top:0">Kader (${roster.length})</h4>
        <div class="card"><table><thead><tr><th>Nr.</th><th>Name</th><th>Position</th><th></th></tr></thead>
          <tbody>${roster.map(rosterRow).join('') || '<tr><td colspan="4" class="empty">Noch keine Spieler</td></tr>'}</tbody></table></div>
        <button class="btn ghost sm" type="button" id="addPlayer" style="margin-top:10px">+ Spieler</button>

        <h4 class="group-title">Spielplan (${matches.length})</h4>
        <div class="card"><table><thead><tr><th>Datum</th><th>Zeit</th><th>Gegner</th><th>Ort</th><th>Ergebnis</th><th></th></tr></thead>
          <tbody>${matches.map(matchRow).join('') || '<tr><td colspan="6" class="empty">Noch keine Spiele</td></tr>'}</tbody></table></div>
        <button class="btn ghost sm" type="button" id="addMatch" style="margin-top:10px">+ Spiel</button>
        <p class="t-sub" style="margin-top:14px">Kader und Spielplan erscheinen auf der Mannschaftsseite der Website.</p>`;

      el('addPlayer').addEventListener('click', () => { roster.push({ nr: '', name: '', position: '' }); draw(); });
      el('addMatch').addEventListener('click', () => { matches.push({ date: '', time: '', opponent: '', home: 'heim', result: '' }); draw(); });
      el('kaderBody').querySelectorAll('[data-rdel]').forEach((b) => b.addEventListener('click', () => { roster.splice(Number(b.dataset.rdel), 1); draw(); }));
      el('kaderBody').querySelectorAll('[data-mdel]').forEach((b) => b.addEventListener('click', () => { matches.splice(Number(b.dataset.mdel), 1); draw(); }));
      el('kaderBody').querySelectorAll('[data-r]').forEach((i) => i.addEventListener('input', () => { roster[Number(i.dataset.r)][i.dataset.f] = i.value; }));
      el('kaderBody').querySelectorAll('[data-m]').forEach((i) => i.addEventListener('change', () => { matches[Number(i.dataset.m)][i.dataset.f] = i.value; }));
      el('kaderBody').querySelectorAll('[data-m]').forEach((i) => i.addEventListener('input', () => { matches[Number(i.dataset.m)][i.dataset.f] = i.value; }));
    }

    openModal('Kader & Spielplan: ' + team.name, '<div id="kaderBody"></div>',
      '<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>');
    draw();
    el('mCancel').addEventListener('click', closeModal);
    el('mSave').addEventListener('click', () => {
      aendere((n) => {
        const t = n.teams.find((x) => x.id === team.id);
        if (!t) { toast('Diese Mannschaft gibt es nicht mehr'); return false; }
        t.roster = roster.filter((p) => p.name); t.matches = matches.filter((m) => m.date || m.opponent);
      }, 'Kader und Spielplan gespeichert', () => {
        const jetzt = C.teams.find((x) => x.id === team.id) || {};
        // Feste Reihenfolge der Felder, die Datenbank sortiert sie um
        const wert = (liste, felder) => JSON.stringify((liste || []).map((x) => felder.map((k) => x[k] || '')));
        const gleich = (k, felder) => wert(jetzt[k], felder) === wert(team[k], felder);
        if (gleich('roster', ['nr', 'name', 'position']) && gleich('matches', ['date', 'time', 'opponent', 'home', 'result'])) return false;
        el('mSave').disabled = true;
        toast('Nicht gespeichert: Jemand anderes hat diesen Kader gerade geändert. Bitte das Fenster schließen und neu öffnen.');
        return true;
      }).then((ok) => { if (ok) closeModal(); });
    });
  }

  /* ---------- Modals ---------- */
  function closeModal() { el('modal').hidden = true; el('modal').innerHTML = ''; }
  function openModal(title, bodyHtml, footHtml) {
    el('modal').innerHTML = `<div class="sheet"><div class="sheet__head"><h2>${esc(title)}</h2><button type="button" id="mClose" aria-label="Schließen">×</button></div>
      <div class="sheet__body">${bodyHtml}</div><div class="sheet__foot">${footHtml}</div></div>`;
    el('modal').hidden = false;
    el('mClose').addEventListener('click', closeModal);
  }

  const UPLOADABLE = ['image', 'url', 'logo', 'logoUrl', 'photo', 'avatar_url'];
  const uploadRow = (key) => `<div class="uprow"><input type="file" data-up="${key}" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" aria-label="Datei hochladen" /><small>Bild oder PDF bis 10 MB, die Adresse wird automatisch eingetragen</small></div>`;

  function wireUploads(formId, folder) {
    const form = el(formId);
    if (!form) return;
    form.querySelectorAll('[data-up]').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const file = inp.files[0];
        if (!file) return;
        const target = form.querySelector('[name="' + inp.dataset.up + '"]');
        const hint = inp.parentElement.querySelector('small');
        hint.textContent = 'Wird hochgeladen...';
        const privat = String(folder || '').indexOf('intern') === 0;
        const res = await DB.upload(file, folder, privat ? 'intern' : null);
        if (res.ok) { target.value = res.url; hint.textContent = 'Hochgeladen'; }
        else hint.textContent = 'Upload fehlgeschlagen: ' + res.error;
      });
    });
  }

  function fieldHtml(f, v) {
    if (f.t === 'area') return `<div class="field"><label>${f.l}</label><textarea name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea><small>Leerzeile = neuer Absatz</small></div>`;
    if (f.t === 'select') return `<div class="field"><label>${f.l}</label><select name="${f.k}">${f.o.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
    if (f.t === 'check') return `<label class="check"><input type="checkbox" name="${f.k}"${v === false ? '' : ' checked'} /> ${f.l}</label>`;
    const up = UPLOADABLE.indexOf(f.k) >= 0 ? uploadRow(f.k) : '';
    return `<div class="field"><label>${f.l}</label><input name="${f.k}" type="${f.t === 'date' ? 'date' : f.t === 'number' ? 'number' : 'text'}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" />${up}</div>`;
  }

  function editItem(cfg, item) {
    const isNew = !item;
    const data = item || cfg.blank();
    const body = `<form id="itemForm">${cfg.fields.map((f) => fieldHtml(f, data[f.k] === undefined ? '' : data[f.k])).join('')}</form>`;
    openModal((isNew ? cfg.add : cfg.label + ' bearbeiten'), body,
      `<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>`);
    el('mCancel').addEventListener('click', closeModal);
    wireUploads('itemForm', cfg.key);
    el('mSave').addEventListener('click', () => {
      const fd = new FormData(el('itemForm'));
      const werte = {};
      cfg.fields.forEach((f) => {
        if (f.t === 'check') werte[f.k] = fd.get(f.k) === 'on';
        else if (f.t === 'number') werte[f.k] = Number(fd.get(f.k) || 0);
        else werte[f.k] = String(fd.get(f.k) == null ? '' : fd.get(f.k));
      });
      aendere((n) => {
        const liste = n[cfg.key];
        const i = liste.findIndex((x) => x.id === data.id);
        if (!isNew && i < 0) { toast('Diesen Eintrag gibt es nicht mehr'); return false; }
        // Nur die Formularfelder überschreiben, z. B. bleibt der Kader einer Mannschaft erhalten
        const x = Object.assign({}, isNew ? data : liste[i], werte);
        const fin = cfg.before ? cfg.before(x) : x;
        // Die Adresse nur anfassen, wenn sie neu ist oder geändert wurde, Rechte und Mitglieder hängen daran
        if (fin.slug !== undefined && (isNew || fin.slug !== liste[i].slug)) {
          const basis = slugify(fin.slug) || fin.id;
          let slug = basis, nr = 2;
          while (liste.some((y) => y.slug === slug && y.id !== fin.id)) slug = basis + '-' + nr++;
          fin.slug = slug;
        }
        if (isNew) liste.push(fin); else liste[i] = fin;
      }, 'Gespeichert').then((ok) => { if (ok) closeModal(); });
    });
  }

  function editPage(slug) {
    const p = C.pages[slug];
    const extra = ['kicker', 'sub'].filter((k) => k in p);
    const body = `<form id="pageForm">
      <div class="field"><label>Interner Titel</label><input name="title" value="${esc(p.title)}" /></div>
      <div class="field"><label>Überschrift</label><input name="heading" value="${esc(p.heading || '')}" /></div>
      ${extra.map((k) => `<div class="field"><label>${k === 'kicker' ? 'Kicker (kleine Zeile)' : 'Unterzeile'}</label><input name="${k}" value="${esc(p[k])}" /></div>`).join('')}
      <div class="field"><label>Text</label><textarea name="body" style="min-height:260px">${esc(p.body || '')}</textarea><small>Leerzeile = neuer Absatz</small></div>
      ${'image' in p ? `<div class="field"><label>Bild-URL</label><input name="image" value="${esc(p.image || '')}" />${uploadRow('image')}</div>` : ''}
    </form>`;
    openModal('Seiteninhalt: ' + slug, body, `<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>`);
    el('mCancel').addEventListener('click', closeModal);
    wireUploads('pageForm', 'seiten');
    el('mSave').addEventListener('click', () => {
      const fd = new FormData(el('pageForm'));
      aendere((n) => { fd.forEach((v, k) => { if (typeof v === 'string') n.pages[slug][k] = v; }); }, 'Seiteninhalt gespeichert')
        .then((ok) => { if (ok) closeModal(); });
    });
  }

  function showSub(id) {
    const s = subs.find((x) => x.id === id);
    if (!s) return;
    const row = (l, v) => v ? `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>` : '';
    const pay = s.payload && typeof s.payload === 'object' ? s.payload : null;
    const antragsZeilen = pay
      ? Object.keys(pay).filter((k) => String(pay[k] || '') !== '').map((k) => row(k, pay[k])).join('')
      : '';
    openModal((s.type === 'Mitgliedsantrag' ? 'Mitgliedsantrag · ' : 'Anfrage · ') + s.name, `<div class="detail">
      ${row('Eingang', dtt(s.createdAt))}${row('Anliegen', s.type)}${row('Abteilung', s.dept)}${row('Mannschaft', s.team)}
      ${row('Name', s.name)}${row('Geburtsdatum', s.birth)}${row('E-Mail', s.email)}${row('Telefon', s.phone)}
      ${row('Nachricht', s.message)}${row('Status', s.status)}</div>
      ${antragsZeilen ? `<h4 class="group-title" style="margin:20px 0 10px">Antragsdaten</h4><div class="detail">${antragsZeilen}</div>` : ''}
      ${s.member_id ? '<p class="t-sub" style="margin-top:12px">Bereits in die Mitgliederverwaltung übernommen.</p>' : ''}<div data-verlauf="${esc(id)}"></div>`,
      `<button class="btn ghost" type="button" id="mMail">E-Mail schreiben</button>
       ${statusKnoepfe(s)}
       ${canEdit() && istAntrag(s) && s.status !== 'abgelehnt' && !s.member_id && DB.features.intern ? '<button class="btn" type="button" id="mTake">Als Mitglied übernehmen</button>' : ''}`);
    wireStatus(el('modal'));
    if (DB.features.antworten) DB.listAntworten(id).then((liste) => {
      const box = el('modal').querySelector('[data-verlauf="' + CSS.escape(id) + '"]');
      if (box && liste.length) box.innerHTML = '<h4 class="group-title" style="margin:20px 0 10px">Bisherige Antworten</h4>' + liste.map((x) =>
        `<details class="verlauf"><summary>${dtt(x.created_at)} · ${esc(x.betreff)}<span class="t-sub">${x.status === 'verschickt' ? 'verschickt' : x.status === 'fehler' ? 'NICHT verschickt, vom Maildienst abgelehnt' : 'Versand nicht bestätigt'} · ${esc(x.von || '')}</span></summary><p>${esc(x.nachricht)}</p></details>`).join('');
    });
    el('mMail').addEventListener('click', () => antwort(s, s.status));
    if (el('mTake')) el('mTake').addEventListener('click', () => anfragenAendern(async () => {
      const p = pay || {};
      const dep = C.depts.find((x) => x.name === s.dept || x.slug === s.dept);
      if (!dep) { toast('Die Abteilung im Antrag ist unbekannt. Bitte das Mitglied von Hand anlegen.'); return; }
      const datum = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? x : null);
      el('mTake').disabled = true;
      const tm = C.teams.find((x) => x.name === (s.team || p['Mannschaft']));
      const mitglied = {
        dept: dep.slug,
        team: tm ? (tm.slug || tm.id) : null,
        first_name: p['Vorname'] || String(s.name || '').split(' ')[0] || s.name,
        last_name: p['Nachname'] || String(s.name || '').split(' ').slice(1).join(' ') || '-',
        birthdate: datum(p['Geburtsdatum']) || datum(s.birth),
        email: s.email || null, phone: s.phone || null,
        address: [p['Straße'], p['PLZ und Ort']].filter(Boolean).join(', ') || null,
        status: 'aktiv',
        member_since: datum(p['Beginn']) || heute(),
        fee_note: [p['Kontoinhaber'] ? 'Kontoinhaber: ' + p['Kontoinhaber'] : '', p['IBAN'] ? 'IBAN: ' + p['IBAN'] : '', p['SEPA-Mandat'] ? 'SEPA: ' + p['SEPA-Mandat'] : ''].filter(Boolean).join(' · ') || null,
        notes: [p['Erziehungsberechtigte(r)'] ? 'EB: ' + p['Erziehungsberechtigte(r)'] + (p['Telefon EB'] ? ', ' + p['Telefon EB'] : '') : '',
                p['Fotoeinwilligung'] ? 'Fotoeinwilligung: ' + p['Fotoeinwilligung'] : '',
                s.message || ''].filter(Boolean).join('\n') || null
      };
      const res = await DB.addRow('members', mitglied);
      if (!res.ok) { el('mTake').disabled = false; toast('Übernahme fehlgeschlagen: ' + res.error); return; }
      const st = await DB.setStatus(id, 'angenommen', res.id);
      internRows.members = (await DB.rows('members', 'last_name')) || internRows.members;
      subs = (await DB.listSubmissions()) || subs;
      closeModal(); render();
      if (st.ok) antwort(s, 'angenommen');
      toast(st.ok ? 'Als Mitglied angelegt' : 'Mitglied ist angelegt, die Anfrage ließ sich aber nicht aktualisieren: ' + st.error);
    }));
  }

  /* Der Status ist nur intern. Danach öffnet sich ein Antwortentwurf, verschickt wird er von Hand. */
  const STATUS_TEXT = { neu: 'Anfrage wieder geöffnet', angenommen: 'Antrag angenommen', abgelehnt: 'Antrag abgelehnt', erledigt: 'Als erledigt markiert' };
  async function setStatus(id, st) {
    const s = subs.find((x) => x.id === id);
    const res = await anfragenAendern(async () => {
      const r = await DB.setStatus(id, st);
      if (r.ok) subs = (await DB.listSubmissions()) || subs;
      return r;
    });
    if (!res.ok) { toast('Nicht gespeichert: ' + res.error); return false; }
    closeModal(); render();
    if (st !== 'neu' && s) antwort(s, st);
    toast(STATUS_TEXT[st]);
    return true;
  }

  function entwurf(s, st) {
    const p = s.payload && typeof s.payload === 'object' ? s.payload : {};
    const wo = [s.dept, s.team].filter(Boolean).join(', ');
    let text = 'vielen Dank für deine Nachricht.\n\n[Antwort eintragen]';
    if (istAntrag(s) && st === 'angenommen') text = 'vielen Dank für deinen Mitgliedsantrag' + (wo ? ' (' + wo + ')' : '') + '. Der Vorstand hat ihn angenommen, herzlich willkommen!\n\n[Nächste Schritte eintragen, z. B. Trainingsbeginn und Ansprechperson]';
    else if (istAntrag(s) && st === 'abgelehnt') text = 'vielen Dank für deinen Mitgliedsantrag' + (wo ? ' (' + wo + ')' : '') + '. Leider können wir ihn zurzeit nicht annehmen.\n\n[Grund eintragen oder Zeile löschen]\n\nBei Fragen melde dich gern bei uns.';
    else if (istAntrag(s)) text = 'vielen Dank für deinen Mitgliedsantrag' + (wo ? ' (' + wo + ')' : '') + '.\n\n[Antwort eintragen]';
    else if (s.type === 'Probetraining') text = 'vielen Dank für deine Anfrage zum Probetraining' + (wo ? ' (' + wo + ')' : '') + '. Wir freuen uns auf dich!\n\nTermin: [eintragen]\nOrt: [eintragen]\nAnsprechperson: [eintragen]';
    return {
      betreff: istAntrag(s) ? 'Dein Mitgliedsantrag bei ' + C.settings.clubName : 'Deine Anfrage an ' + C.settings.clubName,
      text: 'Hallo ' + String(p['Vorname'] || s.name || '').trim() + ',\n\n' + text + '\n\nSportliche Grüße\n' + C.settings.legalName
    };
  }

  function antwort(s, st) {
    const e = entwurf(s, st);
    const direkt = canEdit() && DB.features.antworten;
    openModal('Antwort an ' + s.name, `<p style="margin-bottom:16px;color:var(--a-ink-soft)">Die Person bekommt nur dann eine Nachricht, wenn du diese Mail abschickst. Bitte die Stellen in eckigen Klammern ergänzen.${direkt ? ' Gesendet wird von der Vereinsadresse, ihr bekommt eine Kopie.' : ''}</p>
      <div class="field"><label for="aTo">An</label><input id="aTo" value="${esc(s.email)}" readonly /></div>
      <div class="field"><label for="aSub">Betreff</label><input id="aSub" value="${esc(e.betreff)}" /></div>
      <div class="field"><label for="aText">Nachricht</label><textarea id="aText" style="min-height:260px">${esc(e.text)}</textarea></div>`,
      `<button class="btn ghost" type="button" id="mCancel">Ohne Antwort schließen</button>
       <button class="btn ghost" type="button" id="aCopy">Text kopieren</button>
       <button class="btn${direkt ? ' ghost' : ''}" type="button" id="aOpen">Im Mailprogramm öffnen</button>
       ${direkt ? '<button class="btn" type="button" id="aSend">Jetzt senden</button>' : ''}`);
    const fertig = () => {
      if (!/\[[^\]]*\]/.test(el('aText').value)) return true;
      toast('Bitte zuerst die Stellen in eckigen Klammern ergänzen oder löschen'); el('aText').focus(); return false;
    };
    el('mCancel').addEventListener('click', closeModal);
    el('aCopy').addEventListener('click', async () => {
      if (!fertig()) return;
      try { await navigator.clipboard.writeText(el('aText').value); toast('Text kopiert'); }
      catch (err) { el('aText').select(); toast('Bitte mit Strg+C kopieren'); }
    });
    if (direkt) el('aSend').addEventListener('click', async () => {
      if (!fertig()) return;
      if (!el('aSub').value.trim() || !el('aText').value.trim()) { toast('Bitte Betreff und Nachricht ausfüllen'); return; }
      if (!confirm('Mail jetzt an ' + s.email + ' senden?')) return;
      const knopf = el('aSend');
      knopf.disabled = true; knopf.textContent = 'Wird gesendet...';
      const res = await DB.sendeAntwort(s.id, el('aSub').value, el('aText').value);
      // Das Fenster kann inzwischen geschlossen sein
      if (document.body.contains(knopf)) {
        if (res.ok) closeModal(); else { knopf.disabled = !!res.unklar; knopf.textContent = res.unklar ? 'Versand unklar' : 'Jetzt senden'; }
      }
      toast(res.ok ? 'Mail an ' + s.name + ' verschickt' : res.unklar ? res.error : 'Nicht gesendet: ' + res.error);
    });
    el('aOpen').addEventListener('click', () => {
      if (!/^[^\s@<>"?&]+@[^\s@<>"?&]+$/.test(String(s.email || ''))) { toast('Die E-Mail-Adresse ist ungültig'); return; }
      if (!fertig()) return;
      const ziel = `mailto:${encodeURIComponent(s.email).replace('%40', '@')}?subject=${encodeURIComponent(el('aSub').value)}&body=${encodeURIComponent(el('aText').value.replace(/\r?\n/g, '\r\n'))}`;
      // Windows öffnet sehr lange Mail-Links nicht
      if (ziel.length > 1900) { toast('Der Text ist für das Mailprogramm zu lang. Bitte „Text kopieren“ nutzen und in eine neue Mail einfügen.'); return; }
      location.href = ziel;
    });
  }

  /* ---------- Export / Import ---------- */
  function exportJson() {
    const daten = { erstellt: new Date().toISOString(), content: C, submissions: subs, intern: internRows };
    const url = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oesg-viktoria-sicherung-' + heute() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Sicherung erstellt. Sie enthält persönliche Daten und Bankdaten, bitte geschützt ablegen.');
  }
  /* Nur Website-Inhalte. Anfragen und Mitglieder werden nie aus einer Datei eingespielt. */
  async function importJson(e) {
    const file = e.target.files[0]; if (!file) return;
    let neu = null;
    try { neu = JSON.parse(await file.text()).content; } catch (err) { /* Meldung folgt */ }
    e.target.value = '';
    const listen = ['news', 'events', 'teams', 'depts', 'gallery', 'docs', 'faq', 'partners', 'people'];
    const objekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
    if (!objekt(neu) || !objekt(neu.settings) || !objekt(neu.pages) || !listen.every((k) => Array.isArray(neu[k]) && neu[k].every(objekt))) {
      toast('Die Datei enthält keine vollständigen Website-Inhalte. Es wurde nichts geändert.'); return;
    }
    if (!confirm(`Alle Website-Inhalte durch die Datei ersetzen?\n\n${neu.news.length} News, ${neu.events.length} Termine, ${neu.teams.length} Mannschaften.\nDas gilt sofort für alle Besucher. Anfragen und Mitglieder bleiben unverändert.`)) return;
    await aendere((n) => { Object.keys(n).forEach((k) => delete n[k]); Object.assign(n, neu); }, 'Inhalte importiert und gespeichert');
  }

  /* ---------- Render ---------- */
  function render() {
    nav();
    const c = el('content');
    if (view === 'dashboard') c.innerHTML = dashboard();
    else if (view === 'anfragen') c.innerHTML = anfragen();
    else if (view === 'pages') c.innerHTML = pages();
    else if (view === 'settings') c.innerHTML = settings();
    else if (view === 'zugaenge') c.innerHTML = zugaenge();
    else if (view === 'meinerechte') c.innerHTML = meineRechte();
    else if (view === 'kalender') c.innerHTML = kalender();
    else if (INTERN[view]) c.innerHTML = internView(view);
    else if (COLLECTIONS[view]) c.innerHTML = collection(COLLECTIONS[view]);
    else { view = 'dashboard'; c.innerHTML = dashboard(); }

    c.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { view = b.dataset.go; location.hash = view; render(); }));
    c.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => showSub(b.dataset.sub)));
    wireStatus(c);
    if (view === 'anfragen') wireAnfragen(c);
    c.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => editPage(b.dataset.page)));

    const cfg = COLLECTIONS[view];
    if (cfg) {
      const add = el('addBtn');
      if (add) add.addEventListener('click', () => editItem(cfg, null));
      c.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editItem(cfg, C[cfg.key].find((x) => x.id === b.dataset.edit))));
      c.querySelectorAll('[data-kader]').forEach((b) => b.addEventListener('click', () => kaderEditor(C.teams.find((x) => x.id === b.dataset.kader))));
      c.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
        if (!confirm('Eintrag wirklich löschen?')) return;
        aendere((n) => { n[cfg.key] = n[cfg.key].filter((x) => x.id !== b.dataset.del); }, 'Gelöscht');
      }));
    }
    if (INTERN[view]) {
      const cfg = INTERN[view];
      const dp = el('deptPick');
      if (dp) dp.addEventListener('change', () => { internDept = dp.value; internTeam = darfAbteilungsweit(dp.value) ? '__alle' : ''; render(); });
      const mt = el('modeToggle');
      if (mt) mt.addEventListener('click', () => { boardMode = boardMode === 'board' ? 'liste' : 'board'; render(); });
      c.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', async () => {
        const res = await DB.updateRow('tasks', b.dataset.move, { status: b.dataset.to });
        if (!res.ok) { toast('Fehler: ' + res.error); return; }
        internRows.tasks = (await DB.rows('tasks', 'due_date')) || internRows.tasks;
        render(); toast('Verschoben nach ' + b.dataset.to);
      }));
      c.querySelectorAll('[data-task]').forEach((card) => {
        card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', card.dataset.task); card.classList.add('drag'); });
        card.addEventListener('dragend', () => card.classList.remove('drag'));
      });
      c.querySelectorAll('[data-col]').forEach((col) => {
        col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
        col.addEventListener('dragleave', () => col.classList.remove('over'));
        col.addEventListener('drop', async (e) => {
          e.preventDefault(); col.classList.remove('over');
          const id = e.dataTransfer.getData('text/plain');
          const res = await DB.updateRow('tasks', id, { status: col.dataset.col });
          if (!res.ok) { toast('Fehler: ' + res.error); return; }
          internRows.tasks = (await DB.rows('tasks', 'due_date')) || internRows.tasks;
          render(); toast('Verschoben nach ' + col.dataset.col);
        });
      });

      const tp = el('teamPick');
      if (tp) tp.addEventListener('change', () => { internTeam = tp.value; render(); });
      const ia = el('internAdd');
      if (ia) ia.addEventListener('click', () => internEdit(view, null));
      c.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => {
        const res = await DB.signedUrl(b.dataset.open);
        if (!res.ok) { toast('Link konnte nicht erzeugt werden: ' + res.error); return; }
        window.open(res.url, '_blank', 'noopener');
      }));
      c.querySelectorAll('[data-iedit]').forEach((b) => b.addEventListener('click', () => internEdit(view, (internRows[cfg.table] || []).find((x) => x.id === b.dataset.iedit))));
      c.querySelectorAll('[data-idel]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Eintrag wirklich löschen?')) return;
        const res = await DB.removeRow(cfg.table, b.dataset.idel);
        if (!res.ok) { toast('Fehler: ' + res.error); return; }
        internRows[cfg.table] = (await DB.rows(cfg.table, cfg.order)) || [];
        render(); toast('Gelöscht');
      }));
    }

    if (view === 'kalender') {
      el('calPrev').addEventListener('click', () => { calMonth.m--; if (calMonth.m < 0) { calMonth.m = 11; calMonth.y--; } render(); });
      el('calNext').addEventListener('click', () => { calMonth.m++; if (calMonth.m > 11) { calMonth.m = 0; calMonth.y++; } render(); });
      el('calToday').addEventListener('click', () => { const d = new Date(); calMonth = { y: d.getFullYear(), m: d.getMonth() }; render(); });
    }

    wireZweiFaktor();
    if (el('pwForm')) wirePasswort(el('pwForm'), () => { el('pwForm').reset(); el('pwErr').textContent = ''; toast('Passwort geändert'); });
    const rf = el('reqForm');
    if (rf) rf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(rf);
      const res = await DB.addRequest({
        name: (myProfile && myProfile.name) || '',
        wish_role: String(fd.get('wish_role')),
        wish_scope: fd.getAll('wish_depts').concat(fd.getAll('wish_teams')).map(String).join(', ') || 'alle Bereiche',
        reason: String(fd.get('reason') || '')
      });
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      requests = (await DB.listRequests()) || requests;
      render(); toast('Anfrage gesendet');
    });
    c.querySelectorAll('[data-reqok]').forEach((b) => b.addEventListener('click', async () => {
      const r = requests.find((x) => x.id === b.dataset.reqok);
      const p = profiles.find((x) => x.id === r.user_id);
      if (!confirm(`${r.email || 'Diese Person'} freischalten?\n\nRechte: ${ROLE_LABEL[r.wish_role] || 'unverändert'}\nBereiche: ${r.wish_scope || 'unverändert'}`)) return;
      if (p) {
        const patch = { approved: true };
        if (r.wish_role) patch.role = r.wish_role;
        // Gewünschte Bereiche übernehmen, soweit sie zu Abteilungen und Mannschaften passen
        if (hasScope() && r.wish_scope && r.wish_scope !== 'alle Bereiche') {
          const teile = String(r.wish_scope).split(',').map((x) => x.trim());
          patch.scope_depts = C.depts.filter((d) => teile.indexOf(d.name) >= 0).map((d) => d.slug);
          patch.scope_teams = C.teams.filter((t) => teile.indexOf(t.name) >= 0).map((t) => t.slug || t.id);
          if (!patch.scope_depts.length && !patch.scope_teams.length) { toast('Die gewünschten Bereiche gibt es nicht mehr. Bitte die Person über „Bearbeiten“ freischalten.'); return; }
        } else if (hasScope() && r.wish_scope === 'alle Bereiche') {
          patch.scope_depts = []; patch.scope_teams = [];
        }
        const gesetzt = await DB.setProfile(p.id, patch);
        if (!gesetzt.ok) { toast('Fehler: ' + gesetzt.error); return; }
      }
      const res = await DB.setRequest(r.id, { status: 'genehmigt' });
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      profiles = (await DB.listProfiles()) || profiles;
      requests = (await DB.listRequests()) || requests;
      render(); toast('Rechte vergeben');
    }));
    c.querySelectorAll('[data-reqno]').forEach((b) => b.addEventListener('click', async () => {
      const res = await DB.setRequest(b.dataset.reqno, { status: 'abgelehnt' });
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      requests = (await DB.listRequests()) || requests;
      render(); toast('Anfrage abgelehnt');
    }));

    const ni = el('newInvite');
    if (ni) ni.addEventListener('click', () => editInvite(null));
    c.querySelectorAll('[data-editp]').forEach((b) => b.addEventListener('click', () => editProfile(profiles.find((x) => x.id === b.dataset.editp))));
    c.querySelectorAll('[data-editi]').forEach((b) => b.addEventListener('click', () => editInvite(invites.find((x) => x.email === b.dataset.editi))));
    c.querySelectorAll('[data-deli]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Einladung zurückziehen?')) return;
      const res = await DB.removeInvite(b.dataset.deli);
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      invites = (await DB.listInvites()) || [];
      render(); toast('Einladung zurückgezogen');
    }));
    c.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', async () => {
      const p = profiles.find((x) => x.id === b.dataset.role);
      if (p.role !== 'admin' && !confirm(`${p.name || p.email} zum Admin machen? Admins sehen alle Mitgliederdaten und verwalten Zugänge.`)) return;
      const res = await DB.setProfile(p.id, { role: p.role === 'admin' ? 'redaktion' : 'admin' });
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      profiles = (await DB.listProfiles()) || profiles;
      render(); toast('Rolle geändert');
    }));
    c.querySelectorAll('[data-appr]').forEach((b) => b.addEventListener('click', async () => {
      const p = profiles.find((x) => x.id === b.dataset.appr);
      const res = await DB.setProfile(p.id, { approved: !p.approved });
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      profiles = (await DB.listProfiles()) || profiles;
      render(); toast(p.approved ? 'Zugang gesperrt' : 'Zugang freigeschaltet');
    }));
    c.querySelectorAll('[data-delp]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Zugang wirklich löschen? Die Person hat danach keinen Zugriff mehr. Das Konto selbst bleibt in Supabase unter Authentication, Users, bestehen.')) return;
      const res = await DB.removeProfile(b.dataset.delp);
      if (!res.ok) { toast('Fehler: ' + res.error); return; }
      profiles = (await DB.listProfiles()) || profiles;
      render(); toast('Zugang gelöscht');
    }));

    const cd = el('clearDone');
    if (cd) cd.addEventListener('click', async () => {
      const bearbeitet = subs.filter((s) => s.status !== 'neu');
      // Angenommene Anträge ohne Mitglied behalten, sonst gingen Adresse und Bankdaten verloren
      const behalten = bearbeitet.filter((s) => istAntrag(s) && s.status === 'angenommen' && !s.member_id).length;
      const weg = bearbeitet.filter((s) => !(istAntrag(s) && s.status === 'angenommen' && !s.member_id)).map((s) => s.id);
      const hinweis = behalten ? `\n\n${behalten} angenommene Mitgliedsanträge bleiben erhalten, weil sie noch nicht als Mitglied übernommen sind.` : '';
      if (!weg.length) { toast(behalten ? 'Nichts zu löschen. Angenommene Anträge bitte zuerst als Mitglied übernehmen.' : 'Es gibt keine bearbeiteten Anfragen'); return; }
      if (!confirm(`${weg.length} Anfragen aus dem Archiv endgültig löschen? Das lässt sich nicht rückgängig machen.${hinweis}`)) return;
      const res = await anfragenAendern(async () => {
        const r = await DB.removeSubmissions(weg);
        subs = (await DB.listSubmissions()) || subs;
        return r;
      });
      render();
      toast(!res.ok ? 'Nicht vollständig gelöscht: ' + res.error
        : res.anzahl < weg.length ? `${res.anzahl} Anfragen gelöscht. ${weg.length - res.anzahl} blieben erhalten, weil sie inzwischen geändert wurden.`
        : `${res.anzahl} bearbeitete Anfragen gelöscht`);
    });
    const sf = el('setForm');
    if (sf) {
      wireUploads('setForm', 'logo');
      sf.addEventListener('submit', (e) => {
        e.preventDefault();
        const neu = geaenderteEinstellungen();
        aendere((n) => { Object.assign(n.settings, neu); }, 'Einstellungen gespeichert');
      });
      const ra = el('resetAll');
      if (ra) ra.addEventListener('click', () => {
        if (prompt('Das ersetzt alle Texte, Termine und Mannschaften durch den alten Ausgangsstand, sofort und für alle Besucher.\n\nZum Bestätigen ZURÜCKSETZEN eintippen:') !== 'ZURÜCKSETZEN') return;
        aendere((n) => { const start = S.defaults(); Object.keys(n).forEach((k) => delete n[k]); Object.assign(n, start); }, 'Inhalte zurückgesetzt');
      });
    }
  }

  window.addEventListener('hashchange', () => { const v = location.hash.replace('#', ''); if (v && v !== view) { view = v; render(); } });
  async function boot() {
    if (!DB || !DB.configured) { fehlerScreen('Die Verbindung zur Datenbank konnte nicht aufgebaut werden. Bitte Internetverbindung und Werbeblocker prüfen.'); return; }
    const user = await DB.user();
    if (!user) { loginBackend(DB.recovery || DB.linkFehler ? 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte neu anfordern.' : ''); return; }
    zweiFaktor = await DB.zweiFaktor();
    if (!zweiFaktor) { fehlerScreen('Deine Anmeldung konnte nicht geprüft werden. Bitte gleich noch einmal versuchen.', true); return; }
    if (zweiFaktor.codeFehlt) { await codeScreen(zweiFaktor.geraete); zweiFaktor.codeFehlt = false; }
    if (DB.recovery) { passwortScreen(); return; }
    myProfile = await DB.profile();
    if (myProfile && myProfile.setupFehlt) { setupScreen(myProfile); return; }
    if (myProfile && myProfile.fehler) { fehlerScreen('Dein Zugang konnte nicht geprüft werden. Bitte gleich noch einmal versuchen.', true); return; }
    if (!myProfile || !myProfile.approved) { pendingScreen(myProfile || { email: user.email }); return; }
    await DB.detect();
    const intern = (tabelle, sortierung) => (DB.features.intern ? DB.rows(tabelle, sortierung) : null);
    const [geladen, liste, p, i, r, mitglieder, dokumente, aufgaben] = await Promise.all([
      DB.loadContent(), DB.listSubmissions(), DB.listProfiles(), DB.listInvites(), DB.listRequests(),
      intern('members', 'last_name'), intern('internal_docs', 'created_at'), intern('tasks', 'due_date')
    ]);
    if (!geladen.ok) { fehlerScreen('Die Inhalte konnten nicht geladen werden. Bitte gleich noch einmal versuchen.', true); return; }
    if (geladen.content) S.save(geladen.content); else S.reset();
    C = S.load();
    subs = liste || []; profiles = p || []; invites = i || []; requests = r || [];
    internRows = { members: mitglieder || [], internal_docs: dokumente || [], tasks: aufgaben || [] };
    shell(); render();
    setInterval(abgleich, 60000);
    document.addEventListener('visibilitychange', abgleich);
    if (!liste) toast('Die Anfragen konnten nicht geladen werden. Bitte neu laden.');
  }
  boot();
})();
