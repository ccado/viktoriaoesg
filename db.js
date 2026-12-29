/* Datenzugriff auf Supabase.
   Nur für den Admin-Bereich (Ordner admin), die Website nutzt website-daten.js. */
(function () {
  const cfg = window.OSG_SUPABASE || {};
  const configured = !!(cfg.url && cfg.anonKey && window.supabase);
  /* Backend ist eingetragen, die Bibliothek wurde aber nicht geladen (Ausfall, Werbeblocker) */
  const ausgefallen = /^https:\/\//.test(cfg.url || '') && !!cfg.anonKey && !window.supabase;
  /* Link aus der Mail "Passwort vergessen", vor createClient lesen, weil Supabase den Anhang entfernt */
  const anhang = new URLSearchParams(location.hash.slice(1));
  const recovery = anhang.get('type') === 'recovery' && anhang.has('access_token');
  const linkFehler = anhang.has('error_code') || anhang.has('error_description');
  let client = null;
  if (configured) {
    client = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  }

  const DB = {
    configured,
    ausgefallen,
    recovery,
    linkFehler,
    bucket: cfg.bucket || 'medien',
    features: { scope: false, requests: false, intern: false },
    stand: null, // Zeitstempel des zuletzt geladenen Inhalts, siehe saveContent

    /* Prüft, welche Schema-Erweiterungen in der Datenbank vorhanden sind */
    async detect() {
      const da = async (tabelle, spalten) => !(await client.from(tabelle).select(spalten).limit(1)).error;
      const [scope, requests, intern, antworten, alle, bankdaten] = await Promise.all([da('profiles', 'id,scope_depts'), da('rights_requests', 'id'), da('members', 'id'), da('antworten', 'id'), da('profiles', 'id,alle_bereiche'), da('bankdaten', 'id')]);
      DB.features = { scope, requests, intern, antworten, alle, bankdaten };
      return DB.features;
    },

    /* ----- Inhalte ----- */
    /* Unterscheidet "nicht ladbar" (ok: false) von "noch leer" (ok: true, content: null).
       Eine fehlende Zeile gilt als Fehler, sonst würden Startwerte echte Inhalte überschreiben. */
    async loadContent() {
      if (!configured) return { ok: false, error: 'Keine Verbindung zur Datenbank' };
      try {
        const { data, error } = await client.from('site_content').select('data,updated_at').eq('id', 1).maybeSingle();
        if (error) { console.warn('Inhalte konnten nicht geladen werden:', error.message); return { ok: false, error: error.message }; }
        if (!data) return { ok: false, error: 'Inhalte nicht gefunden' };
        DB.stand = data.updated_at || null;
        return { ok: true, content: data.data && Object.keys(data.data).length ? data.data : null };
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    },
    /* Nur nachsehen, ohne den eigenen Stand zu ändern */
    async peekContent() {
      try {
        const { data, error } = await client.from('site_content').select('data,updated_at').eq('id', 1).maybeSingle();
        return error || !data ? null : { content: data.data && Object.keys(data.data).length ? data.data : null, stand: data.updated_at };
      } catch (e) { return null; }
    },
    async fetchContent() { return (await DB.loadContent()).content || null; },
    /* Speichert nur, wenn seit dem Laden niemand anders gespeichert hat */
    async saveContent(content) {
      if (!DB.stand) return { ok: false, error: 'Bitte die Seite neu laden' };
      try {
        const { data, error } = await client.from('site_content')
          .update({ data: content, updated_at: new Date().toISOString() })
          .eq('id', 1).eq('updated_at', DB.stand).select('updated_at');
        if (error) return { ok: false, error: error.message };
        if (!data || !data.length) return { ok: false, konflikt: true, error: 'Der Stand wurde inzwischen geändert' };
        DB.stand = data[0].updated_at;
        return { ok: true };
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    },

    /* ----- Anfragen ----- */
    async listSubmissions() {
      const { data, error } = await client.from('submissions').select('*').order('created_at', { ascending: false });
      if (error) { console.warn('Anfragen konnten nicht geladen werden:', error.message); return null; }
      return data.map((r) => Object.assign({}, r, { createdAt: r.created_at }));
    },
    async setStatus(id, status, memberId) {
      const patch = memberId ? { status, member_id: memberId } : { status };
      const { data, error } = await client.from('submissions').update(patch).eq('id', id).select('id');
      if (error) return { ok: false, error: error.message };
      return data && data.length ? { ok: true } : { ok: false, error: 'Keine Berechtigung oder Anfrage nicht mehr vorhanden' };
    },
    async removeSubmissions(ids) {
      let anzahl = 0;
      for (let i = 0; i < ids.length; i += 100) {
        // Den Stand in der Datenbank noch einmal prüfen, falls jemand anderes inzwischen etwas geändert hat
        const { data, error } = await client.from('submissions').delete().in('id', ids.slice(i, i + 100)).neq('status', 'neu')
          .or('status.neq.angenommen,member_id.not.is.null,type.is.null,type.neq.Mitgliedsantrag').select('id');
        if (error) return { ok: false, anzahl, error: error.message };
        anzahl += (data || []).length;
      }
      return { ok: true, anzahl };
    },

    /* ----- Antworten ----- */
    async listAntworten(anfrageId) {
      const { data, error } = await client.from('antworten').select('id,created_at,von,betreff,nachricht,status').eq('submission_id', anfrageId).order('created_at', { ascending: false });
      if (error) return [];
      // Offene Rückmeldungen nachholen, die Datenbank hält sie nur einige Stunden vor
      await Promise.all(data.filter((x) => x.status === 'offen').map(async (x) => { const st = await client.rpc('antwort_status', { antwort: x.id }); if (st.data) x.status = st.data; }));
      return data;
    },
    /* Verschickt über die Datenbank und wartet auf die Rückmeldung des Maildienstes.
       "unklar" heißt: Die Mail kann angekommen sein, ein zweiter Versuch wäre womöglich doppelt. */
    async sendeAntwort(anfrageId, betreff, nachricht) {
      const unklar = { ok: false, unklar: true, error: 'Es ist unklar, ob die Mail rausging. Bitte vor einem neuen Versuch im Vereinspostfach nachsehen, ob die Kopie da ist.' };
      try {
        const { data: id, error } = await client.rpc('antwort_senden', { anfrage: anfrageId, betreff, nachricht });
        // Nur Fehler aus der Datenbank selbst haben einen Code, dann wurde sicher nichts verschickt
        if (error) return /^([0-9A-Z]{5}|PGRST\d+)$/.test(error.code || '') ? { ok: false, error: error.message } : unklar;
        for (let i = 0; i < 14; i++) {
          await new Promise((r) => setTimeout(r, 1000));
          const st = await client.rpc('antwort_status', { antwort: id });
          if (st.data === 'verschickt') return { ok: true };
          if (st.data === 'fehler') return { ok: false, error: 'Der Maildienst hat die Mail abgelehnt.' };
          if (st.data === 'unklar') return unklar;
        }
        return unklar;
      } catch (e) { return unklar; }
    },

    /* ----- Zugänge ----- */
    async profile() {
      const { data: u } = await client.auth.getUser();
      if (!u || !u.user) return null;
      const { data, error } = await client.from('profiles').select('*').eq('id', u.user.id).maybeSingle();
      if (error) {
        const fehlt = error.code === '42P01' || /could not find the table/i.test(error.message || '');
        return { id: u.user.id, email: u.user.email, approved: false, role: 'lesen', setupFehlt: fehlt, fehler: error.message };
      }
      return data || { id: u.user.id, email: u.user.email, approved: false, role: 'lesen' };
    },
    async listProfiles() {
      const { data, error } = await client.from('profiles').select('*').order('created_at', { ascending: true });
      if (error) { console.warn('Zugänge konnten nicht geladen werden:', error.message); return null; }
      return data;
    },
    async setProfile(id, patch) {
      const { error } = await client.from('profiles').update(patch).eq('id', id);
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async listInvites() {
      const { data, error } = await client.from('invites').select('*').order('created_at', { ascending: true });
      if (error) { console.warn('Einladungen konnten nicht geladen werden:', error.message); return null; }
      return data;
    },
    async addInvite(inv) {
      const row = {
        email: String(inv.email).trim().toLowerCase(), name: inv.name || null,
        phone: inv.phone || null, funktion: inv.funktion || null, role: inv.role || 'redaktion'
      };
      if (DB.features.scope) {
        row.scope_depts = inv.scope_depts || [];
        row.scope_teams = inv.scope_teams || [];
      }
      if (DB.features.alle) row.alle_bereiche = !!inv.alle_bereiche;
      const { error } = await client.from('invites').upsert(row, { onConflict: 'email' });
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async removeInvite(email) {
      const { error } = await client.from('invites').delete().eq('email', email);
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async removeProfile(id) {
      const { error } = await client.from('profiles').delete().eq('id', id);
      return error ? { ok: false, error: error.message } : { ok: true };
    },

    /* ----- Rechteanfragen ----- */
    async listRequests() {
      if (!DB.features.requests) return null;
      const { data, error } = await client.from('rights_requests').select('*').order('created_at', { ascending: false });
      if (error) { console.warn('Rechteanfragen konnten nicht geladen werden:', error.message); return null; }
      return data;
    },
    async addRequest(req) {
      if (!DB.features.requests) return { ok: false, error: 'Bitte supabase-zustaendigkeit.sql im SQL Editor ausführen' };
      const { data: u } = await client.auth.getUser();
      if (!u || !u.user) return { ok: false, error: 'Nicht angemeldet' };
      const { error } = await client.from('rights_requests').insert([{
        user_id: u.user.id, email: u.user.email, name: req.name || null,
        wish_role: req.wish_role || null, wish_scope: req.wish_scope || null, reason: req.reason || null
      }]);
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async setRequest(id, patch) {
      const { error } = await client.from('rights_requests').update(patch).eq('id', id);
      return error ? { ok: false, error: error.message } : { ok: true };
    },

    /* ----- Login ----- */
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async angemeldet() { const { data } = await client.auth.getSession(); return !!(data && data.session); },
    async signOut() { await client.auth.signOut(); },
    async user() {
      const { data } = await client.auth.getUser();
      return data ? data.user : null;
    },
    async resetPassword(email) {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      return error ? { ok: false, zuOft: error.status === 429, error: error.message } : { ok: true };
    },
    async setPassword(password) {
      const { error } = await client.auth.updateUser({ password });
      return error ? { ok: false, error: error.message } : { ok: true };
    },

    /* ----- Zwei-Faktor-Anmeldung (Authenticator-App) ----- */
    /* Eingerichtete Geräte und ob für diese Anmeldung noch ein Code fehlt. null: nicht prüfbar */
    async zweiFaktor() {
      try {
        const { data, error } = await client.auth.mfa.listFactors();
        const stufe = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error || stufe.error) return null;
        const geraete = data.all.filter((f) => f.factor_type === 'totp' && f.status === 'verified');
        return { geraete, codeFehlt: geraete.length > 0 && stufe.data.currentLevel !== 'aal2' };
      } catch (e) { return null; }
    },
    async faktorNeu(name) {
      const { data: alt } = await client.auth.mfa.listFactors();
      // Abgebrochene Einrichtungen entfernen, sonst sind Name und Platz belegt
      for (const f of (alt ? alt.all : []).filter((x) => x.status === 'unverified')) await client.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: name, issuer: 'OESG Viktoria 08' });
      return error ? { ok: false, error: error.message } : { ok: true, id: data.id, qr: data.totp.qr_code, schluessel: data.totp.secret };
    },
    async faktorPruefen(id, code) {
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId: id, code });
      return error ? { ok: false, falsch: error.code === 'mfa_verification_failed', error: error.message } : { ok: true };
    },
    async faktorWeg(id) {
      const { error } = await client.auth.mfa.unenroll({ factorId: id });
      if (error) return { ok: false, error: error.message };
      await client.auth.refreshSession(); // Supabase stuft die Sitzung dabei zurück, wenn es das benutzte Gerät war
      return { ok: true };
    },

    /* ----- Bankdaten, nur für Admins lesbar ----- */
    /* spalte: submission_id oder member_id. null: nicht ladbar, {}: keine hinterlegt */
    async bankdaten(spalte, id) {
      const { data, error } = await client.from('bankdaten').select('daten').eq(spalte, id).maybeSingle();
      return error ? null : (data ? data.daten : {});
    },
    async alleBankdaten() {
      const { data, error } = await client.from('bankdaten').select('submission_id,member_id,daten');
      return error ? null : data;
    },
    async setBankdaten(memberId, daten) {
      const { error } = await client.from('bankdaten').upsert({ member_id: memberId, daten }, { onConflict: 'member_id' });
      return error ? { ok: false, error: error.message } : { ok: true };
    },

    /* ----- Interne Tabellen (Mitglieder, Dokumente, Aufgaben) ----- */
    async rows(table, orderBy) {
      const { data, error } = await client.from(table).select('*').order(orderBy || 'created_at', { ascending: true });
      if (error) { console.warn(table + ' konnte nicht geladen werden:', error.message); return null; }
      return data;
    },
    async addRow(table, row) {
      const { data, error } = await client.from(table).insert([row]).select('id');
      return error ? { ok: false, error: error.message } : { ok: true, id: data && data[0] && data[0].id };
    },
    async updateRow(table, id, patch) {
      const { error } = await client.from(table).update(patch).eq('id', id);
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async removeRow(table, id) {
      const { error } = await client.from(table).delete().eq('id', id);
      return error ? { ok: false, error: error.message } : { ok: true };
    },

    /* ----- Dateien ----- */
    async upload(file, folder, bucket) {
      if (['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'].indexOf(file.type) < 0) return { ok: false, error: 'Nur JPG, PNG, WebP, GIF oder PDF' };
      if (file.size > 10 * 1024 * 1024) return { ok: false, error: 'Datei ist größer als 10 MB' };
      const eimer = bucket || DB.bucket;
      const safe = String(file.name).toLowerCase().replace(/[^a-z0-9.\-_]/g, '-');
      const path = (folder || 'allgemein') + '/' + crypto.randomUUID() + '-' + safe;
      const { error } = await client.storage.from(eimer).upload(path, file, { cacheControl: '3600', upsert: false });
      if (error) return { ok: false, error: error.message };
      if (eimer === 'intern') {
        // Privater Bucket: nur den Pfad merken, Links werden bei Bedarf signiert
        return { ok: true, url: 'intern:' + path, path: path, privat: true };
      }
      const { data } = client.storage.from(eimer).getPublicUrl(path);
      return { ok: true, url: data.publicUrl, path: path };
    },

    /* Zeitlich begrenzter Link auf eine interne Datei */
    async signedUrl(path, sekunden) {
      const p = String(path).replace(/^intern:/, '');
      const { data, error } = await client.storage.from('intern').createSignedUrl(p, sekunden || 300);
      return error ? { ok: false, error: error.message } : { ok: true, url: data.signedUrl };
    }
  };

  window.OSGDB = DB;
})();
