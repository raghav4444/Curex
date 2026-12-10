#!/usr/bin/env bash
set -euo pipefail

# Bootstrap local PostgreSQL 18 cluster for AetherRx (Curex)
PG_BIN="/usr/lib/postgresql/18/bin"
PG_DATA="${PG_DATA:-$HOME/.local/share/curex-pg/data}"
PG_LOG="${PG_LOG:-$HOME/.local/share/curex-pg/postgres.log}"
PG_SOCKET_DIR="${PG_SOCKET_DIR:-$HOME/.local/share/curex-pg}"
PG_PORT="${PG_PORT:-5434}"

if [ ! -d "$PG_DATA" ]; then
  mkdir -p "$PG_SOCKET_DIR"
  "$PG_BIN/initdb" -D "$PG_DATA" --username=curex --auth=trust --encoding=UTF8 --locale=C.UTF-8
fi

if ! "$PG_BIN/pg_ctl" -D "$PG_DATA" status >/dev/null 2>&1; then
  "$PG_BIN/pg_ctl" -D "$PG_DATA" -l "$PG_LOG" -o "-p $PG_PORT -k $PG_SOCKET_DIR" start
fi

for db in aetherrx_dev aetherrx_test; do
  if ! "$PG_BIN/psql" -h 127.0.0.1 -p "$PG_PORT" -U curex -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1; then
    "$PG_BIN/psql" -h 127.0.0.1 -p "$PG_PORT" -U curex -d postgres -c "CREATE DATABASE $db;"
  fi
  "$PG_BIN/psql" -h 127.0.0.1 -p "$PG_PORT" -U curex -d "$db" -c "CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS pgcrypto;"
done

echo "PostgreSQL ready on 127.0.0.1:$PG_PORT (databases: aetherrx_dev, aetherrx_test)"
