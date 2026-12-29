/* Rahmen, Menü und Aufbau der einzelnen Ansichten */
import { DB, app } from './zustand.js';
import { beschrifte, dtt, el, esc, statusPille, table } from './basis.js';
import { canEdit, isAdminRole } from './rechte.js';
import { anfragen, showSub, wireAnfragen, wireArchiv, wireStatus } from './anfragen.js';
import { COLLECTIONS, collection, editPage, pages, wireInhalte } from './inhalte.js';
import { exportJson, importJson, settings, wireEinstellungen } from './einstellungen.js';
import { wireZugaenge, zugaenge } from './zugaenge.js';
import { meineRechte, wireMeineRechte } from './meine-rechte.js';
import { INTERN, internView, wireIntern } from './intern.js';
import { kalender, wireKalender } from './kalender.js';

const NAV = [
  ['dashboard', 'Dashboard'], ['anfragen', 'Anfragen'], ['news', 'News'], ['events', 'Termine'],
  ['teams', 'Mannschaften'], ['depts', 'Abteilungen'], ['gallery', 'Galerie'], ['docs', 'Dokumente'],
  ['pages', 'Seiteninhalte'], ['faq', 'FAQ'], ['partners', 'Partner'], ['people', 'Ansprechpartner'],
  ['mitglieder', 'Mitglieder'], ['intern', 'Interne Ablage'], ['aufgaben', 'Aufgaben'], ['kalender', 'Kalender'],
  ['zugaenge', 'Zugänge'], ['meinerechte', 'Meine Rechte'], ['settings', 'Einstellungen']
];

export function shell() {
  document.body.innerHTML = `<div class="layout">
    <aside class="side" id="side">
      <div class="side__brand"><div><b>ÖSG Viktoria 08</b><span>Verwaltung</span></div>
        <button type="button" id="menue" aria-expanded="false" aria-controls="nav">Menü</button></div>
      <nav class="side__nav" id="nav"></nav>
      <div class="side__foot">
        <div><button id="exportBtn" title="Inhalte als JSON-Datei sichern">Exportieren</button>
        ${isAdminRole() ? '<button id="importBtn" title="Inhalte aus einer JSON-Datei laden">Importieren</button>' : ''}</div>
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
  el('menue').addEventListener('click', () => menue(!el('side').classList.contains('offen')));
  el('side').addEventListener('keydown', (e) => { if (e.key === 'Escape' && el('side').classList.contains('offen')) { menue(false); el('menue').focus(); } });
  el('exportBtn').addEventListener('click', exportJson);
  if (el('importBtn')) el('importBtn').addEventListener('click', () => el('fileIn').click());
  el('fileIn').addEventListener('change', importJson);
}

/* Nur am Handy sichtbar, am Computer steht das Menü immer offen */
function menue(offen) {
  el('side').classList.toggle('offen', offen);
  el('menue').setAttribute('aria-expanded', String(offen));
  el('menue').textContent = offen ? 'Schließen' : 'Menü';
}

export function nav() {
  const open = app.anfragen.filter((s) => s.status === 'neu').length;
  const items = NAV.filter(([k]) => k !== 'zugaenge' || isAdminRole());
  el('nav').innerHTML = items.map(([k, l]) => `<button data-v="${k}" class="${app.view === k ? 'active' : ''}">${l}${k === 'anfragen' && open ? `<span class="count">${open}</span>` : ''}</button>`).join('');
  el('nav').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { app.view = b.dataset.v; location.hash = app.view; menue(false); render(); scrollTo(0, 0);
    if (el('menue').offsetParent) el('menue').focus();
  }));
}

function dashboard() {
  const open = app.anfragen.filter((s) => s.status === 'neu');
  return `<div class="head"><div><h1>Dashboard</h1><p>Willkommen im Verwaltungsbereich der ÖSG Viktoria 08 e.V. Dortmund.</p></div></div>
  <div class="tiles">
    <button class="tile brand" data-go="anfragen"><b>${open.length}</b><span>Offene Anfragen</span></button>
    <button class="tile" data-go="anfragen"><b>${app.anfragen.filter((s) => s.type === 'Mitgliedsantrag' && s.status === 'neu').length}</b><span>Neue Mitgliedsanträge</span></button>
    <button class="tile" data-go="news"><b>${app.inhalte.news.length}</b><span>News-Beiträge</span></button>
    <button class="tile" data-go="events"><b>${app.inhalte.events.length}</b><span>Termine</span></button>
    <button class="tile" data-go="teams"><b>${app.inhalte.teams.length}</b><span>Mannschaften</span></button>
    <button class="tile" data-go="people"><b>${app.inhalte.people.length}</b><span>Ansprechpartner</span></button>
    <button class="tile" data-go="docs"><b>${app.inhalte.docs.length}</b><span>Dokumente</span></button>
  </div>
  <h2 class="head" style="margin:34px 0 14px"><span style="font-family:var(--disp);font-size:22px;font-weight:700">Neueste Anfragen</span></h2>
  <div class="card">${open.length ? table(
    ['Eingang', 'Anliegen', 'Person', 'Status', ''],
    open.slice(0, 5).map((s) => `<tr><td>${dtt(s.createdAt)}</td><td><span class="t-title">${esc(s.type)}</span><span class="t-sub">${esc(s.dept || '')}</span></td><td><span class="t-title">${esc(s.name)}</span><span class="t-sub">${esc(s.email)}</span></td><td>${statusPille(s.status)}</td><td class="actions"><button class="btn sm ghost" data-sub="${esc(s.id)}">Ansehen</button></td></tr>`).join('')
  ) : '<div class="empty">Keine offenen Anfragen.</div>'}</div>`;
}

/* Je Ansicht: Inhalt und danach die Verdrahtung der Knöpfe */
const ansicht = () => {
  if (Object.hasOwn(INTERN, app.view)) return [() => internView(app.view), wireIntern];
  if (Object.hasOwn(COLLECTIONS, app.view)) return [() => collection(COLLECTIONS[app.view]), wireInhalte];
  const weitere = {
    dashboard: [dashboard],
    anfragen: [anfragen, (c) => { wireAnfragen(c); wireArchiv(); }],
    pages: [pages, (c) => c.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => editPage(b.dataset.page)))],
    settings: [settings, wireEinstellungen],
    zugaenge: [zugaenge, wireZugaenge],
    meinerechte: [meineRechte, wireMeineRechte],
    kalender: [kalender, wireKalender]
  };
  return Object.hasOwn(weitere, app.view) ? weitere[app.view] : null;
};
export function render() {
  if (!ansicht()) app.view = 'dashboard';
  nav();
  const [inhalt, verdrahte] = ansicht();
  const c = el('content');
  c.innerHTML = inhalt();
  c.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { app.view = b.dataset.go; location.hash = app.view; render(); }));
  c.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => showSub(b.dataset.sub)));
  wireStatus(c);
  beschrifte(c);
  if (verdrahte) verdrahte(c);
}
