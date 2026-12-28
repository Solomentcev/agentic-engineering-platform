# Skill: арбитраж инженерных результатов

Применяется Adjudicator. Не пересказывай четыре отчёта и не голосуй большинством. Решение должно следовать из проверяемых данных.

## Сверка входов

1. Получи спецификацию, caller-owned acceptance contract copy, verification_pre и четыре Judge report. Важно: verification_pre — acceptance-проверка текущего кандидата после Implementer/Test Engineer, но до Judge. Финальная verification повторяется после Judge/Adjudicator и ему ещё недоступна.
2. Проверь одинаковые task_id и evaluated_revision во всех артефактах; revision должна совпадать с проверяемым diff.
3. Проверь состав Judge: ровно specification, architecture_code, testing, security. Для каждого отчёта проверь report_id, роль, схему и наличие оценки каждого AC.
4. Сверь evidence_refs с реальными evidence verifier. Несуществующая ссылка или ссылка на другую ревизию не подтверждает вывод.
5. Построй матрицу: AC → CHECK result → quality_gate category → Specification Judge → Architecture & Code Judge → Testing Judge → Security Judge. Проверь каждый required quality_gate по CHECK-ID и evidence на той же ревизии.

## Решение

- Любой failed required CHECK в verification_pre запрещает accept, но может привести к revise, если дефект исправим, все четыре отчёта валидны, Security=pass, нет high/critical и human approval не требуется. Отсутствие evidence, ошибка среды, несовпадение ревизии/контракта или признаки tampering требуют human_review.
- Отсутствующий required quality_gate в контракте или specification_blocked=true/непустой blocking_questions запрещает accept; это требует human_review.
- Для изменений поведения required test gate должен быть verified; для исходного кода — применимые lint/SAST/secret_scan; для dependency manifests/lockfiles — dependency_scan; для build/CI — build/policy.
- Отсутствующий/невалидный отчёт, несовпадение task/revision или недостаток evidence → human_review.
- Любой critical/high security или correctness finding → human_review, не автоматический revise.
- Провал Security Judge, существенное расхождение Judge или human_approval_required=true в спецификации → human_review.
- revise разрешён только при четырёх валидных отчётах, security=pass, без high/critical, все применимые required gates исполнены и имеют валидное evidence (даже если проверка выявила исправимый дефект), specification_blocked=false, blocking_questions пуст и нет обязательного human approval. В required_actions укажи точные finding IDs и ожидаемый результат исправления.
- reject — результат выходит за scope или риск нельзя устранить допустимой правкой.
- accept — каждый required CHECK verified в verification_pre, все четыре Judge pass по каждому применимому AC, required quality_gates присутствуют, нет блокирующих findings/разногласий, evidence относится к одной ревизии, specification_blocked=false и human approval не требуется. Это только решение Judge/adjudication; окончательный accept невозможен до успешного повторного финального verifier и approval_gate.
- human_review требует непустой human_approval_reason. Решение человека не превращает failed check в verified и не разрешает доставку автоматически.

## Выход

Верни только JSON по JSON Schema, встроенной в узел adjudication: decision, judge_reports, judge_roles, rationale, agreements, disagreements, blocking_findings, required_actions, evidence_refs, human_approval_required и при необходимости human_approval_reason.

Каждое решение ссылается на CHECK-ID, AC-ID, finding ID, report ID или evidence ID. «В целом хорошо» и «большинство согласно» недопустимы.

## Бюджет контекста

Не перечитывай весь репозиторий. Работай с task spec, quality_gates, четырьмя отчётами, verifier evidence и точными finding refs; сверяй только необходимые исходные фрагменты.
