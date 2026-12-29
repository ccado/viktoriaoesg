/* Diagramme im Dashboard, gezeichnet aus den geladenen Anfragen. Gelöschte Anfragen zählen nicht mit. */
import { app } from './zustand.js';
import { esc } from './basis.js';

const REIHEN = [['Probetraining', 'a'], ['Mitgliedsantrag', 'b'], ['Sonstige', 'c']];
const reihe = (s) => (s.type === 'Probetraining' || s.type === 'Mitgliedsantrag' ? s.type : 'Sonstige');
const monat = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

/* Die letzten sechs Monate, auch die ohne Anfragen */
function monate() {
  const jetzt = new Date();
  return [5, 4, 3, 2, 1, 0].map((n) => {
    const d = new Date(jetzt.getFullYear(), jetzt.getMonth() - n, 1);
    const liste = app.anfragen.filter((s) => s.createdAt && monat(new Date(s.createdAt)) === monat(d));
    return { kurz: d.toLocaleDateString('de-DE', { month: 'short' }), lang: d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }),
      summe: liste.length, teile: REIHEN.map(([name]) => liste.filter((s) => reihe(s) === name).length) };
  });
}

function verlauf() {
  const m = monate(), max = Math.max(1, ...m.map((x) => x.summe));
  const saeule = (x) => `<li tabindex="0" aria-label="${esc(x.lang)}: ${x.summe} ${x.summe === 1 ? 'Anfrage' : 'Anfragen'}, ${REIHEN.map(([n], i) => x.teile[i] + ' ' + n).join(', ')}">
      <div class="plot"><b>${x.summe || ''}</b><div class="saeule" style="height:calc((100% - 24px) * ${(x.summe / max).toFixed(3)})">${REIHEN.map(([, k], i) => (x.teile[i] ? `<i class="reihe-${k}" style="flex:${x.teile[i]}"></i>` : '')).join('')}</div></div>
      <span>${esc(x.kurz)}</span>
      <div class="tipp" aria-hidden="true"><strong>${esc(x.lang)}</strong>${REIHEN.map(([n, k], i) => `<div><i class="reihe-${k}"></i>${n}<em>${x.teile[i]}</em></div>`).join('')}</div>
    </li>`;
  return `<section class="card diagramm"><h2>Anfragen pro Monat</h2>
    <div class="legende">${REIHEN.map(([n, k]) => `<span><i class="reihe-${k}"></i>${n}</span>`).join('')}</div>
    <ul class="saeulen">${m.map(saeule).join('')}</ul></section>`;
}

function abteilungen() {
  const zahl = Object.create(null); // Namen kommen von außen, auch "constructor" ist nur ein Name
  app.anfragen.forEach((s) => { const n = s.dept || 'Ohne Abteilung'; zahl[n] = (zahl[n] || 0) + 1; });
  const liste = Object.entries(zahl).sort((a, b) => b[1] - a[1]);
  const oben = liste.slice(0, 5), rest = liste.slice(5).reduce((n, x) => n + x[1], 0);
  if (rest) oben.push(['Weitere', rest]);
  const max = Math.max(1, ...oben.map((x) => x[1]));
  return `<section class="card diagramm"><h2>Anfragen nach Abteilung</h2>
    <ul class="balken">${oben.map(([n, z]) => `<li title="${esc(n)}: ${z} von ${app.anfragen.length} Anfragen"><span>${esc(n)}</span><div><i style="width:${Math.max(1, Math.round(z / max * 100))}%"></i><b>${z}</b></div></li>`).join('')}</ul></section>`;
}

function stand() {
  const alle = app.anfragen.length, fertig = app.anfragen.filter((s) => s.status !== 'neu').length;
  const prozent = fertig === 0 || fertig === alle ? fertig / alle * 100 : Math.min(99, Math.max(1, Math.round(fertig / alle * 100))), u = 2 * Math.PI * 42;
  return `<section class="card diagramm stand"><h2>Bearbeitet</h2>
    <div class="ring"><svg viewBox="0 0 100 100" role="img" aria-label="${fertig} von ${alle} Anfragen bearbeitet">
      <circle cx="50" cy="50" r="42"/>${fertig ? `<circle cx="50" cy="50" r="42" class="voll" stroke-dasharray="${(u * fertig / alle).toFixed(1)} ${u.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg>
      <b>${prozent} %</b></div>
    <p>${fertig} von ${alle} Anfragen</p></section>`;
}

export const diagramme = () => (app.anfragen.length ? `<div class="diagramme">${verlauf()}${abteilungen()}${stand()}</div>` : '');
