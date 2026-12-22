#!/usr/bin/env bash
# Refreshes the local copy of the OFAC lists that the account page checks (optional, needs internet).
set -euo pipefail
cd "$(dirname "$0")/../public/ofac"
for a in ETH USDT USDC ARB BSC ETC; do
  curl -fsSL -o "sanctioned_addresses_$a.txt" "https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_$a.txt"
done
