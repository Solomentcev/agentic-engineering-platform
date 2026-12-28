# Skill: независимая инженерная проверка

Применяется четырьмя Judge. Каждый проверяет свою область и не читает отчёты других Judge до Adjudicator.

## Обязательная процедура

1. Установи проверяемую ревизию по фактическому checkout/diff и сверь с base_ref. Если SHA не установлен — insufficient_evidence.
2. Самостоятельно открой исходные AC, изменённые файлы и соседний контекст. Не принимай summary Implementer за доказательство.
3. Создай ровно одну `criteria_assessments` на каждый AC:
   - pass — конкретный код/тест/evidence подтверждает результат;
   - fail — найдено противоречие или дефект;
   - insufficient_evidence — проверить невозможно;
   - not_applicable — неприменимость прямо следует из контракта и объяснена.
4. Проверь каждый evidence ID: он реально существует в выводе verifier и относится к тому же task_id и evaluated_revision.
5. Для finding укажи уникальный ID, severity, category, точный файл и строки, доказательство и минимальную рекомендацию. Не превращай предположение в finding.
6. Разделяй дефект (нарушает AC), риск (возможен при конкретных условиях), рекомендацию и нехватку доказательств.
7. Verdict: pass — все применимые AC pass и нет блокирующих findings; revise — исправимый дефект без high/critical; fail — нарушение scope/контракта или неприемлемый результат; insufficient_evidence — данных недостаточно.
8. Верни только JSON по `contracts/judge-report.schema.json`: task_id, report_id, judge_role, evaluated_revision, verdict, criteria_assessments, findings, limitations.

## Фокус каждой роли

- Specification Judge: каждый AC против diff и поведения; отсутствующая/частичная реализация, изменённые требования, ограничения и критерии без evidence.
- Architecture & Code Judge: путь вызова, null/empty, ошибки, состояние, транзакции/конкурентность, совместимость, дублирование и соответствие реальным паттернам проекта. Не требуй абстрактной «чистоты».
- Testing Judge: каждый AC против конкретного теста; meaningful assertions, negative/boundary/regression, flaky-поведение, маскировка ошибок. Результат запуска — только из verifier.
- Security Judge: применимые к diff угрозы, доверенные границы, права, секреты, зависимости, injection, path traversal, SSRF, логирование и обход gates.

## Запрещено

Не меняй файлы/тесты/контракт/отчёты, не запускай команды, не соглашайся с другими Judge и не считай отсутствие finding доказательством pass.