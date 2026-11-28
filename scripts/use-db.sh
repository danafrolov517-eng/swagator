#!/usr/bin/env bash
# Переключение Prisma-схемы между SQLite (локально) и PostgreSQL (прод).
# Использование: scripts/use-db.sh postgres | scripts/use-db.sh sqlite
set -euo pipefail

cd "$(dirname "$0")/.."
TARGET="${1:-sqlite}"

case "$TARGET" in
  postgres)
    cp server/prisma/schema.postgres.prisma server/prisma/schema.prisma
    echo "Схема переключена на PostgreSQL. Дальше: cd server && npx prisma db push"
    ;;
  sqlite)
    cp server/prisma/schema.sqlite.prisma server/prisma/schema.prisma
    echo "Схема переключена на SQLite. Дальше: cd server && npx prisma db push"
    ;;
  *)
    echo "Использование: $0 {sqlite|postgres}" >&2
    exit 1
    ;;
esac
