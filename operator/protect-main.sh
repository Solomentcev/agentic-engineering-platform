#!/usr/bin/env bash
set -euo pipefail

REPOSITORY="Solomentcev/agentic-engineering-platform"
BRANCH="main"

command -v gh >/dev/null 2>&1 || {
  echo "ОШИБКА: GitHub CLI (gh) не найден." >&2
  exit 1
}
gh auth status >/dev/null || {
  echo "ОШИБКА: GitHub CLI не авторизован. Нужны права администратора репозитория." >&2
  exit 1
}

if gh api "repos/${REPOSITORY}/branches/${BRANCH}/protection" >/dev/null 2>&1; then
  echo "Ветка уже защищена. Скрипт не перезаписывает существующие правила."
  exit 0
fi

if [[ "${1:-}" != "--apply" ]]; then
  cat <<'INFO'
Будут включены правила для main:
- изменения только через Pull Request;
- обязательный успешный status check static-validation;
- актуальная base branch перед слиянием;
- enforcement для администраторов;
- запрет force-push и удаления ветки;
- 0 обязательных approvals (одиночный владелец может сам проверить и слить PR).

Для применения выполни:
  bash operator/protect-main.sh --apply
INFO
  exit 0
fi

gh api --method PUT "repos/${REPOSITORY}/branches/${BRANCH}/protection" \
  -H "Accept: application/vnd.github+json" \
  --input - <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["static-validation"]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": false,
    "required_approving_review_count": 0
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": false
}
JSON

gh api "repos/${REPOSITORY}/branches/${BRANCH}/protection" \
  --jq '{enforce_admins: .enforce_admins.enabled, required_checks: .required_status_checks.contexts, strict: .required_status_checks.strict, force_pushes: .allow_force_pushes.enabled, deletions: .allow_deletions.enabled}'
