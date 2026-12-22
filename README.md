# Neorinth Explorer

Block-Explorer und Wallet-Oberfläche für Neorinth (`neorinth-1`).

Die fertige Seite lädt nichts von fremden Servern. Sie spricht nur mit `api.neorinth.io`, `rpc.neorinth.io` und, zum Einrichten von MetaMask, `evm.neorinth.io`. Eine Sperre in `index.html` (Content-Security-Policy) verhindert alles andere.

## Installieren

Das fertige Paket liegt in `release/`. Node.js wird dafür nicht gebraucht.

```bash
git clone -b neorinth-modern https://github.com/8w262v24ft-png/neorinth-explorer
cd neorinth-explorer
sudo bash release/install.sh /var/www/neorinth-explorer
```

Das Skript sichert die alte Seite und zeigt, wo das Backup liegt. Zurück geht es mit `sudo bash release/install.sh --undo BACKUP.tar.gz`. Ein Beispiel für nginx steht in `release/nginx.conf.example`.

Der Webserver vor `api` und `rpc` muss CORS für die Adresse des Explorers erlauben.

## Ändern und neu bauen

Node.js 24 und yarn 1.22. Nur beim Bauen werden Pakete von npm geladen.

```bash
yarn install --frozen-lockfile
yarn dev               # Vorschau
./scripts/release.sh   # Paket in release/ neu erstellen
```

| Was | Wo |
| --- | --- |
| Adressen von API und RPC | `chains/mainnet/neorinth.json` und die Sperre in `index.html` |
| Farben | `tailwind.config.js` (`primary`) und `src/style.css` (`--hero-from`, `--hero-to`) |
| Logo | `public/neorinth.svg` (Symbol), `public/neorinth-logo.svg` (mit Schriftzug), `public/neorinth-logo-hell.svg` (für dunkle Hintergründe). Browser-Tab: `public/favicon.ico`, `public/favicon-96.png`, `public/apple-touch-icon.png` |
| Schrift | `src/assets/fonts` |
| Symbole | `public/icons.js`, entsteht beim Bauen aus den verwendeten Namen |
| Wallet-Widget | `public/widget`, wird direkt dort geändert. Quelltext der Vorlage zum Nachschlagen: `widget/source` |
| OFAC-Listen | `public/ofac`, auffrischen mit `scripts/update-ofac.sh` |

## Lizenz

GPL-2.0, siehe `LICENSE`. Beruht auf quelloffener Software anderer Autoren und wurde im Dezember 2026 für Neorinth geändert: neues Design, nur eine Chain, keine fremden Dienste.

Das Wallet-Widget steht unter der GPL-3.0, siehe `public/widget/LICENSE`. Auch es beruht auf quelloffener Software anderer Autoren, die Änderungen stehen in `widget/AENDERUNGEN.md`.

Schrift: Inter (OFL). Symbole: Material Design Icons (Apache 2.0). Keplr und MetaMask sind Marken ihrer Inhaber.
