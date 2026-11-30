#!/usr/bin/env bash
# Run once on the Brev instance: from then on, every push to the branch it is on goes online within about two minutes.
#   bash deploy/install-auto-update.sh
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/auto-update.sh"
line="* * * * * bash $script"
( crontab -l 2>/dev/null | grep -vF "auto-update.sh" || true; echo "$line" ) | crontab -
echo "Mise à jour automatique installée :"
crontab -l | grep -F "auto-update.sh"
echo "Journal : ~/alkebu-deploy.log"
