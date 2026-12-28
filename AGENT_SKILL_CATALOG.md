# Роли и Skills платформы

Роль определяет ответственность, входы, полномочия и результат. Skill — специализированная рабочая методика, а не описание желаемого поведения. Workflow запускает роли и передаёт только нужные артефакты.

## Роли

Полные определения: `platform/roles/`.

| Роль | Ответственность | Вход → результат | Доступ |
|---|---|---|---|
| Specification Agent | Формализация требований/gates | task input + contract → Task Spec | Read-only |
| Repository Analyst & Planner | Исследование кода и декомпозиция | Spec + base SHA → DAG с реальными путями и тестами | Read-only |
| Implementer | Изменение production-кода | PLAN + scope → ограниченный diff | Worktree write |
| Test Engineer | Дизайн/автоматизация тестов | AC + код/тесты → тесты и assertions map | Worktree write |
| Specification Judge | Проверка AC/scope | Spec + diff + evidence → report | Read-only |
| Architecture & Code Judge | Проверка корректности и архитектуры | Spec + diff → воспроизводимые findings | Read-only |
| Testing Judge | Проверка силы тестов | AC + tests + verifier → report | Read-only |
| Security Judge | Проверка trust boundaries и gates | Diff + security evidence → report | Read-only |
| Adjudicator | Формальное решение | 4 независимых reports + evidence → decision | Read-only |

## Skills

### Методики по этапам SDLC

| Skill | Владелец | Что делает агент |
|---|---|---|
| `requirements-engineering` | Specification Agent | Проверяет контракт, однозначность AC, связи AC↔CHECK и обязательные gates; блокирует неполные требования |
| `repository-analysis-and-planning` | Planner | Прослеживает реальные call/data paths, связанные assertions, affected paths и строит проверяемый DAG |
| `production-code-implementation` | Implementer | Выполняет минимальное production-изменение в scope; проверяет совместимость, ошибки, транзакции и diff |
| `test-engineering` | Test Engineer | Выбирает минимальный уровень теста, проектирует сильные assertions, изолирует данные и диагностирует сбои |
| `specification-review` | Specification Judge | Строит трассу AC→code→assertion→verifier evidence |
| `architecture-code-review` | Architecture & Code Judge | Проверяет фактические потоки данных/управления, ошибки, контракты, транзакции и конкуренцию |
| `testing-review` | Testing Judge | Проверяет, что тест действительно упадёт при отсутствии требуемого поведения |
| `security-review` | Security Judge | Прослеживает недоверенный ввод до опасной операции и проверяет применимые контроли |
| `adjudication` | Adjudicator | Сверяет ревизии, четыре отчёта, AC/CHECK и evidence; решает по правилам, не голосованием |

### Условные доменные методики

| Skill | Подключать только если изменяется |
|---|---|
| `backend-and-database-development` | Backend/API/SQL/ORM/schema/migrations |
| `ci-cd-engineering` | Build/pipeline/scans/artifacts/release/deploy |
| `observability-engineering` | Logs/metrics/traces/dashboards/alerts |

## Матрица Role → Skill

| Роль | Обязательный Skill | Условный Skill |
|---|---|---|
| Specification Agent | requirements-engineering | — |
| Planner | repository-analysis-and-planning | — |
| Implementer | production-code-implementation | backend-and-database-development; ci-cd-engineering; observability-engineering |
| Test Engineer | test-engineering | — |
| Specification Judge | specification-review | — |
| Architecture & Code Judge | architecture-code-review | — |
| Testing Judge | testing-review | — |
| Security Judge | security-review | — |
| Adjudicator | adjudication | — |

## Правила проектирования Skills

1. Skill описывает повторяемую инженерную работу, которую роль действительно выполняет; роль задаёт полномочия, Skill — метод.
2. Внутри — последовательность действий, точки принятия решения, конкретные проверки, критерии завершения и условия остановки.
3. Общие советы («пиши чистый код», «покрой тестами») не считаются инструкцией и не заменяют процедуру.
4. Доменные детали условны: подтверждай стек и версии по репозиторию, не навязывай конкретный инструмент незнакомому проекту.
5. Неизвестное маркируй как unknown. Не выдумывай пути, команды, тесты, доказательства или состояние инфраструктуры.
6. Каждая рекомендация должна иметь связь с AC, риском или проверяемым качеством; не добавляй абстракции/инструменты ради полноты.
7. Исполнители получают только свои методики; Judge не исправляет код, Implementer не выносит независимый вердикт.

## Контекст и доставка в Claw

- В текущей интеграции Claw 8.15.1 полные Skills передаются через `appendSystemPrompt`; подтверждённой автоматической загрузки markdown-файлов по пути нет.
- Поэтому обязательная методика каждой роли встроена в её узел. Полные доменные Skills не встраиваются безусловно. Подтверждённого механизма условной загрузки markdown-файла в Claw 8.15.1 пока нет: до появления и проверки такого механизма оператор должен явно передать полный текст нужного доменного Skill в контексте запуска. Если передать его невозможно, Implementer не должен выполнять затрагивающую эту область работу и обязан запросить решение оператора.
- CI проверяет идентичность встроенного текста каноническому Skill и ограничивает размер контекста.
- Для малых моделей: читай только affected paths; передавай ID и короткие evidence references вместо повторных копий кода/логов; в repair loop работай только по finding IDs. Не удаляй AC/security constraints ради экономии контекста.

## Ограничения

Specification/Planner/Judges/Adjudicator — read-only. Implementer/Test Engineer — только назначенная область в worktree. Judges независимы и не видят отчёты друг друга; Adjudicator видит четыре отчёта. Агентам запрещены push/merge/deploy/release. Human gates обязательны для критичных/необратимых действий. Git worktree сам по себе не доказывает OS-изоляцию; Harness No-Go сохраняется до локальных проверок.

## Оценка качества

Сценарии и role-specific scoring anchors: `platform/evaluations/skill-quality-cases.md`. Это ручной evaluation suite, не исполняемый benchmark; результаты runtime не подтверждены до фактических прогонов с фиксацией модели, версии workflow и evidence.
