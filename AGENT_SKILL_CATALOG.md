# Каталог ролей и Skills платформы

**Статус:** декларативные роли и инструкции связаны с WorkflowSpec; фактический локальный запуск и границы изоляции требуют отдельного подтверждения.  
**Назначение:** единая модель ответственности и инженерных компетенций, не привязанная к конкретному репозиторию.

## 1. Модель

- **Agent / Role** задаёт ответственность, входы, выходы и полномочия.
- **Skill** задаёт конкретную повторяемую инженерную процедуру. Skill не создаёт агента и не выдаёт разрешения.
- **Workflow** назначает роли, передаёт артефакты и выбирает маршрут.
- **Project Context** сообщает репозиторий, ревизию, стек, архитектуру, инструменты, соглашения и ограничения.

Роли постоянны и универсальны. Доменные Skills подключаются к существующим ролям по стеку и типу задачи. Отдельные роли под Java, БД, CI/CD или тестовую инфраструктуру не создаются.

## 2. Роли

| Роль | Ответственность и результат | Ограничения |
|---|---|---|
| Specification Agent | Сверяет постановку и caller-owned contract; формирует task spec с неизменёнными AC, scope, constraints и risk | Не придумывает AC, не меняет контракт и не планирует реализацию |
| Repository Analyst & Planner | Исследует точную base revision, находит код/тесты/CI, проверяет существующие решения; формирует DAG задач с путями и зависимостями | Только чтение; не меняет файлы и не выдаёт предположения за факты |
| Implementer | Реализует назначенные PLAN-задачи в affected_paths; связывает изменения с AC и проверяет diff | Не меняет contract, защищённые тесты и gates; не запускает проект на хосте; не доставляет |
| Test Engineer | Анализирует приложение, проектирует сценарии, развивает автотесты и тестовую инфраструктуру; связывает assertions с AC | Не ослабляет тесты/gates; не меняет acceptance contract; не заявляет о запуске без verifier evidence |
| Specification Judge | Независимо проверяет каждый AC, scope и доказательства | Только чтение; не исправляет результат |
| Architecture & Code Judge | Независимо проверяет путь вызова, архитектуру, корректность, совместимость и сопровождаемость | Только чтение; не исправляет результат |
| Testing Judge | Независимо проверяет assertions, покрытие, качество и достоверность результатов тестирования | Только чтение; не меняет тесты |
| Security Judge | Независимо проверяет применимые поверхности атаки, права, секреты, зависимости и gates | Только чтение; не запускает exploit и не меняет настройки |
| Adjudicator | Сверяет четыре отчёта, CHECK/evidence и ревизии; формирует accept/revise/reject/human_review с причинами | Не голосует большинством, не переписывает отчёты и не отменяет failed check |

## 3. Каталог Skills

Всего **15 Skills**. Первые восемь образуют универсальное ядро, остальные семь — подключаемые доменные процедуры.

### 3.1. Универсальное ядро

| Skill | Применяется | Обязательный результат |
|---|---|---|
| requirements-engineering | Specification Agent | Task spec по схеме; исходные AC сохранены без изменений; все checks перенесены в quality_gates с категориями; незакрытые вопросы — в blocking_questions, флаг — specification_blocked |
| repository-analysis-and-planning | Repository Analyst & Planner | Проверенный план/DAG с реальными путями, зависимостями, AC-ID и рисками |
| implementation-and-testing | Implementer, Test Engineer | Ограниченный diff; матрица AC → assertions/тесты; список непроверенного |
| specification-review | Specification Judge | Отдельный Judge Report с оценкой каждого AC и evidence |
| architecture-code-review | Architecture & Code Judge | Отдельный Judge Report с конкретными findings и file:line |
| testing-review | Testing Judge | Отдельный Judge Report по тестам и достоверности verifier evidence |
| security-review | Security Judge | Отдельный Judge Report с threat path, условиями эксплуатации и severity |
| adjudication | Adjudicator | Формальное решение и матрица AC → CHECK → quality gate → Judge → evidence |

### 3.2. Доменные Skills

| Skill | Когда подключается | Ответственность |
|---|---|---|
| backend-and-database-development | Изменения backend, Java/Spring, SQL, ORM или схемы БД | Поток backend-запроса, доменная логика, транзакции, SQL/ORM, миграции, индексы и совместимость |
| java-testing | Java-проект и изменение тестов | JUnit/Mockito/Spring Test/Testcontainers и принятые проектом тестовые уровни |
| ci-cd-engineering | Изменения pipeline, build, scan, artifact или delivery | Jobs/stages, permissions, provenance, секреты, gates и безопасная доставка |
| observability-engineering | Изменения логов, метрик, трассировки, алертов или мониторинга | Сигналы, cardinality, correlation, безопасность логов и диагностическая ценность |
| application-analysis-and-test-design | Перед проектированием тестов или при неясном поведении приложения | Потоки приложения, роли/состояния, границы и проверяемые сценарии |
| test-automation-development | Создание/изменение автотестов | Архитектура тестов, устойчивые интерфейсы, assertions, повторяемость и изоляция |
| test-infrastructure-and-diagnostics | Изменение test harness/окружения или диагностика падений | Среда, данные, readiness, cleanup, логи и классификация причин отказа |

Доменные Skills не привязаны к LB_Calc_Web, Autotests или другому конкретному репозиторию. Их выбирают по фактическому Project Context и affected_paths. Неприменимые инструкции игнорируются; использование Skill не расширяет scope.


Каждый check в caller-owned acceptance contract обязан иметь category и required. Допустимые категории: test, lint, build, sast, secret_scan, dependency_scan, policy, custom. Specification Agent копирует их в task-spec. Применимые обязательные gates: тесты для изменений поведения; lint и SAST/secret_scan для изменений исходного кода; dependency_scan для изменений зависимостей; build/policy для изменений сборки и CI. Отсутствующий обязательный gate или evidence блокирует автоматический accept.

## 4. Матрица Role → Skills

| Роль | Всегда | Дополнительно по задаче |
|---|---|---|
| Specification Agent | requirements-engineering | — |
| Repository Analyst & Planner | repository-analysis-and-planning | — |
| Implementer | implementation-and-testing | backend-and-database-development; ci-cd-engineering; observability-engineering |
| Test Engineer | implementation-and-testing | java-testing; application-analysis-and-test-design; test-automation-development; test-infrastructure-and-diagnostics |
| Specification Judge | specification-review | — |
| Architecture & Code Judge | architecture-code-review | — |
| Testing Judge | testing-review | — |
| Security Judge | security-review | — |
| Adjudicator | adjudication | — |

В WorkflowSpec тексты Skills встраиваются в appendSystemPrompt, поскольку Claw 8.15.1 не загружает Skill-файлы AgentNode по файловому пути. CI сравнивает инструкции узлов с каноническими файлами. Для Implementer и Test Engineer доменные процедуры встроены как условные профили: применять только релевантные разделы. Это увеличивает контекст; поэтому тексты Skills намеренно операционные и компактные.

## 5. Независимость и полномочия

- Judge запускаются отдельными узлами с read-only sandbox и plan permissions; каждый получает только собственные входы и не видит отчёты остальных.
- Adjudicator получает все четыре отчёта и verifier evidence.
- Specification Agent и Planner работают read-only.
- Implementer и Test Engineer получают workspace-write только в назначенном worktree; это не доказывает OS-изоляцию от хоста.
- Ни один агент не получает право push, merge, deploy или release.
- Human gates блокируют принятие/исключения; одобрение не означает автоматическую доставку.
- Verifier не является LLM-ролью. Проверки недоверенного кода допустимы только после подтверждения изоляции среды запуска.

## 6. Project Context

Перед запуском передаются только относящиеся к задаче сведения: URL и точная base SHA; язык и версии стека; релевантные пути/архитектурные документы; build/test/CI команды; соглашения; зависимости и интеграции; политика доступа и сети; acceptance contract и предыдущие артефакты. Секреты и учётные данные не передаются в prompts или обычные артефакты.

## 7. Что не считается подтверждением

Наличие Skill-файла, агента в каталоге, модели в конфигурации, зелёного статического CI или Git worktree само по себе не доказывает успешный runtime, доступность модели, OS sandbox или безопасность запуска недоверенного кода. Эти свойства подтверждаются отдельным воспроизводимым прогоном и evidence.
