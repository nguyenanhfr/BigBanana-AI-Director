#!/usr/bin/env bash

set -euo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-newapiT}"
DEPLOY_APP_DIR="${DEPLOY_APP_DIR:-/home/ubuntu/BigBanana-AI-Director}"
DEPLOY_PUBLIC_URL="${DEPLOY_PUBLIC_URL:-https://nodein.ai/}"
DEPLOY_LOCAL_HEALTH_URL="${DEPLOY_LOCAL_HEALTH_URL:-http://127.0.0.1:3005/}"

DRY_RUN=0
SKIP_EXTERNAL_CHECK=0
ASSUME_YES=0
BACKUP_NAME=""

usage() {
  cat <<'EOF'
Usage: bash scripts/rollback-newapiT.sh [--dry-run] [--yes] [--backup <filename>] [--skip-external-check]

Rolls newapiT back to the latest deployment backup by:
1. Resolving the target backup archive on the remote host
2. Asking for an explicit confirmation unless --yes is passed
3. Restoring the backup into the remote app directory while preserving .git and .env
4. Running docker compose up -d --build --remove-orphans
5. Verifying remote localhost and public URL health

Environment overrides:
  DEPLOY_HOST              SSH host alias (default: newapiT)
  DEPLOY_APP_DIR           Remote app dir (default: /home/ubuntu/BigBanana-AI-Director)
  DEPLOY_PUBLIC_URL        Public health URL (default: https://nodein.ai/)
  DEPLOY_LOCAL_HEALTH_URL  Remote localhost health URL (default: http://127.0.0.1:3005/)
EOF
}

log() {
  printf '[rollback] %s\n' "$*"
}

error() {
  printf '[rollback] ERROR: %s\n' "$*" >&2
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

resolve_backup_name() {
  local app_dir="$1"
  local requested_backup="$2"

  ssh "$DEPLOY_HOST" bash -s -- "$app_dir" "$requested_backup" <<'REMOTE'
set -euo pipefail

DEPLOY_APP_DIR="$1"
REQUESTED_BACKUP="$2"

APP_PARENT_DIR="$(dirname "$DEPLOY_APP_DIR")"
APP_BASENAME="$(basename "$DEPLOY_APP_DIR")"
BACKUP_DIR="${APP_PARENT_DIR}/${APP_BASENAME}-backups"

if [[ ! -d "$BACKUP_DIR" ]]; then
  printf 'BACKUP_DIR_MISSING:%s\n' "$BACKUP_DIR"
  exit 1
fi

if [[ -n "$REQUESTED_BACKUP" ]]; then
  if [[ "$REQUESTED_BACKUP" == */* ]]; then
    TARGET_BACKUP="$REQUESTED_BACKUP"
  else
    TARGET_BACKUP="${BACKUP_DIR}/${REQUESTED_BACKUP}"
  fi
else
  TARGET_BACKUP="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.tar.gz' | sort | tail -n 1)"
fi

if [[ -z "$TARGET_BACKUP" ]]; then
  printf 'BACKUP_NOT_FOUND:%s\n' "$BACKUP_DIR"
  exit 1
fi

if [[ ! -f "$TARGET_BACKUP" ]]; then
  printf 'BACKUP_NOT_FOUND:%s\n' "$TARGET_BACKUP"
  exit 1
fi

printf '%s\n' "$TARGET_BACKUP"
REMOTE
}

while (($# > 0)); do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      ;;
    --yes)
      ASSUME_YES=1
      ;;
    --backup)
      shift
      if (($# == 0)); then
        error '--backup requires a filename or absolute path.'
        usage >&2
        exit 1
      fi
      BACKUP_NAME="$1"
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

require_cmd ssh curl

BACKUP_HINT="${BACKUP_NAME:-latest remote backup}"

if [[ "$DRY_RUN" -eq 1 ]]; then
  log 'DRY RUN: no rollback will be executed.'
  log "Remote host: $DEPLOY_HOST"
  log "Remote app dir: $DEPLOY_APP_DIR"
  log "Target backup: $BACKUP_HINT"
  log "Remote localhost health URL: $DEPLOY_LOCAL_HEALTH_URL"
  log "Public health URL: $DEPLOY_PUBLIC_URL"
  log "Remote rollback command: $(print_cmd ssh "$DEPLOY_HOST" bash -s -- "$DEPLOY_APP_DIR" "$DEPLOY_LOCAL_HEALTH_URL" "<resolved-backup>" "<timestamp>")"
  exit 0
fi

TARGET_BACKUP_PATH=""
TARGET_BACKUP_NAME="$BACKUP_HINT"

if [[ -z "$BACKUP_NAME" ]]; then
  log "Resolving rollback target on ${DEPLOY_HOST}"
  TARGET_BACKUP_PATH="$(resolve_backup_name "$DEPLOY_APP_DIR" "$BACKUP_NAME")"
  TARGET_BACKUP_NAME="$(basename "$TARGET_BACKUP_PATH")"
  log "Resolved backup: ${TARGET_BACKUP_PATH}"
fi

if [[ "$ASSUME_YES" -ne 1 ]]; then
  printf 'Type ROLLBACK to restore %s on %s: ' "$TARGET_BACKUP_NAME" "$DEPLOY_HOST"
  read -r CONFIRMATION
  if [[ "$CONFIRMATION" != 'ROLLBACK' ]]; then
    error 'Rollback cancelled by user.'
    exit 1
  fi
fi

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"

if [[ -n "$BACKUP_NAME" ]]; then
  log "Resolving rollback target on ${DEPLOY_HOST}"
  TARGET_BACKUP_PATH="$(resolve_backup_name "$DEPLOY_APP_DIR" "$BACKUP_NAME")"
  TARGET_BACKUP_NAME="$(basename "$TARGET_BACKUP_PATH")"
  log "Resolved backup: ${TARGET_BACKUP_PATH}"
fi

log "Executing rollback on ${DEPLOY_HOST}"
ssh "$DEPLOY_HOST" bash -s -- \
  "$DEPLOY_APP_DIR" \
  "$DEPLOY_LOCAL_HEALTH_URL" \
  "$TARGET_BACKUP_PATH" \
  "$TIMESTAMP" <<'REMOTE'
set -euo pipefail

DEPLOY_APP_DIR="$1"
DEPLOY_LOCAL_HEALTH_URL="$2"
TARGET_BACKUP_PATH="$3"
TIMESTAMP="$4"

log() {
  printf '[rollback][remote] %s\n' "$*"
}

error() {
  printf '[rollback][remote] ERROR: %s\n' "$*" >&2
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

if [[ ! -f "$TARGET_BACKUP_PATH" ]]; then
  error "Backup archive does not exist: $TARGET_BACKUP_PATH"
  exit 1
fi

APP_PARENT_DIR="$(dirname "$DEPLOY_APP_DIR")"
APP_BASENAME="$(basename "$DEPLOY_APP_DIR")"
ROLLBACK_GUARD_DIR="${APP_PARENT_DIR}/${APP_BASENAME}-rollback-guards"
ROLLBACK_GUARD_ARCHIVE="${ROLLBACK_GUARD_DIR}/${TIMESTAMP}-before-rollback.tar.gz"
STAGING_DIR="/tmp/rollback-${TIMESTAMP}-staging"

cleanup() {
  rm -rf "$STAGING_DIR"
}
trap cleanup EXIT

mkdir -p "$DEPLOY_APP_DIR" "$ROLLBACK_GUARD_DIR" "$STAGING_DIR"

if find "$DEPLOY_APP_DIR" -mindepth 1 -maxdepth 1 -print -quit >/dev/null 2>&1; then
  log "Saving rollback guard backup to ${ROLLBACK_GUARD_ARCHIVE}"
  tar --exclude='.git' -C "$DEPLOY_APP_DIR" -czf "$ROLLBACK_GUARD_ARCHIVE" .
else
  log 'Remote app directory is empty; skipping rollback guard backup.'
fi

log "Extracting rollback archive ${TARGET_BACKUP_PATH}"
tar -xzf "$TARGET_BACKUP_PATH" -C "$STAGING_DIR"

log "Restoring ${DEPLOY_APP_DIR} from rollback archive"
find "$DEPLOY_APP_DIR" \
  -mindepth 1 \
  -maxdepth 1 \
  ! -name '.git' \
  ! -name '.env' \
  ! -name '.env.local' \
  -exec rm -rf {} +
cp -a "$STAGING_DIR"/. "$DEPLOY_APP_DIR"/

cd "$DEPLOY_APP_DIR"

log 'Running docker compose up -d --build --remove-orphans'
docker compose up -d --build --remove-orphans

log 'Listing docker compose services'
docker compose ps

LOCAL_STATUS="$(curl -sS -o /dev/null -w '%{http_code}' "$DEPLOY_LOCAL_HEALTH_URL")"
if [[ "$LOCAL_STATUS" != "200" ]]; then
  error "Remote localhost health check failed with HTTP ${LOCAL_STATUS}: ${DEPLOY_LOCAL_HEALTH_URL}"
  exit 1
fi

log "Remote localhost health check passed (${DEPLOY_LOCAL_HEALTH_URL} -> ${LOCAL_STATUS})"
log "Rollback guard archive: ${ROLLBACK_GUARD_ARCHIVE}"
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

log "Rollback finished using backup ${TARGET_BACKUP_NAME}"
