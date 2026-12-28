/* Regelmäßiger Abgleich mit der Datenbank */
import { DB, S, app } from './zustand.js';
import { el, toast } from './basis.js';
import { speichert } from './speichern.js';
import { schreibt, stempel } from './anfragen.js';
import { COLLECTIONS } from './inhalte.js';
import { nav, render } from './ansicht.js';

/* Abgleich mit der Datenbank: jede Minute und beim Zurückkehren in den Tab.
   Offene Fenster und Formulare werden dabei nie neu gezeichnet. */
let gleichtAb = false;
export async function abgleich() {
  if (gleichtAb || speichert || schreibt || document.hidden) return;
  gleichtAb = true;
  try {
    // Ohne Sitzung liefert die Datenbank leere Listen statt eines Fehlers
    if (!(await DB.angemeldet())) { toast('Du bist nicht mehr angemeldet. Bitte die Seite neu laden und neu anmelden.'); return; }
    // Zwei-Faktor-Anmeldung inzwischen eingeschaltet: Ohne Code liefert die Datenbank ebenfalls leere Listen
    const faktor = await DB.zweiFaktor();
    if (!faktor) return;
    if (faktor.codeFehlt) { toast('Bitte die Seite neu laden und den Code aus der Authenticator-App eingeben.'); return; }
    const stempelVorher = stempel, standVorher = DB.stand;
    const [liste, inhalt] = await Promise.all([DB.listSubmissions(), DB.peekContent()]);
    const fensterOffen = !el('modal') || !el('modal').hidden;
    if (liste && !schreibt && stempel === stempelVorher) {
      const bekannt = new Set(app.anfragen.map((s) => s.id));
      const neue = liste.filter((s) => s.status === 'neu' && !bekannt.has(s.id)).length;
      const anders = JSON.stringify(liste) !== JSON.stringify(app.anfragen);
      app.anfragen = liste;
      app.abgleichZeit = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      nav();
      if (!fensterOffen && anders && (app.view === 'anfragen' || app.view === 'dashboard')) {
        const suchtGerade = document.activeElement && document.activeElement.id === 'subSuche';
        render();
        if (suchtGerade) { const f = el('subSuche'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
      }
      if (el('abgleichZeit')) el('abgleichZeit').textContent = ', zuletzt um ' + app.abgleichZeit + ' Uhr';
      if (neue) toast(neue === 1 ? 'Eine neue Anfrage ist eingegangen' : neue + ' neue Anfragen sind eingegangen');
    }
    // Inhalte nur übernehmen, wenn gerade nichts bearbeitet wird, sonst greift der Schutz beim Speichern
    if (inhalt && inhalt.content && DB.stand === standVorher && inhalt.stand !== DB.stand && !fensterOffen && !speichert && app.view !== 'settings') {
      DB.stand = inhalt.stand;
      S.save(inhalt.content); app.inhalte = S.load();
      if (COLLECTIONS[app.view] || app.view === 'pages' || app.view === 'kalender' || app.view === 'dashboard') render();
    }
  } finally { gleichtAb = false; }
}
