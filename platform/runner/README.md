## Назначение

Скрипт preflight.sh проверяет только базовый профиль локального rootless Podman, который должен использоваться в caller-owned acceptance contract. Запускай его от того же OS-пользователя и в том же rootless Podman storage, под которым работает clawo serve; иначе результат не характеризует среду Claw:

- Podman подтверждает rootless=true;
- образ уже загружен и адресован immutable sha256 digest (pull не выполняется);
- контейнер стартует с network=none, read-only rootfs, drop ALL capabilities и no-new-privileges; внутри дополнительно проверяются CapEff=0 и NoNewPrivs=1;
- временная файловая система и единственный тестовый workspace доступны для записи;
- в контейнер не опубликованы известные Docker/Podman управляющие сокеты.

Это проверка конфигурации среды, а не runner для проекта и не доказательство полного выполнения No-Go.

## Базовый образ

В Containerfile описана только базовая среда инструментов. Она не включает runtime конкретного приложения: Java/Spring, Node.js, Python, Go и другие зависимости добавляются в производный project-specific image.

При сборке обязательно передавай BASE_IMAGE с immutable digest:

```bash
podman pull docker.io/library/debian:bookworm-slim
podman image inspect docker.io/library/debian:bookworm-slim --format '{{.Digest}}'
podman build \
  --build-arg BASE_IMAGE='docker.io/library/debian:bookworm-slim@sha256:<base-digest>' \
  -t agentic-runner-base:local \
  -f platform/runner/Containerfile platform/runner
```

Далее собери производный образ с runtime и зависимостями конкретного целевого репозитория. Зафиксируй итоговый image digest, загрузи образ в локальный rootless Podman и используй именно итоговую ссылку с sha256 в acceptance contract. Не используй mutable tags в checks. Во время проверок pull отключён.


Скрипт preflight.sh проверяет только базовый профиль локального rootless Podman, который должен использоваться в caller-owned acceptance contract:

- Podman подтверждает rootless=true;
- образ уже загружен и адресован immutable sha256 digest (pull не выполняется);
- контейнер стартует с network=none, read-only rootfs, drop ALL capabilities и no-new-privileges;
- временная файловая система и единственный тестовый workspace доступны для записи;
- в контейнер не опубликованы стандартные Docker/Podman управляющие сокеты.

Это проверка конфигурации среды, а не runner для проекта и не доказательство полного выполнения No-Go.

## Запуск

Из корня локального checkout платформы или целевого Git worktree:

```bash
bash platform/runner/preflight.sh registry.example/runner@sha256:<64-hex-digest> /path/to/target-worktree
```

Образ должен быть заранее собран и загружен локально. Скрипт не выполняет pull и не принимает изменяемые теги. В образе должны присутствовать POSIX sh, touch и id. Базовый Containerfile платформы содержит только общие инструменты; runtime приложения добавляется в производном образе.

## Использование в acceptance contract

Command/metric checks должны запускать команды проекта внутри rootless Podman, а не напрямую на хосте. Схема acceptance contract ограничивает обязательные параметры запуска: --pull=never, --network=none, --read-only, --cap-drop=ALL, --security-opt=no-new-privileges, лимиты ресурсов, --userns=keep-id и единственный writable mount workspace.

В контракт передаётся полный immutable digest образа. Содержимое workspace — недоверенный код; не монтируй в контейнер домашний каталог, сокеты, секреты, кэш учётных данных или посторонние репозитории.

## Ограничения

Успешный preflight не доказывает:
- отсутствие доступа агента к host files до запуска verifier;
- изоляцию Codex/OpenCode и реальную работу их sandbox;
- невозможность подмены контракта, тестов или evidence;
- read-only ограничения Judge на уровне фактических инструментов;
- блокирование доставки до human approval;
- корректность recovery/retry и отсутствие повторных внешних эффектов.

Эти свойства проверяются отдельно по чек-листу No-Go в WORKFLOW_MVP_SPEC.md. До закрытия всего чек-листа запускать недоверенный код запрещено.
