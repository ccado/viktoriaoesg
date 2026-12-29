/* Einstellungen, Export und Import */
import { DB, S, app } from './zustand.js';
import { el, esc, heute, toast } from './basis.js';
import { uploadRow, wireUploads } from './felder.js';
import { canEdit, isAdminRole } from './rechte.js';
import { aendere, geaenderteEinstellungen } from './speichern.js';

export function settings() {
  const s = app.inhalte.settings;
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

export async function exportJson() {
  const bank = isAdminRole() && DB.features.bankdaten ? await DB.alleBankdaten() : null;
  const daten = { erstellt: new Date().toISOString(), content: app.inhalte, submissions: app.anfragen, intern: app.internRows };
  if (bank) daten.bankdaten = bank;
  const url = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'oesg-viktoria-sicherung-' + heute() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(bank ? 'Sicherung erstellt. Sie enthält persönliche Daten und Bankdaten, bitte geschützt ablegen.'
    : 'Sicherung erstellt, aber ohne Bankdaten' + (isAdminRole() ? ', sie konnten nicht geladen werden.' : '. Die sehen nur Admins.') + ' Sie enthält persönliche Daten, bitte geschützt ablegen.');
}
/* Nur Website-Inhalte. Anfragen und Mitglieder werden nie aus einer Datei eingespielt. */
export async function importJson(e) {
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

export function wireEinstellungen() {
  const sf = el('setForm');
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
