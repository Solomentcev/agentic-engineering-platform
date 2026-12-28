# Операторская консоль

Этот каталог — отдельная рабочая область оператора. Он подключает Claw MCP только к операторской сессии OpenCode. Конфигурация намеренно не размещена в глобальном `~/.config/opencode`: coding agents, запускаемые Claw в целевых репозиториях, не должны получать полномочия управления другими workflow.

## Запуск

Из каталога `operator` локального checkout платформы:

```bash
cd operator
CLAWO_CONFIG="$PWD/claw-config.json" clawo serve --host 127.0.0.1 --port 18796
```

Сервер запускается в отдельном терминале. В другом терминале из того же каталога открой операторскую консоль:

```bash
cd operator
opencode mcp list
opencode
```

В списке должен отображаться сервер `clawo` со статусом connected. Конфигурация MCP находится в `operator/opencode.json`; она передаёт `CLAWO_CONFIG=./claw-config.json` процессу `clawo-mcp`. Общие параметры Claw хранятся в `operator/claw-config.json`. OpenCode сам управляет жизненным циклом MCP-процесса. Через `CLAWO_MCP_TOOLS` наружу выведены только семь инструментов управления workflow: запуск, статус, список, resume, cancel, steer и human approval.

Если сервер не подключился, проверь `command -v clawo-mcp` и `clawo --version`. Не добавляй сервер в глобальную конфигурацию как обходной путь.

## Dashboard

Вкладки, мониторинг Runs, безопасный доступ и ограничения Dashboard описаны в [DASHBOARD_GUIDE.md](DASHBOARD_GUIDE.md). Dashboard используется для наблюдения за выполнением, а запуск и управление Workflow выполняются через штатный Claw MCP в операторской консоли.

## Работа

Передай оператору задачу, целевой checkout, точный commit SHA, scope и критерии приёмки. Он должен прочитать `../OPERATOR_GUIDE.md`, `../platform/workflow/workflow.json`, `../platform/workflow/run-options.json` и шаблоны, после чего запросить явное подтверждение стартового gate.

Операторская сессия управляет workflow через Claw MCP. Она не реализует задачу сама и не получает право автоматически одобрять финальный результат. Решение о принятии результата и интеграции остаётся за человеком.

Не запускай OpenCode из каталога `operator` как Implementer целевого репозитория. Это отдельная операторская консоль.
