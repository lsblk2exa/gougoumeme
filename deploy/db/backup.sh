#!/bin/sh
# Sur memes-db : dump quotidien (cron) gardé 14 jours dans /var/backups/memes
set -eu
umask 077
D=/var/backups/memes; mkdir -p "$D"; chmod 700 "$D"
runuser -u postgres -- pg_dump -Fc memes > "$D/memes-$(date +%F).dump"
find "$D" -name 'memes-*.dump' -mtime +14 -delete
