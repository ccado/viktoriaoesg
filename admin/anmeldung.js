/* Anmeldung, Passwort und Hinweisseiten */
import { DB } from './zustand.js';
import { el, esc } from './basis.js';

const PW_MIN = 10;

export function loginBackend(hinweis) {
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
export const passwortFelder = `<div class="field"><label for="pw1">Neues Passwort (mindestens ${PW_MIN} Zeichen)</label><input id="pw1" type="password" autocomplete="new-password" required /></div>
    <div class="field"><label for="pw2">Passwort wiederholen</label><input id="pw2" type="password" autocomplete="new-password" required /></div>
    <p class="login__err" id="pwErr" role="status"></p>
    <button class="btn" type="submit">Passwort speichern</button>`;
export function wirePasswort(form, fertig) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const neu = el('pw1').value;
    if (neu.length < PW_MIN) { el('pwErr').textContent = 'Das Passwort braucht mindestens ' + PW_MIN + ' Zeichen.'; return; }
    if (neu !== el('pw2').value) { el('pwErr').textContent = 'Die beiden Eingaben sind verschieden.'; return; }
    const res = await DB.setPassword(neu);
    if (res.ok) fertig(); else el('pwErr').textContent = 'Nicht gespeichert: ' + res.error;
  });
}
export function passwortScreen() {
  document.body.innerHTML = `<div class="login"><form class="login__box" id="pf"><h1>Neues Passwort</h1>${passwortFelder}</form></div>`;
  wirePasswort(el('pf'), () => { location.replace(location.pathname); });
}

export function setupScreen(p) {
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

export function fehlerScreen(text, mitAbmelden) {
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

export function pendingScreen(p) {
  document.body.innerHTML = `<div class="login"><div class="login__box">
    <h1>Warten auf Freischaltung</h1>
    <p>Angemeldet als <b>${esc(p.email || '')}</b>. Ein Vorstandsmitglied mit Admin-Rechten muss den Zugang noch freischalten.</p>
    <button class="btn ghost" type="button" id="pOut">Abmelden</button>
  </div></div>`;
  el('pOut').addEventListener('click', async () => { await DB.signOut(); location.reload(); });
}
