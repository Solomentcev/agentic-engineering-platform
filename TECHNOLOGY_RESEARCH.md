# Исследование технологий и решений

**Статус:** Исследовательский документ (архитектурное направление зафиксировано отдельно)  
**Дата актуальности исследования:** 2026-12-25  
**Основание:** `PROJECT_CHARTER.md`, `REQUIREMENTS.md`  
**Назначение:** сохранить результаты технологического исследования, ограничения рассматриваемых вариантов и основания архитектурного решения в `ARCHITECTURE_BASELINE.md`.

> Этот документ содержит исследовательские данные, а не заменяет архитектурное решение. Условное решение по начальному orchestration runtime зафиксировано в `ARCHITECTURE_BASELINE.md`. Публичная документация подтверждает заявленные возможности; runtime-совместимость и безопасность требуют отдельной проверки.

## 1. Правила оценки

### 1.1. Классы решений

Не смешивать продукты разных уровней:

1. **Agent orchestration platform/runtime** — готовая среда управления coding agents, сессиями, задачами и передачей результатов.
2. **Durable workflow engine** — исполнение долгоживущих процессов, состояния, retries, паузы и восстановление; сам по себе не является coding-agent platform.
3. **Coding agent / harness** — агент, который исследует и изменяет репозиторий.
4. **Agent interoperability protocol** — протокол взаимодействия, а не оркестратор и не sandbox.
5. **Execution isolation** — контейнеры, VM, worktrees и механизмы ограничения полномочий.
6. **Evaluation / benchmark** — независимое измерение качества на фиксированных задачах.

### 1.2. Критерии

| Критерий | Что требуется проверить |
|---|---|
| Реальная оркестрация | Несколько ролей/агентов, последовательность, параллелизм, зависимости, передача контекста |
| Долгие запуски | Сохранение состояния, retry/resume/cancel, поведение после перезапуска |
| Coding-agent support | Работа с существующими CLI/ACP агентами и моделями, без привязки к одному поставщику |
| Изоляция | Отдельная рабочая область, worktree/container/VM, отсутствие доступа к посторонним данным |
| Проверяемость | Контракты приёмки, внешние проверки, защита от self-grading/tampering, evidence |
| LLM-as-a-Judge | Отдельные роли и контексты, сохранение независимых заключений, adjudication |
| Human approval | Паузы и безопасное возобновление после решения человека |
| Security model | Права, сеть, файловая система, секреты, MCP/tool permissions, аудит действий |
| Observability | История запусков, логи, стоимость, версии моделей/CLI, воспроизводимость |
| Local-first / cost | Возможность локального запуска и отсутствие обязательной платной подписки |
| Эксплуатация | Установка, зависимости, зрелость, документация, лицензия, активность и сложность сопровождения |

Ни один критерий не считается пройденным только по README или наличию команды в CLI.

## 2. Предварительный shortlist

### 2.1. Claw Orchestrator — основной кандидат для углублённой проверки

**Класс:** готовый runtime/orchestrator для coding-agent CLI.

Публичная документация проекта заявляет:
- единый runtime для разных coding-agent CLI, ACP-агентов и A2A-агентов;
- persistent sessions, delegation, fan-out, council, swarm и workflow nodes;
- durable workflows с checkpointing, retry, resume, timeout, cancel и human gate;
- acceptance contracts, которые задаются вызывающей стороной, а не генерируются агентом;
- независимое выполнение проверок, evidence bundles, diff policy и защиту тестов;
- run ledger с моделью, токенами, стоимостью и версиями CLI;
- CLI, MCP, ACP, A2A, HTTP API и TypeScript SDK.

**Сопоставление с требованиями:**
- Сильное предварительное соответствие FR-030..037 (оркестрация), FR-040..045 (рабочие области и контроль), FR-060..063 (внешние проверки), FR-090..095 (история и метрики).
- Acceptance contracts и verifier выглядят особенно релевантными для проверяемости результата.
- Наличие workflow nodes `agent`, `goal`, `fanout`, `council`, `verifier`, `human_gate` потенциально позволяет обойтись без разработки собственного универсального оркестратора.

**Критические ограничения и риски:**
- Документация прямо предупреждает: токен embedded server является полномочным credential, дающим возможность запускать команды от имени пользователя сервера. Экспонирование сервера за пределы loopback требует отдельного доверенного auth layer.
- Coding-agent процессы запускаются от имени пользователя сервера; изоляция конкретного агента и verifier checks требует проверки отдельно. В документации описаны разные режимы sandbox и минимизация окружения для проверок, но это не заменяет проверку фактических границ безопасности.
- Acceptance verifier не эквивалентен LLM-as-a-Judge. Командные проверки дают объективное evidence, но FR-051..057 требуют отдельных независимых Judge-ролей и adjudication.
- Нельзя считать все engine wrappers рабочими из-за capabilities или таблицы совместимости; нужно проверять реальные версии, auth, запуск, permissions, streaming, cancellation и изоляцию.
- Предыдущие локальные эксперименты показали установленный CLI и отдельные успешные запросы через OpenCode, но не подтверждают полноценный сквозной сценарий, безопасность или работу всех движков.

**Текущий статус:**  
- Installed ранее: `clawo` 8.15.1.  
- Configured: нет подтверждённой полной конфигурации engines/agents; ранее factory defaults, список агентов пуст.  
- Running: `clawo serve` был запущен на момент прошлой диагностики; текущее состояние неизвестно.  
- Verified: отдельный запрос через OpenCode/GLM ранее успешен; workflow runs также фиксировали как completed/unverified, так и failed.  
- Not verified: полноценный workflow, независимые Judges, security boundaries, crash recovery, human gate, engine matrix.

**Вывод исследования:** Claw наиболее близок к требованию готового coding-agent orchestration runtime. Он условно выбран для первого этапа в `ARCHITECTURE_BASELINE.md`; допуск к недоверенному коду остаётся запрещённым до прохождения security gates.

Источники:
- https://github.com/Enderfga/claw-orchestrator
- https://github.com/Enderfga/claw-orchestrator/blob/main/skills/references/workflow.md
- https://github.com/Enderfga/claw-orchestrator/blob/main/skills/references/verification.md
- https://github.com/Enderfga/claw-orchestrator/blob/main/skills/references/getting-started.md

### 2.2. OpenHands Agent Canvas / Software Agent SDK — альтернативный кандидат

**Класс:** open-source coding-agent platform, agent server/SDK, automation and execution backends.

Публичная документация описывает:
- Agent Canvas как self-hosted control center;
- Agent Server как backend для выполнения агентов, tools, conversations и workspaces;
- Automation Server для расписаний и событийных запусков;
- поддержку собственного OpenHands agent и сторонних coding agents через ACP;
- локальные, Docker, VM и удалённые backends;
- SDK с Python, TypeScript и REST API.

**Сильные стороны:**
- более широкий platform/control-center подход, чем одиночный coding CLI;
- явное разделение UI, Agent Server, Automation Server и execution backends;
- возможность использовать существующие coding agents;
- есть self-hosted/open-source путь и документированная архитектура.

**Ограничения для нашего случая:**
- публичная документация не доказывает наличие требуемой специализированной multi-judge схемы с четырьмя независимыми ролями и adjudicator;
- Agent Canvas не является сам по себе доказательством изоляции: локальный режим без sandbox даёт агенту доступ к файловой системе хоста; Docker/VM backend требует отдельной настройки и проверки;
- Enterprise governance features нельзя автоматически считать доступными в бесплатном self-hosted варианте;
- нужно отдельно выяснить, насколько платформа позволяет выразить весь требуемый workflow без написания собственного оркестратора.

**Текущий статус:** Public documentation verified; локально не установлено и не проверено.

**Предварительный вывод:** оставить в shortlist как альтернативу Claw, особенно если важнее цельная self-hosted платформа и управление разными backend. Проверить open-source границы, локальную установку, ACP agents, sandbox и custom workflow/Judge возможности.

Источники:
- https://docs.openhands.dev/overview/introduction
- https://github.com/OpenHands/OpenHands
- https://github.com/OpenHands/software-agent-sdk
- https://github.com/OpenHands/OpenHands/blob/main/docs/architecture.md

### 2.3. Temporal — возможный инфраструктурный workflow engine, не готовый coding-agent orchestrator

**Класс:** durable execution platform.

Документация описывает сохранение прогресса Workflow Execution, event history и восстановление после сбоев; также есть AI/agent patterns, включая ожидание решения человека.

**Потенциальная ценность:** надёжное долговременное исполнение, retries, таймеры, сигналы и ожидание human approval.

**Ограничение:** Temporal не предоставляет сам по себе coding-agent runtime, harness, multi-engine adapters или Judge system. Чтобы использовать его для всей платформы, пришлось бы написать значительный объём связующей workflow-логики. Это может противоречить принципу не создавать собственный оркестратор.

**Предварительный вывод:** не рассматривать как основной вариант на текущем этапе. Вернуться к нему только если shortlisted agent platform не обеспечивает требуемую долговечность и это можно дополнить без реализации собственного оркестратора.

Источник: https://docs.temporal.io/durable-execution

### 2.4. LangGraph / LangSmith — не основной кандидат при текущих ограничениях

**Класс:** framework/runtime для построения stateful agent workflows и связанная платформа.

LangGraph предоставляет graph-based orchestration runtime, persistence/checkpointing, streaming и human-in-the-loop. LangSmith добавляет deployment/observability/evaluation.

**Ограничение:** LangGraph позиционируется как низкоуровневый orchestration framework, где разработчик определяет граф, nodes и переходы. Для нашего проекта это означает самостоятельную реализацию существенной части orchestration logic. Сам по себе он не является готовой coding-agent platform с изоляцией репозиториев и готовым циклом разработки.

**Предварительный вывод:** не включать в основной shortlist, пока требование «использовать готовую orchestration platform, не писать собственный оркестратор» остаётся неизменным. Может быть полезен как reference architecture, но не как автоматический выбор.

Источник: https://docs.langchain.com/oss/python/langgraph/overview

## 3. Протоколы и совместимость

### Agent Client Protocol (ACP)

ACP стандартизирует взаимодействие между coding agents и клиентами. Он полезен для уменьшения vendor lock-in и подключения разных coding agents к платформам, которые выступают ACP clients.

ACP **не является**:
- orchestration engine;
- sandbox/security boundary;
- гарантией поддержки resume/cancel всех возможностей конкретного агента;
- системой Judge/evaluation.

Важная деталь: документация протокола указывает, что remote-agent support развивается; базовый локальный сценарий использует JSON-RPC over stdio. Необходимо проверять реальные capability negotiation и session lifecycle конкретного агента.

Источник: https://agentclientprotocol.com/get-started/introduction

## 4. Benchmark и испытательная база

### SWE-bench

SWE-bench — набор реальных GitHub issues, где агент получает репозиторий и описание проблемы и должен подготовить patch. Экосистема содержит SWE-bench, Lite, Verified и другие варианты; evaluation harness использует контейнеризированное выполнение.

**Выбор для первого воспроизводимого испытания:** SWE-bench Lite. Первый фиксированный instance — `django__django-11179` из `django/django`, dataset revision `b0dde1093fe417d83b7184254edf8199c1f0dff5`, base commit `19fc6376ce67d01ca37a91ef2f55ef769f50513a`; manifest находится в `benchmarks/swe-bench-lite/django__django-11179/task.json`. Агент получает только problem statement и репозиторий на base commit. Gold patch, test patch, FAIL_TO_PASS и PASS_TO_PASS остаются evaluator-only. Задача выбрана как реальный внешний defect, а не тестовый проект; запуск запрещён до закрытия No-Go.

**Потенциальное применение:**
- сравнение Implementer/agent configurations на фиксированных задачах;
- проверка воспроизводимости;
- измерение pass rate и времени/стоимости;
- регрессионные прогоны после изменения harness или orchestration configuration.

**Ограничения:**
- benchmark оценивает решение issue, но не покрывает весь наш процесс SDD, multi-judge, adjudication, approval и security governance;
- нужен отдельный набор сценариев для тестирования платформенного workflow;
- результаты SWE-bench нельзя трактовать как доказательство качества всех этапов разработки.

Источник: https://www.swebench.com/SWE-bench/

## 5. Предварительная матрица соответствия

Оценки ниже качественные и предварительные: «заявлено» означает, что функция описана в публичной документации, а не что она проверена в нашей среде.

| Область | Claw Orchestrator | OpenHands | Temporal | LangGraph |
|---|---|---|---|---|
| Готовая coding-agent orchestration | Заявлено | Заявлено, требует проверки глубины | Нет | Требует построения |
| Multi-engine / third-party agents | Заявлено | ACP и сторонние agents | Не профиль продукта | Через интеграции |
| Durable workflow | Заявлено | Automation / server; глубину проверить | Сильная сторона | Checkpointing |
| Изоляция исполнения | Режимы есть, аудит обязателен | Backends/sandbox, аудит обязателен | Сам не решает | Сам не решает |
| Внешние acceptance checks | Заявлено, детально описано | Требует проверки | Нужно реализовать | Нужно реализовать |
| LLM-as-a-Judge roles | Частично: council/judging modes; полный контракт не подтверждён | Требует проверки | Нужно реализовать | Нужно реализовать |
| Human approval | Workflow human gate заявлен | Automation/governance; проверить | Сильные primitives | HITL primitives |
| Audit / run history | Run ledger/evidence заявлены | Conversations/automation; глубину проверить | Event history | Checkpoint/tracing |
| Требует собственного orchestration code | Потенциально мало | Неясно | Много для coding workflow | Много |

## 6. Что пока нельзя утверждать

1. Что Claw безопасно изолирует агента и проверки в текущей конфигурации.
2. Что Claw обеспечивает полноценную независимость Specification, Architecture, Testing и Security Judges.
3. Что OpenHands позволяет собрать полный требуемый workflow без существенного собственного orchestration code.
4. Что любая из платформ будет стабильно работать с локальными моделями на доступном оборудовании.
5. Что ACP обеспечивает одинаковый набор возможностей у всех подключённых агентов.
6. Что успешный SWE-bench run доказывает корректность полного Agentic Engineering lifecycle.

## 7. Первоначальная программа исследования (историческая)

### A. Claw Orchestrator — read-only audit и затем controlled smoke tests

1. Изучить ранее созданные workflow runs через `workflow show` и `verify`, не изменяя репозитории.
2. Проверить текущую конфигурацию и фактическую доступность engines.
3. Отдельно проверить sandbox modes, permissions, network policy и доступ к host filesystem.
4. Проверить минимальный workflow: спецификация → план → implementer → независимые проверки → human gate → финальное evidence.
5. Проверить, что Judge-агенты имеют раздельные роли, контексты и не могут подменять evidence.
6. Проверить resume/cancel/retry после искусственного сбоя на disposable repository.

### B. OpenHands — feature and deployment audit

1. Разделить OSS и Enterprise capabilities.
2. Проверить Agent Canvas + Agent Server + Automation Server архитектуру и зависимости.
3. Проверить ACP integration для OpenCode и доступных локальных coding agents.
4. Проверить Docker/VM sandbox, файловые и сетевые ограничения.
5. Выяснить, можно ли выразить Judge workflow и approval gates средствами платформы, не создавая свой orchestrator.

### C. Сравнительный PoC

Только после read-only аудита определить минимальные безопасные smoke tests, одинаковые для кандидатов. Использовать disposable/open-source repository, а не LB_Calc_Web. Сравнивать по одной спецификации и одному acceptance contract.

## 8. Результат первоначального выбора runtime

**Результат выбора:**
1. Claw Orchestrator — условно выбран как основной workflow runtime первого этапа; ограничения и условия допуска зафиксированы в `ARCHITECTURE_BASELINE.md`.
2. OpenHands — не входит в обязательный начальный стек; возможен позднее как execution backend, если даст измеримое преимущество.
3. Temporal — не выбран: добавит второй workflow runtime и потребует дополнительной orchestration-логики.
4. LangGraph — не выбран: предполагает разработку значительной части orchestration logic.

Этот раздел фиксирует первоначальный выбор runtime. Актуальная реализация и оставшиеся блокеры приведены в разделе 12. Архитектурное решение не означает, что Claw уже настроен, надёжен или безопасен для недоверенного кода.


## 9. Уточнение по документации: lifecycle и границы безопасности

**Дата уточнения:** 2026-12-25. Проверены актуальные публичные документы Claw Orchestrator и OpenHands.

### 9.1. Claw Orchestrator: важные свойства durable workflow

В документации workflow kernel зафиксированы следующие свойства:

- Состояние run сохраняется в `spec.json`, `run.json`, `events.jsonl`, сессии и evidence artifacts.
- После перезапуска выполнение продолжается с границы node, а не с начала workflow.
- Завершённые nodes не запускаются повторно; node, находившийся в работе во время сбоя, запускается заново.
- Resume выполняется явно, а не автоматически.
- Исполнение node имеет семантику **at-least-once**, а не exactly-once. Если node успел произвести внешний side effect, но процесс завершился до checkpoint, этот side effect может повториться при resume.
- `human_gate` сохраняет ожидание решения при восстановлении workflow.
- Evidence bundle содержит результаты проверок, логи, patch и fingerprint; run record ссылается на актуальный evidence bundle.

**Следствие для платформы:** любые узлы, взаимодействующие с GitHub, внешними API, deployment или другими системами с побочными эффектами, должны проектироваться как повторяемые/idempotent операции либо иметь механизм дедупликации. Нельзя считать checkpointing гарантией однократного выполнения.

### 9.2. Claw Orchestrator: verifier не является sandbox

Acceptance contract выполняется runtime и не формируется из результата агента. Это сильная сторона против self-grading. Но документация отдельно указывает, что команды проверок запускаются вне sandbox агента. Для запусков с sandboxed agents runtime использует минимальное окружение и фильтрует секретоподобные переменные, однако сам процесс проверки всё равно исполняет код из изменённого workspace на host стороне.

**Следствие:** command/metric checks должны запускаться в отдельном изолированном verifier environment, если тестируемый код недоверенный. Минимизация переменных окружения снижает утечку секретов, но не обеспечивает файловую, kernel, network или resource isolation. Это блокирующий вопрос для security gate.

Дополнительные проверки:
- Защита тестов и конфигурации тестирования включена в механизм проверки, но нужно проверить покрытие языков и фактическую работу на нашем тестовом репозитории.
- Contract задаётся caller-ом; agent-authored contract помечается self-assessed и не получает полноценный verified verdict.
- `metric` сравнивает значения с base commit, но измерения могут быть шумными; benchmark должен иметь повторения/медиану и запас к шуму.
- Screenshot check делает capture, но не выполняет pixel-level visual regression.

### 9.3. Claw Orchestrator: сессии и sandbox

Документация различает:
- `read-only`, `workspace-write`, `danger-full-access`;
- engine-native permission/sandbox modes;
- ACP, где ограничения зависят от самого ACP агента, а read-only режим может быть недоступен;
- worktree для отдельных сценариев/движков.

Это означает, что sandbox нельзя считать унифицированным только потому, что параметр называется одинаково. Нужна матрица по engine × permission mode × filesystem × network × secrets × process lifecycle. Особенно важно проверять ACP engines отдельно: их tools выполняются внутри самого агента.

### 9.4. OpenHands Agent Canvas: уточнённая модель

Актуальная документация разделяет компоненты:
- Agent Canvas — browser UI/control surface;
- Software Agent SDK и Agent Server — agents, tools, conversations, workspaces и execution API;
- Automation Server — schedules, webhooks, run history и dispatch;
- Sandbox Server — отдельный community-supported sandbox/control plane;
- Benchmarks — отдельная evaluation infrastructure.

Agent Canvas может подключать локальный backend, Docker, VM, Modal или Cloud; внешние coding agents запускаются через ACP. ACP subprocess запускается backend-ом, а агент управляет собственными LLM/tools/execution.

**Критические ограничения:**
- Локальный запуск без sandbox даёт агенту доступ к filesystem хоста.
- Docker backend ограничивает доступ каталогами и ресурсами, смонтированными в контейнер.
- В официальном Docker setup daemon по умолчанию недоступен из контейнера; включение `--privileged` даёт широкие kernel privileges и заметно ослабляет изоляцию.
- Self-hosted backend, доступный по сети, фактически предоставляет пользователю доступ к файловой системе, shell и сети машины, где работает агент. Его нельзя открывать без аутентификации, TLS/firewall и жёсткого ограничения workspace.
- Agent Canvas — control surface и backend stack, но не доказательство наличия требуемой multi-judge adjudication policy.

**Следствие:** OpenHands лучше рассматривать как платформу исполнения coding agents и управления workspace/conversation/automation, а не считать, что весь наш SDD → multi-judge → adjudication lifecycle уже реализован. Нужно отдельно исследовать Automation Server и возможности выражения зависимых workflow.

### 9.5. Уточнённая сравнительная оценка

| Проверяемое свойство | Claw Orchestrator | OpenHands Agent Canvas |
|---|---|---|
| Durable workflow с восстановлением | Подробно описан node-boundary resume | Компоненты Automation Server и Agent Server есть; семантику восстановления конкретного workflow ещё изучить |
| Повторное выполнение side effects | Явно at-least-once; idempotency на стороне workflow | Требуется выяснить для automation runs |
| Caller-defined acceptance checks | Подробно описаны contracts и evidence | Не подтверждено эквивалентное contract/evidence поведение |
| Изоляция coding agent | Engine-specific sandbox/worktree; требуется аудит | Docker/VM backends; локальный режим небезопасен для недоверенного кода |
| Изоляция verifier checks | Command checks вне agent sandbox — существенный риск | Требует выяснения, где и с какими правами выполняются проверки |
| ACP | ACP engine и интеграции | ACP agents прямо поддерживаются Agent Canvas |
| Multi-judge adjudication | Нужен PoC; council не равен автоматически независимым специализированным judges | Нужен PoC; наличие нескольких conversations не равно workflow adjudication |

## 10. Уточнённые критерии блокирующего допуска

До любого использования кандидата для недоверенного кода необходимо получить доказательства по всем пунктам:

1. Агент не может читать файлы вне выделенного workspace, включая домашний каталог, SSH keys, токены и конфигурации других проектов.
2. Агент не может получить доступ к Docker socket/host daemon, если это не отдельное явно одобренное исключение.
3. Network egress ограничен и проверен; локальный API, metadata endpoints и приватные сети недоступны без явного allowlist.
4. Secrets не попадают в prompt, environment, tool output, logs, workspace или verifier.
5. Verifier выполняет тестируемый код в изолированной среде с отдельными credentials/без credentials.
6. Прерывание процесса и resume не приводят к неконтролируемому повторению внешних действий.
7. Нельзя подменить acceptance contract, test suite, baseline, judge inputs или evidence из workspace агента.
8. Отдельные Judge roles получают независимые контексты/запуски; implementer не может редактировать их заключения.
9. Human approval действительно блокирует дальнейший delivery, а не является только уведомлением.
10. Run artifacts позволяют восстановить точные версии prompts, моделей, CLI, tools, contracts, repository SHA и результатов проверок.

Непрохождение любого из пунктов 1–5 означает **No-Go для запуска на недоверенном коде** до устранения риска.

## 11. Практический read-only аудит локального Claw

Предыдущие диагностические данные доступны только как снимок на 2026-12-25; текущее состояние процесса и содержимое локального run store из GitHub недоступны. Следующие команды предназначены для запуска пользователем в его Ubuntu shell. Они только читают состояние и не запускают новые агенты, не изменяют репозитории и не возобновляют workflows.

```bash
# 1. Состояние процесса и версии
clawo --version
pgrep -af 'clawo serve' || true
clawo config
clawo engines
clawo agents-list
clawo rules-list
clawo skills-list

# 2. Список workflows и доступные поля
clawo workflow list --json
clawo runs --by workflow --limit 50 --json

# 3. Подробности ранее известных smoke runs
clawo workflow show wf-my1j5el7-77c5ab --json
clawo workflow show wf-my1ju9v5-bc496b --json
clawo verify wf-my1j5el7-77c5ab
clawo verify wf-my1ju9v5-bc496b

# 4. Сведения о текущем каталоге хранения (только метаданные)
find ~/.claw-orchestrator/wf -mindepth 1 -maxdepth 2 -type f \\
  \( -name 'spec.json' -o -name 'run.json' -o -name 'events.jsonl' -o -name 'bundle.json' \\) \\
  -printf '%TY-%Tm-%Td %TH:%TM %s %p\\n' 2>/dev/null | sort
```

Если конкретная версия CLI не принимает `--json` у `workflow show`, выполнить `clawo workflow show --help` и повторить без флага. Не присылать содержимое токенов, секретов, приватных env или полные prompt logs с конфиденциальными данными. Для анализа достаточно JSON статусов, ошибок, node states, timestamps, engine/model names и verdict/evidence summaries с редактированными путями.

**Локальный аудит не выполнен из этой сессии:** удалённый GitHub API не предоставляет доступ к пользовательскому процессу и `~/.claw-orchestrator`. Предыдущие результаты не подменяют текущую проверку.

## 12. Текущий статус платформы

- **Orchestration runtime:** Claw Orchestrator 8.15.1. Собственный оркестратор и второй workflow runtime не создаются.
- **Переносимая конфигурация Claw:** `operator/claw-config.json` — единый безопасный конфиг проекта с резервным `defaults.engine=opencode`. Сервер и операторский MCP должны запускаться с одним `CLAWO_CONFIG`. Файл не содержит токенов, custom-engine credentials или локальных путей.
- **Execution engines:** WorkflowSpec явно назначает Codex CLI для Implementer/Test Engineer и OpenCode для Specification/Planning/Judges/Adjudicator. Модели и авторизация остаются в конфигурациях соответствующих CLI; фактический запрос к каждому движку в текущем окружении не подтверждён.
- **Workflow:** декларативный end-to-end WorkflowSpec находится в `platform/workflow/workflow.json`: Specification, Planning, Implementer, Test Engineer, два verifier этапа, четыре независимых Judge, Adjudicator, router и human gates; предусмотрены два цикла исправлений. Финальный approval расположен после exception gate, чтобы успешный маршрут не попадал в обработку исключения.
- **Роли и Skills:** девять ролей и пятнадцать Skills — восемь универсальных и семь доменных. Skills синхронизируются с appendSystemPrompt через CI. Отдельные Claw agents не дублируют роли: они представлены агентскими узлами WorkflowSpec.
- **Контракты:** JSON Schema для task input, task spec, plan, acceptance contract, Judge reports, adjudication, evidence и release outcome. Task spec переносит quality_gates и blocking_questions; specification_blocked/human_approval_required блокируют автоматический accept/revise.
- **Harness:** добавлены базовый Containerfile verifier image и локальный preflight rootless Podman. Ни preflight, ни реальный запуск verifier в пользовательской среде пока не выполнены. Codex workspace-write и OpenCode read-only сами по себе не доказывают запрет чтения host secrets.
- **Dashboard и операторский контроль:** встроенный Dashboard Claw 8.15.1 используется как панель Runs. Это стандартный интерфейс Claw, не отдельный редактор настроек и не конфигурация, которую можно экспортировать из браузера. Переносимые параметры runtime хранятся в `operator/claw-config.json`; запуск и управляющие операции выполняются через отдельную OpenCode-консоль с allowlist семи workflow MCP-инструментов. Кнопки Council/Autoloop/Forge не подменяют WorkflowSpec платформы.
- **CI:** GitHub Actions проверяет JSON/Schema, WorkflowSpec topology и связи узлов, соответствие Skills, порядок human gates, security fields, intake templates, quality gates, shell preflight, переносимую конфигурацию Claw и исключение локальных секретов. Последние подтверждённые прогоны статического CI проходят; это не подтверждает runtime.
- **Delivery/evaluation:** workflow не выполняет push/merge/deploy; завершение требует human approval. Claw ledger и release-outcome schema/template предназначены для сбора метрик.
- **Защита Git:** `main` пока не защищена (`protected=false`), rulesets отсутствуют. Настройка PR-only, обязательного `static-validation` и запрета force-push/deletion требует GitHub Repository Settings; доступный GitHub API-коннектор не предоставляет полномочий изменения этих настроек.
- **No-Go:** сохраняется до подтверждения локальной rootless изоляции verifier и агентских sandbox, защиты секретов/контрактов/evidence, реального human approval и recovery.
- **Следующий блокирующий этап:** локально запустить сервер и операторскую консоль с `CLAWO_CONFIG` из репозитория; проверить подключение MCP и доступность обоих движков; выполнить Podman preflight; затем провести сквозной smoke run на отдельном benchmark-клоне. LB_Calc_Web и одноразовое Java-приложение не использовать.

### 11.1. Фактические результаты локального аудита (2026-12-25)

Пользователь выполнил read-only команды для Claw 8.15.1 и двух ранее созданных workflow runs.

**Состояние установки и конфигурации:**
- CLI установлен: `clawo --version` → `8.15.1`.
- Серверный процесс активен: `clawo serve`, PID `1910149` на момент аудита.
- Файл конфигурации физически ещё не создан; CLI использует factory defaults: default engine `claude`, `engines: {}`.
- `clawo agents-list` → `No agents found`.
- Список community presets schema-validated, но Claw прямо указывает, что они не запускались в локальной среде. Это не подтверждает доступность или работоспособность соответствующих CLI/ACP engines.
- Следовательно, Claw **Installed** и **Running**, но локальная конфигурация engines/agents не подтверждена как готовая к воспроизводимому использованию.

**Run `wf-my1j5el7-77c5ab` — завершённый fanout с частичным результатом:**
- Workflow state: `completed`; outcome: `unverified`; `synthesize: true`.
- Agent `opencode`, model `openrouter/z-ai/glm-5.3:free`: `ok: false`, error `Provider returned error`, duration около 208 секунд.
- Agent `opencode-2`, model `ollama/qwen3:8b`: `ok: true`, duration около 32 секунд; вернул общий список критериев Code Review.
- Ответ успешного агента не содержит анализа конкретных файлов, доказательств или результатов проверок. В рабочем каталоге smoke-проекта Java-файлов не обнаружено (согласно сообщению агента).
- `clawo verify`: `Failed: no evidence recorded for this run`.

Интерпретация: подтверждён один успешный ответ локальной модели через OpenCode внутри fanout, но не успешное Code Review, не надёжная работа двух engines и не верифицированный workflow. Состояние `completed` означает завершение узла orchestration, а не принятие результата по качеству.

**Run `wf-my1ju9v5-bc496b` — fanout завершился отказом обоих агентов:**
- Workflow state: `failed`; outcome: `unverified`; `synthesize: false`.
- Agent `custom`, model `gigacode-custom`: ошибка `customEngine config is required for engine type "custom"`; отказ произошёл практически сразу.
- Agent `opencode`, model `ollama/qwen3:8b`: ошибка `Response remained empty after two continuations`.
- Workflow error: `2/2 agent(s) failed`.
- `clawo verify`: `Failed: no evidence recorded for this run`.
- Этот run выполнялся в `/home/denis/JAVA_PROJECTS/LB_Calc_Web`; не использовать данный репозиторий для следующих PoC без отдельного согласования.

**Итог аудита:**
- **Verified:** Claw server запускает workflow; связка Claw → OpenCode → Ollama Qwen3:8b однажды вернула содержательный текстовый ответ.
- **Not verified:** стабильная работа нескольких engines; GigaCode Custom Engine; качественный анализ исходного кода; независимое специализированное судейство; acceptance verification/evidence; безопасность sandbox; recovery и idempotency на реальном сценарии.
- **Failed:** OpenRouter GLM 5.3 Free в первом fanout; GigaCode Custom Engine из-за отсутствующей конфигурации; OpenCode/Qwen3 во втором fanout.
- Нулевой `costUsd` в записях не следует трактовать как доказательство отсутствия всех затрат или как оценку производительности.

Результаты аудита 2026-12-25 остаются историческим свидетельством и не подтверждают работоспособность текущей реализации. На текущем HEAD в репозитории находятся декларативный WorkflowSpec Claw 8.15.1, девять ролей, четыре Judge, пятнадцать Skills, контракты, шаблоны, verifier Containerfile и preflight. Статический CI проходит, но локальный Claw runtime, актуальные engine/model defaults, OS sandbox, изоляция verifier и реальный сквозной запуск не подтверждены. No-Go сохраняется до локальной проверки; после неё нужен воспроизводимый benchmark-клон. Старые runs не возобновлять; LB_Calc_Web и одноразовое Java-приложение не использовать.
