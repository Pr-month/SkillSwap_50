#!/bin/sh
set -eu

run_migrations="${RUN_MIGRATIONS:-auto}"
requested_migrations="$run_migrations"
data_source="dist/database/data-source.js"

if [ "$run_migrations" = "auto" ]; then
  if [ -f "$data_source" ]; then
    run_migrations="true"
  else
    run_migrations="false"
  fi
fi

case "$run_migrations" in
  true)
    if [ ! -f "$data_source" ]; then
      echo "RUN_MIGRATIONS=true, но $data_source не найден. Соберите образ с миграциями или задайте RUN_MIGRATIONS=false." >&2
      exit 1
    fi

    echo "Применяю миграции базы данных..."
    attempts="${MIGRATION_ATTEMPTS:-10}"
    attempt=1
    until ./node_modules/.bin/typeorm migration:run -d "$data_source"; do
      if [ "$attempt" -ge "$attempts" ]; then
        echo "Не удалось применить миграции после $attempts попыток." >&2
        exit 1
      fi
      attempt=$((attempt + 1))
      echo "База данных ещё не готова, повтор через 3 секунды ($attempt/$attempts)..."
      sleep 3
    done

    # Схема уже приведена миграциями, синхронизация сущностей не нужна.
    export DB_SYNCHRONIZE=false
    ;;
  false)
    if [ "$requested_migrations" = "auto" ]; then
      echo "Миграции в образе не найдены — схема будет создана через synchronize при NODE_ENV != production."
      if [ "${NODE_ENV:-production}" = "production" ]; then
        echo "Внимание: NODE_ENV=production, synchronize отключён, таблицы не будут созданы." >&2
      fi
    else
      echo "Миграции отключены (RUN_MIGRATIONS=false)."
    fi
    ;;
  *)
    echo "Некорректное значение RUN_MIGRATIONS=$run_migrations. Допустимо: auto, true, false." >&2
    exit 1
    ;;
esac

exec "$@"
