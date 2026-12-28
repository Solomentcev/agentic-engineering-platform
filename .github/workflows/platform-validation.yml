# Роли и Skills платформы

Роль определяет ответственность, входы, полномочия и результат. Skill задаёт повторяемую методику. Workflow запускает роли и передаёт только нужные артефакты. Project Context содержит только сведения целевого репозитория, необходимые текущему этапу.

## Роли

Полные определения: `platform/roles/`.

| Роль | Ответственность | Вход → результат | Доступ |
|---|---|---|---|
| Specification Agent | Формализация требований/gates | task input + contract → Task Spec | Read-only |
| Repository Analyst & Planner | Анализ репозитория и декомпозиция | Spec + base SHA → DAG | Read-only |
| Implementer | Изменение production-кода | PLAN + scope → diff | Worktree write |
| Test Engineer | Сценарии, автотесты, harness | AC + код/тесты → assertions map | Worktree write |
| Specification Judge | Проверка AC/scope | Spec + diff + evidence → report | Read-only |
| Architecture & Code Judge | Проверка корректности/архитектуры | Spec + diff → report | Read-only |
| Testing Judge | Проверка assertions/evidence | AC + tests + verifier → report | Read-only |
| Security Judge | Проверка угроз/gates | Diff + trust boundaries → report | Read-only |
| Adjudicator | Формальное решение | 4 reports + evidence → decision | Read-only |

## Skills

### Универсальные (8)
| Skill | Роль | Выход |
|---|---|---|
| requirements-engineering | Specification Agent | Task Spec с исходными AC и quality gates |
| repository-analysis-and-planning | Planner | Проверяемый DAG, пути, зависимости, риски |
| implementation-and-testing | Implementer, Test Engineer | Ограниченный diff с PLAN/AC трассировкой |
| specification-review | Specification Judge | Оценка каждого AC/evidence |
| architecture-code-review | Architecture & Code Judge | Findings по фактическому пути кода |
| testing-review | Testing Judge | AC→assertion→CHECK/evidence |
| security-review | Security Judge | Threat path, severity, security evidence |
| adjudication | Adjudicator | Формальное решение и required actions |

### Доменные (4)
| Skill | Когда включать |
|---|---|
| backend-and-database-development | Backend/API/SQL/ORM/schema changes |
| ci-cd-engineering | Pipeline/build/scan/artifact/delivery changes |
| observability-engineering | Logs/metrics/traces/alerts changes |
| test-engineering | Test design/automation/harness/diagnostics; Java/Spring — только при подтверждённом стеке |

Всего 12 Skills. Четыре разрозненных тестовых Skills объединены в один test-engineering; отдельных ролей под язык/проект нет.

## Матрица Role → Skill
| Роль | Всегда | Условно |
|---|---|---|
| Specification Agent | requirements-engineering | — |
| Planner | repository-analysis-and-planning | — |
| Implementer | implementation-and-testing | backend-and-database-development; ci-cd-engineering; observability-engineering |
| Test Engineer | implementation-and-testing; test-engineering | Java/Spring-раздел внутри test-engineering |
| Specification Judge | specification-review | — |
| Architecture & Code Judge | architecture-code-review | — |
| Testing Judge | testing-review | — |
| Security Judge | security-review | — |
| Adjudicator | adjudication | — |

## Дисциплина малого контекстного окна

1. Передавать только артефакты, нужные текущей роли; не дублировать спецификацию и исходники в промпте.
2. Исследовать по AC и affected paths, а не читать весь репозиторий.
3. План — короткий DAG: задача, пути, зависимости, AC, gates, риск.
4. Implementer/Test Engineer получают сводку Adjudicator, а не четыре полных Judge reports повторно.
5. Judge имеют независимые контексты и не видят отчёты друг друга.
6. Repair loop использует finding IDs и изменённые пути; не повторяет первичный анализ.
7. Ответы — только требуемый JSON/короткий отчёт; не копировать код, логи и большие документы.
8. Не обрезать AC, security constraints и evidence ради экономии токенов. Если критичный контекст не помещается — остановить этап и декомпозировать/сжать доказательный пакет.

## Независимость и ограничения

Specification/Planner/Judges/Adjudicator — read-only. Implementer/Test Engineer — только назначенная область в worktree. Judges независимы; Adjudicator видит все четыре отчёта. Агентам запрещены push/merge/deploy/release. Human gates обязательны для критичных/необратимых действий. Git worktree не доказывает OS-изоляцию; Harness No-Go сохраняется до локальных проверок.

Claw 8.15.1 не загружает Skill по файловому пути: тексты встраиваются в `appendSystemPrompt`; CI проверяет идентичность встроенного текста каноническим Skill-файлам.
