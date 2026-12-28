# Запуск инженерного workflow

## Принцип

Workflow описан декларативно в `workflow.json` и исполняется самим Claw Orchestrator 8.15.1. В проекте нет собственного launcher, API-клиента, маршрутизатора, менеджера повторов или хранилища состояния.

## Состав процесса

1. `task_intake` — human gate получает задачу и её ограничения.
2. `specification` — Specification Agent.
3. `planning` — Repository Analyst & Planner.
4. `implementation` — Implementer.
5. `test_engineering` — Test Engineer.
6. `verification_pre` — предварительный запуск caller-owned acceptance contract.
7. Четыре независимых read-only Judge: Specification, Architecture & Code, Testing, Security.
8. `adjudication` — Adjudicator сопоставляет четыре заключения и evidence.
9. `verification` — финальный запуск того же acceptance contract.
10. `decision_router` — принимает только декларативное решение по результатам узлов; revise возвращает задачу на исправление максимум на два цикла, только при pass Security Judge и без human-review requirement.
11. `approval_gate` или `exception_gate` — обязательное решение человека.

## Запуск через Claw MCP

Запуск декларативного WorkflowSpec выполняется штатным инструментом `workflow_start` Claw MCP. CLI Claw 8.15.1 предоставляет управление запусками (`clawo workflow list/show/resume/cancel/approve`), но не отдельную команду чтения произвольного JSON workflow-файла. Поэтому JSON передаётся в параметр `spec` инструмента `workflow_start`; никакой локальный JS launcher для этого не нужен.

При старте передай:
- `spec` — содержимое `platform/workflow/workflow.json`;
- `cwd` — абсолютный путь к корню целевого Git checkout;
- `isolation` и `maxBudgetUsd` уже заданы в JSON WorkflowSpec: отдельная ветка/worktree без host dependency links и лимит 2 USD; при необходимости лимит меняется осознанно в самом JSON;
- `contract` — caller-owned acceptance contract, созданный до запуска и соответствующий `contracts/acceptance-contract.schema.json`.

В acceptance contract должны быть заданы проверяемые критерии и проверки. Для каждого automated AC в `verification_details` указывается соответствующий `CHECK-ID`; `checks[].criterion_ids` связывает проверку с AC. Нельзя поручать агенту самостоятельно создавать или менять контракт, по которому оценивается его работа. В контракте Claw использует `id` и `checks`; каждый check задаётся в нативном формате Claw (обёртка `{ "id": "...", "spec": {...}, "required": true }`). JSON Schema проекта требует, чтобы command/metric запускались только через rootless Podman, с отключённой сетью, read-only rootfs, сброшенными capabilities, no-new-privileges, ограничениями ресурсов, единственным mount `./:/workspace:rw` и образом по immutable SHA-256 digest.

Начальный `task_intake` — human gate. После старта передай JSON-постановку через `workflow_steer({ runId, text })` (или `clawo workflow steer <run-id> "<JSON>"`), затем ответь на gate через `workflow_approve({ runId, approved: true })` (или `clawo workflow approve <run-id>`). Steer передаётся следующему агенту. Общий форум отключён, поэтому Judge не читают заключения друг друга. Для одобрения результата используй `workflow_approve` только на `approval_gate`; отказ или исключение не разрешают интеграцию.

Инструмент `workflow_start` должен вызываться из доверенного operator MCP host. Не подключай Claw MCP ко всем агентам целевого репозитория: MCP предоставляет полномочия управления запусками и не является обычным read-only инструментом Judge.

## Проверки и изоляция

Claw verifier штатно поддерживает command, metric, file, diff_policy, HTTP и screenshot checks. Но команды command/metric выполняются вне sandbox агента. Для недоверенного кода проверка должна вызываться через отдельный rootless Podman/VM sandbox с отключённой сетью, ограниченными ресурсами, read-only root filesystem и единственным writable mount для workspace. Нельзя считать простое выполнение `mvn test` или `npm test` непосредственно в контракте безопасным для недоверенного кода.

До подтверждения этих границ действует No-Go из `WORKFLOW_MVP_SPEC.md`. Для базовой проверки rootless Podman и контейнерного профиля выполни `bash platform/runner/preflight.sh <image@sha256:digest> <target-worktree>`; описание и ограничения — в `platform/runner/README.md`. Успешный preflight не закрывает остальные пункты No-Go. Не передавай секреты через `passEnv`, prompt, файлы или логи.

## Управление запуском

```bash
clawo workflow list
clawo workflow show <run-id>
clawo workflow resume <run-id>
clawo workflow approve <run-id>
clawo workflow approve <run-id> reject
clawo workflow cancel <run-id>
```

Claw сохраняет run state, события и evidence bundle. Worktree workflow фиксируется в локальной ветке `clawo/<runId>`; push, merge и deploy не выполняются автоматически.

## Контекст и Skills

Для независимости Judge в WorkflowSpec явно установлено `forum=false`: Judge не получают сообщения и отчёты друг друга. Каждый Judge получает только свои `inputs`; Adjudicator получает все четыре отчёта. Implementer и Test Engineer продолжают свои сессии при возврате на исправление и получают предыдущие Judge/Adjudicator/Verifier outputs.

Claw 8.15.1 не загружает Skill-файлы по файловому пути из AgentNode. Поэтому пять Skills включены в `appendSystemPrompt` соответствующих узлов; Security Judge использует расширенную секцию безопасности внутри `independent-review`. Файлы в `platform/skills` остаются источником инструкций; при их изменении нужно синхронно обновить WorkflowSpec.

## Схемы и версии Skills

WorkflowSpec содержит встроенные JSON Schema objects, а не файловые пути: Claw запускает его из целевого репозитория, где файлов `contracts/*.schema.json` может не быть. Канонические схемы остаются в `contracts/`; CI сравнивает встроенные копии с ними. Аналогично CI сравнивает `appendSystemPrompt` каждого узла с исходным Skill.

Лимит исправлений задан через `visits_lt(implementation, 3)`: Claw увеличивает счётчик до выполнения узла, поэтому первое выполнение считается посещением №1, а возврат после него и после второго выполнения дают ровно два цикла исправлений. `maxNodeVisits=4` — дополнительный per-node failsafe.
