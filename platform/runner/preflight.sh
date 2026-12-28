#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Использование:
  platform/runner/preflight.sh <image@sha256:digest> [путь-к-worktree]

Проверяет локальный rootless Podman и фактическое поведение базового
контейнерного профиля: read-only rootfs, writable workspace/tmpfs,
отсутствие опубликованных container sockets и запуск без сети.

Скрипт не доказывает все пункты No-Go из WORKFLOW_MVP_SPEC.md.
USAGE
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" || $# -lt 1 || $# -gt 2 ]]; then
  usage
  exit 2
fi

image="$1"
workspace="${2:-$(pwd)}"

if [[ ! "$image" =~ ^[^[:space:]]+@sha256:[0-9a-f]{64}$ ]]; then
  echo "ОШИБКА: требуется ссылка на локальный образ с immutable sha256 digest." >&2
  exit 1
fi

command -v podman >/dev/null 2>&1 || { echo "ОШИБКА: podman не найден." >&2; exit 1; }
command -v git >/dev/null 2>&1 || { echo "ОШИБКА: git не найден." >&2; exit 1; }

workspace="$(cd "$workspace" && pwd -P)"
git -C "$workspace" rev-parse --is-inside-work-tree >/dev/null 2>&1 || {
  echo "ОШИБКА: указанный каталог не является Git worktree." >&2
  exit 1
}

rootless="$(podman info --format '{{.Host.Security.Rootless}}' 2>/dev/null || true)"
if [[ "$rootless" != "true" ]]; then
  echo "ОШИБКА: Podman не подтвердил rootless=true (получено: '$rootless')." >&2
  exit 1
fi

podman image exists "$image" || {
  echo "ОШИБКА: immutable образ отсутствует локально; preflight не выполняет pull." >&2
  exit 1
}

probe_dir="$(mktemp -d)"
cleanup() {
  rm -rf "$probe_dir"
}
trap cleanup EXIT

printf 'preflight-only\n' > "$probe_dir/.workspace-visible"

echo "Проверка контейнерного профиля..."
podman run --rm \
  --pull=never \
  --network=none \
  --read-only \
  --cap-drop=ALL \
  --security-opt=no-new-privileges \
  --pids-limit=64 \
  --memory=1g \
  --cpus=1 \
  --userns=keep-id \
  --tmpfs /tmp:rw,nosuid,size=1g \
  --volume "$probe_dir:/workspace:rw" \
  --workdir /workspace \
  "$image" \
  sh -euc '
    test -f /workspace/.workspace-visible
    if touch /rootfs-must-be-read-only 2>/dev/null; then
      echo "ОШИБКА: rootfs доступна для записи" >&2
      exit 21
    fi
    touch /tmp/preflight-tmpfs-write
    touch /workspace/.workspace-write-test
    rm /workspace/.workspace-write-test
    cap_eff=""
    no_new_privs=""
    while read -r key value rest; do
      case "$key" in
        CapEff:) cap_eff="$value" ;;
        NoNewPrivs:) no_new_privs="$value" ;;
      esac
    done < /proc/self/status
    test "$cap_eff" = "0000000000000000" || { echo "ОШИБКА: capabilities не сброшены" >&2; exit 24; }
    test "$no_new_privs" = "1" || { echo "ОШИБКА: no-new-privileges не включён" >&2; exit 25; }
    if test -S /run/podman/podman.sock || test -S /var/run/docker.sock || test -S "/run/user/$(id -u)/podman/podman.sock"; then
      echo "ОШИБКА: управляющий socket доступен внутри контейнера" >&2
      exit 22
    fi
    while read -r iface destination gateway flags rest; do
      if test "$destination" = "00000000"; then
        echo "ОШИБКА: обнаружен IPv4 default route при network=none" >&2
        exit 23
      fi
    done < /proc/net/route
    printf "container_profile=pass\n"
    printf "uid_gid=%s:%s\n" "$(id -u)" "$(id -g)"
    printf "workspace_write=pass\nrootfs_read_only=pass\ntmpfs_write=pass\n"
    printf "known_control_sockets=not-mounted\ncapabilities=none\nno_new_privs=1\n"
  '

echo "Podman rootless=true; образ=$image"
echo "Результат: базовый контейнерный профиль прошёл локальную проверку."
echo "Это не закрывает остальные пункты No-Go: доступ агента к host files, изоляцию Judge, tamper protection, approval и recovery нужно проверять отдельно."
