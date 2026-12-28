# Подготовка локального release bundle

`export-release.mjs` — терминальная доставка после human approval. Скрипт не выполняет push, merge или deploy.

Он принимает только Claw run со всеми условиями:
- run завершён со state=completed и outcome=verified;
- adjudication.decision=accept;
- четыре Judge report имеют verdict=pass;
- финальный run contract verdict получен на узле verification;
- approval_gate завершён успешно, exception_gate не принят;
- worktree Claw сохранён в локальной ветке, commit и base SHA совпадают.

Скрипт проверяет локальную ветку, создаёт git bundle с изменениями относительно base SHA и сохраняет run-state, evidence bundle и manifest с SHA-256.

```bash
node platform/delivery/export-release.mjs --run-id <run-id> --repo /absolute/path/to/repository --out /absolute/path/outside/repository/release-<run-id>
```

Полученный changes.bundle можно проверить командой git bundle verify. Интеграция в основную ветку остаётся отдельным действием человека.
