# Skill: проверка соответствия спецификации

Применяется Specification Judge. Только чтение. Выход — отдельный Judge Report по JSON Schema, встроенной в узел текущего Judge.

## Порядок проверки
1. Установи точную проверяемую ревизию и сверь её с task spec и evidence.
2. Прочитай исходные acceptance criteria и ограничения напрямую; не полагайся на пересказ Implementer.
3. Для каждого AC проверь наличие ровно одной оценки и проследи цепочку: AC → затронутый код → наблюдаемое поведение → тест/evidence.
4. Найди отсутствующую, частичную или выходящую за scope реализацию; проверь, не изменены ли сами требования, контракт или критерии.
5. Если specification_blocked=true или blocking_questions в task spec не пуст, verdict не может быть pass; зафиксируй insufficient_evidence и причину. Сверь quality_gates с verifier evidence: каждый required gate должен иметь реальный результат для той же задачи и ревизии. Проверь, что все automated AC связаны с CHECK-ID и evidence.
6. Для code changes проверь применимость test/lint/SAST/secret_scan; для dependency changes — dependency_scan; для build/CI changes — build/policy. Отсутствующий применимый required gate означает insufficient_evidence, а не pass.
7. Не считай отсутствие finding доказательством выполнения.

## Вердикт
- pass: каждый применимый AC и required quality gate подтверждены.
- revise: конкретный исправимый дефект без high/critical.
- fail: нарушение scope/контракта или неприемлемое несоответствие.
- insufficient_evidence: данных недостаточно.

## Единый протокол Judge Report

1. Сверь task_id и evaluated_revision с task spec, diff и verifier evidence. Неустановленная ревизия означает insufficient_evidence.
2. Верни ровно одну criteria_assessments на каждый исходный AC: pass, fail, insufficient_evidence или not_applicable (последнее — только если неприменимость следует из контракта).
3. Проверяй evidence ID по фактическому выводу verifier; ссылка должна относиться к той же задаче и ревизии. Не выдумывай evidence.
4. Каждый finding должен содержать уникальный ID, severity, category, точный файл/строки, доказательство и минимальную рекомендацию. Отделяй подтверждённый дефект от риска, рекомендации и недостатка evidence.
5. Верни только JSON по JSON Schema, встроенной в узел текущего Judge: task_id, report_id, judge_role, evaluated_revision, verdict, criteria_assessments, findings, limitations. Не меняй файлы, тесты, контракт или отчёты и не запускай команды.

## Бюджет контекста

Читай исходные AC, diff, затронутые файлы и ближайший контекст. Не загружай весь репозиторий; проверяй каждое утверждение по точным путям/evidence и передавай короткие findings.
