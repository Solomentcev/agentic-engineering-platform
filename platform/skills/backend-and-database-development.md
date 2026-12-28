# Backend и базы данных

**Применение:** Implementer при изменении API, backend-логики, SQL, ORM, схемы или миграций. Применяй только подтверждённый стек из manifest.

## Исследование до изменения
1. Подтверди язык/runtime/framework/build tool/ORM/driver/СУБД по manifest и CI. Не угадывай версии.
2. Проследи конкретный маршрут: controller/consumer/job → auth/validation → service/domain → transaction → repository/SQL/external call → response.
3. Найди существующие DTO, exception mapping, transaction annotations, query conventions, migrations и тестовые аналоги. Проверь вызывающих клиентов и сериализацию.

## Реализация
- API: сохраняй методы, поля, nullability, status/error formats и serialization; breaking change требует отдельного AC и плана совместимости.
- Validation: проверяй границы на сервере; не полагайся на UI. Различай отсутствующее, null, пустое и некорректное значение.
- SQL/ORM: параметры вместо конкатенации; проверь join cardinality, N+1, pagination/order, индексы по фактическим predicates, объём выборки и constraints.
- Transactions: охвати одной транзакцией только атомарную бизнес-операцию; проверь rollback и внешние эффекты. Не считай вызов внешнего API транзакционным.
- Concurrency: проверь lost update, unique race, isolation/locking, повтор команды и idempotency key там, где это требуется.
- Migrations: совместимость старой и новой версии приложения; expand → migrate/backfill → contract. Учитывай lock/downtime/rollback. Не удаляй/переписывай применённую миграцию и не выполняй destructive migration без human approval.

## Приёмка
Минимальный diff; каждый файл связан с PLAN/AC. Укажи влияние на API/данные, миграцию, обратную совместимость и непроверенные сценарии. Не заявляй о тестах без verifier evidence.