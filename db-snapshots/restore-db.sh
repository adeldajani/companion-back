#!/usr/bin/env bash
# Run on the Mac (or any unix). Restores db-snapshots/fjraidb.dump into a local PostgreSQL.
# Prereqs:
#   brew install postgresql@16
#   brew services start postgresql@16
# Usage: ./restore-db.sh

set -euo pipefail

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-fjraidb}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-fjrpatients}"

DUMP_FILE="$(cd "$(dirname "$0")" && pwd)/fjraidb.dump"

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "Dump file not found at $DUMP_FILE" >&2
  exit 1
fi

export PGPASSWORD="$DB_PASSWORD"

# Make sure the postgres role exists (Homebrew creates a role named after your mac user, not "postgres").
if ! psql -h "$DB_HOST" -p "$DB_PORT" -U "$(whoami)" -d postgres -tAc \
        "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1; then
  echo "Creating role ${DB_USER}..."
  psql -h "$DB_HOST" -p "$DB_PORT" -U "$(whoami)" -d postgres \
       -c "CREATE ROLE ${DB_USER} WITH LOGIN SUPERUSER PASSWORD '${DB_PASSWORD}';"
fi

# Drop + recreate the target DB so the restore is clean.
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres \
     -c "DROP DATABASE IF EXISTS ${DB_NAME};"
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres \
     -c "CREATE DATABASE ${DB_NAME};"

pg_restore \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  --no-owner --no-acl \
  "$DUMP_FILE"

echo "Restored ${DB_NAME} from ${DUMP_FILE}"
