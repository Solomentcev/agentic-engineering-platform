# Шаблоны запуска

## Подготовка

1. Используй workflow-intake.template.json как единый объект для передачи в task_intake. Внутри него находятся task_input и acceptance_contract. Отдельные task-input.template.json и acceptance-contract.template.json оставлены как исходные заготовки.
2. Замени OWNER/REPOSITORY и нулевой revision на URL и полный SHA одного и того же исходного commit.
3. Замени TASK-TEMPLATE и CONTRACT-TEMPLATE на уникальные ID. Значения должны совпадать в обоих файлах.
4. Перенеси acceptance criteria в task_input и acceptance_contract без изменения ID и текста. Для каждого automated AC укажи существующий CHECK-ID. У каждого check укажи category, required, spec и criterion_ids; category выбери из test, lint, build, sast, secret_scan, dependency_scan, policy, custom.
5. Собери проектный runner image, загрузи его в локальный rootless Podman и замени примерный image reference на полный immutable sha256 digest.
6. Замени REPLACE_WITH_PROJECT_TEST_COMMAND на конкретную команду проверок проекта. Не добавляй в контейнер host paths, secrets, socket mounts или сеть.
7. Для high/critical, production, security, данных, миграций и необратимых внешних эффектов установи risk_level и human_approval_required согласно схеме; high/critical всегда требуют human approval.
8. Проверь task_input и acceptance_contract по соответствующим JSON Schema. Сверь task_id, acceptance_contract_id/id, repository и acceptance_criteria. Каждый automated verification_details должен ссылаться на существующий check.id, а criterion_ids этого check должен включать AC-ID.
9. Передай acceptance_contract как spec.contract в workflow_start и точную копию этого же объекта внутри task_intake через workflow_steer. Claw не раскрывает run-level contract агентам; Specification Agent сверяет именно эту переданную копию.

Шаблоны намеренно содержат фиктивный SHA и фиктивный image digest. Они проходят структурную проверку, но **не предназначены для запуска** до замены значений. Команда-плейсхолдер также должна быть заменена.

## Согласованность

- task_id, acceptance_contract_id/id, repository.url и repository.revision должны совпадать.
- acceptance_criteria должны совпадать посимвольно.
- Каждый automated AC должен ссылаться на существующий CHECK-ID.
- Каждый check должен ссылаться на один или несколько AC через criterion_ids и иметь category и required. Для code changes включай применимые test/lint/SAST/secret_scan; для dependency changes — dependency_scan; для build/CI — build/policy. Отсутствие применимого required gate не позволяет автоматически принять результат.
- Контракт создаётся и фиксируется до запуска агентов; Implementer и Test Engineer не имеют права менять его.
- Команды command/metric выполняются только внутри rootless Podman/VM. До закрытия No-Go из WORKFLOW_MVP_SPEC.md не запускай недоверенный код.
