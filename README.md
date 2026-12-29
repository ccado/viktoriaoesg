# ÖSG Viktoria 08 e.V., Website + Admin-Bereich

Statische Website ohne Build mit eigenem Admin-Bereich. Inhalte, Anfragen und Zugänge liegen in
Supabase, der Browser spricht direkt mit der Datenbank. Die Rechte regelt die Datenbank (RLS).
`content.js` enthält nur Startwerte, falls die Datenbank nicht erreichbar ist.

## Dateien
| Datei | Zweck |
|---|---|
| `index.html` | Website (Hash-Routing, Shell) |
| `site.js` | Rendert alle öffentlichen Seiten aus dem Inhalts-Store |
| `styles.css` | Design der Website |
| `content.js` | **Inhalte + Store** (Startwerte, Speichern, Anfragen) |
| `admin.html` / `admin.css` | Admin-Bereich, Rahmen und Design |
| `admin/` | Admin-Bereich, eine Datei je Thema. Einstieg ist `start.js`, gemeinsame Daten liegen in `zustand.js` |
| `website-daten.js` | Datenzugriff der Website (Inhalte lesen, Anfragen senden) |
| `db.js` | Datenzugriff des Admin-Bereichs |
| `supabase-config.js` | Verbindungsdaten |
| `vendor/` | Supabase-Bibliothek, selbst ausgeliefert, nur für den Admin-Bereich |
| `fonts/` | Schriften, selbst ausgeliefert |

## Rechte
| Rechtestufe | Darf |
|---|---|
| Admin | Alles, vergibt Zugänge, sieht als Einziger Bankdaten |
| Redaktion | Inhalte, Anfragen und Mitglieder der ausgewählten Bereiche pflegen |
| Nur lesen | Dasselbe ansehen, nichts ändern |

Bereiche werden je Zugang ausgewählt, „Alle Bereiche“ ist ein eigenes Häkchen. Ohne Auswahl sieht ein Zugang
keine Anfragen und Mitglieder. Bankdaten liegen getrennt in der Tabelle `bankdaten`.

## Zwei-Faktor-Anmeldung
Jeder schaltet sie selbst unter „Meine Rechte“ ein, am besten mit zwei Geräten. Wirksam ist sie erst,
wenn `supabase-regeln.sql` eingespielt ist, dann prüft auch die Datenbank den Code.
**Gerät verloren:** Mit einem zweiten Gerät anmelden und das alte entfernen. Gibt es keins, muss jemand mit
Zugang zum Supabase-Projekt den Eintrag der Person löschen. Vorher sicherstellen, dass sie es wirklich ist.

## Seiten
`#/` Start · `#/verein` · `#/abteilungen` · `#/abteilung/:slug` · `#/mannschaften` ·
`#/news` · `#/news/:slug` · `#/termine` · `#/faq` · `#/dokumente` · `#/kontakt` · `#/impressum` · `#/datenschutz`

## Admin-Bereich
`admin.html`, Anmeldung mit E-Mail und Passwort.

Bereiche: Dashboard, **Anfragen** (Formulareingänge annehmen/ablehnen), News, Termine,
Mannschaften, Abteilungen, Galerie, Dokumente, Seiteninhalte (inkl. Impressum/Datenschutz),
FAQ, Partner, Ansprechpartner, Einstellungen (Vereinsdaten, Adressen, Farbvariante, Schrift).

**Sicherung:** "Inhalte exportieren (JSON)" speichert Website-Inhalte, Anfragen, Mitglieder und Aufgaben.
Die Datei enthält persönliche Daten und Bankdaten, bitte geschützt ablegen. Der Import spielt nur
Website-Inhalte zurück. Hochgeladene Dateien sind nicht enthalten.

**Mehrere Personen:** Hat jemand anderes inzwischen gespeichert, lehnt der Admin-Bereich das Speichern ab,
lädt den neuen Stand und lässt die Eingaben stehen.

## Backend (Supabase)

Einrichtung einer neuen Datenbank. **Auf der bestehenden Datenbank nicht erneut ausführen.**
Reihenfolge: `supabase.sql`, `supabase-email.sql`, `supabase-zugaenge.sql`, `supabase-zustaendigkeit.sql`,
`supabase-abteilungen.sql`, `supabase-antrag.sql`, `supabase-regeln.sql`. Alle sieben sind nötig. Danach das erste Konto anlegen und
einmalig von Hand zum Admin machen, der Befehl steht in `supabase-zugaenge.sql` unter Punkt 8.

1. Auf supabase.com ein kostenloses Projekt anlegen.
2. Im Supabase-Dashboard unter "SQL Editor" die Datei `supabase.sql` ausführen.
   Sie legt Tabellen, Rechte (RLS) und den Datei-Speicher `medien` an.
3. Unter "Project Settings, API" die Project URL und den anon-Key kopieren und in
   `supabase-config.js` eintragen. Die Adresse zusätzlich in der Content-Security-Policy von
   `index.html` und `admin.html` anpassen.
4. Unter "Authentication, Users" für jedes Vorstandsmitglied einen Zugang mit E-Mail und
   Passwort anlegen. Selbstregistrierung dort abschalten
   (Authentication, Sign In / Providers: "Allow new users to sign up" aus, "Confirm email" an) und
   unter "URL Configuration" die Adresse des Admin-Bereichs eintragen.
5. Fertig: Der Admin-Bereich meldet sich dann per E-Mail und Passwort an, Inhalte gelten für
   alle Besucher, Kontaktanfragen landen in der Datenbank, Bilder und PDFs lassen sich direkt
   im Admin hochladen.

**E-Mail bei neuer Anfrage:** Datei `supabase-email.sql` einrichten.

1. Kostenloses Konto auf resend.com anlegen, unter "API Keys" einen Key erzeugen (beginnt mit `re_`).
2. In `supabase-email.sql` den Platzhalter `HIER_RESEND_API_KEY_EINSETZEN` durch den Key ersetzen
   und bei `mail_to` die Empfängeradresse eintragen.
3. Skript im Supabase SQL Editor ausführen.
4. Testanfrage über das Kontaktformular schicken, die Mail kommt innerhalb weniger Sekunden.

Solange der Absender `onboarding@resend.dev` genutzt wird, verschickt Resend nur an die
E-Mail-Adresse des Resend-Kontos. Für beliebige Empfänger die Domain `oesg08.de` in Resend
verifizieren (drei DNS-Einträge bei IONOS) und danach
`update private_settings set value = 'ÖSG Viktoria 08 <info@oesg08.de>' where key = 'mail_from';`
ausführen.

Der API-Key liegt in der Tabelle `private_settings`, die per RLS ohne Policy komplett
gesperrt ist und über die öffentliche API nicht gelesen werden kann.

Dateien dafür: `supabase.sql` (Schema), `supabase-config.js` (Zugangsdaten), `website-daten.js` und `db.js` (Datenzugriff).

## Zugänge und Rechte

Datei `supabase-zugaenge.sql` im SQL Editor ausführen (nach `supabase.sql`).

Rechtestufen, in der Datenbank durchgesetzt:
| Stufe | Darf |
|---|---|
| admin | alles, inklusive Zugänge freischalten und Rechte vergeben |
| redaktion | Inhalte pflegen, Anfragen bearbeiten, Dateien hochladen |
| lesen | alles ansehen, nichts ändern |

Neuen Zugang anlegen:
1. Admin, Zugänge, "+ Zugang anlegen" mit Name, E-Mail, Funktion und Rechten.
2. Supabase, Authentication, Users, "Add user": Konto mit genau dieser E-Mail anlegen.
3. Admin, Zugänge: auf "Freischalten" klicken. Ohne diesen Schritt hat das Konto keine Rechte.

Eine offene Registrierung gibt es nicht. Besucher und Mitglieder brauchen kein Konto.

## Interner Abteilungsbereich

Datei `supabase-abteilungen.sql` im SQL Editor ausführen (nach `supabase-zustaendigkeit.sql`).

Drei neue Bereiche im Admin, jeweils mit **Abteilungs- und Mannschaftsauswahl** oben rechts.
Einträge können abteilungsweit gelten oder einer Mannschaft zugeordnet sein:
- **Mitglieder**: Vor- und Nachname, Mannschaft, Geburtsdatum, Kontakt, Adresse, Mitglied seit,
  Status (aktiv, passiv, ausgetreten), Beitragshinweis, Notizen
- **Interne Ablage**: Protokolle, Verträge, Anträge, Abrechnungen, Trainingsplanung, Sonstiges
- **Aufgaben**: Titel, Zuständig, Fällig bis, Status, Beschreibung

Dateien der internen Ablage liegen in einem **privaten** Speicher (`intern`) und werden nur
über zeitlich begrenzte Links geöffnet, nicht über eine öffentliche Adresse.
Die Abteilungszuordnung nutzt den Slug der Abteilung, Umbenennen des Namens ist daher gefahrlos.

Diese Daten erscheinen **nicht** auf der Website. Der Zugriffsschutz läuft hier über die
Datenbank: Wer als Zuständigkeit nur "Fußball" hat, sieht ausschließlich Fußball-Datensätze. Wer nur
"F-Junioren" hat, sieht ausschließlich Datensätze dieser Mannschaft und keine
abteilungsweiten. Das gilt unabhängig von der Oberfläche, die Datenbank prüft mit.
Admins und Zugänge mit „Alle Bereiche“ sehen alles.

Auch Formularanfragen sind so gefiltert: Ein Abteilungszugang sieht nur Anfragen seiner
Abteilung, Admins sehen alle.

## Online-Mitgliedsantrag

Datei `supabase-antrag.sql` im SQL Editor ausführen (ergänzt die Spalten `payload` und
`member_id` und erweitert die E-Mail-Benachrichtigung).

Seite `#/mitglied-werden`: vollständiger Aufnahmeantrag mit Sportart, Personendaten,
gesetzlicher Vertretung bei Minderjährigen (erscheint automatisch je Geburtsdatum),
SEPA-Lastschriftmandat, Anerkennung der Satzung, Datenschutz und freiwilliger
Fotoeinwilligung.

Im Admin steht der Antrag unter Anfragen mit Stern markiert. Die Detailansicht zeigt alle
Antragsfelder, ein Knopf **Als Mitglied übernehmen** legt daraus direkt einen Datensatz in der
Mitgliederverwaltung an (Abteilung, Mannschaft, Adresse, SEPA-Angaben im Beitragshinweis,
Fotoeinwilligung und Angaben zur gesetzlichen Vertretung in den Notizen).

E-Mail: Bei jeder Anfrage geht eine Benachrichtigung an die eingetragene Adresse. Bei Probetraining und Fragen
enthält sie alle Angaben, bei Mitgliedsanträgen nur die Kontaktdaten. Bankdaten, Adresse, Geburtsdatum,
Elternangaben und Anmerkungen stehen nur im Admin-Bereich.

## Wichtige Hinweise
- **Kontaktdaten der Ansprechpartner sind bewusst leer** (Platzhalter). Namen und Funktionen
  sind eingetragen, E-Mail/Telefon im Admin ergänzen.
- Adresse: **Hallesche Straße 76, 44143 Dortmund** (Verein + Sportanlage: Kunstrasen, Flutlicht,
  ca. 3.000 Plätze). Halle für Boxen/Tischtennis/Gymnastik: Uhlandschule, Heilbronner Str. 4.
- Impressum/Datenschutz sind Vorlagen, Registernummer ergänzen und rechtlich prüfen lassen.
- **Probetraining:** Formulierung offen gehalten („Termin auf Anfrage“), kostenlos ist es nur
  für die Boxabteilung belegt. Falls es für alle Abteilungen gilt, im Admin anpassen.
- **Fotos:** kuratierte lizenzfreie Bilder (Unsplash-Lizenz), passend zur jeweiligen Sportart:
  Ballkontakt beim Fußball, Sandsack beim Boxen, Tischtennis-Match, Gymnastik/Dehnen.
  Eigene Fotos: im Admin pro Eintrag Bild-URL setzen, dann wird das Stockbild ersetzt.
- **Hero:** in den Einstellungen umschaltbar zwischen Foto und reiner Farbfläche.
- Ohne Verbindung zur Datenbank meldet das Formular einen Fehler und speichert nichts im Browser.

## Tests
`npm ci`, `npx playwright install chromium`, dann `npm test`. Die Tests nutzen einen nachgebauten Server
und erfundene Daten, sie erreichen nie die echte Datenbank. `npm run test:sql` prüft die Zugriffsregeln
in einer lokalen Wegwerf-Datenbank. Beides läuft bei GitHub bei jedem Pull Request und jeden Montag.

Neue Version der Supabase-Bibliothek: Version in `package.json` ändern, `npm install`, die Datei
`node_modules/@supabase/supabase-js/dist/umd/supabase.js` nach `vendor/` kopieren und den Namen in
`index.html` und `admin.html` anpassen.

## Deployment
GitHub Pages veröffentlicht jeden Stand von `main` automatisch. Ein Build ist nicht nötig.
