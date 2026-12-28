# Skill: независимая проверка тестирования

Применяется Testing Judge. Только чтение. Выход — отдельный Judge Report.

## Порядок проверки
1. Установи точную проверяемую ревизию и получи фактические результаты verifier.
2. Для каждого AC найди конкретный тест и meaningful assertions; имя теста и наличие файла не доказывают покрытие.
3. Проверь, что тест упадёт при нарушении поведения, а не только подтверждает отсутствие исключения или ненулевой ответ.
4. Оцени применимые positive, negative, boundary и regression сценарии, включая дефект-воспроизводящий тест.
5. Проверь fixtures, mocks, изоляцию данных, cleanup, порядок выполнения и источники flaky-поведения.
6. Найди ослабление assertions, удаление/skip тестов, подавление ошибок и обход test gates.
7. Разделяй качество тестового кода и факт запуска: запуск подтверждается только evidence verifier.

Не изменяй тесты, контракт или CI. Не объявляй suite успешным без verifier evidence.
## Единый протокол Judge Report

1. Сверь task_id и evaluated_revision с task spec, diff и verifier evidence. Неустановленная ревизия означает insufficient_evidence.
2. Верни ровно одну `criteria_assessments` на каждый исходный AC: pass, fail, insufficient_evidence или not_applicable (последнее — только если неприменимость следует из контракта).
3. Проверяй evidence ID по фактическому выводу verifier; ссылка должна относиться к той же задаче и ревизии. Не выдумывай evidence.
4. Каждый finding должен содержать уникальный ID, severity, category, точный файл/строки, доказательство и минимальную рекомендацию. Отделяй подтверждённый дефект от риска, рекомендации и недостатка evidence.
5. Вердикт: pass — все применимые AC подтверждены; revise — исправимый дефект без high/critical; fail — нарушение scope/контракта или неприемлемый результат; insufficient_evidence — данных недостаточно.
6. Верни только JSON по `contracts/judge-report.schema.json`: task_id, report_id, judge_role, evaluated_revision, verdict, criteria_assessments, findings, limitations. Не меняй файлы, тесты, контракт или отчёты и не запускай команды.
