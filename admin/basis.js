/* Kleine Helfer: Formatierung, Meldungen, Fenster */

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dt = (d) => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleDateString('de-DE'); };
export const dtt = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
export const slugify = (s) => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const STATUS = ['neu', 'angenommen', 'abgelehnt', 'erledigt'];
export const statusPille = (s) => `<span class="pill ${STATUS.indexOf(s) >= 0 ? s : 'wartet'}">${esc(String(s || '').slice(0, 20))}</span>`;
export const el = (id) => document.getElementById(id);

export function toast(msg) { const t = el('toast'); t.textContent = msg; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, Math.max(2200, msg.length * 70)); }

/* Am Handy werden Tabellenzeilen zu Karten, dafür braucht jede Zelle ihre Überschrift */
export const beschrifte = (c) => c.querySelectorAll('table').forEach((t) => {
  const titel = [...t.querySelectorAll('thead th')].map((h) => h.textContent);
  t.querySelectorAll('tbody tr').forEach((z) => [...z.children].forEach((d, i) => { if (titel[i]) d.dataset.titel = titel[i]; }));
});
export const table = (heads, rows) => `<table><thead><tr>${heads.map((h) => `<th${h === '' ? ' style="text-align:right"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;

export function closeModal() { el('modal').hidden = true; el('modal').innerHTML = ''; }
export function openModal(title, bodyHtml, footHtml) {
  el('modal').innerHTML = `<div class="sheet"><div class="sheet__head"><h2>${esc(title)}</h2><button type="button" id="mClose" aria-label="Schließen">×</button></div>
    <div class="sheet__body">${bodyHtml}</div><div class="sheet__foot">${footHtml}</div></div>`;
  el('modal').hidden = false;
  el('mClose').addEventListener('click', closeModal);
}
