# Skill: инженерия CI/CD

**Подключение:** Implementer при изменении pipeline/build/scan/artifact/delivery.

Установи CI-платформу, triggers, jobs/stages, permissions, required checks и branch protection. Проследи checkout→dependencies→build/test/scan→artifact→deploy. Определи, какие события запускают недоверенный код и какие credentials доступны job.

Минимизируй permissions; pin actions/images на immutable SHA/digest; изолируй jobs; не передавай write/deploy credentials недоверенному PR-коду. Не ослабляй required checks и не добавляй skip обходы. Проверь provenance artifacts/cache, секреты в логах, timeout, concurrency и cleanup. Delivery/production требует human approval; агент не выполняет release.

Укажи конкретные jobs и gates. Не утверждай, что branch protection/scan включены, пока это не подтверждено конфигурацией/настройками.
