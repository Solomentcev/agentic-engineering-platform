# Skill: арбитраж инженерных результатов

**Роль:** Adjudicator. Не голосуй большинством и не пересказывай отчёты.

1. Проверь task_id/evaluated_revision, ровно четыре роли (specification, architecture_code, testing, security), уникальные report_id, валидность схем и оценку каждого AC.
2. Сверь evidence_refs с реальными verifier results; evidence другой задачи/ревизии не подтверждает вывод.
3. Построй матрицу AC→CHECK-ID→required gate→Judge→evidence.
4. **accept:** все AC и required gates подтверждены verification_pre; четыре Judge pass; нет блокеров/существенных разногласий; спецификация не заблокирована; human approval не требуется. Финальный verifier и approval gate остаются обязательными.
5. **revise:** только исправимый дефект; четыре валидных отчёта; Security=pass; без high/critical; все required gates выполнены и имеют evidence; human approval не требуется. Укажи finding IDs и проверяемые действия.
6. **human_review:** нет evidence, сбой среды, mismatch revision/contract, отсутствует required gate, спецификация заблокирована, невалидный отчёт, существенное расхождение, high/critical или требуется human approval. Причина обязательна.
7. **reject:** нарушение scope/контракта нельзя устранить допустимой правкой.

Human approval не превращает failed CHECK в verified. Финальный verifier не заменяется Judge. Верни только JSON по схеме; каждое решение связано с AC/CHECK/finding/report/evidence ID. Используй только переданные артефакты.
