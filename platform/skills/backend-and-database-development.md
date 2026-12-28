# Backend и базы данных

**Применение:** Implementer при изменении API, backend, SQL/ORM, схемы или миграций. Используй только подтверждённый manifest-ами стек.

1. Подтверди версии языка, framework, build tool, ORM, driver и СУБД. Проследи маршрут: endpoint/consumer/job → auth/validation → service/domain → transaction → repository/SQL/external call → response.
2. Найди существующие DTO, exception mapping, transaction boundaries, query patterns, migrations и тестовые аналоги. Проверь callers и serialization.
3. **API:** сохрани методы, поля, nullability, status/error и serialization contracts; breaking change требует отдельного AC и плана совместимости.
4. **SQL/ORM:** параметры вместо конкатенации; проверь join cardinality, N+1, pagination/order, predicates/indexes, объём чтения и constraints.
5. **Transactions:** определи атомарную бизнес-операцию, rollback и partial failure. Внешний HTTP-вызов не становится частью DB-транзакции.
6. **Concurrency:** проверь lost update, unique race, isolation/locking, duplicate execution и idempotency, если путь допускает повторы.
7. **Migrations:** совместимость старой/новой версии; expand → migrate/backfill → contract; lock/downtime/recovery. Не переписывай применённые миграции и не делай destructive change без human approval.

Приёмка: минимальный diff; PLAN/AC на каждый файл; явно указаны влияние на API/данные, миграция, совместимость и непроверенное.