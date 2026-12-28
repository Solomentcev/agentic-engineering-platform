# Контролируемая доставка

Отдельный exporter и генератор Git bundle не нужны: Claw Orchestrator 8.15.1 при `isolation: "worktree"` сохраняет результат workflow в локальной ветке `clawo/<runId>` и фиксирует состояние запуска и evidence.

После успешного финального verifier, принятого Adjudicator и явного human approval ответственный:
1. проверяет diff и evidence в ветке `clawo/<runId>`;
2. запускает необходимые проверки интеграции;
3. создаёт PR или переносит изменения в целевую ветку согласно правилам репозитория.

Автоматические push, merge, deploy и release не входят в workflow. Отсутствие human approval, verified outcome или полного набора Judge-отчётов означает запрет интеграции.
