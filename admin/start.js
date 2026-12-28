/* Einstieg: Anmeldung prüfen, Daten laden, Oberfläche starten */
import { DB, S, app } from './zustand.js';
import { toast } from './basis.js';
import { fehlerScreen, loginBackend, passwortScreen, pendingScreen, setupScreen } from './anmeldung.js';
import { codeScreen } from './zwei-faktor.js';
import { abgleich } from './abgleich.js';
import { render, shell } from './ansicht.js';

window.addEventListener('hashchange', () => { const v = location.hash.replace('#', ''); if (v && v !== app.view) { app.view = v; render(); } });
async function boot() {
  if (!DB || !DB.configured) { fehlerScreen('Die Verbindung zur Datenbank konnte nicht aufgebaut werden. Bitte Internetverbindung und Werbeblocker prüfen.'); return; }
  const user = await DB.user();
  if (!user) { loginBackend(DB.recovery || DB.linkFehler ? 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte neu anfordern.' : ''); return; }
  app.zweiFaktor = await DB.zweiFaktor();
  if (!app.zweiFaktor) { fehlerScreen('Deine Anmeldung konnte nicht geprüft werden. Bitte gleich noch einmal versuchen.', true); return; }
  if (app.zweiFaktor.codeFehlt) { await codeScreen(app.zweiFaktor.geraete); app.zweiFaktor.codeFehlt = false; }
  if (DB.recovery) { passwortScreen(); return; }
  app.myProfile = await DB.profile();
  if (app.myProfile && app.myProfile.setupFehlt) { setupScreen(app.myProfile); return; }
  if (app.myProfile && app.myProfile.fehler) { fehlerScreen('Dein Zugang konnte nicht geprüft werden. Bitte gleich noch einmal versuchen.', true); return; }
  if (!app.myProfile || !app.myProfile.approved) { pendingScreen(app.myProfile || { email: user.email }); return; }
  await DB.detect();
  const intern = (tabelle, sortierung) => (DB.features.intern ? DB.rows(tabelle, sortierung) : null);
  const [geladen, liste, p, i, r, mitglieder, dokumente, aufgaben] = await Promise.all([
    DB.loadContent(), DB.listSubmissions(), DB.listProfiles(), DB.listInvites(), DB.listRequests(),
    intern('members', 'last_name'), intern('internal_docs', 'created_at'), intern('tasks', 'due_date')
  ]);
  if (!geladen.ok) { fehlerScreen('Die Inhalte konnten nicht geladen werden. Bitte gleich noch einmal versuchen.', true); return; }
  if (geladen.content) S.save(geladen.content); else S.reset();
  app.inhalte = S.load();
  app.anfragen = liste || []; app.profiles = p || []; app.invites = i || []; app.requests = r || [];
  app.internRows = { members: mitglieder || [], internal_docs: dokumente || [], tasks: aufgaben || [] };
  shell(); render();
  setInterval(abgleich, 60000);
  document.addEventListener('visibilitychange', abgleich);
  if (!liste) toast('Die Anfragen konnten nicht geladen werden. Bitte neu laden.');
}
boot();
