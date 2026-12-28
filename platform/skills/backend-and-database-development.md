# Skill: backend- и database-разработка

**Подключение:** Implementer при backend/API/SQL/ORM/schema changes.

Подтверди версии языка/runtime/framework/build tool/ORM/driver/СУБД по manifests. Проследи API/message/job→validation/auth→domain logic→transaction→persistence/external effect→response. Найди существующие DTO, error handling, transaction boundaries, repository patterns и миграции.

Сохраняй API/serialization/error contracts и совместимость, если AC не требует обратного. Для Spring проверяй DI/bean lifecycle, validation, security chain и transaction boundary в затронутом пути. Для SQL/ORM — параметры, constraints, индексы, N+1 и объём чтения. Для миграций — порядок, совместимость старой/новой версии и recovery. Для concurrency — isolation, locking, lost updates, deadlocks и retry semantics. Не добавляй слой/библиотеку без причины.

Готовность: минимальный diff, каждый файл связан с PLAN/AC; отдельно указаны миграции, совместимость и непроверенное. Не удаляй данные и не переписывай историю миграций без явного scope и human approval.
