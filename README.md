# Agentic Engineering Platform

Платформа управляемого агентного цикла разработки ПО. Оркестрация выполняется Claw Orchestrator; репозиторий содержит workflow launcher, роли и Skills, контракты, harness проверок и сбор инженерных метрик.

## Текущий статус

- Workflow Claw 8.15.1 и роли добавлены в репозиторий.
- Полный состав: Specification Agent, Repository Analyst & Planner, Implementer, Test Engineer, четыре Judge и Adjudicator.
- Исправимые замечания возвращаются Implementer и Test Engineer; workflow допускает максимум два цикла исправлений, затем переводит запуск в exception gate.
- Caller-owned acceptance contract проверяется до Judge и повторно после арбитража.
- Командные проверки запускаются через rootless Podman runner; read-only проверки выполняет Claw.
- Skills загружаются launcher из platform/skills; отдельный оркестратор не создаётся.
- Метрики запуска берутся из Claw run ledger; post-release дефекты, rollback и сопровождение записываются отдельно.
- CI подтверждает компиляцию всех восьми JSON Schema и прохождение восьми unit/integration tests (run 91, commit `2de8406`).
- Локальный runtime запуск, изоляция Codex/OpenCode и Podman на машине оператора пока не подтверждены. До закрытия No-Go из WORKFLOW_MVP_SPEC.md недоверенный код запускать нельзя.

## Структура

| Путь | Назначение |
|---|---|
| PROJECT_CHARTER.md, REQUIREMENTS.md | Цели и требования платформы |
| ARCHITECTURE_BASELINE.md, TECHNOLOGY_RESEARCH.md | Архитектурные и технологические решения |
| WORKFLOW_MVP_SPEC.md | Контракт и порядок исполнения workflow |
| AGENT_SKILL_CATALOG.md | Роли, полномочия и матрица Skills |
| contracts/ | JSON Schema входов, планов, Judge, арбитража, свидетельств и release outcomes |
| platform/workflow/ | Launcher Claw и инструкция запуска |
| platform/skills/ | Шесть объединённых Skills, подключаемых к ролям |
| platform/harness/ | Изолированный runner проверок в rootless Podman |
| platform/evaluation/ | Сбор метрик Claw и регистрация post-release результатов |
| platform/delivery/ | Экспорт одобренной ветки и свидетельств в локальный release bundle |
| .github/workflows/ | Статические CI-проверки платформы |

## Требования к среде

- Claw Orchestrator 8.15.1, локальный API на 127.0.0.1:18796.
- OpenCode с настроенным провайдером/моделью для read-only ролей.
- Codex CLI либо другой движок Claw с подтверждённым OS sandbox workspace-write для записывающих ролей.
- Rootless Podman и заранее подготовленный локальный образ с toolchain целевого репозитория.
- Точный чистый Git checkout целевого репозитория; URL origin и SHA должны совпадать с task input и acceptance contract.

Git worktree не считается OS sandbox. workspace-write ограничивает запись, но сам по себе не доказывает отсутствие чтения host secrets. До локального security-теста запускай Claw только в отдельной VM/пользователе/среде без посторонних секретов.

## Запуск

Формат входного файла и acceptance contract описан в platform/workflow/README.md.

```bash
node platform/workflow/start.mjs /absolute/path/to/task-input.json
clawo workflow list
clawo workflow show <run-id>
clawo workflow approve <run-id>
```

Для отказа на human gate:

```bash
clawo workflow approve <run-id> reject
```

После одобрения Claw сохраняет локальную ветку запуска. Её можно упаковать вместе с run-state и evidence через platform/delivery/export-release.mjs. Автоматические push, merge, deploy и release не выполняются.

## Метрики

```bash
node platform/evaluation/report.mjs
node platform/evaluation/record-release.mjs /absolute/path/to/release-outcome.json
```

Отчёт объединяет runtime outcomes Claw с ручными post-release данными. Формулы и формат записи описаны в platform/evaluation/README.md.

## Основные проектные документы

- [WORKFLOW_MVP_SPEC.md](WORKFLOW_MVP_SPEC.md)
- [AGENT_SKILL_CATALOG.md](AGENT_SKILL_CATALOG.md)
- [Инструкция workflow](platform/workflow/README.md)
- [Оценка метрик](platform/evaluation/README.md)
- [Экспорт release bundle](platform/delivery/README.md)
- [PROJECT_CHARTER.md](PROJECT_CHARTER.md)
- [REQUIREMENTS.md](REQUIREMENTS.md)
- [ARCHITECTURE_BASELINE.md](ARCHITECTURE_BASELINE.md)

## Настройки GitHub, которые ещё не включены

На последней проверке GitHub API у репозитория была только ветка `main`, но `protected=false`. В текущем подключении нет административного действия для изменения branch protection. До принятия изменений в `main` нужно включить ruleset для `main`:

- требовать Pull Request;
- требовать успешный status check `static-validation`;
- требовать актуальность ветки относительно `main`;
- требовать разрешения review conversations;
- запрещать force-push и удаление `main`.

Количество обязательных approvals зависит от наличия второго участника; локальный human approval gate Claw не заменяет GitHub branch ruleset.
