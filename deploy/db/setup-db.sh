#!/bin/sh
# Sur le CT memes-db (lustucru) : crée le rôle + la base memes.
# Usage : MEMES_DB_PASS=xxx APP_IP=IP_LOCALE sh setup-db.sh
set -eu
: "${MEMES_DB_PASS:?}"; : "${APP_IP:?}"
export DEBIAN_FRONTEND=noninteractive
command -v psql >/dev/null || { apt-get update -qq && apt-get install -y -qq postgresql; }
V=$(ls /etc/postgresql | sort -V | tail -1); C=/etc/postgresql/$V/main
sed -i "s/^#\?listen_addresses.*/listen_addresses = '*'/" "$C/postgresql.conf"
grep -q '^hostssl memes memes' "$C/pg_hba.conf" || echo "hostssl memes memes $APP_IP/32 scram-sha-256" >> "$C/pg_hba.conf"
systemctl restart postgresql
pg() { runuser -u postgres -- psql -v ON_ERROR_STOP=1 -qtA "$@"; }
if [ "$(pg -c "SELECT 1 FROM pg_roles WHERE rolname='memes'")" = 1 ]; then
  pg -c "ALTER ROLE memes PASSWORD '$MEMES_DB_PASS'"
else
  pg -c "CREATE ROLE memes LOGIN PASSWORD '$MEMES_DB_PASS'"
fi
[ "$(pg -c "SELECT 1 FROM pg_database WHERE datname='memes'")" = 1 ] || runuser -u postgres -- createdb -O memes memes
echo "PostgreSQL $V prêt (base memes, accès depuis $APP_IP en SSL)"
