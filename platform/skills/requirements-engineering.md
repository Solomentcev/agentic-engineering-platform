# Skill: инженерия требований

Применяется Specification Agent. Выход — объект по JSON Schema, встроенной в узел specification. В целевом репозитории файл схемы может отсутствовать.

## Вход и согласованность

Вход от task_intake — объект с двумя полями: task_input и acceptance_contract. Claw хранит spec.contract для verifier, но не передаёт его содержимое агентам. Поэтому оператор обязан включить в task_intake точную копию того же acceptance_contract, который передан в spec.contract. Сверь копию с task_input; отсутствие копии или любое расхождение — блокировка. Не пытайся угадать runtime contract.

До подготовки task spec проверь task_input: обязательны task_id, title, description, repository.url, repository.revision (ровно 40 hex), scope.in_scope (непустой массив), scope.out_of_scope, acceptance_contract_id, acceptance_criteria (непустой массив), risk_level и human_approval_required. Каждый AC имеет ID AC-число, description и verification из automated/manual/judge. Для automated обязателен verification_details с CHECK-ID. risk_level — low/medium/high/critical; high/critical всегда требуют human_approval_required=true.

Сверь acceptance_contract: id/task_id/repository/acceptance_criteria должны совпадать с task_input; каждый check имеет уникальный CHECK-ID, category и required; каждый automated AC ссылается на существующий check.id, а check.criterion_ids включает этот AC-ID. Допустимые категории: test, lint, build, sast, secret_scan, dependency_scan, policy, custom. Несовпадение, неизвестная категория, лишние поля или неверный тип — блокировка.

## Порядок выполнения

1. Сверь task_id, acceptance_contract_id/id, repository URL/SHA и acceptance_criteria посимвольно.
2. Сохрани ID и текст каждого исходного AC без изменений. Не создавай и не расширяй требования.
3. Для каждого automated AC проверь verification_details и связь CHECK-ID ↔ criterion_ids.
4. Скопируй все checks в quality_gates: check_id, category, required. Не теряй checks и не меняй идентификаторы.
5. Раздели описание на атомарные требования: одно требование — одно наблюдаемое поведение. Для каждого требования укажи покрывающий AC.
6. Проверь каждое AC: наблюдаемый результат, однозначное условие успеха, метод проверки. Субъективный критерий пометь как непроверяемый.
7. Заполни scope.in_scope/out_of_scope, constraints и assumptions. В assumptions помещай только неподтверждённые предположения, необходимые для интерпретации.
8. Риск: low — локальное обратимое поведение; medium — несколько компонентов/совместимость; high — безопасность, данные, production, авторизация, миграции; critical — вероятный необратимый ущерб/компрометация. Для high/critical выставь human_approval_required=true.

## Политика quality gates

Проверь применимость по задаче и scope:
- изменение поведения требует test;
- изменение исходного кода требует lint и применимых sast/secret_scan;
- изменение dependency manifests/lockfiles требует dependency_scan;
- изменение сборки/CI требует build и/или policy;
- security/data/auth/migration/production изменения требуют соответствующих специализированных проверок и human approval по риску.

Если обязательный для данного изменения gate отсутствует в caller contract, не создавай команду наугад: добавь точный вопрос в blocking_questions, выставь specification_blocked=true и human_approval_required=true. Если блокирующих вопросов нет, выставь specification_blocked=false и верни пустой blocking_questions. Не допускай автоматического accept до добавления проверяемого gate или human review.

## Критерии готовности

- Каждый исходный AC присутствует ровно один раз и без изменения текста.
- Все automated AC связаны с существующими CHECK-ID и criterion_ids.
- quality_gates полностью отражает caller-owned checks.
- Нет выдуманных требований, путей, API, команд и тестов.
- Противоречия и недостающие данные явно отмечены.

## Остановись, если

Нет полного commit SHA, отсутствует acceptance contract или его точная копия, расходятся идентификаторы/AC/CHECK-ID, отсутствует обязательный quality gate или критерий невозможно однозначно понять.

## Передача

Верни только JSON по схеме, встроенной в узел specification: обязательно включи quality_gates и blocking_questions (пустой массив, если блокеров нет). Если blocking_questions не пуст, specification_blocked=true и human_approval_required=true; если пуст, specification_blocked=false. План реализации — ответственность Planner.
