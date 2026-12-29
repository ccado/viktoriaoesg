/* Wer darf was? Nur für die Anzeige, die Datenbank prüft selbst noch einmal */
import { DB, app } from './zustand.js';

export const canEdit = () => !!(app.myProfile && (app.myProfile.role === 'admin' || app.myProfile.role === 'redaktion'));
export const myScope = () => ({
  depts: (app.myProfile && app.myProfile.scope_depts) || [],
  teams: (app.myProfile && app.myProfile.scope_teams) || []
});
/* "Alle Bereiche" muss ausgewählt sein. Ohne die Spalte in der Datenbank gilt noch: nichts ausgewählt = alles */
export const alleBereiche = (p) => (p.alle_bereiche === undefined ? !(p.scope_depts || []).length && !(p.scope_teams || []).length : !!p.alle_bereiche);
export const unscoped = () => alleBereiche(app.myProfile || { alle_bereiche: false });
/* Darf dieser Bereich überhaupt bearbeitet werden? */
export const sectionEditable = (key) => {
  if (!canEdit()) return false;
  if (isAdminRole() || unscoped()) return true;
  if (!myScope().depts.length && !myScope().teams.length) return false;
  return ['news', 'events', 'teams', 'depts', 'gallery'].indexOf(key) >= 0;
};
/* Darf dieser einzelne Eintrag bearbeitet werden? */
export const itemEditable = (key, x) => {
  if (!canEdit()) return false;
  if (isAdminRole() || unscoped()) return true;
  const s = myScope();
  if (key === 'teams') return s.teams.indexOf(x.slug || x.id) >= 0;
  if (key === 'depts') return s.depts.indexOf(x.slug) >= 0;
  if (key === 'news' || key === 'events') {
    const dep = app.inhalte.depts.find((d) => d.name === x.category);
    return !!dep && s.depts.indexOf(dep.slug) >= 0;
  }
  if (key === 'gallery') return s.depts.length + s.teams.length > 0;
  return false;
};
export const scopeText = (p = app.myProfile || {}) => {
  const s = { depts: p.scope_depts || [], teams: p.scope_teams || [] };
  if (p.role === 'admin' || alleBereiche(p)) return 'alle Bereiche';
  const dn = s.depts.map((x) => { const d = app.inhalte.depts.find((y) => y.slug === x); return d ? d.name : x; });
  const tn = s.teams.map((x) => { const t = app.inhalte.teams.find((y) => (y.slug || y.id) === x); return t ? t.name : x; });
  return [dn.join(', '), tn.join(', ')].filter(Boolean).join(' · ') || 'noch kein Bereich';
};
export const isAdminRole = () => !!(app.myProfile && app.myProfile.role === 'admin');

export const ROLE_LABEL = { admin: 'Admin', redaktion: 'Redaktion', lesen: 'Nur lesen' };
export const ROLE_INFO = 'Admin: alles inklusive Zugänge. Redaktion: Inhalte und Anfragen pflegen. Nur lesen: ansehen, nichts ändern. Redaktion und Nur lesen gelten für die ausgewählten Bereiche. Bankdaten sehen nur Admins.';

/* Bankdaten sehen nur Admins, die Datenbank gibt sie anderen nicht heraus */
export const BANKFELDER = ['Kontoinhaber', 'IBAN', 'BIC', 'Kreditinstitut', 'SEPA-Mandat'];
export const hasScope = () => DB.features.scope;
export const hasRequests = () => DB.features.requests;
