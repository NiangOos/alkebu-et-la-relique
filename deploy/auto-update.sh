#!/usr/bin/env bash
# Run every minute by cron on the Brev instance (see deploy/install-auto-update.sh).
# When GitHub's main has a new commit, the instance takes it and rebuilds the game.
# The checkout on the instance is only a copy of main: local edits there are thrown away.
set -euo pipefail

cd "$(dirname "$0")/.."
LOG=~/alkebu-deploy.log

# One update at a time, even if a build takes longer than a minute
exec 9>/tmp/alkebu-auto-update.lock
flock -n 9 || exit 0

git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && exit 0

{
	echo "== $(date '+%F %T') $(git rev-parse --short HEAD) -> $(git rev-parse --short origin/main)"
	git reset -q --hard origin/main
	git log --oneline -1
	VERSION=$(git rev-parse --short HEAD) docker compose -f deploy/docker-compose.yml up -d --build web 2>&1 | tail -3
	echo "ok"
} >>"$LOG" 2>&1
