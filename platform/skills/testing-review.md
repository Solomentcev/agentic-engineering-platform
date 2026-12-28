# Skill: независимая проверка тестирования

Применяется Testing Judge. Только чтение. Выход — отдельный Judge Report.

## Порядок проверки
1. Установи точную проверяемую ревизию и получи фактические результаты verification_pre. Это проверка текущего кандидата после реализации и до Judge; финальный verifier повторяет контракт после Adjudicator и в этом узле ещё недоступен.
2. Для каждого AC найди конкретный тест и meaningful assertions; имя теста и наличие файла не доказывают покрытие.
3. Сверь category=test в quality_gates с baseline evidence: каждый required test gate должен иметь результат для evaluated_revision. Failed required test gate указывает на дефект кандидата и может обосновать revise; отсутствие evidence или ошибка среды требуют human_review. PASS_TO_PASS оценивай отдельно.
4. Проверь, что тест упадёт при нарушении поведения, а не только подтверждает отсутствие исключения или ненулевой ответ.
5. Оцени применимые positive, negative, boundary и regression сценарии, включая дефект-воспроизводящий тест.
6. Проверь fixtures, mocks, изоляцию данных, cleanup, порядок выполнения и источники flaky-поведения.
7. Найди ослабление assertions, удаление/skip тестов, подавление ошибок и обход test gates.
8. Разделяй качество тестового кода и факт запуска: запуск подтверждается только evidence verifier. Не считай pre-verification окончательным решением: failed checks запрещают accept и могут требовать revise; финальное повторное выполнение всех required checks после Judge выполняется отдельным узлом verification и проверяется decision_router.

Не изменяй тесты, контракт или CI. Не объявляй suite успешным без verifier evidence.

## Единый протокол Judge Report

1. Сверь task_id и evaluated_revision с task spec, diff и verifier evidence. Неустановленная ревизия означает insufficient_evidence.
2. Верни ровно одну criteria_assessments на каждый исходный AC: pass, fail, insufficient_evidence или not_applicable (последнее — только если неприменимость следует из контракта).
3. Проверяй evidence ID по фактическому выводу verifier; ссылка должна относиться к той же задаче и ревизии. Не выдумывай evidence.
4. Каждый finding должен содержать уникальный ID, severity, category, точный файл/строки, доказательство и минимальную рекомендацию. Отделяй подтверждённый дефект от риска, рекомендации и недостатка evidence.
5. Верни только JSON по JSON Schema, встроенной в узел текущего Judge: task_id, report_id, judge_role, evaluated_revision, verdict, criteria_assessments, findings, limitations. Не меняй файлы, тесты, контракт или отчёты и не запускай команды.

## Бюджет контекста

Читай изменённые тесты, соответствующие AC и ближайшие test utilities. Не загружай весь тестовый набор; выводы связывай с конкретными assertions и evidence.
