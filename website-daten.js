/* Datenzugriff der öffentlichen Website: Inhalte lesen und Anfragen abschicken.
   Bewusst ohne Supabase-Bibliothek, die braucht nur der Admin-Bereich (db.js). */
(function () {
  /* Landet ein Link aus einer Anmelde-Mail auf der Website, in den Admin-Bereich weiterleiten */
  const anhang = new URLSearchParams(location.hash.slice(1));
  if ((anhang.get('type') === 'recovery' && anhang.has('access_token')) || anhang.has('error_code') || anhang.has('error_description')) {
    location.replace('admin.html' + location.hash); return;
  }

  const cfg = window.OSG_SUPABASE || {};
  const configured = !!(cfg.url && cfg.anonKey);
  const kopf = { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey };

  window.OSGDB = {
    configured,
    /* Liefert null, wenn nichts geladen werden konnte. Dann bleiben die mitgelieferten Inhalte stehen. */
    async fetchContent() {
      try {
        const r = await fetch(cfg.url + '/rest/v1/site_content?select=data&id=eq.1', { headers: kopf });
        const inhalt = r.ok && ((await r.json())[0] || {}).data;
        return inhalt && Object.keys(inhalt).length ? inhalt : null;
      } catch (e) { return null; }
    },
    async addSubmission(s) {
      const zeile = { name: s.name, email: s.email, status: 'neu' };
      ['type', 'dept', 'team', 'birth', 'phone', 'message'].forEach((k) => { zeile[k] = s[k] || null; });
      if (s.payload && Object.keys(s.payload).length) zeile.payload = s.payload;
      const r = await fetch(cfg.url + '/rest/v1/submissions', {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, kopf), body: JSON.stringify(zeile)
      });
      return { ok: r.ok };
    }
  };
})();
