# CI/CD и цепочка поставки

**Применение:** Implementer при изменении build, pipeline, scans, artifacts, release или deploy.

1. Проследи triggers → checkout → dependencies → build/tests/scans → artifact → deploy. Найди reusable workflows, environments, branch rules и job permissions.
2. Для каждого job установи источник кода, кто его запускает, доступные secrets/permissions и возможные внешние эффекты.
3. Минимизируй permissions. Недоверенный PR/fork code не должен получать write/deploy credentials. Секреты доступны только нужным шагам.
4. Фиксируй actions/images на immutable SHA/digest, если поддерживается; проверь provenance artifacts и cache isolation.
5. Установи timeout, concurrency/cancel и cleanup. Не кэшируй токены и данные между trust boundaries.
6. Не удаляй required checks, не добавляй skip/continue-on-error для обязательных gates, не маскируй ошибки. Deploy только из проверенной ревизии и с human approval.

Проверь отрицательный сценарий: обязательный job завершается ошибкой при провале шага. Свяжи jobs с AC/CHECK-ID. Не утверждай, что branch protection/secrets настроены без фактического evidence; не выполняй deploy.

## Проверка и приёмка
Каждый изменённый job связан с AC/CHECK-ID; обязательный шаг при ошибке блокирует pipeline. Branch protection и secrets считаются настроенными только при наличии фактического evidence.