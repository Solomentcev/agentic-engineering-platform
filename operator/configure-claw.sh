#!/usr/bin/env bash
set -euo pipefail

EXPECTED_CLAWO_VERSION="8.15.1"
CONFIG_DIR="${HOME}/.claw-orchestrator"
CONFIG_FILE="${CONFIG_DIR}/config.json"

fail() {
  printf 'ОШИБКА: %s\n' "$*" >&2
  exit 1
}

for command_name in clawo opencode jq; do
  command -v "$command_name" >/dev/null 2>&1 || fail "Не найдена команда: $command_name"
done

version="$(clawo --version | tail -n 1 | tr -d '[:space:]')"
[[ "$version" == "$EXPECTED_CLAWO_VERSION" ]] || fail "Ожидается Claw $EXPECTED_CLAWO_VERSION, обнаружена версия: $version"

printf '%s\n' "=== Проверка OpenCode ==="
opencode --version
clawo capabilities opencode

printf '%s\n' "=== Резервная копия конфигурации Claw ==="
mkdir -p "$CONFIG_DIR"
if [[ -f "$CONFIG_FILE" ]]; then
  backup="${CONFIG_FILE}.backup.$(date +%Y%m%d-%H%M%S)"
  cp -p "$CONFIG_FILE" "$backup"
  printf 'Сохранена копия: %s\n' "$backup"
else
  printf '%s\n' "Существующего файла конфигурации нет; будут сохранены заводские параметры, кроме default engine."
fi

printf '%s\n' "=== Назначение OpenCode движком по умолчанию ==="
clawo config set defaults.engine opencode
clawo config --json | jq -e '.defaults.engine == "opencode"' >/dev/null \
  || fail "Не удалось подтвердить defaults.engine=opencode"
printf '%s\n' "Подтверждено: defaults.engine=opencode"

printf '%s\n' "=== Проверка Dashboard ==="
if command -v curl >/dev/null 2>&1 && curl --silent --show-error --fail \
  http://127.0.0.1:18796/health >/dev/null 2>&1; then
  printf '%s\n' "Claw HTTP server отвечает на 127.0.0.1:18796."
  printf '%s\n' "Открой: http://127.0.0.1:18796/dashboard"
else
  printf '%s\n' "HTTP server не обнаружен на 127.0.0.1:18796."
  printf '%s\n' "Запусти в отдельном терминале: clawo serve --host 127.0.0.1 --port 18796"
fi

printf '%s\n' "Модели, авторизация, права и остальные параметры не изменялись."
