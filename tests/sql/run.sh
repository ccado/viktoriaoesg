#!/usr/bin/env bash
# Spielt alle SQL-Dateien in eine leere Wegwerf-Datenbank und prüft die Zugriffsregeln.
# Verbindung über PGHOST, PGUSER, PGPASSWORD. Nie gegen die echte Datenbank ausführen.
set -euo pipefail
case "${PGHOST:-/var/run/postgresql}" in localhost|127.0.0.1|/*) ;; *) echo "Nur lokal erlaubt"; exit 1;; esac
cd "$(dirname "$0")/../.."
db="oesg_test_$$"
createdb "$db"; trap 'dropdb "$db"' EXIT
lauf() { psql -v ON_ERROR_STOP=1 -q -d "$db" "$@"; }
{ cat tests/sql/00-stub.sql
  # pg_net gibt es nur bei Supabase, der Stub ersetzt es
  for f in supabase supabase-email supabase-zugaenge supabase-zustaendigkeit supabase-abteilungen supabase-antrag supabase-regeln supabase-regeln; do grep -v 'create extension if not exists pg_net' "$f.sql"; echo; done
  cat tests/sql/99-pruefung.sql
} | lauf 2>&1 | grep -E 'ok:|FEHLER|ERROR' ; test "${PIPESTATUS[1]}" = 0
for f in supabase supabase-email supabase-zugaenge supabase-abteilungen supabase-antrag; do
  if lauf -f "$f.sql" >/dev/null 2>&1; then echo "FEHLER: $f.sql lässt sich erneut ausführen"; exit 1; fi
  echo "ok: $f.sql verweigert den erneuten Lauf"
done
