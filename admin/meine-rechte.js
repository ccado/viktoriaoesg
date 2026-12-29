/* Eigenes Konto: Rechte und Passwort */
import { DB, app } from './zustand.js';
import { dt, el, esc, table, toast } from './basis.js';
import { ROLE_LABEL, hasRequests, scopeText } from './rechte.js';
import { passwortFelder, wirePasswort } from './anmeldung.js';
import { wireZweiFaktor, zweiFaktorKarte } from './zwei-faktor.js';
import { render } from './ansicht.js';

export function meineRechte() {
  const p = app.myProfile || {};
  const meine = app.requests.filter((r) => r.user_id === p.id);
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
      <label class="check"><input type="checkbox" name="wish_alle" value="ja" /> Alle Bereiche</label>
      <div class="field"><label>Gewünschte Abteilungen</label>
        <div class="chips">${app.inhalte.depts.map((d) => `<label class="chip"><input type="checkbox" name="wish_depts" value="${esc(d.name)}" /> ${esc(d.name)}</label>`).join('')}</div></div>
      <div class="field"><label>Gewünschte Mannschaften</label>
        <div class="chips">${app.inhalte.teams.map((t) => `<label class="chip"><input type="checkbox" name="wish_teams" value="${esc(t.name)}" /> ${esc(t.name)}</label>`).join('')}</div></div>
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

export function wireMeineRechte() {
  wireZweiFaktor();
  if (el('pwForm')) wirePasswort(el('pwForm'), () => { el('pwForm').reset(); el('pwErr').textContent = ''; toast('Passwort geändert'); });
  const rf = el('reqForm');
  if (rf) rf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(rf);
    const bereiche = fd.get('wish_alle') ? 'alle Bereiche' : fd.getAll('wish_depts').concat(fd.getAll('wish_teams')).map(String).join(', ');
    if (!bereiche) { toast('Bitte mindestens einen Bereich auswählen'); return; }
    const res = await DB.addRequest({
      name: (app.myProfile && app.myProfile.name) || '',
      wish_role: String(fd.get('wish_role')),
      wish_scope: bereiche,
      reason: String(fd.get('reason') || '')
    });
    if (!res.ok) { toast('Fehler: ' + res.error); return; }
    app.requests = (await DB.listRequests()) || app.requests;
    render(); toast('Anfrage gesendet');
  });
}
