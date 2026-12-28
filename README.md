# Agentic Engineering Platform

Платформа управляемого агентного цикла разработки ПО. **Claw Orchestrator — единственный workflow runtime**. Репозиторий хранит декларативный workflow, JSON Schema контрактов, роли и Skills. Собственный оркестратор и исполняемые JS/Python-модули не используются.

## Состав платформы

- Specification Agent — формирует проверяемую спецификацию.
- Repository Analyst & Planner — исследует репозиторий и строит план.
- Implementer и Test Engineer — реализуют задачу и тесты.
- Четыре раздельных Judge-роли: Specification, Architecture & Code, Testing, Security. Specification, Planning и Judges используют OpenCode; Implementer и Test Engineer — Codex. Конкретная модель определяется конфигурацией соответствующего CLI; разнообразие моделей и независимость ошибок Judges не гарантируются.
- Adjudicator — сопоставляет отчёты, фиксирует разногласия и принимает решение.
- Human gates — подтверждение исходной задачи, принятие результата или разбор исключения.
- Claw verifier — выполняет caller-owned acceptance contract и сохраняет evidence.

## Структура

| Путь | Назначение |
|---|---|
| `platform/workflow/workflow.json` | Декларативный WorkflowSpec Claw |
| `platform/workflow/run-options.json` | Параметры вызова Claw MCP вне WorkflowSpec, включая лимит расходов |
| `platform/skills/` | 15 универсальных и доменных Skills, связанных с девятью ролями |
| `platform/runner/` | Локальный preflight rootless Podman для среды verifier; не заменяет No-Go аудит |
| `contracts/` | JSON Schema входов, контрактов, Judge, арбитража и результатов выпуска |
| `templates/` | Intake, acceptance contract и post-release outcome шаблоны |
| `benchmarks/` | SWE-bench Lite: зафиксированный issue/base commit; gold patch и test patch не раскрываются агентам |
| `AGENT_SKILL_CATALOG.md` | Связь ролей, полномочий и Skills |
| `WORKFLOW_MVP_SPEC.md` | Требования и критерии приёмки |
| `OPERATOR_GUIDE.md` | Запуск, контроль, восстановление и доставка для оператора |
| `operator/` | Изолированная OpenCode-консоль управления Claw MCP, настройка Claw/Dashboard и защита `main` |
| `.github/workflows/` | Проверка JSON и схем |

## Использование

Требуется Claw Orchestrator 8.15.1 и подключённый движок для read-only и write ролей. Вызов выполняется штатным инструментом Claw MCP `workflow_start`: в объект `spec` добавляются `cwd` целевого checkout и `contract` вызывающей стороны. Инструкция и порядок запуска — в [platform/workflow/README.md](platform/workflow/README.md). Настройка default engine — `bash operator/configure-claw.sh`; эксплуатация Dashboard — [operator/DASHBOARD_GUIDE.md](operator/DASHBOARD_GUIDE.md).

Claw создаёт отдельную ветку `clawo/<runId>` при `isolation: "worktree"`, сохраняет состояние и evidence. После human approval интеграция изменений остаётся отдельным действием человека. Платформа не выполняет push, merge или deploy.

## Безопасность

Git worktree — изоляция рабочей копии, а не OS sandbox. Кроме того, Claw 8.15.1 выполняет command/metric checks вне sandbox агента. Поэтому запуск недоверенного кода запрещён до подтверждения изоляции verifier и отсутствия доступа к host secrets, сокетам контейнерного runtime и внутренней сети. См. No-Go критерии в [WORKFLOW_MVP_SPEC.md](WORKFLOW_MVP_SPEC.md).

## Метрики

Claw хранит runtime-сведения о запусках, длительности, движках, моделях, затратах и evidence. Post-release показатели (escaped defects, rollback, maintenance effort/cost) фиксируются в JSON по `contracts/release-outcome.schema.json`; отдельный сборщик метрик не дублирует ledger Claw.

## Состояние репозитория

В GitHub осталась только ветка `main`. Статический CI проходит на текущей конфигурации, но локальный Claw run и preflight rootless Podman ещё не выполнены. Защита ветки не включена (`protected=false`). Для включения PR-only, обязательного успешного `static-validation`, запрета force-push и удаления `main` подготовлен `operator/protect-main.sh`. Сначала просмотри параметры командой `bash operator/protect-main.sh`, затем примени `bash operator/protect-main.sh --apply` из локального checkout под GitHub-аккаунтом с правами администратора. Скрипт не перезаписывает уже существующую защиту. До его запуска `protected=false` остаётся фактическим состоянием.
