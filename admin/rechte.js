/* Wer darf was? Nur für die Anzeige, die Datenbank prüft selbst noch einmal */
import { DB, app } from './zustand.js';

export const canEdit = () => !!(app.myProfile && (app.myProfile.role === 'admin' || app.myProfile.role === 'redaktion'));
export const myScope = () => ({
  depts: (app.myProfile && app.myProfile.scope_depts) || [],
  teams: (app.myProfile && app.myProfile.scope_teams) || []
});
export const unscoped = () => { const s = myScope(); return !s.depts.length && !s.teams.length; };
/* Darf dieser Bereich überhaupt bearbeitet werden? */
export const sectionEditable = (key) => {
  if (!canEdit()) return false;
  if (isAdminRole() || unscoped()) return true;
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
  if (key === 'gallery') return true;
  return false;
};
export const scopeText = () => {
  const s = myScope();
  if (unscoped()) return 'alle Bereiche';
  const dn = s.depts.map((x) => { const d = app.inhalte.depts.find((y) => y.slug === x); return d ? d.name : x; });
  const tn = s.teams.map((x) => { const t = app.inhalte.teams.find((y) => (y.slug || y.id) === x); return t ? t.name : x; });
  return [dn.join(', '), tn.join(', ')].filter(Boolean).join(' · ');
};
export const isAdminRole = () => !!(app.myProfile && app.myProfile.role === 'admin');

export const ROLE_LABEL = { admin: 'Admin', redaktion: 'Redaktion', lesen: 'Nur lesen' };
export const ROLE_INFO = 'Admin: alles inklusive Zugänge. Redaktion: Inhalte und Anfragen pflegen. Nur lesen: alles ansehen, nichts ändern.';

export const hasScope = () => DB.features.scope;
export const hasRequests = () => DB.features.requests;
