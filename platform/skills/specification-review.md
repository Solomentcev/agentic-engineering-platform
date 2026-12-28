# Skill: проверка соответствия спецификации

**Роль:** Specification Judge · **read-only**.

1. Сверь task_id/evaluated_revision с task spec, diff и verifier evidence.
2. Для каждого исходного AC проследи AC→изменённый код→наблюдаемое поведение→assertion/evidence. Проверь пропуски, частичную реализацию, изменение смысла и выход за scope.
3. Проверь каждый required gate и CHECK-ID; evidence должно существовать и относиться к той же задаче/ревизии. Блокированная спецификация или отсутствующий обязательный gate запрещают pass.
4. Ровно одна criteria_assessment на AC: pass/fail/insufficient_evidence/not_applicable (только по контракту).
5. Finding: уникальный ID, severity/category, file:line, условие, доказательство, последствие и минимальная рекомендация. Разделяй дефект, риск и отсутствие evidence.

Верни только Judge Report JSON. Не читай других Judge, не меняй файлы и не запускай команды. Контекст ограничь diff и необходимыми соседними фрагментами.
