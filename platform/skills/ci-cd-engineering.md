# Инженерия CI/CD и цепочки поставки

**Применение:** Implementer при изменении build, pipeline, scan, artifact, release или deployment.

## Процедура
1. Найди pipeline definitions, triggers, reusable workflows, environments, branch rules и permissions. Проследи checkout → dependency resolution → build → tests → scans → artifact → deploy.
2. Для каждого job определи: кто запускает, какой код исполняется, какие permissions/secrets доступны, куда можно отправить данные.
3. Минимизируй permissions на уровне job. Недоверенный PR/fork код не должен получать write/deploy credentials. Секреты передавай только шагам, которым они нужны.
4. Фиксируй сторонние actions/plugins/images на immutable commit SHA/digest, если платформа поддерживает; проверяй provenance и источник артефакта.
5. Кэшируй только безопасные пути; исключай токены и данные между trust boundaries. Установи timeout, concurrency/cancel policy и cleanup.
6. Не удаляй required checks, не добавляй skip/continue-on-error для обязательных gates, не маскируй ошибки и не допускай deploy из непроверенной ветки.
7. Изменения release/deploy/production должны иметь явный human approval и rollback/abort criteria.

## Проверка
Свяжи изменённые jobs с AC/CHECK-ID. Проверь отрицательный сценарий: job должен завершиться ошибкой при провале обязательного шага. Не утверждай, что branch protection или секреты настроены, если это не видно в repo/API evidence. Не запускай deploy.