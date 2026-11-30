#!/usr/bin/env bash
# Run every minute by cron on the Brev instance (see deploy/install-auto-update.sh).
# When the branch the instance is on (main, or another one it was switched to) has a new commit on
# GitHub, the instance takes it and rebuilds the game. ALKEBU_BRANCH picks another branch to follow.
# The checkout on the instance is only a copy of that branch: local edits there are thrown away.
set -euo pipefail

cd "$(dirname "$0")/.."
LOG=~/alkebu-deploy.log

# One update at a time, even if a build takes longer than a minute
exec 9>/tmp/alkebu-auto-update.lock
flock -n 9 || exit 0

BRANCH=${ALKEBU_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}
git fetch -q origin "$BRANCH"
[ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$BRANCH")" ] && exit 0

{
	echo "== $(date '+%F %T') $BRANCH $(git rev-parse --short HEAD) -> $(git rev-parse --short "origin/$BRANCH")"
	git reset -q --hard "origin/$BRANCH"
	git log --oneline -1
	VERSION=$(git rev-parse --short HEAD) docker compose -f deploy/docker-compose.yml up -d --build web 2>&1 | tail -3
	echo "ok"
} >>"$LOG" 2>&1
