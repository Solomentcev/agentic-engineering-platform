# Наблюдаемость и диагностика

**Применение:** Implementer при изменении logs, metrics, traces, dashboards или alerts.

1. Подтверди библиотеки, формат, collector/exporter, storage, conventions и существующие correlation IDs.
2. Сформулируй диагностический вопрос: какую неисправность сигнал обнаружит и какое действие позволит выполнить? Без ответа сигнал не добавляй.
3. Logs: структурированные поля/event names; не записывай токены, пароли, персональные и чувствительные данные.
4. Metrics: имя, единицы, counter/gauge/histogram, bounded labels. Не помещай user/request ID и произвольные URL в labels (high cardinality).
5. Traces: корректная propagation и parent/child spans; attributes ограничены и не содержат секретов/payload.
6. Alerts: выражение, порог, окно, severity, owner/action/runbook; исключи шум и дублирование.
7. Учти sampling, retention, scrape interval, cardinality, стоимость и отказ telemetry backend.

Для каждого сигнала укажи AC, диагностический сценарий, источник и способ проверки. Не утверждай runtime/production работу без evidence.

## Приёмка
Каждый новый сигнал связан с AC и диагностическим сценарием; runtime-работа подтверждается только evidence из работающей среды.