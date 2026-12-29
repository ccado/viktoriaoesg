/* Anfragen: Liste, Archiv, Status und Antworten */
import { DB, app } from './zustand.js';
import { closeModal, dtt, el, esc, heute, openModal, statusPille, table, toast } from './basis.js';
import { BANKFELDER, isAdminRole, canEdit } from './rechte.js';
import { render } from './ansicht.js';

const istAntrag = (s) => s.type === 'Mitgliedsantrag';
/* Knöpfe passend zu Art und Stand der Anfrage. Annehmen und Ablehnen gibt es nur bei Mitgliedsanträgen. */
const statusKnoepfe = (s, klein) => {
  const k = (st, text, art) => `<button class="btn ${klein ? 'sm ' : ''}${art}" type="button" data-st="${st}" data-id="${esc(s.id)}">${text}</button>`;
  if (!canEdit()) return '';
  if (s.status !== 'neu') return k('neu', 'Wieder öffnen', 'ghost');
  return istAntrag(s) ? k('angenommen', 'Annehmen', 'ok') + ' ' + k('abgelehnt', 'Ablehnen', 'danger') : k('erledigt', 'Erledigt', 'ok');
};
export const wireStatus = (root) => root.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
  root.querySelectorAll('[data-st]').forEach((x) => { x.disabled = true; });
  setStatus(b.dataset.id, b.dataset.st).then((ok) => { if (!ok) root.querySelectorAll('[data-st]').forEach((x) => { x.disabled = false; }); });
}));

/* Offene Anfragen stehen unter "Neue", alles Bearbeitete im Archiv. Gelöscht wird nichts von allein. */
let subTab = 'neu';
let subSuche = '';
export function anfragen() {
  const offen = app.anfragen.filter((s) => s.status === 'neu'), archiv = app.anfragen.filter((s) => s.status !== 'neu');
  const liste = subTab === 'neu' ? offen : archiv;
  const reiter = (k, text, n) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${subTab === k}" class="${subTab === k ? 'active' : ''}">${text} <span>${n}</span></button>`;
  const rows = liste.map((s) => `<tr data-suche="${esc([s.name, s.email, s.phone, s.type, s.dept, s.team, dtt(s.createdAt), s.status].filter(Boolean).join(' ').toLowerCase())}">
    <td>${dtt(s.createdAt)}</td>
    <td><span class="t-title">${istAntrag(s) ? '★ ' : ''}${esc(s.type)}</span><span class="t-sub">${esc(s.dept || '')}${s.team ? ' · ' + esc(s.team) : ''}</span></td>
    <td><span class="t-title">${esc(s.name)}</span><span class="t-sub">${esc(s.email)}${s.phone ? ' · ' + esc(s.phone) : ''}</span></td>
    <td>${statusPille(s.status)}</td>
    <td class="actions">
      <button class="btn sm ghost" data-sub="${esc(s.id)}">Ansehen</button>
      ${statusKnoepfe(s, true)}
    </td></tr>`).join('');
  return `<div class="head"><div><h1>Anfragen & Anmeldungen</h1><p>Aktualisiert sich von allein<span id="abgleichZeit">${app.abgleichZeit ? ', zuletzt um ' + app.abgleichZeit + ' Uhr' : ''}</span></p></div>
    ${canEdit() && subTab === 'archiv' && archiv.length ? '<button class="btn ghost" id="clearDone">Archiv leeren</button>' : ''}</div>
    <div class="filter"><div class="tabs" role="tablist">${reiter('neu', 'Neue', offen.length)}${reiter('archiv', 'Archiv', archiv.length)}</div>
      <input id="subSuche" type="search" aria-label="Anfragen durchsuchen" placeholder="Suchen: Name, E-Mail, Abteilung" value="${esc(subSuche)}" /></div>
    <div class="card">${liste.length ? table(['Eingang', 'Anliegen', 'Person', 'Status', ''], rows)
      : `<div class="empty">${subTab === 'neu' ? 'Keine offenen Anfragen.' : 'Das Archiv ist leer. Bearbeitete Anfragen landen hier.'}</div>`}<div class="empty" id="keinTreffer" hidden>Nichts gefunden.</div></div>`;
}
export function wireAnfragen(c) {
  c.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { subTab = b.dataset.tab; render(); }));
  const feld = el('subSuche');
  if (!feld) return;
  const filtern = () => {
    subSuche = feld.value;
    const woerter = subSuche.toLowerCase().split(/\s+/).filter(Boolean);
    let sichtbar = 0;
    const zeilen = c.querySelectorAll('tr[data-suche]');
    zeilen.forEach((z) => { z.hidden = !woerter.every((w) => z.dataset.suche.indexOf(w) >= 0); if (!z.hidden) sichtbar++; });
    el('keinTreffer').hidden = sichtbar > 0 || !zeilen.length;
  };
  feld.addEventListener('input', filtern);
  filtern();
}
/* Eigene Änderungen an Anfragen: währenddessen kein Abgleich, eine vorher gestartete Antwort wird verworfen */
export let schreibt = 0, stempel = 0;
async function anfragenAendern(arbeit) {
  schreibt++; stempel++;
  try { return await arbeit(); } finally { schreibt--; stempel++; }
}

export function showSub(id) {
  const s = app.anfragen.find((x) => x.id === id);
  if (!s) return;
  const row = (l, v) => v ? `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>` : '';
  const pay = s.payload && typeof s.payload === 'object' ? s.payload : null;
  const antragsZeilen = pay
    ? Object.keys(pay).filter((k) => String(pay[k] || '') !== '' && BANKFELDER.indexOf(k) < 0).map((k) => row(k, pay[k])).join('')
    : '';
  openModal((s.type === 'Mitgliedsantrag' ? 'Mitgliedsantrag · ' : 'Anfrage · ') + s.name, `<div class="detail">
    ${row('Eingang', dtt(s.createdAt))}${row('Anliegen', s.type)}${row('Abteilung', s.dept)}${row('Mannschaft', s.team)}
    ${row('Name', s.name)}${row('Geburtsdatum', s.birth)}${row('E-Mail', s.email)}${row('Telefon', s.phone)}
    ${row('Nachricht', s.message)}${row('Status', s.status)}</div>
    ${antragsZeilen ? `<h4 class="group-title" style="margin:20px 0 10px">Antragsdaten</h4><div class="detail">${antragsZeilen}</div>` : ''}
    ${istAntrag(s) ? `<h4 class="group-title" style="margin:20px 0 10px">Bankdaten</h4><div class="detail" data-bank="${esc(id)}">${isAdminRole() ? 'Wird geladen...' : 'Sehen nur Admins.'}</div>` : ''}
    ${s.member_id ? '<p class="t-sub" style="margin-top:12px">Bereits in die Mitgliederverwaltung übernommen.</p>' : ''}<div data-verlauf="${esc(id)}"></div>`,
    `<button class="btn ghost" type="button" id="mMail">E-Mail schreiben</button>
     ${statusKnoepfe(s)}
     ${canEdit() && istAntrag(s) && s.status !== 'abgelehnt' && !s.member_id && DB.features.intern && DB.features.bankdaten ? '<button class="btn" type="button" id="mTake">Als Mitglied übernehmen</button>' : ''}`);
  wireStatus(el('modal'));
  if (istAntrag(s) && isAdminRole()) DB.bankdaten('submission_id', id).then((b) => {
    const box = el('modal').querySelector('[data-bank="' + CSS.escape(id) + '"]');
    if (box) box.innerHTML = b ? BANKFELDER.map((k) => row(k, b[k])).join('') || 'Keine hinterlegt.' : 'Konnten nicht geladen werden.';
  });
  if (DB.features.antworten) DB.listAntworten(id).then((liste) => {
    const box = el('modal').querySelector('[data-verlauf="' + CSS.escape(id) + '"]');
    if (box && liste.length) box.innerHTML = '<h4 class="group-title" style="margin:20px 0 10px">Bisherige Antworten</h4>' + liste.map((x) =>
      `<details class="verlauf"><summary>${dtt(x.created_at)} · ${esc(x.betreff)}<span class="t-sub">${x.status === 'verschickt' ? 'verschickt' : x.status === 'fehler' ? 'NICHT verschickt, vom Maildienst abgelehnt' : 'Versand nicht bestätigt'} · ${esc(x.von || '')}</span></summary><p>${esc(x.nachricht)}</p></details>`).join('');
  });
  el('mMail').addEventListener('click', () => antwort(s, s.status));
  if (el('mTake')) el('mTake').addEventListener('click', () => anfragenAendern(async () => {
    const p = pay || {};
    const dep = app.inhalte.depts.find((x) => x.name === s.dept || x.slug === s.dept);
    if (!dep) { toast('Die Abteilung im Antrag ist unbekannt. Bitte das Mitglied von Hand anlegen.'); return; }
    const datum = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? x : null);
    el('mTake').disabled = true;
    const tm = app.inhalte.teams.find((x) => x.name === (s.team || p['Mannschaft']));
    const mitglied = {
      dept: dep.slug,
      team: tm ? (tm.slug || tm.id) : null,
      first_name: p['Vorname'] || String(s.name || '').split(' ')[0] || s.name,
      last_name: p['Nachname'] || String(s.name || '').split(' ').slice(1).join(' ') || '-',
      birthdate: datum(p['Geburtsdatum']) || datum(s.birth),
      email: s.email || null, phone: s.phone || null,
      address: [p['Straße'], p['PLZ und Ort']].filter(Boolean).join(', ') || null,
      status: 'aktiv',
      member_since: datum(p['Beginn']) || heute(),
      // Bankdaten hängt die Datenbank selbst an das Mitglied
      notes: [p['Erziehungsberechtigte(r)'] ? 'EB: ' + p['Erziehungsberechtigte(r)'] + (p['Telefon EB'] ? ', ' + p['Telefon EB'] : '') : '',
              p['Fotoeinwilligung'] ? 'Fotoeinwilligung: ' + p['Fotoeinwilligung'] : '',
              s.message || ''].filter(Boolean).join('\n') || null
    };
    const res = await DB.addRow('members', mitglied);
    if (!res.ok) { el('mTake').disabled = false; toast('Übernahme fehlgeschlagen: ' + res.error); return; }
    const st = await DB.setStatus(id, 'angenommen', res.id);
    app.internRows.members = (await DB.rows('members', 'last_name')) || app.internRows.members;
    app.anfragen = (await DB.listSubmissions()) || app.anfragen;
    closeModal(); render();
    if (st.ok) antwort(s, 'angenommen');
    toast(st.ok ? 'Als Mitglied angelegt' : 'Mitglied ist angelegt, die Anfrage ließ sich aber nicht aktualisieren: ' + st.error);
  }));
}

/* Der Status ist nur intern. Danach öffnet sich ein Antwortentwurf, verschickt wird er von Hand. */
const STATUS_TEXT = { neu: 'Anfrage wieder geöffnet', angenommen: 'Antrag angenommen', abgelehnt: 'Antrag abgelehnt', erledigt: 'Als erledigt markiert' };
async function setStatus(id, st) {
  const s = app.anfragen.find((x) => x.id === id);
  const res = await anfragenAendern(async () => {
    const r = await DB.setStatus(id, st);
    if (r.ok) app.anfragen = (await DB.listSubmissions()) || app.anfragen;
    return r;
  });
  if (!res.ok) { toast('Nicht gespeichert: ' + res.error); return false; }
  closeModal(); render();
  if (st !== 'neu' && s) antwort(s, st);
  toast(STATUS_TEXT[st]);
  return true;
}

function entwurf(s, st) {
  const p = s.payload && typeof s.payload === 'object' ? s.payload : {};
  const wo = [s.dept, s.team].filter(Boolean).join(', ');
  let text = 'vielen Dank für deine Nachricht.\n\n[Antwort eintragen]';
  if (istAntrag(s) && st === 'angenommen') text = 'vielen Dank für deinen Mitgliedsantrag' + (wo ? ' (' + wo + ')' : '') + '. Der Vorstand hat ihn angenommen, herzlich willkommen!\n\n[Nächste Schritte eintragen, z. B. Trainingsbeginn und Ansprechperson]';
  else if (istAntrag(s) && st === 'abgelehnt') text = 'vielen Dank für deinen Mitgliedsantrag' + (wo ? ' (' + wo + ')' : '') + '. Leider können wir ihn zurzeit nicht annehmen.\n\n[Grund eintragen oder Zeile löschen]\n\nBei Fragen melde dich gern bei uns.';
  else if (istAntrag(s)) text = 'vielen Dank für deinen Mitgliedsantrag' + (wo ? ' (' + wo + ')' : '') + '.\n\n[Antwort eintragen]';
  else if (s.type === 'Probetraining') text = 'vielen Dank für deine Anfrage zum Probetraining' + (wo ? ' (' + wo + ')' : '') + '. Wir freuen uns auf dich!\n\nTermin: [eintragen]\nOrt: [eintragen]\nAnsprechperson: [eintragen]';
  return {
    betreff: istAntrag(s) ? 'Dein Mitgliedsantrag bei ' + app.inhalte.settings.clubName : 'Deine Anfrage an ' + app.inhalte.settings.clubName,
    text: 'Hallo ' + String(p['Vorname'] || s.name || '').trim() + ',\n\n' + text + '\n\nSportliche Grüße\n' + app.inhalte.settings.legalName
  };
}

function antwort(s, st) {
  const e = entwurf(s, st);
  const direkt = canEdit() && DB.features.antworten;
  openModal('Antwort an ' + s.name, `<p style="margin-bottom:16px;color:var(--a-ink-soft)">Die Person bekommt nur dann eine Nachricht, wenn du diese Mail abschickst. Bitte die Stellen in eckigen Klammern ergänzen.${direkt ? ' Gesendet wird von der Vereinsadresse, ihr bekommt eine Kopie.' : ''}</p>
    <div class="field"><label for="aTo">An</label><input id="aTo" value="${esc(s.email)}" readonly /></div>
    <div class="field"><label for="aSub">Betreff</label><input id="aSub" value="${esc(e.betreff)}" /></div>
    <div class="field"><label for="aText">Nachricht</label><textarea id="aText" style="min-height:260px">${esc(e.text)}</textarea></div>`,
    `<button class="btn ghost" type="button" id="mCancel">Ohne Antwort schließen</button>
     <button class="btn ghost" type="button" id="aCopy">Text kopieren</button>
     <button class="btn${direkt ? ' ghost' : ''}" type="button" id="aOpen">Im Mailprogramm öffnen</button>
     ${direkt ? '<button class="btn" type="button" id="aSend">Jetzt senden</button>' : ''}`);
  const fertig = () => {
    if (!/\[[^\]]*\]/.test(el('aText').value)) return true;
    toast('Bitte zuerst die Stellen in eckigen Klammern ergänzen oder löschen'); el('aText').focus(); return false;
  };
  el('mCancel').addEventListener('click', closeModal);
  el('aCopy').addEventListener('click', async () => {
    if (!fertig()) return;
    try { await navigator.clipboard.writeText(el('aText').value); toast('Text kopiert'); }
    catch (err) { el('aText').select(); toast('Bitte mit Strg+C kopieren'); }
  });
  if (direkt) el('aSend').addEventListener('click', async () => {
    if (!fertig()) return;
    if (!el('aSub').value.trim() || !el('aText').value.trim()) { toast('Bitte Betreff und Nachricht ausfüllen'); return; }
    if (!confirm('Mail jetzt an ' + s.email + ' senden?')) return;
    const knopf = el('aSend');
    knopf.disabled = true; knopf.textContent = 'Wird gesendet...';
    const res = await DB.sendeAntwort(s.id, el('aSub').value, el('aText').value);
    // Das Fenster kann inzwischen geschlossen sein
    if (document.body.contains(knopf)) {
      if (res.ok) closeModal(); else { knopf.disabled = !!res.unklar; knopf.textContent = res.unklar ? 'Versand unklar' : 'Jetzt senden'; }
    }
    toast(res.ok ? 'Mail an ' + s.name + ' verschickt' : res.unklar ? res.error : 'Nicht gesendet: ' + res.error);
  });
  el('aOpen').addEventListener('click', () => {
    if (!/^[^\s@<>"?&]+@[^\s@<>"?&]+$/.test(String(s.email || ''))) { toast('Die E-Mail-Adresse ist ungültig'); return; }
    if (!fertig()) return;
    const ziel = `mailto:${encodeURIComponent(s.email).replace('%40', '@')}?subject=${encodeURIComponent(el('aSub').value)}&body=${encodeURIComponent(el('aText').value.replace(/\r?\n/g, '\r\n'))}`;
    // Windows öffnet sehr lange Mail-Links nicht
    if (ziel.length > 1900) { toast('Der Text ist für das Mailprogramm zu lang. Bitte „Text kopieren“ nutzen und in eine neue Mail einfügen.'); return; }
    location.href = ziel;
  });
}

export function wireArchiv() {
  const cd = el('clearDone');
  if (cd) cd.addEventListener('click', async () => {
    const bearbeitet = app.anfragen.filter((s) => s.status !== 'neu');
    // Angenommene Anträge ohne Mitglied behalten, sonst gingen Adresse und Bankdaten verloren
    const behalten = bearbeitet.filter((s) => istAntrag(s) && s.status === 'angenommen' && !s.member_id).length;
    const weg = bearbeitet.filter((s) => !(istAntrag(s) && s.status === 'angenommen' && !s.member_id)).map((s) => s.id);
    const hinweis = behalten ? `\n\n${behalten} angenommene Mitgliedsanträge bleiben erhalten, weil sie noch nicht als Mitglied übernommen sind.` : '';
    if (!weg.length) { toast(behalten ? 'Nichts zu löschen. Angenommene Anträge bitte zuerst als Mitglied übernehmen.' : 'Es gibt keine bearbeiteten Anfragen'); return; }
    if (!confirm(`${weg.length} Anfragen aus dem Archiv endgültig löschen? Das lässt sich nicht rückgängig machen.${hinweis}`)) return;
    const res = await anfragenAendern(async () => {
      const r = await DB.removeSubmissions(weg);
      app.anfragen = (await DB.listSubmissions()) || app.anfragen;
      return r;
    });
    render();
    toast(!res.ok ? 'Nicht vollständig gelöscht: ' + res.error
      : res.anzahl < weg.length ? `${res.anzahl} Anfragen gelöscht. ${weg.length - res.anzahl} blieben erhalten, weil sie inzwischen geändert wurden.`
      : `${res.anzahl} bearbeitete Anfragen gelöscht`);
  });
}
