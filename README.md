# Agentic Engineering Platform

Платформа управляемого агентного цикла разработки ПО. **Claw Orchestrator — единственный workflow runtime**. Репозиторий хранит декларативный workflow, JSON Schema контрактов, роли и Skills. Собственный оркестратор и исполняемые JS/Python-модули не используются.

## Состав платформы

- Specification Agent — формирует проверяемую спецификацию.
- Repository Analyst & Planner — исследует репозиторий и строит план.
- Implementer и Test Engineer — реализуют задачу и тесты.
- Четыре раздельных Judge-роли: Specification, Architecture & Code, Testing, Security. Specification, Planning и Judges используют OpenCode; Implementer и Test Engineer — Codex. Конкретная модель определяется конфигурацией соответствующего CLI; разнообразие моделей и независимость ошибок Judges не гарантируются.
- Adjudicator — сопоставляет отчёты, фиксирует разногласия и принимает решение.
- Human gates — подтверждение исходной задачи, принятие результата или разбор исключения; обе финальные ветви завершаются отдельным terminal router.
- Claw verifier — выполняет caller-owned acceptance contract и сохраняет evidence.

## Структура

| Путь | Назначение |
|---|---|
| `platform/workflow/workflow.json` | Декларативный WorkflowSpec Claw |
| `platform/workflow/run-options.json` | Параметры вызова Claw MCP вне WorkflowSpec, включая лимит расходов |
| `platform/roles/` | 9 спецификаций ответственности, входов, результатов и полномочий ролей |
| `platform/skills/` | 12 универсальных и доменных Skills, связанных с девятью ролями |
| `platform/runner/` | Локальный preflight rootless Podman для среды verifier; не заменяет No-Go аудит |
| `contracts/` | JSON Schema входов, контрактов, Judge, арбитража и результатов выпуска |
| `templates/` | Intake, acceptance contract и post-release outcome шаблоны |
| `benchmarks/` | SWE-bench Lite: зафиксированный issue/base commit; gold patch и test patch не раскрываются агентам |
| `AGENT_SKILL_CATALOG.md` | Связь ролей, полномочий и Skills |
| `WORKFLOW_MVP_SPEC.md` | Требования и критерии приёмки |
| `OPERATOR_GUIDE.md` | Запуск, контроль, восстановление и доставка для оператора |
| `operator/` | Изолированная OpenCode-консоль управления Claw MCP и руководство по Dashboard |
| `operator/claw-config.json` | Переносимые безопасные параметры Claw; используется сервером и операторской консолью через `CLAWO_CONFIG` |
| `.github/workflows/` | Проверка JSON и схем |

## Использование

Требуется Claw Orchestrator 8.15.1 и подключённый движок для read-only и write ролей. Вызов выполняется штатным инструментом Claw MCP `workflow_start`: в объект `spec` добавляются `cwd` целевого checkout и `contract` вызывающей стороны. Инструкция и порядок запуска — в [platform/workflow/README.md](platform/workflow/README.md). Настройка Claw выполняется его штатным CLI; эксплуатация Dashboard описана в [operator/DASHBOARD_GUIDE.md](operator/DASHBOARD_GUIDE.md).

Claw создаёт отдельную ветку `clawo/<runId>` при `isolation: "worktree"`, сохраняет состояние и evidence. После human approval интеграция изменений остаётся отдельным действием человека. Платформа не выполняет push, merge или deploy.

## Безопасность

Git worktree — изоляция рабочей копии, а не OS sandbox. Codex `workspace-write` ограничивает запись и сеть, но стандартный профиль может оставлять широкое чтение файлов хоста; OpenCode `read-only` в Claw запрещает edit/bash, но не является отдельной OS-изоляцией. Кроме того, Claw 8.15.1 выполняет command/metric checks вне sandbox агента. Поэтому запуск недоверенного кода запрещён до фактического подтверждения, что агенты и verifier не читают host secrets, credentials, runtime sockets и внутреннюю сеть. См. No-Go критерии в [WORKFLOW_MVP_SPEC.md](WORKFLOW_MVP_SPEC.md).

## Метрики

Claw хранит runtime-сведения о запусках, длительности, движках, моделях, затратах и evidence. Post-release показатели (escaped defects, rollback, maintenance effort/cost) фиксируются в JSON по `contracts/release-outcome.schema.json`; отдельный сборщик метрик не дублирует ledger Claw.

## Состояние репозитория

Состояние веток и branch protection нужно проверять непосредственно в GitHub: README не фиксирует изменяемый список веток. На момент последней проверки обнаружены `main`, `quality/roles-skills-workflow` и `skills/operational-methods`; защита `main` не включена (`protected=false`). Локальный Claw run и preflight rootless Podman не подтверждены. До проверки изоляции и настройки обязательного `static-validation`, запрета force-push и удаления `main` ветка остаётся незащищённой.
