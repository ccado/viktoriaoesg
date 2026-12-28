/* Inhalte speichern, ohne fremde Änderungen zu überschreiben */
import { DB, S, app } from './zustand.js';
import { el, toast } from './basis.js';
import { canEdit } from './rechte.js';
import { render } from './ansicht.js';

/* Einziger Weg, Inhalte zu ändern: erst speichern, dann anzeigen.
   Schlägt es fehl, bleibt alles beim alten Stand und offene Fenster behalten ihre Eingaben. */
export const geaenderteEinstellungen = () => {
  const out = {};
  if (el('setForm')) new FormData(el('setForm')).forEach((v, k) => { if (typeof v === 'string' && v !== String(app.inhalte.settings[k] == null ? '' : app.inhalte.settings[k])) out[k] = v; });
  return out;
};
export let speichert = false;
export async function aendere(mutation, erfolg, beiKonflikt) {
  if (!canEdit()) { toast('Dein Zugang darf nur lesen'); return false; }
  if (speichert) { toast('Bitte kurz warten, es wird noch gespeichert'); return false; }
  speichert = true;
  try {
    const neu = JSON.parse(JSON.stringify(app.inhalte));
    if (mutation(neu) === false) return false;
    const res = await DB.saveContent(neu);
    if (res.ok) {
      S.save(neu); app.inhalte = S.load(); render(); toast(erfolg);
      return true;
    }
    if (res.konflikt) {
      const g = await DB.loadContent();
      // Die Einstellungen sind kein Fenster: geänderte Felder nach dem Neuzeichnen wieder einsetzen
      const eingaben = geaenderteEinstellungen();
      if (g.ok && g.content) { S.save(g.content); app.inhalte = S.load(); render(); }
      Object.keys(eingaben).forEach((k) => { el('setForm').elements[k].value = eingaben[k]; });
      if (!(beiKonflikt && beiKonflikt())) toast('Nicht gespeichert: Jemand anderes hat gerade etwas geändert. Der neue Stand ist geladen, bitte noch einmal speichern.');
    } else toast('Nicht gespeichert: ' + res.error);
    return false;
  } finally { speichert = false; }
}
