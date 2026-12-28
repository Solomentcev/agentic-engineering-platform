# Шаблоны запуска

## Подготовка

1. Скопируй task-input.template.json и acceptance-contract.template.json в отдельный каталог для конкретной задачи.
2. Замени OWNER/REPOSITORY и нулевой revision на URL и полный SHA одного и того же исходного commit.
3. Замени TASK-TEMPLATE и CONTRACT-TEMPLATE на уникальные ID. Значения должны совпадать в обоих файлах.
4. Перенеси acceptance criteria в оба файла без изменения ID и текста. Для каждого automated AC укажи существующий CHECK-ID и добавь check с тем же ID.
5. Собери проектный runner image, загрузи его в локальный rootless Podman и замени примерный image reference на полный immutable sha256 digest.
6. Замени REPLACE_WITH_PROJECT_TEST_COMMAND на конкретную команду проверок проекта. Не добавляй в контейнер host paths, secrets, socket mounts или сеть.
7. Для high/critical, production, security, данных, миграций и необратимых внешних эффектов установи risk_level и human_approval_required согласно схеме; high/critical всегда требуют human approval.
8. Проверь оба файла по JSON Schema до передачи их в Claw.

Шаблоны намеренно содержат фиктивный SHA и фиктивный image digest. Они проходят структурную проверку, но **не предназначены для запуска** до замены значений. Команда-плейсхолдер также должна быть заменена.

## Согласованность

- task_id, acceptance_contract_id/id, repository.url и repository.revision должны совпадать.
- acceptance_criteria должны совпадать посимвольно.
- Каждый automated AC должен ссылаться на существующий CHECK-ID.
- Каждый check должен ссылаться на один или несколько AC через criterion_ids.
- Контракт создаётся и фиксируется до запуска агентов; Implementer и Test Engineer не имеют права менять его.
- Команды command/metric выполняются только внутри rootless Podman/VM. До закрытия No-Go из WORKFLOW_MVP_SPEC.md не запускай недоверенный код.
