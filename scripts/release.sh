#!/usr/bin/env bash
# Baut die Seite und legt das fertige Paket mit passender Prüfsumme in release/ ab.
set -euo pipefail
cd "$(dirname "$0")/.."
yarn build-only
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime='2026-01-01' -C dist -cf - . | gzip -9n > release/site.tar.gz
SHA=$(sha256sum release/site.tar.gz | cut -d' ' -f1)
sed -i "s/^SHA=.*/SHA=$SHA/" release/install.sh
echo "Paket fertig: $SHA"
