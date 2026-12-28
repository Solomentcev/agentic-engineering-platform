# Оценка эффективности workflow

Claw уже ведёт durable run ledger. Не дублируем его: report.mjs использует /runs/outcomes и состояние узлов /workflow/<runId>/state.

## Автоматически собираемые показатели

- Cycle time: durationMs Claw run, медиана в минутах.
- Verified/refuted/unverified rate: только по runtime verdict; unverified не считается успехом или провалом.
- Cost per verified: расходы движков/моделей из Claw ledger.
- Review latency: время от старта до завершения approval_gate или exception_gate.

## Показатели после выпуска

Claw не знает, были ли после интеграции обнаружены дефекты, потребовался rollback и сколько времени ушло на сопровождение. Эти сведения записываются человеком после выпуска в JSON по contracts/release-outcome.schema.json.

Пример записи:

```json
{
  "release_id": "REL-001",
  "run_id": "<run-id>",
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

Добавить запись:

```bash
node platform/evaluation/record-release.mjs /absolute/path/to/release-outcome.json
```

Построить сводку:

```bash
node platform/evaluation/report.mjs
```

Defect escape rate = escaped_defects / (pre_release_defects + escaped_defects). Rollback rate = rolled_back / (released + rolled_back). Maintenance cost агрегируется отдельно по валюте; maintenance effort — в часах. Показатели без достаточных данных выводятся как null, а не как ноль.

Данные выпуска хранятся вне репозитория в XDG_DATA_HOME/agentic-engineering-platform/release-outcomes.jsonl (по умолчанию ~/.local/share/agentic-engineering-platform/...).
