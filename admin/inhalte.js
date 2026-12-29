/* News, Termine, Mannschaften und weitere Inhalte */
import { S, app } from './zustand.js';
import { closeModal, dt, el, esc, heute, openModal, slugify, table, toast } from './basis.js';
import { F, fieldHtml, uploadRow, wireUploads } from './felder.js';
import { itemEditable, sectionEditable } from './rechte.js';
import { aendere } from './speichern.js';
import { kaderEditor } from './kader.js';

export const COLLECTIONS = {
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
      { h: 'Trainer', r: (x) => esc(x.coaches || '—') }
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
      { h: 'Training', r: (x) => esc(x.times || '—') },
      { h: 'Ort', r: (x) => esc(x.place || '—') }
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
      { h: 'Person', r: (x) => `<div class="person">${x.photo ? `<img class="avatar-img" src="${esc(x.photo)}" alt="" />` : `<span class="avatar">${esc((x.name || '?').charAt(0))}</span>`}<span class="t-title">${esc(x.name)}</span></div>` },
      { h: 'Funktion', r: (x) => esc(x.role) },
      { h: 'Bereich', r: (x) => `<span class="pill">${esc(x.area)}</span>` },
      { h: 'E-Mail', r: (x) => x.email ? esc(x.email) : '<span class="t-sub">—</span>' },
      { h: 'Öffentlich', r: (x) => x.publish === false ? '<span class="pill abgelehnt">nein</span>' : '<span class="pill angenommen">ja</span>' }
    ],
    fields: [F.text('name', 'Name'), F.text('role', 'Funktion'), F.sel('area', 'Bereich', ['Vorstand', 'Sport', 'Trainerteam', 'Abteilung Boxen', 'Abteilung Tischtennis', 'Abteilung Gymnastik']), F.text('email', 'E-Mail (optional)'), F.text('phone', 'Telefon (öffentlich)'), F.text('photo', 'Foto'), F.num('order', 'Sortierung'), F.bool('publish', 'Auf der Website anzeigen')],
    blank: () => ({ id: S.uid('pe'), name: '', role: '', area: 'Vorstand', email: '', phone: '', photo: '', order: 99, publish: true }),
    sort: (a, b) => (a.order || 0) - (b.order || 0)
  }
};

export function collection(cfg) {
  const list = app.inhalte[cfg.key].slice().sort(cfg.sort || (() => 0));
  const rows = list.map((x) => `<tr>${cfg.cols.map((c) => `<td>${c.r(x)}</td>`).join('')}
    <td class="actions">${itemEditable(cfg.key, x)
      ? `${cfg.extraActions ? cfg.extraActions(x) : ''}<button class="btn sm ghost" data-edit="${esc(x.id)}">Bearbeiten</button><button class="btn sm danger" data-del="${esc(x.id)}">Löschen</button>`
      : `${cfg.extraActions ? '<span class="t-sub">nur lesen</span>' : '<span class="t-sub">nur lesen</span>'}`}</td></tr>`).join('');
  return `<div class="head"><div><h1>${cfg.label} verwalten</h1><p>${list.length} ${cfg.unit}</p></div>
    ${sectionEditable(cfg.key) ? `<button class="btn" id="addBtn">+ ${cfg.add}</button>` : ''}</div>
    <div class="card">${list.length ? table(cfg.cols.map((c) => c.h).concat(['']), rows) : '<div class="empty">Noch keine Einträge.</div>'}</div>`;
}

export function pages() {
  const keys = Object.keys(app.inhalte.pages);
  const rows = keys.map((k) => `<tr>
    <td><span class="t-sub" style="font-size:13px">${esc(k)}</span></td>
    <td><span class="t-title">${esc(app.inhalte.pages[k].title)}</span></td>
    <td>${esc((app.inhalte.pages[k].heading || '').slice(0, 60))}</td>
    <td class="actions">${sectionEditable('pages') ? `<button class="btn sm ghost" data-page="${esc(k)}">Bearbeiten</button>` : '<span class="t-sub">nur lesen</span>'}</td></tr>`).join('');
  return `<div class="head"><div><h1>Seiteninhalte</h1><p>Statische Texte der Website bearbeiten, inkl. Impressum und Datenschutz.</p></div></div>
    <div class="card">${table(['Seite / Slug', 'Titel', 'Überschrift', ''], rows)}</div>`;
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

export function editPage(slug) {
  const p = app.inhalte.pages[slug];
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

  export function wireInhalte(c) {
  const cfg = COLLECTIONS[app.view];
  const add = el('addBtn');
  if (add) add.addEventListener('click', () => editItem(cfg, null));
  c.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editItem(cfg, app.inhalte[cfg.key].find((x) => x.id === b.dataset.edit))));
  c.querySelectorAll('[data-kader]').forEach((b) => b.addEventListener('click', () => kaderEditor(app.inhalte.teams.find((x) => x.id === b.dataset.kader))));
  c.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    if (!confirm('Eintrag wirklich löschen?')) return;
    aendere((n) => { n[cfg.key] = n[cfg.key].filter((x) => x.id !== b.dataset.del); }, 'Gelöscht');
  }));
}
