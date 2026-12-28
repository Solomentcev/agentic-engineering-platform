import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";


function runAsync(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, options);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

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

test("report собирает runtime outcomes, review latency и post-release метрики", async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aep-report-"));
  const dataDir = path.join(temp, "agentic-engineering-platform");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, "release-outcomes.jsonl"), JSON.stringify({
    release_id: "REL-REPORT-1",
    run_id: "run-1",
    task_id: "TASK-001",
    status: "released",
    released_at: "2026-12-28T12:00:00Z",
    pre_release_defects: 2,
    escaped_defects: 1,
    maintenance_hours: 1.5,
    maintenance_cost: 50,
    currency: "EUR"
  }) + "\\n");
  const server = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.headers.authorization !== "Bearer test-token") {
      response.writeHead(401);
      response.end(JSON.stringify({ ok: false }));
      return;
    }
    if (request.url.startsWith("/runs/outcomes?")) {
      response.end(JSON.stringify({
        ok: true,
        rows: [
          { runId: "run-1", outcome: "verified", durationMs: 180000, costUsd: 4 },
          { runId: "run-2", outcome: "refuted", durationMs: 240000, costUsd: 2 },
          { runId: "run-3", outcome: "unverified", durationMs: 60000, costUsd: 1 }
        ],
        groups: [{
          key: "agentic-engineering-platform",
          verified: 1,
          refuted: 1,
          unverified: 1,
          notCompleted: 0,
          verifiedRate: 0.5,
          costUsd: 7,
          costPerVerified: 7,
          medianDurationMs: 180000
        }]
      }));
      return;
    }
    if (request.url === "/workflow/run-1/state") {
      response.end(JSON.stringify({
        ok: true,
        nodes: {
          approval_gate: {
            startedAt: "2026-12-28T10:00:00Z",
            endedAt: "2026-12-28T10:05:00Z"
          }
        }
      }));
      return;
    }
    if (request.url === "/workflow/run-2/state") {
      response.end(JSON.stringify({
        ok: true,
        nodes: {
          exception_gate: {
            startedAt: "2026-12-28T10:00:00Z",
            endedAt: "2026-12-28T10:03:00Z"
          }
        }
      }));
      return;
    }
    response.writeHead(404);
    response.end(JSON.stringify({ ok: false }));
  });
  server.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  const result = await runAsync(process.execPath, [path.join(ROOT, "platform/evaluation/report.mjs")], {
    encoding: "utf8",
    env: {
      ...process.env,
      CLAWO_API_URL: "http://127.0.0.1:" + address.port,
      OPENCLAW_SERVER_TOKEN: "test-token",
      XDG_DATA_HOME: temp
    }
  });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.workflow_runs, 3);
  assert.equal(report.verified_rate, 0.5);
  assert.equal(report.cycle_time_median_minutes, 3);
  assert.equal(report.cost_per_verified_usd, 7);
  assert.equal(report.review_latency_median_minutes, 4);
  assert.equal(report.defect_escape_rate, 1 / 3);
  assert.equal(report.rollback_rate, 0);
  assert.equal(report.maintenance_effort_hours, 1.5);
  assert.equal(report.maintenance_cost_by_currency.EUR, 50);
});
