# Воспроизводимая испытательная база

## Первый benchmark: SWE-bench Lite

Для первого сквозного испытания выбран SWE-bench Lite — фиксированный набор реальных GitHub issue/PR задач. Dataset содержит репозиторий, base commit и problem statement; также содержит gold patch, test patch, FAIL_TO_PASS и PASS_TO_PASS. Эти evaluator-only данные нельзя передавать агентам.

- Официальная страница: https://huggingface.co/datasets/SWE-bench/SWE-bench_Lite
- Руководство по структуре датасетов: https://github.com/SWE-bench/SWE-bench/blob/main/docs/guides/datasets.md
- Описание benchmark: https://www.swebench.com/SWE-bench/

Первый зафиксированный экземпляр: [django__django-11179](swe-bench-lite/django__django-11179/task.json). Dataset revision закреплена SHA `b0dde1093fe417d83b7184254edf8199c1f0dff5`, split `test`; base commit репозитория закреплён отдельно в manifest.

## Разделение данных

Агентам разрешено передавать только:
- instance_id;
- repository URL;
- точный base_commit;
- version;
- problem_statement.

Нельзя помещать в task_input, Project Context, prompts, worktree или обычные artifacts:
- gold patch;
- test_patch;
- FAIL_TO_PASS и PASS_TO_PASS;
- любые производные данные, раскрывающие скрытые проверки.

Эти поля принадлежат evaluator-side harness. Не добавляй их в репозиторий целевой задачи.

## Безопасный запуск проверки

1. Создай disposable clone целевого репозитория и checkout строго на base_commit из manifest.
2. Подготовь project-specific verifier image на основе зафиксированного benchmark environment; закрепи итоговый image digest.
3. Помести test_patch и test runner внутрь verifier image, а не в worktree и не в prompts.
4. Verifier должен копировать кандидат из /workspace во временный каталог контейнера, применять test_patch только к этой копии и выполнять FAIL_TO_PASS/PASS_TO_PASS. Не изменяй mounted worktree и не открывай evaluator files агенту.
5. Запускай verifier только через rootless Podman с профилем acceptance-contract и после успешного preflight. Сетевой доступ контейнеру не предоставляй.
6. Сохраняй evidence для каждого test gate, привязывая его к task_id, CHECK-ID, base/evaluated revision и image digest.

До закрытия No-Go из WORKFLOW_MVP_SPEC.md benchmark запуск запрещён. Наличие manifest не означает, что задача уже запущена или environment image подготовлен.

## Ограничения benchmark

SWE-bench измеряет решение issue по тестам, но не оценивает весь инженерный lifecycle. Отдельно оцениваются:
- корректность SDD и трассируемость AC;
- качество декомпозиции и планирования;
- независимость четырёх Judge и обоснованность Adjudicator;
- работа quality/security gates;
- human approval, recovery и отсутствие повторных внешних эффектов;
- cycle time, review latency, defect escape rate, rollback rate и maintenance effort.

Первый запуск — один фиксированный instance. Расширять набор задач следует только после воспроизводимого прохождения полного workflow. LB_Calc_Web и специально написанное одноразовое приложение не используются.
