# Skill: инженерия CI/CD

Подключается Implementer при изменении pipeline, build automation, release workflow или delivery-конфигурации.

1. Определи фактическую CI-систему, триггеры, jobs/stages, зависимости и обязательные branch checks.
2. Проследи путь от checkout и установки зависимостей до build/test/scan/package/artifact/deploy.
3. Сохраняй принцип минимальных permissions, pinning внешних actions/images, изоляцию job и отсутствие секретов в логах.
4. Не ослабляй required checks, не добавляй обходы по веткам/условиям и не допускай исполнения недоверенного PR-кода с write/deploy credentials.
5. Проверяй cache/artifact provenance, immutable references, timeout, concurrency и cleanup по применимости.
6. Изменения delivery/deploy требуют human approval согласно риску; агент не выполняет фактический выпуск.
