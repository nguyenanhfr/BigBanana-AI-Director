#!/usr/bin/env bash

set -euo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-newapiT}"
DEPLOY_APP_DIR="${DEPLOY_APP_DIR:-/home/ubuntu/BigBanana-AI-Director}"
DEPLOY_PUBLIC_URL="${DEPLOY_PUBLIC_URL:-https://nodein.ai/}"
DEPLOY_LOCAL_HEALTH_URL="${DEPLOY_LOCAL_HEALTH_URL:-http://127.0.0.1:3005/}"

DRY_RUN=0
SKIP_EXTERNAL_CHECK=0

usage() {
  cat <<'EOF'
Usage: bash scripts/deploy-newapiT.sh [--dry-run] [--skip-external-check]

Deploys the current Git HEAD commit to newapiT by:
1. Rejecting dirty working trees
2. Creating a git archive for HEAD
3. Uploading it to the remote host
4. Backing up the current remote app directory
5. Replacing the remote working tree while preserving .git and .env
6. Running docker compose up -d --build
7. Verifying remote localhost and public URL health

Environment overrides:
  DEPLOY_HOST              SSH host alias (default: newapiT)
  DEPLOY_APP_DIR           Remote app dir (default: /home/ubuntu/BigBanana-AI-Director)
  DEPLOY_PUBLIC_URL        Public health URL (default: https://nodein.ai/)
  DEPLOY_LOCAL_HEALTH_URL  Remote localhost health URL (default: http://127.0.0.1:3005/)
EOF
}

log() {
  printf '[deploy] %s\n' "$*"
}

error() {
  printf '[deploy] ERROR: %s\n' "$*" >&2
}

print_cmd() {
  local cmd=()
  local arg
  for arg in "$@"; do
    cmd+=("$(printf '%q' "$arg")")
  done
  printf '%s\n' "${cmd[*]}"
}

require_cmd() {
  local cmd
  for cmd in "$@"; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
      error "Missing required command: $cmd"
      exit 1
    fi
  done
}

while (($# > 0)); do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      ;;
    --skip-external-check)
      SKIP_EXTERNAL_CHECK=1
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      error "Unknown argument: $1"
      usage >&2
      exit 1
      ;;
  esac
  shift
done

require_cmd git ssh scp curl tar mktemp

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$REPO_ROOT" ]]; then
  error 'This script must run inside a Git worktree.'
  exit 1
fi

cd "$REPO_ROOT"

if [[ -n "$(git status --porcelain --untracked-files=normal)" ]]; then
  error 'Working tree is dirty. Commit or stash changes before deploying HEAD.'
  exit 1
fi

COMMIT_SHA="$(git rev-parse HEAD)"
SHORT_SHA="$(git rev-parse --short HEAD)"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
REMOTE_ARCHIVE="/tmp/deploy-${SHORT_SHA}-${TIMESTAMP}.tar.gz"

LOCAL_ARCHIVE_BASE="$(mktemp -t "deploy-${SHORT_SHA}")"
LOCAL_ARCHIVE="${LOCAL_ARCHIVE_BASE}.tar.gz"
mv "$LOCAL_ARCHIVE_BASE" "$LOCAL_ARCHIVE"

cleanup_local() {
  rm -f "$LOCAL_ARCHIVE"
}
trap cleanup_local EXIT

if [[ "$DRY_RUN" -eq 1 ]]; then
  log 'DRY RUN: no files will be uploaded and no remote commands will be executed.'
  log "Repo root: $REPO_ROOT"
  log "Commit: $COMMIT_SHA"
  log "Remote host: $DEPLOY_HOST"
  log "Remote app dir: $DEPLOY_APP_DIR"
  log "Remote localhost health URL: $DEPLOY_LOCAL_HEALTH_URL"
  log "Public health URL: $DEPLOY_PUBLIC_URL"
  log "Archive command: $(print_cmd git archive --format=tar.gz --output="$LOCAL_ARCHIVE" HEAD)"
  log "Upload command: $(print_cmd scp "$LOCAL_ARCHIVE" "${DEPLOY_HOST}:${REMOTE_ARCHIVE}")"
  log "Remote deploy command: $(print_cmd ssh "$DEPLOY_HOST" bash -s -- "$DEPLOY_APP_DIR" "$DEPLOY_LOCAL_HEALTH_URL" "$REMOTE_ARCHIVE" "$COMMIT_SHA" "$SHORT_SHA" "$TIMESTAMP")"
  exit 0
fi

log "Packaging HEAD ${SHORT_SHA} into ${LOCAL_ARCHIVE}"
git archive --format=tar.gz --output="$LOCAL_ARCHIVE" HEAD

log "Uploading archive to ${DEPLOY_HOST}:${REMOTE_ARCHIVE}"
scp "$LOCAL_ARCHIVE" "${DEPLOY_HOST}:${REMOTE_ARCHIVE}"

log "Executing remote deploy on ${DEPLOY_HOST}"
ssh "$DEPLOY_HOST" bash -s -- \
  "$DEPLOY_APP_DIR" \
  "$DEPLOY_LOCAL_HEALTH_URL" \
  "$REMOTE_ARCHIVE" \
  "$COMMIT_SHA" \
  "$SHORT_SHA" \
  "$TIMESTAMP" <<'REMOTE'
set -euo pipefail

DEPLOY_APP_DIR="$1"
DEPLOY_LOCAL_HEALTH_URL="$2"
REMOTE_ARCHIVE="$3"
COMMIT_SHA="$4"
SHORT_SHA="$5"
TIMESTAMP="$6"

log() {
  printf '[deploy][remote] %s\n' "$*"
}

error() {
  printf '[deploy][remote] ERROR: %s\n' "$*" >&2
}

for cmd in docker curl tar cp find dirname basename mkdir rm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    error "Missing required command: $cmd"
    exit 1
  fi
done

if ! docker compose version >/dev/null 2>&1; then
  error 'docker compose is unavailable on the remote host.'
  exit 1
fi

APP_PARENT_DIR="$(dirname "$DEPLOY_APP_DIR")"
APP_BASENAME="$(basename "$DEPLOY_APP_DIR")"
BACKUP_DIR="${APP_PARENT_DIR}/${APP_BASENAME}-backups"
BACKUP_ARCHIVE="${BACKUP_DIR}/${TIMESTAMP}-${SHORT_SHA}.tar.gz"
STAGING_DIR="/tmp/deploy-${SHORT_SHA}-${TIMESTAMP}-staging"

cleanup() {
  rm -rf "$STAGING_DIR"
  rm -f "$REMOTE_ARCHIVE"
}
trap cleanup EXIT

mkdir -p "$DEPLOY_APP_DIR" "$BACKUP_DIR" "$STAGING_DIR"

if find "$DEPLOY_APP_DIR" -mindepth 1 -maxdepth 1 -print -quit >/dev/null 2>&1; then
  log "Backing up current deployment to ${BACKUP_ARCHIVE}"
  tar --exclude='.git' -C "$DEPLOY_APP_DIR" -czf "$BACKUP_ARCHIVE" .
else
  log 'Remote app directory is empty; skipping backup archive creation.'
fi

log "Extracting uploaded archive into ${STAGING_DIR}"
tar -xzf "$REMOTE_ARCHIVE" -C "$STAGING_DIR"

log "Refreshing ${DEPLOY_APP_DIR} from staged HEAD contents"
find "$DEPLOY_APP_DIR" \
  -mindepth 1 \
  -maxdepth 1 \
  ! -name '.git' \
  ! -name '.env' \
  ! -name '.env.local' \
  -exec rm -rf {} +
cp -a "$STAGING_DIR"/. "$DEPLOY_APP_DIR"/

cd "$DEPLOY_APP_DIR"

log "Running docker compose up -d --build --remove-orphans for ${COMMIT_SHA}"
docker compose up -d --build --remove-orphans

log 'Listing docker compose services'
docker compose ps

LOCAL_STATUS="$(curl -sS -o /dev/null -w '%{http_code}' "$DEPLOY_LOCAL_HEALTH_URL")"
if [[ "$LOCAL_STATUS" != "200" ]]; then
  error "Remote localhost health check failed with HTTP ${LOCAL_STATUS}: ${DEPLOY_LOCAL_HEALTH_URL}"
  exit 1
fi

log "Remote localhost health check passed (${DEPLOY_LOCAL_HEALTH_URL} -> ${LOCAL_STATUS})"
log "Backup archive: ${BACKUP_ARCHIVE}"
REMOTE

if [[ "$SKIP_EXTERNAL_CHECK" -eq 0 ]]; then
  log "Checking public URL: ${DEPLOY_PUBLIC_URL}"
  EXTERNAL_STATUS="$(curl -k -sS -L -o /dev/null -w '%{http_code}' "$DEPLOY_PUBLIC_URL")"
  if [[ "$EXTERNAL_STATUS" != "200" ]]; then
    error "Public health check failed with HTTP ${EXTERNAL_STATUS}: ${DEPLOY_PUBLIC_URL}"
    exit 1
  fi
  log "Public health check passed (${DEPLOY_PUBLIC_URL} -> ${EXTERNAL_STATUS})"
else
  log 'Skipping public URL health check by request.'
fi

log "Deployment finished for commit ${COMMIT_SHA}"
