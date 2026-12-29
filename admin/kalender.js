/* Terminkalender */
import { app } from './zustand.js';
import { dt, el, esc, heute, table } from './basis.js';
import { render } from './ansicht.js';

let calMonth = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();

export function kalenderEintraege() {
  const list = [];
  (app.inhalte.events || []).forEach((e) => list.push({ date: e.date, time: e.time, title: e.title, art: 'Termin', extra: e.place || '' }));
  (app.inhalte.teams || []).forEach((t) => (t.matches || []).forEach((m) => {
    if (!m.date) return;
    list.push({
      date: m.date, time: m.time, art: 'Spiel', extra: t.name,
      title: (m.opponent || 'Gegner offen') + (m.home === 'auswaerts' ? ' (A)' : ' (H)')
    });
  }));
  (app.internRows.tasks || []).forEach((t) => {
    if (!t.due_date || t.status === 'erledigt') return;
    list.push({ date: t.due_date, time: '', art: 'Aufgabe', title: t.title, extra: t.assignee || '' });
  });
  return list;
}

export function kalender() {
  const eintraege = kalenderEintraege();
  const erster = new Date(calMonth.y, calMonth.m, 1);
  const tage = new Date(calMonth.y, calMonth.m + 1, 0).getDate();
  const start = (erster.getDay() + 6) % 7;
  const monatsName = erster.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const zellen = [];
  for (let i = 0; i < start; i++) zellen.push('<div class="cday cday--leer"></div>');
  for (let d = 1; d <= tage; d++) {
    const iso = calMonth.y + '-' + String(calMonth.m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    const istHeute = iso === heute();
    const drin = eintraege.filter((x) => String(x.date).slice(0, 10) === iso);
    zellen.push(`<div class="cday${istHeute ? ' cday--heute' : ''}">
      <span class="cday__nr">${d}</span>
      ${drin.map((x) => `<span class="cev cev--${x.art === 'Spiel' ? 'spiel' : x.art === 'Aufgabe' ? 'aufgabe' : 'termin'}" title="${esc(x.art + ': ' + x.title + (x.extra ? ' · ' + x.extra : ''))}">
        ${x.time ? esc(x.time) + ' ' : ''}${esc(x.title)}</span>`).join('')}
    </div>`);
  }
  const kommend = eintraege.filter((x) => String(x.date) >= heute())
    .sort((a2, b2) => String(a2.date).localeCompare(String(b2.date))).slice(0, 8);
  return `<div class="head">
      <div><h1>Terminkalender</h1><p>Termine, Spiele und Aufgabenfristen an einem Ort</p></div>
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn ghost sm" id="calPrev">←</button>
        <b style="min-width:170px;text-align:center">${esc(monatsName)}</b>
        <button class="btn ghost sm" id="calNext">→</button>
        <button class="btn ghost sm" id="calToday">Heute</button>
      </div>
    </div>
    <div class="card" style="padding:18px">
      <div class="cgrid cgrid--head">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<div>${t}</div>`).join('')}</div>
      <div class="cgrid">${zellen.join('')}</div>
      <div class="clegend"><span class="cev cev--termin">Termin</span><span class="cev cev--spiel">Spiel</span><span class="cev cev--aufgabe">Aufgabe</span></div>
    </div>
    <h4 class="group-title" style="margin-top:26px">Als Nächstes</h4>
    <div class="card">${kommend.length ? table(['Datum', 'Art', 'Was', 'Wer / Wo'], kommend.map((x) => `<tr>
      <td>${dt(x.date)}${x.time ? ' · ' + esc(x.time) : ''}</td>
      <td><span class="pill">${esc(x.art)}</span></td>
      <td><span class="t-title">${esc(x.title)}</span></td>
      <td>${esc(x.extra || '')}</td></tr>`).join('')) : '<div class="empty">Keine kommenden Einträge.</div>'}</div>`;
}

export function wireKalender() {
  el('calPrev').addEventListener('click', () => { calMonth.m--; if (calMonth.m < 0) { calMonth.m = 11; calMonth.y--; } render(); });
  el('calNext').addEventListener('click', () => { calMonth.m++; if (calMonth.m > 11) { calMonth.m = 0; calMonth.y++; } render(); });
  el('calToday').addEventListener('click', () => { const d = new Date(); calMonth = { y: d.getFullYear(), m: d.getMonth() }; render(); });
}
