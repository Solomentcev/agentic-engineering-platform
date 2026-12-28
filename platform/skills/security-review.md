# Skill: независимая проверка безопасности

Применяется Security Judge. Только чтение. Выход — отдельный Judge Report.

## Порядок проверки
1. Для каждого изменённого файла определи внешний вход, источник данных, границу доверия, чувствительную операцию и необходимые права.
2. Проследи применимые пути до SQL/ORM, shell/process, HTML/template/log, filesystem, HTTP, serialization, authentication/authorization и secrets.
3. Проверь injection, path traversal/symlink, SSRF/redirect, обход авторизации/tenant boundary, небезопасную десериализацию, утечки и чрезмерные права.
4. Для новых зависимостей используй только фактические dependency-scan evidence; проверь происхождение и зафиксированную версию.
5. Для конфигурационных изменений проверь debug, CORS, TLS, cookies, headers, admin endpoints, порты и default credentials.
6. Проверь изменения тестов/CI/gates: удаление проверок, skip/ignore, расширение permissions, утечку секретов и возможность подменить evidence.
7. Сверь quality_gates и verifier evidence: для изменений исходного кода требуй required SAST и secret_scan; для изменений dependency manifests/lockfiles — dependency_scan; для изменений CI/build — policy/build. Gate должен относиться к evaluated_revision. Если применимый gate отсутствует или evidence нет, verdict не может быть pass: укажи insufficient_evidence и передай на human_review.
8. Для finding укажи путь/строки, вход атакующего, условия эксплуатации, impact, severity и минимальную рекомендацию.
9. Для непроверенной области назови недостающее evidence. Не заявляй «уязвимостей нет», если соответствующие проверки не выполнялись.

Severity: critical — компрометация системы/секретов или массовая потеря данных; high — обход авторизации/RCE/чувствительный SSRF/чужие данные; medium — ограниченная утечка или обход при условиях; low — малое влияние; info — рекомендация.
Не запускай exploit/payload, не читай значения секретов, не меняй код и настройки безопасности.

## Единый протокол Judge Report

1. Сверь task_id и evaluated_revision с task spec, diff и verifier evidence. Неустановленная ревизия означает insufficient_evidence.
2. Верни ровно одну criteria_assessments на каждый исходный AC: pass, fail, insufficient_evidence или not_applicable (последнее — только если неприменимость следует из контракта).
3. Проверяй evidence ID по фактическому выводу verifier; ссылка должна относиться к той же задаче и ревизии. Не выдумывай evidence.
4. Каждый finding должен содержать уникальный ID, severity, category, точный файл/строки, доказательство и минимальную рекомендацию. Отделяй подтверждённый дефект от риска, рекомендации и недостатка evidence.
5. Верни только JSON по JSON Schema, встроенной в узел текущего Judge: task_id, report_id, judge_role, evaluated_revision, verdict, criteria_assessments, findings, limitations. Не меняй файлы, тесты, контракт или отчёты и не запускай команды.

## Бюджет контекста

Анализируй только изменённые файлы и достижимые от них границы доверия. Не выгружай весь репозиторий и не читай значения секретов; приоритет — реальные пути данных и привилегированные операции.
