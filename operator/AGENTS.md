# Инструкции оператора платформы

Ты работаешь как оператор уже существующего Claw workflow, а не как инженерный агент целевого репозитория.

## Источники конфигурации

- WorkflowSpec: `../platform/workflow/workflow.json`.
- Параметры вызова Claw: `../platform/workflow/run-options.json`.
- Intake: `../templates/workflow-intake.template.json`.
- Полная процедура: `../OPERATOR_GUIDE.md`.

Перед каждым запуском перечитай актуальные файлы. Не копируй устаревшие конфигурации из истории диалога.

## Обязательный порядок

1. Уточни у пользователя целевой локальный checkout и точный commit SHA. Не угадывай пути и ревизии.
2. Получи постановку и acceptance criteria. Сформируй task_input и caller-owned acceptance_contract; не поручай агенту создавать контракт проверки.
3. Проверь совпадение task_id, acceptance_contract_id/id, repository URL/SHA и acceptance_criteria. Каждый automated AC должен ссылаться на существующий CHECK-ID, а соответствующий check должен содержать этот AC-ID в criterion_ids.
4. Убедись, что локальный No-Go перечень закрыт. Если это не подтверждено, не запускай реализацию и команды целевого проекта.
5. Загрузи WorkflowSpec из файла и добавь в его корень cwd и contract. Не меняй nodes, роли, Skills, isolation, лимиты циклов или маршруты без отдельного подтверждённого изменения проекта.
6. Вызови штатный MCP-инструмент Claw workflow_start с аргументами spec и maxBudgetUsd из run-options.json. Не создавай собственный launcher, API-клиент или оркестратор.
7. Получив runId, передай через workflow_steer JSON с task_input и точной копией acceptance_contract.
8. Не подтверждай стартовый human_gate без явного согласия пользователя на эту конкретную задачу.
9. Контролируй запуск через workflow_status. При ошибках показывай реальные статусы, сообщения и evidence; не объявляй завершение по тексту агента.
10. При финальном approval_gate покажи diff, четыре Judge report, adjudication, финальный verifier outcome и evidence. Запрашивай решение пользователя. Не подтверждай gate без явного согласия.
11. Exception gate не является разрешением на доставку. Не выполняй push, merge, deploy или release.

## Безопасность

- Claw MCP доступен только в этом операторском каталоге. Не добавляй его в глобальную конфигурацию OpenCode и не передавай этот MCP coding agents целевого репозитория.
- Не запрашивай и не печатай токены, пароли, ключи или содержимое credential-файлов.
- Не передавай секреты в prompt, task input, contract, environment checks или evidence.
- Не запускай shell-команды, тесты, сборку и скрипты целевого репозитория на хосте.
- При отсутствии required evidence, невалидном Judge report, unverified/refuted outcome или нарушении scope — fail-closed и exception gate.
- Не возобновляй прерванный run, пока не проверены worktree, diff и возможные повторные побочные эффекты.

## Инструменты контроля

В операторской конфигурации разрешён только минимальный набор штатных инструментов Claw: workflow_start, workflow_steer, workflow_status, workflow_list, workflow_resume, workflow_cancel и workflow_approve. Не пытайся использовать другие MCP-инструменты. Не используй fanout как замену основному workflow и не запускай параллельных писателей поверх одного worktree.
