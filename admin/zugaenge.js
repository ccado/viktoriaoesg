/* Zugänge, Einladungen und Rechteanfragen */
import { DB, app } from './zustand.js';
import { closeModal, el, esc, openModal, table, toast } from './basis.js';
import { uploadRow, wireUploads } from './felder.js';
import { ROLE_INFO, ROLE_LABEL, hasScope, alleBereiche, scopeText } from './rechte.js';
import { render } from './ansicht.js';

export function zugaenge() {
  const admin = app.myProfile && app.myProfile.role === 'admin';
  const rows = app.profiles.map((p) => `<tr>
    <td>${p.avatar_url ? `<img class="avatar-img" src="${esc(p.avatar_url)}" alt="" />` : `<span class="avatar">${esc((p.name || p.email || '?').charAt(0).toUpperCase())}</span>`}
      <span class="t-title" style="display:inline">${esc(p.name || '(ohne Namen)')}</span>
      <span class="t-sub">${esc(p.email || '')}${p.phone ? ' · ' + esc(p.phone) : ''}</span></td>
    <td>${esc(p.funktion || '—')}</td>
    <td><span class="pill">${esc(ROLE_LABEL[p.role] || p.role)}</span><span class="t-sub">${esc(scopeText(p))}</span></td>
    <td>${p.approved ? '<span class="pill angenommen">freigeschaltet</span>' : '<span class="pill wartet">wartet auf Freigabe</span>'}</td>
    <td class="actions">${admin && p.id === app.myProfile.id ? `<button class="btn sm ghost" data-editp="${esc(p.id)}">Bearbeiten</button>` : admin ? `
      <button class="btn sm ghost" data-editp="${esc(p.id)}">Bearbeiten</button>
      <button class="btn sm ghost" data-role="${esc(p.id)}">${p.role === 'admin' ? 'Zu Redaktion' : 'Zu Admin'}</button>
      <button class="btn sm ${p.approved ? 'ghost' : 'ok'}" data-appr="${esc(p.id)}">${p.approved ? 'Sperren' : 'Freischalten'}</button>
      <button class="btn sm danger" data-delp="${esc(p.id)}">Löschen</button>` : '<span class="t-sub">nur Admins</span>'}</td>
  </tr>`).join('');

  const invRows = app.invites.map((i) => `<tr>
    <td><span class="t-title">${esc(i.name || '(ohne Namen)')}</span><span class="t-sub">${esc(i.email)}${i.phone ? ' · ' + esc(i.phone) : ''}</span></td>
    <td>${esc(i.funktion || '—')}</td>
    <td><span class="pill">${esc(ROLE_LABEL[i.role] || i.role)}</span></td>
    <td><span class="pill wartet">Konto fehlt noch</span></td>
    <td class="actions">${admin ? `<button class="btn sm ghost" data-editi="${esc(i.email)}">Bearbeiten</button>
      <button class="btn sm danger" data-deli="${esc(i.email)}">Zurückziehen</button>` : ''}</td>
  </tr>`).join('');

  return `<div class="head"><div><h1>Zugänge</h1><p>${app.profiles.length} Konten${app.invites.length ? ', ' + app.invites.length + ' offene Einladungen' : ''}</p></div>
    ${admin ? '<button class="btn" id="newInvite">+ Zugang anlegen</button>' : ''}</div>
    <div class="card">${(app.profiles.length || app.invites.length)
      ? table(['Person', 'Funktion', 'Rechte', 'Status', ''], rows + invRows)
      : '<div class="empty">Noch keine Zugänge.</div>'}</div>
    <p class="t-sub" style="margin-top:14px">${ROLE_INFO}${admin ? '' : ' Freischalten und Rechte ändern dürfen nur Admins.'}</p>
    ${admin && app.requests.length ? `<h4 class="group-title" style="margin-top:30px">Rechteanfragen</h4>
    <div class="card">${table(['Person', 'Wunsch', 'Bereiche', 'Begründung', 'Status', ''], app.requests.map((r) => `<tr>
      <td><span class="t-title">${esc(r.name || r.email || '')}</span><span class="t-sub">${esc(r.email || '')}</span></td>
      <td>${esc(ROLE_LABEL[r.wish_role] || r.wish_role || '')}</td>
      <td>${esc(r.wish_scope || '')}</td>
      <td>${esc(String(r.reason || '').slice(0, 80))}</td>
      <td><span class="pill ${r.status === 'genehmigt' ? 'angenommen' : r.status === 'abgelehnt' ? 'abgelehnt' : 'wartet'}">${esc(r.status)}</span></td>
      <td class="actions">${r.status === 'offen' ? `<button class="btn sm ok" data-reqok="${esc(r.id)}">Genehmigen</button>
        <button class="btn sm danger" data-reqno="${esc(r.id)}">Ablehnen</button>` : ''}</td>
    </tr>`).join(''))}</div>
    <p class="t-sub" style="margin-top:10px">Genehmigen setzt die gewünschte Rechtestufe und die Bereiche.</p>` : ''}`;
}

function scopeFields(p) {
  if (!hasScope()) {
    return '<p class="t-sub">Zuständigkeiten pro Abteilung und Mannschaft sind noch nicht eingerichtet. Dafür einmal <b>supabase-zustaendigkeit.sql</b> im Supabase SQL Editor ausführen.</p>';
  }
  const sd = (p.scope_depts || []), st = (p.scope_teams || []);
  const alle = !DB.features.alle ? '' : `<label class="check"><input type="checkbox" name="alle_bereiche" value="ja"${p.alle_bereiche ? ' checked' : ''} /> Alle Bereiche</label>
    <p class="t-sub">Oder nur einzelne Bereiche. Mit „Alle Bereiche“ zählt die Einzelauswahl nicht:</p>`;
  return `${alle}<div class="field"><label>Zuständig für Abteilungen</label>
      <div class="chips">${app.inhalte.depts.map((d) => `<label class="chip"><input type="checkbox" name="scope_depts" value="${esc(d.slug)}"${sd.indexOf(d.slug) >= 0 ? ' checked' : ''} /> ${esc(d.name)}</label>`).join('')}</div></div>
    <div class="field"><label>Zuständig für Mannschaften</label>
      <div class="chips">${app.inhalte.teams.map((t) => `<label class="chip"><input type="checkbox" name="scope_teams" value="${esc(t.slug || t.id)}"${st.indexOf(t.slug || t.id) >= 0 ? ' checked' : ''} /> ${esc(t.name)}</label>`).join('')}</div>
      <small>${DB.features.alle ? 'Ohne Auswahl sieht die Person keine Anfragen und Mitglieder. Admins sehen immer alles.' : 'Nichts angehakt bedeutet: zuständig für alles.'}</small></div>`;
}

const OHNE_BEREICH = 'Es ist kein Bereich ausgewählt. Die Person sieht dann keine Anfragen und Mitglieder. Trotzdem fortfahren?';
const bereichGewaehlt = (p) => p.role === 'admin' || alleBereiche(p) || !!(p.scope_depts || []).length || !!(p.scope_teams || []).length;

function editProfile(p) {
  const ich = p.id === app.myProfile.id; // eigene Rechte nicht ändern, sonst sperrt man sich aus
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
    if (!ich && DB.features.alle) patch.alle_bereiche = fd.get('alle_bereiche') === 'ja';
    if (!ich && patch.approved && !bereichGewaehlt(patch) && !confirm(OHNE_BEREICH)) return;
    const res = await DB.setProfile(p.id, patch);
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.profiles = (await DB.listProfiles()) || app.profiles;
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
      scope_teams: hasScope() ? fd.getAll('scope_teams').map(String) : [],
      alle_bereiche: fd.get('alle_bereiche') === 'ja'
    });
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.invites = (await DB.listInvites()) || app.invites;
    closeModal(); render(); toast('Zugang vorbereitet');
  });
}

export function wireZugaenge(c) {
  c.querySelectorAll('[data-reqok]').forEach((b) => b.addEventListener('click', async () => {
    const r = app.requests.find((x) => x.id === b.dataset.reqok);
    const p = app.profiles.find((x) => x.id === r.user_id);
    if (!confirm(`${r.email || 'Diese Person'} freischalten?\n\nRechte: ${ROLE_LABEL[r.wish_role] || 'unverändert'}\nBereiche: ${r.wish_scope || 'unverändert'}`)) return;
    if (p) {
      const patch = { approved: true };
      if (r.wish_role) patch.role = r.wish_role;
      // Gewünschte Bereiche übernehmen, soweit sie zu Abteilungen und Mannschaften passen
      if (hasScope() && r.wish_scope && r.wish_scope !== 'alle Bereiche') {
        const teile = String(r.wish_scope).split(',').map((x) => x.trim());
        patch.scope_depts = app.inhalte.depts.filter((d) => teile.indexOf(d.name) >= 0).map((d) => d.slug);
        patch.scope_teams = app.inhalte.teams.filter((t) => teile.indexOf(t.name) >= 0).map((t) => t.slug || t.id);
        if (!patch.scope_depts.length && !patch.scope_teams.length) { toast('Die gewünschten Bereiche gibt es nicht mehr. Bitte die Person über „Bearbeiten“ freischalten.'); return; }
      } else if (hasScope() && r.wish_scope === 'alle Bereiche') {
        patch.scope_depts = []; patch.scope_teams = [];
      }
      if (DB.features.alle && r.wish_scope) patch.alle_bereiche = r.wish_scope === 'alle Bereiche';
      const gesetzt = await DB.setProfile(p.id, patch);
      if (!gesetzt.ok) { toast('Fehler: ' + gesetzt.error); return; }
    }
    const res = await DB.setRequest(r.id, { status: 'genehmigt' });
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.profiles = (await DB.listProfiles()) || app.profiles;
    app.requests = (await DB.listRequests()) || app.requests;
    render(); toast('Rechte vergeben');
  }));
  c.querySelectorAll('[data-reqno]').forEach((b) => b.addEventListener('click', async () => {
    const res = await DB.setRequest(b.dataset.reqno, { status: 'abgelehnt' });
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.requests = (await DB.listRequests()) || app.requests;
    render(); toast('Anfrage abgelehnt');
  }));

  const ni = el('newInvite');
  if (ni) ni.addEventListener('click', () => editInvite(null));
  c.querySelectorAll('[data-editp]').forEach((b) => b.addEventListener('click', () => editProfile(app.profiles.find((x) => x.id === b.dataset.editp))));
  c.querySelectorAll('[data-editi]').forEach((b) => b.addEventListener('click', () => editInvite(app.invites.find((x) => x.email === b.dataset.editi))));
  c.querySelectorAll('[data-deli]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Einladung zurückziehen?')) return;
    const res = await DB.removeInvite(b.dataset.deli);
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.invites = (await DB.listInvites()) || [];
    render(); toast('Einladung zurückgezogen');
  }));
  c.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', async () => {
    const p = app.profiles.find((x) => x.id === b.dataset.role);
    if (p.role !== 'admin' && !confirm(`${p.name || p.email} zum Admin machen? Admins sehen alle Mitgliederdaten und verwalten Zugänge.`)) return;
    const res = await DB.setProfile(p.id, { role: p.role === 'admin' ? 'redaktion' : 'admin' });
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.profiles = (await DB.listProfiles()) || app.profiles;
    render();
    toast(p.role === 'admin' && !bereichGewaehlt(Object.assign({}, p, { role: 'redaktion' })) ? 'Rolle geändert. Bitte unter „Bearbeiten“ noch die Bereiche auswählen.' : 'Rolle geändert');
  }));
  c.querySelectorAll('[data-appr]').forEach((b) => b.addEventListener('click', async () => {
    const p = app.profiles.find((x) => x.id === b.dataset.appr);
    if (!p.approved && !bereichGewaehlt(p) && !confirm(OHNE_BEREICH)) return;
    const res = await DB.setProfile(p.id, { approved: !p.approved });
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.profiles = (await DB.listProfiles()) || app.profiles;
    render(); toast(p.approved ? 'Zugang gesperrt' : 'Zugang freigeschaltet');
  }));
  c.querySelectorAll('[data-delp]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Zugang wirklich löschen? Die Person hat danach keinen Zugriff mehr. Das Konto selbst bleibt in Supabase unter Authentication, Users, bestehen.')) return;
    const res = await DB.removeProfile(b.dataset.delp);
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.profiles = (await DB.listProfiles()) || app.profiles;
    render(); toast('Zugang gelöscht');
  }));
}
