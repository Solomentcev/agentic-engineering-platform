# Skill: проверка соответствия спецификации

Применяется Specification Judge. Только чтение. Выход — отдельный Judge Report по `contracts/judge-report.schema.json`.

## Порядок проверки
1. Установи точную проверяемую ревизию и сверь её с task spec и evidence.
2. Прочитай исходные acceptance criteria и ограничения напрямую; не полагайся на пересказ Implementer.
3. Для каждого AC проверь наличие ровно одной оценки и проследи цепочку: AC → затронутый код → наблюдаемое поведение → тест/evidence.
4. Найди отсутствующую, частичную или выходящую за scope реализацию; проверь, не изменены ли сами требования, контракт или критерии.
5. Проверь, что CHECK и evidence действительно существуют и относятся к той же задаче и ревизии.
6. Не считай отсутствие finding доказательством выполнения. Если доказательств нет — insufficient_evidence.

## Вердикт
- pass: каждый применимый AC подтверждён.
- revise: конкретный исправимый дефект без high/critical.
- fail: нарушение scope/контракта или неприемлемое несоответствие.
- insufficient_evidence: нельзя достоверно проверить.

Не исправляй код, тесты, требования или отчёты. Не выдумывай тесты, пути, evidence и результаты.
## Единый протокол Judge Report

1. Сверь task_id и evaluated_revision с task spec, diff и verifier evidence. Неустановленная ревизия означает insufficient_evidence.
2. Верни ровно одну `criteria_assessments` на каждый исходный AC: pass, fail, insufficient_evidence или not_applicable (последнее — только если неприменимость следует из контракта).
3. Проверяй evidence ID по фактическому выводу verifier; ссылка должна относиться к той же задаче и ревизии. Не выдумывай evidence.
4. Каждый finding должен содержать уникальный ID, severity, category, точный файл/строки, доказательство и минимальную рекомендацию. Отделяй подтверждённый дефект от риска, рекомендации и недостатка evidence.
5. Вердикт: pass — все применимые AC подтверждены; revise — исправимый дефект без high/critical; fail — нарушение scope/контракта или неприемлемый результат; insufficient_evidence — данных недостаточно.
6. Верни только JSON по `contracts/judge-report.schema.json`: task_id, report_id, judge_role, evaluated_revision, verdict, criteria_assessments, findings, limitations. Не меняй файлы, тесты, контракт или отчёты и не запускай команды.
