# Запуск инженерного workflow

## Принцип

Workflow описан декларативно в workflow.json и исполняется Claw Orchestrator 8.15.1. Собственный оркестратор, launcher, API-клиент, маршрутизатор и хранилище состояния не создаются.

## Состав процесса

1. task_intake — human gate подтверждает старт; JSON-постановка и копия acceptance contract передаются следующему агенту отдельным сообщением workflow_steer.
2. specification — Specification Agent формирует task spec.
3. planning — Repository Analyst & Planner исследует репозиторий и строит план.
4. implementation — Implementer меняет production-код.
5. test_engineering — Test Engineer проектирует и меняет тесты.
6. verification_pre — запуск caller-owned acceptance contract после Implementer/Test Engineer и до Judge; это проверка текущего кандидата.
7. Четыре независимых read-only Judge: Specification, Architecture & Code, Testing, Security.
8. adjudication — Adjudicator сопоставляет четыре заключения и evidence.
9. verification — финальный запуск того же acceptance contract после изменений; только он является итоговым quality gate.
10. decision_router — accept ведёт к approval gate; исправимый revise возвращает задачу в цикл максимум на два прохода, остальные случаи — в exception gate.
11. approval_gate или exception_gate — обязательное решение человека; каждый gate явно переходит в `workflow_end`.
12. `workflow_end` — терминальный router без маршрутов. После него run завершается; одобрение исключения не переходит в обычный approval и не создаёт ложного заявления о verified результате.

## Наблюдение через Dashboard и steering через операторскую консоль

Вкладка Runs показывает состояние узлов, ошибки, вердикт и evidence. Forum pane текущего Workflow содержит только системные события: общий форум агентов отключён, чтобы не раскрывать заключения предыдущих Judges следующим Judges. Steering выполняется через `workflow_steer` в операторской консоли. Human gates подтверждаются только штатным `workflow_approve`.

## Запуск через Claw MCP

Штатный инструмент Claw MCP — workflow_start. Его параметр spec должен содержать полный WorkflowSpec. Вызов не принимает cwd и contract отдельными параметрами: их нужно добавить в объект spec перед передачей.

Порядок:
1. Прочитай platform/workflow/workflow.json.
2. Добавь в корневой объект spec поле cwd — абсолютный путь к целевому Git checkout/worktree.
3. Добавь в корневой объект spec поле contract — объект caller-owned acceptance contract из templates/ или подготовленный для конкретной задачи.
4. Передай получившийся объект spec и отдельный лимит расходов из run-options.json в workflow_start({ spec, maxBudgetUsd: 2 }).
5. После создания run передай через workflow_steer JSON-объект по templates/workflow-intake.template.json: task_input плюс точную копию того же acceptance_contract.

Статические isolation и maxNodeVisits заданы в workflow.json. Лимит расходов не является полем WorkflowSpec Claw 8.15.1: передавай maxBudgetUsd отдельным аргументом workflow_start согласно platform/workflow/run-options.json.

### Контракт приёмки

Контракт создаётся и фиксируется до запуска агентов. Для каждого automated AC в acceptance_criteria указывается CHECK-ID; check с тем же ID связывается с AC через criterion_ids. Поля acceptance_criteria, repository, category и criterion_ids — метаданные платформы для трассируемости; Claw 8.15.1 при нормализации использует contract.id, checks[].id, checks[].spec и checks[].required. Не рассчитывай, что Claw сам интерпретирует category или criterion_ids. Specification Agent переносит category/required/check_id в task-spec.quality_gates.

Claw не передаёт содержимое spec.contract в prompt агентам. Поэтому task_intake получает точную копию acceptance_contract в steer-сообщении; она должна совпадать с объектом spec.contract. Это ручная граница согласованности: при отсутствии копии или расхождении Specification Agent обязан остановиться.

В Claw передаётся нативная структура checks: { "id": "...", "spec": { ... }, "required": true }. Схема платформы дополнительно требует:
- точного task_id, URL и базовой ревизии;
- AC и CHECK-ID с согласованными ссылками;
- для command/metric — запуск только через rootless Podman/VM, network=none, read-only rootfs, drop ALL capabilities, no-new-privileges, ограничения ресурсов, единственный writable mount ./:/workspace:rw и immutable image digest;
- protectTests=true, tamperChecks=true, checkEnv=minimal, fixOnFailureRounds=0.

Команда проверки передаётся как argv, не как shell string. Поле checks[].spec.cwd, если задано, может быть только точкой (корнем worktree); для запуска из подкаталога используй явный относительный переход внутри контейнера. Если необходим shell, он явно указывается внутри args (например, sh -lc); команда должна быть конкретной для целевого репозитория.

Начальный task_intake — human gate. После старта:
1. Передай JSON-объект task_input + acceptance_contract через workflow_steer({ runId, text }) или clawo workflow steer.
2. Подтверди прохождение intake через workflow_approve({ runId, approved: true }) или clawo workflow approve.
3. Для финального результата отвечай только на approval_gate. Одобрение exception_gate означает рассмотрение исключения, но не разрешает интеграцию. Оба gate после ответа завершают run через workflow_end.

Workflow запускается из доверенного operator MCP host. Не подключай Claw MCP ко всем агентам целевого репозитория: он предоставляет полномочия управления запусками, а не обычный read-only инструмент Judge.

## Проверки и изоляция

Claw verifier выполняет command, metric, file, diff_policy, HTTP и screenshot checks. Command/metric исполняются вне sandbox агента. Поэтому для недоверенного кода команда контракта должна вызывать отдельную rootless Podman/VM среду; нельзя запускать mvn test, npm test или другие команды проекта непосредственно на хосте.

Базовую конфигурацию rootless Podman можно проверить локально:

```bash
bash platform/runner/preflight.sh <image@sha256:digest> <target-worktree>
```

Скрипт проверяет rootless=true, наличие локального immutable image и базовые флаги контейнерного профиля. Успешный preflight не закрывает остальные пункты No-Go из WORKFLOW_MVP_SPEC.md. До подтверждения полного перечня запуск недоверенного кода запрещён. Не передавай секреты через passEnv, prompts, файлы или логи.

## Управление запуском

```bash
clawo workflow list
clawo workflow show <run-id>
clawo workflow resume <run-id>
clawo workflow approve <run-id>
clawo workflow approve <run-id> reject
clawo workflow cancel <run-id>
```

Claw сохраняет run state, события и evidence bundle. Worktree workflow фиксируется в локальной ветке clawo/<runId>. Push, merge, deploy и release автоматически не выполняются.

## Контекст и Skills

Контекстные входы исполнителей намеренно ограничены:

| Узел | Передаваемые результаты |
|---|---|
| Implementer | specification, planning, test_engineering, adjudication, verification_pre |
| Test Engineer | specification, planning, implementation, adjudication, verification_pre |
| Каждый Judge | только необходимые для его специализации артефакты и verification_pre; отчёты других Judge исключены |
| Adjudicator | specification, четыре Judge reports и verification_pre |

Такой состав сокращает повторение больших отчётов в малом контекстном окне. В Claw WorkflowSpec `inputs` читают output только тех узлов, которые уже выполнялись; ещё не запускавшиеся узлы пропускаются, а не передаются как пустые артефакты. Один input ограничен 12 000 символами; платформенные JSON-контракты дополнительно ограничивают объём Task Spec, Plan, Judge Report и Adjudication, а handover исполнителей ограничен 2 500 символами. Поэтому на первом проходе `adjudication` и `verification_pre` отсутствуют у исполнителей, а на repair loop доступны только реально созданные результаты предыдущего прохода. Это поведение описано в документации Claw WorkflowSpec; runtime именно установленной локальной версии всё равно следует проверить smoke-run. Полные acceptance criteria, ограничения безопасности и evidence не отбрасываются; сжимается только повторяющийся контекст.

forum=false: Judge не получают сообщения и отчёты друг друга. Каждый Judge получает только свои inputs; Adjudicator получает все четыре отчёта и evidence verification_pre; он не видит финальный verification, который выполняется после него. Failed required checks запрещают accept, но могут привести к revise при исправимом дефекте и выполнении правил. decision_router пропускает accept только при verified финальном verification. Implementer и Test Engineer продолжают свои сессии при возврате на исправление. Implementer получает specification, planning, результат Test Engineer, сводку Adjudicator и verification_pre; Test Engineer — specification, planning, результат Implementer, сводку Adjudicator и verification_pre. Полные отчёты четырёх Judge повторно не передаются исполнителям напрямую; финальный verification им не передаётся.

Claw 8.15.1 не загружает Skill-файлы AgentNode по файловому пути. Поэтому:
- Specification Agent, Planner, Implementer, Test Engineer, четыре Judge и Adjudicator получают только собственный обязательный Skill, встроенный в appendSystemPrompt соответствующего узла.
- Полные доменные Skills не встраиваются в каждый запуск Implementer: это расходует контекст даже для нерелевантных задач.
- Для задачи, затрагивающей backend/database, CI/CD или observability, оператор передаёт только нужный полный Skill через workflow_steer. По семантике Claw steer добавляется перед prompt следующего agent node. Поэтому дождись, пока planning (или adjudication при repair) выполняется, а implementation ещё не стартовал; затем отправь текст Skill. Не отправляй его, если следующим агентом будет Test Engineer или Judge.
- После отправки проверь состояние run и события; если нельзя подтвердить, что steer был потреблён узлом implementation, останови run и не считай доменную методику применённой.
- Если задача не затрагивает доменную область, дополнительный Skill не передавай.

Всего 12 Skills: девять обязательных ролевых методик и три условных доменных методики. Четыре прежних тестовых процедуры объединены в test-engineering. Девять ролевых спецификаций находятся в platform/roles; они задают ответственность и полномочия, а короткая автономная формулировка роли встроена непосредственно в prompt узла. Канонические Skills находятся в platform/skills; CI сверяет встроенные appendSystemPrompt с исходными файлами. При изменении Skill обновляй WorkflowSpec в том же изменении.

## Схемы и повторы

WorkflowSpec содержит встроенные JSON Schema objects, а не файловые пути: Claw запускает его из целевого репозитория, где файлов contracts/*.schema.json может не быть. Канонические схемы находятся в contracts; CI сравнивает встроенные копии с ними.

Лимит исправлений задан через visits_lt(implementation, 3): первое выполнение считается посещением №1; возврат после первого и второго выполнения дают ровно два цикла исправлений. maxNodeVisits=4 — дополнительный failsafe.
