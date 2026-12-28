# Выполнение назначенной инженерной задачи

**Роли:** Implementer (production code) и Test Engineer (tests). Выполняй только назначенную роль и PLAN scope.

## Подготовка
1. Сверь task_id, base SHA, scope, ограничения, локальные инструкции и текущий diff. При несовпадении остановись.
2. Открой affected_paths и только необходимые соседние вызовы/типы/тесты. Найди аналогичную реализацию в проекте.
3. Зафиксируй AC, исходное поведение и минимальную точку изменения. Не трогай unrelated files, контракты, CI/security gates и защищённые тесты вне явного scope.
4. Не добавляй библиотеку/слой, если задачу решает существующий механизм. Не запускай недоверенный код вне harness.

## Implementer
1. Проследи вход → validation/auth → domain logic → state/transaction → external effect → response.
2. Проверь относящиеся к AC null/empty, invalid input, error path, повторный вызов, транзакции и concurrency.
3. Сохрани API, serialization, error format и data compatibility, если breaking change не задан AC.
4. Внеси минимальный diff; каждый файл свяжи с PLAN-ID и AC-ID.
5. Проверь diff на выход за scope, случайные изменения, секреты, лишние зависимости и обход gates.

## Test Engineer
1. Сопоставь AC с существующими тестами и assertions; сначала расширяй подходящий тест.
2. Выбери минимальный уровень, ловящий дефект: unit (логика), component (граница модуля), integration (БД/очередь/протокол), E2E (критичный сквозной путь).
3. Для каждого нового сценария определи Arrange → Act → Assert, AC-ID/CHECK-ID и причину выбора.
4. Assert проверяет наблюдаемое поведение/побочный эффект и падает при удалении поведения. Не проверяй только mock-вызов или private implementation.
5. Используй существующие fixtures; данные детерминированы, тесты изолированы, cleanup гарантирован. Не используй sleep, порядок запуска и flaky retries.
6. Не ослабляй assertions и не подменяй production semantics тестовой конфигурацией.

## Передача
Repair loop меняет только finding IDs. Передай PLAN-ID → файлы → изменение/тест → AC/CHECK → ограничения. Запуск и статус фиксирует verifier; не заявляй о тестах без evidence.