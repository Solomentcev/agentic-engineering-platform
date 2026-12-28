#!/usr/bin/env python3
"""Детерминированная проверка связей плана реализации с контрактом приёмки."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def validate_plan(plan: dict[str, Any], contract: dict[str, Any], *, mvp: bool = True) -> list[str]:
    errors: list[str] = []

    if plan.get("task_id") != contract.get("task_id"):
        errors.append("task_id плана не совпадает с task_id контракта приёмки")

    repository = contract.get("repository")
    if not isinstance(repository, dict):
        errors.append("в контракте отсутствует объект repository")
    elif plan.get("repository_revision") != repository.get("revision"):
        errors.append("repository_revision плана не совпадает с ревизией контракта")

    criteria = contract.get("acceptance_criteria", [])
    criterion_ids = [item.get("id") for item in criteria if isinstance(item, dict)]
    if len(criterion_ids) != len(set(criterion_ids)):
        errors.append("контракт приёмки содержит повторяющиеся ID критериев")
    known_criteria = set(criterion_ids)

    tasks = plan.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        errors.append("план должен содержать непустой массив tasks")
        return errors

    task_ids = [task.get("id") for task in tasks if isinstance(task, dict)]
    if len(task_ids) != len(tasks):
        errors.append("каждый элемент tasks должен быть объектом")
        return errors
    if any(not isinstance(task_id, str) or not task_id for task_id in task_ids):
        errors.append("каждая задача должна иметь непустой строковый id")
        return errors
    if len(task_ids) != len(set(task_ids)):
        errors.append("план содержит повторяющиеся ID задач")

    known_tasks = set(task_ids)
    dependencies: dict[str, list[str]] = {}
    for task in tasks:
        task_id = task["id"]
        deps = task.get("depends_on", [])
        if not isinstance(deps, list) or any(not isinstance(dep, str) for dep in deps):
            errors.append(f"{task_id}: depends_on должен быть массивом строк")
            continue
        if len(deps) != len(set(deps)):
            errors.append(f"{task_id}: повторяющиеся зависимости")
        if task_id in deps:
            errors.append(f"{task_id}: задача не может зависеть от самой себя")
        for dep in deps:
            if dep not in known_tasks:
                errors.append(f"{task_id}: неизвестная зависимость {dep}")
        dependencies[task_id] = deps

        refs = task.get("acceptance_criteria", [])
        if not isinstance(refs, list):
            errors.append(f"{task_id}: acceptance_criteria должен быть массивом")
            continue
        for criterion_id in refs:
            if criterion_id not in known_criteria:
                errors.append(f"{task_id}: неизвестный критерий приёмки {criterion_id}")

    # Поиск циклов в графе зависимостей.
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(task_id: str) -> None:
        if task_id in visiting:
            errors.append(f"обнаружен цикл зависимостей через {task_id}")
            return
        if task_id in visited:
            return
        visiting.add(task_id)
        for dep in dependencies.get(task_id, []):
            if dep in known_tasks:
                visit(dep)
        visiting.remove(task_id)
        visited.add(task_id)

    for task_id in task_ids:
        visit(task_id)

    order = plan.get("execution_order")
    if not isinstance(order, list) or any(not isinstance(item, str) for item in order):
        errors.append("execution_order должен быть массивом строк")
    else:
        if len(order) != len(set(order)):
            errors.append("execution_order содержит повторяющиеся ID")
        if set(order) != known_tasks or len(order) != len(task_ids):
            errors.append("execution_order должен содержать каждый ID задачи ровно один раз")
        positions = {task_id: index for index, task_id in enumerate(order)}
        for task_id, deps in dependencies.items():
            for dep in deps:
                if dep in positions and task_id in positions and positions[dep] >= positions[task_id]:
                    errors.append(f"execution_order ставит {task_id} раньше зависимости {dep}")

    if mvp:
        if len(tasks) != 1:
            errors.append("для MVP план должен содержать ровно одну задачу реализации")
        elif tasks[0].get("role") != "implementer":
            errors.append("единственная задача MVP должна быть назначена роли implementer")

    return errors


def load_json(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as file:
        value = json.load(file)
    if not isinstance(value, dict):
        raise ValueError(f"{path}: корневое значение должно быть JSON-объектом")
    return value


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", required=True, type=Path, help="Путь к implementation-plan.json")
    parser.add_argument("--acceptance-contract", required=True, type=Path, help="Путь к контракту приёмки")
    parser.add_argument("--allow-multiple-tasks", action="store_true", help="Не применять ограничение MVP на одну задачу")
    args = parser.parse_args()

    try:
        plan = load_json(args.plan)
        contract = load_json(args.acceptance_contract)
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"Ошибка чтения входных данных: {error}", file=sys.stderr)
        return 2

    errors = validate_plan(plan, contract, mvp=not args.allow_multiple_tasks)
    if errors:
        print("План не прошёл детерминированную проверку:")
        for error in errors:
            print(f"- {error}")
        return 1

    print("План прошёл детерминированную проверку связей и зависимостей.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
