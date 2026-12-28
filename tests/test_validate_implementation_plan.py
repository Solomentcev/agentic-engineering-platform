import unittest

from tools.validate_implementation_plan import validate_plan


def sample():
    contract = {
        "task_id": "TASK-1",
        "repository": {"revision": "a" * 40},
        "acceptance_criteria": [{"id": "AC-001", "description": "Проверка"}],
    }
    plan = {
        "task_id": "TASK-1",
        "repository_revision": "a" * 40,
        "tasks": [{
            "id": "PLAN-001",
            "description": "Изменение",
            "role": "implementer",
            "depends_on": [],
            "acceptance_criteria": ["AC-001"],
        }],
        "execution_order": ["PLAN-001"],
    }
    return plan, contract


class ValidatePlanTests(unittest.TestCase):
    def test_valid_mvp_plan(self):
        plan, contract = sample()
        self.assertEqual(validate_plan(plan, contract), [])

    def test_unknown_dependency_is_rejected(self):
        plan, contract = sample()
        plan["tasks"][0]["depends_on"] = ["PLAN-999"]
        self.assertTrue(any("неизвестная зависимость" in item for item in validate_plan(plan, contract)))

    def test_unknown_acceptance_criterion_is_rejected(self):
        plan, contract = sample()
        plan["tasks"][0]["acceptance_criteria"] = ["AC-999"]
        self.assertTrue(any("неизвестный критерий" in item for item in validate_plan(plan, contract)))

    def test_task_id_mismatch_is_rejected(self):
        plan, contract = sample()
        plan["task_id"] = "TASK-2"
        self.assertTrue(any("task_id" in item for item in validate_plan(plan, contract)))

    def test_dependency_cycle_is_rejected(self):
        plan, contract = sample()
        plan["tasks"] = [
            {"id": "PLAN-001", "role": "implementer", "depends_on": ["PLAN-002"], "acceptance_criteria": ["AC-001"]},
            {"id": "PLAN-002", "role": "implementer", "depends_on": ["PLAN-001"], "acceptance_criteria": ["AC-001"]},
        ]
        plan["execution_order"] = ["PLAN-001", "PLAN-002"]
        errors = validate_plan(plan, contract, mvp=False)
        self.assertTrue(any("цикл зависимостей" in item for item in errors))

    def test_execution_order_must_include_all_tasks(self):
        plan, contract = sample()
        plan["execution_order"] = []
        self.assertTrue(any("execution_order" in item for item in validate_plan(plan, contract)))


if __name__ == "__main__":
    unittest.main()
