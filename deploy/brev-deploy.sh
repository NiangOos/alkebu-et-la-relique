#!/usr/bin/env bash
# Run on the Brev instance (brev shell <instance>) to install or update the game.
#   bash deploy/brev-deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."
git pull --ff-only || true

VERSION=$(git rev-parse --short HEAD) docker compose -f deploy/docker-compose.yml up -d --build

echo "Waiting for the public address..."
for _ in $(seq 1 30); do
	url=$(docker compose -f deploy/docker-compose.yml logs tunnel 2>/dev/null | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1 || true)
	if [ -n "$url" ]; then
		echo
		echo "Alkebu est en ligne : https://alkebulan-app-p4me2i5n7.gobrev.dev"
		echo "Lien de secours : $url"
		echo "(local à l'instance : http://localhost:8080)"
		exit 0
	fi
	sleep 2
done
echo "Pas encore d'adresse publique. Voir : docker compose -f deploy/docker-compose.yml logs tunnel"
