/* Kader und Spielplan einer Mannschaft */
import { app } from './zustand.js';
import { closeModal, el, esc, openModal, toast } from './basis.js';
import { aendere } from './speichern.js';

export function kaderEditor(team) {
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
      const jetzt = app.inhalte.teams.find((x) => x.id === team.id) || {};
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
