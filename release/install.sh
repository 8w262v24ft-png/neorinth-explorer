#!/usr/bin/env bash
# Installiert den Neorinth Explorer (Seite und Wallet-Widget) in den Webordner. Alles kommt aus diesem Repository.
# Aufruf:      sudo bash install.sh [Webordner]
# Rückgängig:  sudo bash install.sh --undo BACKUP.tar.gz [Webordner]
set -euo pipefail
BASE=${BASE:-https://raw.githubusercontent.com/8w262v24ft-png/neorinth-explorer/neorinth-modern/release}
SHA=311413798d58e5548437dba51f98945edbbd08832f264f4b3e869ab04e48b9fa
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
UNDO=
if [ "${1:-}" = --undo ]; then UNDO=$(realpath "${2:?Backup-Datei fehlt}"); shift 2; fi
ROOT=${1:-/var/www/neorinth-explorer}; ROOT=${ROOT%/}
case "$ROOT" in /*/*) ;; *) echo "Bitte einen vollständigen Webordner angeben, nicht: $ROOT"; exit 1;; esac
if [ -e "$ROOT" ] && [ -n "$(ls -A "$ROOT")" ] && [ ! -f "$ROOT/widget/widget.js" ]; then
  echo "$ROOT enthält etwas anderes als den Explorer. Nichts geändert."; exit 1
fi
# --touch: neue Dateizeiten, sonst halten Browser die alte Seite für aktuell und laden gelöschte Dateien
NEW=$ROOT.neu.$$; OLD=$ROOT.alt.$$; TMP=$(mktemp -d); trap 'rm -rf "$TMP" "$NEW"' EXIT
mkdir -p "$NEW"
if [ -n "$UNDO" ]; then
  tar -xzf "$UNDO" -C "$NEW" --no-same-owner --touch
else
  if [ -f "$HERE/site.tar.gz" ]; then cp "$HERE/site.tar.gz" "$TMP/"; else curl -fsSL "$BASE/site.tar.gz" -o "$TMP/site.tar.gz"; fi
  echo "$SHA  $TMP/site.tar.gz" | sha256sum -c --quiet
  tar -xzf "$TMP/site.tar.gz" -C "$NEW" --no-same-owner --touch
fi
[ -f "$NEW/index.html" ] && [ -f "$NEW/widget/widget.js" ] || { echo "Paket unvollständig. Nichts geändert."; exit 1; }
chmod -R u=rwX,go=rX "$NEW"
if [ -e "$ROOT" ]; then
  chown -R "$(stat -c %u:%g "$ROOT")" "$NEW"
  BACKUP=${BACKUP_DIR:-$HOME}/explorer-backup-$(date +%Y%m%d-%H%M%S).tar.gz
  tar -czf "$BACKUP" -C "$ROOT" .
  mv "$ROOT" "$OLD"
fi
mv "$NEW" "$ROOT"; rm -rf "$OLD"
echo "Fertig: Neorinth Explorer installiert in $ROOT"
[ -z "${BACKUP:-}" ] || echo "Backup: $BACKUP"
