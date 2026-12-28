/* Zwei-Faktor-Anmeldung mit Authenticator-App */
import { DB, app } from './zustand.js';
import { dt, el, esc, toast } from './basis.js';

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
export function codeScreen(geraete) {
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
export function zweiFaktorKarte() {
  const g = app.zweiFaktor.geraete;
  return `<p><span class="pill ${g.length ? 'angenommen' : 'wartet'}">${g.length ? 'eingeschaltet' : 'ausgeschaltet'}</span></p>
    ${g.map((x) => `<p style="margin-top:12px">${esc(x.friendly_name || 'Gerät')} <span class="t-sub">seit ${dt(x.created_at)}</span>
      <button class="btn ghost sm" type="button" data-zfweg="${esc(x.id)}">Entfernen</button></p>`).join('')}
    ${g.length === 1 ? '<p class="t-sub" style="margin-top:12px">Tipp: Richte ein zweites Gerät ein. Geht das einzige verloren, kommst du sonst nicht mehr allein in deinen Zugang.</p>' : ''}
    ${g.length < 5 ? `<button class="btn" type="button" id="zfNeu" style="margin-top:14px">${g.length ? 'Weiteres Gerät einrichten' : 'Einrichten'}</button>` : ''}`;
}
export function wireZweiFaktor() {
  const karte = el('zfKarte');
  if (!karte) return;
  const neu = async (text) => {
    app.zweiFaktor = (await DB.zweiFaktor()) || app.zweiFaktor;
    if (app.zweiFaktor.codeFehlt) { location.reload(); return; }
    if (!karte.isConnected) return;
    karte.innerHTML = zweiFaktorKarte(); wireZweiFaktor(); if (text) toast(text);
  };
  karte.querySelectorAll('[data-zfweg]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(app.zweiFaktor.geraete.length > 1 ? 'Dieses Gerät entfernen?' : 'Zwei-Faktor-Anmeldung ausschalten? Dann reicht wieder das Passwort allein.')) return;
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
