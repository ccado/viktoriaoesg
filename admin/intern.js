/* Interner Bereich: Mitglieder, Dokumente, Aufgaben */
import { DB, app } from './zustand.js';
import { closeModal, dt, el, esc, openModal, table, toast } from './basis.js';
import { uploadRow, wireUploads } from './felder.js';
import { BANKFELDER, canEdit, isAdminRole, myScope, unscoped } from './rechte.js';
import { render } from './ansicht.js';

let internDept = '';
let internTeam = '';

export const INTERN = {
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

const deptName = (slug) => { const d = app.inhalte.depts.find((x) => x.slug === slug); return d ? d.name : slug; };
const teamName = (slug) => { const t = app.inhalte.teams.find((x) => (x.slug || x.id) === slug); return t ? t.name : slug; };
const teamDeptSlug = (t) => { const d = app.inhalte.depts.find((x) => x.name === t.dept); return d ? d.slug : ''; };

/* Abteilungen, die dieser Zugang sehen darf, inklusive der Abteilungen eigener Mannschaften */
const meineDepts = () => {
  const s = myScope();
  if (isAdminRole() || unscoped()) return app.inhalte.depts.map((d) => d.slug);
  const ausTeams = app.inhalte.teams.filter((t) => s.teams.indexOf(t.slug || t.id) >= 0).map(teamDeptSlug);
  return [...new Set(s.depts.concat(ausTeams).filter(Boolean))];
};
/* Mannschaften einer Abteilung, die dieser Zugang bearbeiten darf */
const meineTeams = (deptSlug) => {
  const s = myScope();
  const inDept = app.inhalte.teams.filter((t) => teamDeptSlug(t) === deptSlug);
  if (isAdminRole() || unscoped() || s.depts.indexOf(deptSlug) >= 0) return inDept.map((t) => t.slug || t.id);
  return inDept.filter((t) => s.teams.indexOf(t.slug || t.id) >= 0).map((t) => t.slug || t.id);
};
/* Darf der Zugang in dieser Abteilung auch abteilungsweite Einträge pflegen? */
const darfAbteilungsweit = (deptSlug) => {
  const s = myScope();
  return isAdminRole() || unscoped() || s.depts.indexOf(deptSlug) >= 0;
};

export function internView(key) {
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
  const rows = (app.internRows[cfg.table] || []).filter((x) => {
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
  const bank = cfg.table === 'members' && isAdminRole() && DB.features.bankdaten;
  let bankAlt = null; // null: nicht geladen, dann auch nicht speichern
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
      ${bank ? '<div id="bankFelder"><p class="t-sub">Bankdaten werden geladen...</p></div>' : ''}
      <p class="t-sub">Abteilung: <b>${esc(deptName(internDept))}</b>. Diese Daten liegen nur im Admin-Bereich, Dateien in einem privaten Speicher mit zeitlich begrenzten Links.</p></form>`,
    '<button class="btn ghost" type="button" id="mCancel">Abbrechen</button><button class="btn" type="button" id="mSave">Speichern</button>');
  el('mCancel').addEventListener('click', closeModal);
  wireUploads('internForm', 'intern/' + cfg.table);
  if (bank) (isNew ? Promise.resolve({}) : DB.bankdaten('member_id', x.id)).then((b) => {
    const box = el('bankFelder');
    if (!box) return;
    bankAlt = b;
    box.innerHTML = b ? `<h4 class="group-title" style="margin:10px 0">Bankdaten, nur für Admins sichtbar</h4><div class="grid2">${BANKFELDER.map((k) =>
      `<div class="field"><label>${k}<input name="bank:${k}" value="${esc(b[k] || '')}" autocomplete="off" /></label></div>`).join('')}</div>` : '<p class="t-sub">Bankdaten konnten nicht geladen werden.</p>';
  });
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
    let bankOk = { ok: true };
    if (bankAlt) {
      const neu = Object.assign({}, bankAlt);
      BANKFELDER.forEach((k) => { const v = String(fd.get('bank:' + k) || '').trim(); if (v) neu[k] = v; else delete neu[k]; });
      if (BANKFELDER.some((k) => (neu[k] || '') !== (bankAlt[k] || ''))) bankOk = await DB.setBankdaten(isNew ? res.id : x.id, neu);
    }
    app.internRows[cfg.table] = (await DB.rows(cfg.table, cfg.order)) || app.internRows[cfg.table];
    closeModal(); render(); toast(bankOk.ok ? 'Gespeichert' : 'Mitglied gespeichert, die Bankdaten aber nicht: ' + bankOk.error);
  });
}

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

async function verschiebeAufgabe(id, status) {
  const res = await DB.updateRow('tasks', id, { status });
  if (!res.ok) { toast('Fehler: ' + res.error); return; }
  app.internRows.tasks = (await DB.rows('tasks', 'due_date')) || app.internRows.tasks;
  render(); toast('Verschoben nach ' + status);
}

export function wireIntern(c) {
  const cfg = INTERN[app.view];
  const dp = el('deptPick');
  if (dp) dp.addEventListener('change', () => { internDept = dp.value; internTeam = darfAbteilungsweit(dp.value) ? '__alle' : ''; render(); });
  const mt = el('modeToggle');
  if (mt) mt.addEventListener('click', () => { boardMode = boardMode === 'board' ? 'liste' : 'board'; render(); });
  c.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => verschiebeAufgabe(b.dataset.move, b.dataset.to)));
  c.querySelectorAll('[data-task]').forEach((card) => {
    card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', card.dataset.task); card.classList.add('drag'); });
    card.addEventListener('dragend', () => card.classList.remove('drag'));
  });
  c.querySelectorAll('[data-col]').forEach((col) => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', (e) => {
      e.preventDefault(); col.classList.remove('over');
      verschiebeAufgabe(e.dataTransfer.getData('text/plain'), col.dataset.col);
    });
  });
  const tp = el('teamPick');
  if (tp) tp.addEventListener('change', () => { internTeam = tp.value; render(); });
  const ia = el('internAdd');
  if (ia) ia.addEventListener('click', () => internEdit(app.view, null));
  c.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => {
    const res = await DB.signedUrl(b.dataset.open);
    if (!res.ok) { toast('Link konnte nicht erzeugt werden: ' + res.error); return; }
    window.open(res.url, '_blank', 'noopener');
  }));
  c.querySelectorAll('[data-iedit]').forEach((b) => b.addEventListener('click', () => internEdit(app.view, (app.internRows[cfg.table] || []).find((x) => x.id === b.dataset.iedit))));
  c.querySelectorAll('[data-idel]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Eintrag wirklich löschen?')) return;
    const res = await DB.removeRow(cfg.table, b.dataset.idel);
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.internRows[cfg.table] = (await DB.rows(cfg.table, cfg.order)) || [];
    render(); toast('Gelöscht');
  }));
}
