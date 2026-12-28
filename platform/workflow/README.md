# Запуск инженерного workflow

## Что запускается

`start.mjs` формирует `WorkflowSpec` Claw Orchestrator 8.15.1 и отправляет его в локальный `/workflow/new`. Оркестрация, состояние, узлы, маршрутизация, журналирование и восстановление остаются в Claw; отдельный оркестратор не создаётся.

Последовательность: Specification Agent → Repository Analyst & Planner → Implementer → Test Engineer → предварительный Verifier → Router-гейт (verifier должен завершиться; refuted передаётся Judge) → четыре независимых Judge (Specification, Architecture & Code, Testing, Security) → Adjudicator → финальный Verifier → Router → Human Gate.

Записывающие роли используют движок с подтверждённым OS sandbox `workspace-write` (по умолчанию Codex). Read-only роли используют OpenCode в read-only режиме. Идентификаторы моделей не фиксируются: используются настройки установленных движков.

## Входной файл

`task-input.json` должен соответствовать `contracts/task-input.schema.json`:

```json
{
  "task": {
    "task_id": "TASK-001",
    "title": "Краткое название",
    "description": "Что требуется изменить и зачем",
    "scope": { "in_scope": ["область"], "out_of_scope": ["запрет"] },
    "constraints": ["ограничение"],
    "risk_level": "low"
  },
  "repository": {
    "path": "/absolute/path/to/repository",
    "url": "https://github.com/owner/repository",
    "revision": "40-character-git-commit-sha"
  },
  "acceptance_contract_file": "/absolute/path/to/acceptance-contract.json",
  "project_context_file": "/absolute/path/to/PROJECT_CONTEXT.md",
  "execution": { "image": "localhost/engineering-runner:latest", "max_budget_usd": 2 },
  "engines": { "read_only": "opencode", "write": "codex" }
}
```

`project_context_file` необязателен. `acceptance_contract_file` и локальный `execution.image` обязательны.

## Контракт приёмки

Формат описан в `contracts/acceptance-contract.schema.json`. Входной файл task-input.json отдельно описан в `contracts/task-input.schema.json`. Поддерживаются только `command`, `metric`, `file` и `diff_policy`.

- `criterion_ids` связывают каждый check с AC; launcher проверяет покрытие и передаёт mapping Judge/Adjudicator.
- `command` и `metric` запускаются через rootless Podman.
- `file` и `diff_policy` — read-only проверки Claw.
- `http` и `screenshot` отклоняются: для них нужна отдельная сетевая политика.
- `passEnv` запрещён; проверки не получают секреты хоста.
- `tamperChecks` выключен, поскольку canary Claw исполняется вне контейнера.
- `fixOnFailureRounds` равен нулю: автоматический fixer не должен обходить sandbox.

Пример команды:

```json
{
  "contract_id": "CONTRACT-001",
  "task_id": "TASK-001",
  "repository": {
    "url": "https://github.com/owner/repository",
    "revision": "40-character-git-commit-sha"
  },
  "acceptance_criteria": [
    {
      "id": "AC-001",
      "description": "Сборка и тесты проходят",
      "verification": "automated",
      "verification_details": "Проверка CHECK-001"
    }
  ],
  "checks": [
    {
      "id": "CHECK-001",
      "criterion_ids": ["AC-001"],
      "required": true,
      "spec": {
        "type": "command",
        "cmd": "mvn",
        "args": ["-B", "test"],
        "cwd": ".",
        "timeoutMs": 900000,
        "expectExit": 0
      }
    }
  ]
}
```

## Требования к среде

- Claw Orchestrator 8.15.1 на loopback `127.0.0.1:18796`.
- Rootless Podman и заранее загруженный локальный образ с нужным toolchain; автоматический pull запрещён.
- Сеть контейнера отключена; root filesystem read-only; writable mount только для рабочей копии репозитория.
- Входной repository.path должен указывать на корень Git-репозитория; рабочая копия должна быть чистой, HEAD и origin должны совпадать с входом и контрактом. Claw worktree не получает host dependency links (node_modules/.venv): нужные зависимости должны быть внутри локального runner image.
- Codex CLI (или другой поддерживаемый OS-sandbox движок) для записывающих ролей.
- OpenCode и выбранная в нём модель для read-only ролей.

## Запуск

```bash
node platform/workflow/start.mjs /path/to/task-input.json
clawo workflow list
clawo workflow show <run-id>
clawo workflow approve <run-id>
clawo workflow approve <run-id> reject
```

## Ограничения

Git worktree Claw изолирует рабочую копию, но сам по себе не является OS sandbox. Записывающие агенты обязаны использовать поддерживаемый `workspace-write` sandbox. Команды проверок запускаются только через `platform/harness/run-check.mjs` в rootless Podman без сети и host secrets.

Контракт приёмки выполняется дважды намеренно: предварительный Verifier перед Judge даёт арбитру фактические свидетельства; финальный Verifier повторяет тот же неизменяемый контракт после Judge/арбитража, поскольку Claw считает любой последующий agent-узел изменяющим рабочую область. Только финальный verified-вердикт может пройти Router.

Одобрение в этом workflow — контрольная точка перед доставкой, а не автоматический push/merge/deploy. Claw сохраняет результат на локальной ветке `clawo/<run-id>`; перед интеграцией требуется отдельная человеческая проверка.
