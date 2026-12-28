# Оценка эффективности

Claw Orchestrator ведёт собственный durable run ledger и evidence bundle. Платформа использует штатные сведения Claw и не поддерживает отдельный JS-сборщик или дублирующее хранилище runtime-метрик.

## Runtime-метрики Claw

Из run ledger и состояния workflow доступны:
- длительность и время прохождения этапов;
- завершённость и outcome: verified, refuted или unverified;
- движки, модели, версии CLI и затраты;
- попытки, повторы, возобновления и события;
- Judge outputs, human gates и ссылки на evidence.

Unverified не трактуется как успех.

## Post-release метрики

Claw не знает, обнаружены ли дефекты после интеграции, был ли rollback и сколько ресурсов ушло на сопровождение. После выпуска ответственный фиксирует эти данные в JSON по `contracts/release-outcome.schema.json`.

```json
{
  "release_id": "REL-001",
  "run_id": "claw-run-id",
  "task_id": "TASK-001",
  "status": "released",
  "released_at": "2026-12-28T15:00:00Z",
  "release_reference": "https://github.com/owner/repository/pull/123",
  "pre_release_defects": 2,
  "escaped_defects": 0,
  "maintenance_hours": 1.5,
  "maintenance_cost": 120,
  "currency": "EUR"
}
```

## Расчёт метрик

- Cycle time — wall-clock интервал от создания run до завершения/остановки; отдельно считай active execution по длительностям узлов и human wait по времени между входом и ответом на human gates. Не смешивай время ожидания человека с временем работы агентов.
- Review latency — интервал от старта первого Judge до завершения Adjudicator; дополнительно сохраняй длительность каждого Judge, чтобы видеть узкое место.
- Runtime cost — фактические затраты run из Claw ledger; сравнивай только сопоставимые задачи и модели.

Формулы post-release:
- Defect escape rate = escaped_defects / (pre_release_defects + escaped_defects).
- Rollback rate = rolled_back / (released + rolled_back); not_released исключается из знаменателя.
- Maintenance effort — часы сопровождения.
- Maintenance cost агрегируется отдельно по валюте.

Шаблон записи: templates/release-outcome.template.json. Отсутствующие данные остаются неизвестными, а не подменяются нулём. Значение 0 допустимо только когда отсутствие дефектов/затрат действительно измерено.
