import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RECORD = path.join(ROOT, "platform/evaluation/record-release.mjs");
const HARNESS = path.join(ROOT, "platform/harness/run-check.mjs");
const START = path.join(ROOT, "platform/workflow/start.mjs");

function fixture(directory, value) {
  const file = path.join(directory, "record.json");
  fs.writeFileSync(file, JSON.stringify(value));
  return file;
}
function releaseRecord(overrides = {}) {
  return {
    release_id: "REL-TEST-1",
    run_id: "run-test",
    task_id: "TASK-001",
    status: "released",
    released_at: "2026-12-28T12:00:00Z",
    pre_release_defects: 1,
    escaped_defects: 0,
    maintenance_hours: 0.5,
    ...overrides
  };
}

test("record-release сохраняет запись вне репозитория с правами 0600", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aep-eval-"));
  const file = fixture(temp, releaseRecord());
  const result = spawnSync(process.execPath, [RECORD, file], {
    encoding: "utf8",
    env: { ...process.env, XDG_DATA_HOME: temp }
  });
  assert.equal(result.status, 0, result.stderr);
  const output = path.join(temp, "agentic-engineering-platform", "release-outcomes.jsonl");
  const rows = fs.readFileSync(output, "utf8").trim().split("\n");
  assert.equal(rows.length, 1);
  assert.equal(JSON.parse(rows[0]).release_id, "REL-TEST-1");
  assert.equal(fs.statSync(output).mode & 0o777, 0o600);
});

test("record-release отклоняет повторный release_id", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aep-eval-"));
  const file = fixture(temp, releaseRecord());
  const env = { ...process.env, XDG_DATA_HOME: temp };
  assert.equal(spawnSync(process.execPath, [RECORD, file], { env }).status, 0);
  const duplicate = spawnSync(process.execPath, [RECORD, file], { env, encoding: "utf8" });
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /уже записан/);
});

test("record-release требует валюту при записи maintenance_cost", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aep-eval-"));
  const file = fixture(temp, releaseRecord({ maintenance_cost: 50 }));
  const result = spawnSync(process.execPath, [RECORD, file], {
    encoding: "utf8",
    env: { ...process.env, XDG_DATA_HOME: temp }
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /currency/);
});

test("harness отклоняет пустой вызов до обращения к Podman", () => {
  const result = spawnSync(process.execPath, [HARNESS], { encoding: "utf8" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /использование/);
});

test("launcher не создаёт запуск без task-input", () => {
  const result = spawnSync(process.execPath, [START], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /task-input/);
});
