/* Rahmen, Menü und Aufbau der einzelnen Ansichten */
import { DB, app } from './zustand.js';
import { beschrifte, dt, dtt, el, esc, heute, table } from './basis.js';
import { canEdit, isAdminRole, sectionEditable } from './rechte.js';
import { anfragen, istAntrag, showSub, wireAnfragen, wireArchiv, wireStatus } from './anfragen.js';
import { COLLECTIONS, collection, editPage, pages, wireInhalte } from './inhalte.js';
import { exportJson, importJson, settings, wireEinstellungen } from './einstellungen.js';
import { wireZugaenge, zugaenge } from './zugaenge.js';
import { meineRechte, wireMeineRechte } from './meine-rechte.js';
import { INTERN, internView, wireIntern } from './intern.js';
import { diagramme } from './diagramme.js';
import { symbol } from './symbole.js';
import { kalender, kalenderEintraege, wireKalender } from './kalender.js';

/* Menü in Gruppen: [Überschrift, [Ansicht, Beschriftung]...] */
const NAV = [
  ['', ['dashboard', 'Dashboard'], ['anfragen', 'Anfragen']],
  ['Verein intern', ['mitglieder', 'Mitglieder'], ['aufgaben', 'Aufgaben'], ['kalender', 'Kalender'], ['intern', 'Interne Ablage']],
  ['Website', ['news', 'News'], ['events', 'Termine'], ['teams', 'Mannschaften'], ['depts', 'Abteilungen'], ['people', 'Ansprechpartner'],
    ['docs', 'Dokumente'], ['gallery', 'Galerie'], ['faq', 'FAQ'], ['partners', 'Partner'], ['pages', 'Seiteninhalte']],
  ['Verwaltung', ['zugaenge', 'Zugänge'], ['meinerechte', 'Meine Rechte'], ['settings', 'Einstellungen']]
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

let gezeigt = null; // zuletzt im Menü markierte Ansicht
export function nav() {
  const open = app.anfragen.filter((s) => s.status === 'neu').length;
  const knopf = ([k, l]) => `<button data-v="${k}" class="${app.view === k ? 'active' : ''}"${app.view === k ? ' aria-current="page"' : ''}>${symbol(k)}${l}${k === 'anfragen' && open ? `<span class="count">${open}</span>` : ''}</button>`;
  const vorher = el('nav').scrollTop;
  el('nav').innerHTML = NAV.map(([titel, ...punkte]) => `<div class="side__gruppe">${titel ? `<span>${titel}</span>` : ''}${punkte.filter(([k]) => k !== 'zugaenge' || isAdminRole()).map(knopf).join('')}</div>`).join('');
  el('nav').scrollTop = vorher;
  const aktiv = el('nav').querySelector('.active');
  if (aktiv && gezeigt !== app.view) aktiv.scrollIntoView({ block: 'nearest' });
  gezeigt = app.view;
  el('nav').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { app.view = b.dataset.v; location.hash = app.view; menue(false); render(); scrollTo(0, 0);
    if (el('menue').offsetParent) el('menue').focus();
  }));
}

function dashboard() {
  const open = app.anfragen.filter((s) => s.status === 'neu');
  const antraege = open.filter(istAntrag).length;
  const aufgaben = (app.internRows.tasks || []).filter((t) => t.status !== 'erledigt').length;
  const naechste = kalenderEintraege().filter((x) => String(x.date) >= heute()).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 5);
  const vorname = String((app.myProfile && app.myProfile.name) || '').trim().split(/\s+/)[0];
  const kachel = (ziel, sym, zahl, text, cls) => `<button class="tile${cls || ''}" data-go="${ziel}">${symbol(sym)}<b>${zahl}</b><span>${text}</span></button>`;
  const schnell = [['news', 'News schreiben'], ['events', 'Termin eintragen'], ['teams', 'Kader und Spielplan pflegen']].filter(([k]) => sectionEditable(k)).concat([['kalender', 'Kalender öffnen']]);
  return `<div class="head"><div><h1>Hallo${vorname ? ' ' + esc(vorname) : ''}</h1><p>${open.length ? (open.length === 1 ? 'Eine Anfrage wartet' : open.length + ' Anfragen warten') + ' auf eine Antwort.' : 'Alle Anfragen sind bearbeitet.'}</p></div></div>
  <div class="tiles">
    ${kachel('anfragen', 'anfragen', open.length, open.length === 1 ? 'Offene Anfrage' : 'Offene Anfragen', open.length ? ' brand' : '')}
    ${kachel('anfragen', 'mitglieder', antraege, antraege === 1 ? 'davon Mitgliedsantrag' : 'davon Mitgliedsanträge')}
    ${kachel('aufgaben', 'aufgaben', aufgaben, aufgaben === 1 ? 'Offene Aufgabe' : 'Offene Aufgaben')}
  </div>
  ${diagramme()}
  <h2 class="zwischen">Neueste Anfragen</h2>
  <div class="card">${open.length ? table(
    ['Eingang', 'Anliegen', 'Person', ''],
    open.slice(0, 5).map((s) => `<tr><td>${dtt(s.createdAt)}</td><td><span class="t-title">${esc(s.type)}</span><span class="t-sub">${esc(s.dept || '')}</span></td><td><span class="t-title">${esc(s.name)}</span><span class="t-sub">${esc(s.email)}</span></td><td class="actions"><button class="btn sm ghost" data-sub="${esc(s.id)}">Ansehen</button></td></tr>`).join('')
  ) : '<div class="empty">Keine offenen Anfragen.</div>'}</div>
  <div class="zweispaltig">
    <section><h2 class="zwischen">Demnächst</h2><div class="card">${naechste.length
    ? `<ul class="liste">${naechste.map((x) => `<li><b>${dt(x.date)}</b><span>${esc(x.title)}<small>${esc([x.time, x.extra].filter(Boolean).join(' · '))}</small></span><span class="cev cev--${x.art.toLowerCase()}">${x.art}</span></li>`).join('')}</ul>`
    : '<div class="empty">Keine Termine, Spiele oder Fristen eingetragen.</div>'}</div></section>
    <section><h2 class="zwischen">Schnell erledigen</h2><div class="schnell">${schnell.map(([k, t]) => `<button class="btn ghost" data-go="${k}">${symbol(k)}${t}</button>`).join('')}</div></section>
  </div>`;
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
