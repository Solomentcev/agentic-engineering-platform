import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, spawn, execFileSync } from "node:child_process";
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
const EXPORTER = path.join(ROOT, "platform/delivery/export-release.mjs");
const ROLES = ["specification", "architecture_code", "testing", "security"];

function git(repo, args) {
  return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
}
function createFixture(temp) {
  const repo = path.join(temp, "repo");
  fs.mkdirSync(repo);
  execFileSync("git", ["init", "--initial-branch=main", repo], { stdio: "ignore" });
  git(repo, ["config", "user.name", "Platform Test"]);
  git(repo, ["config", "user.email", "platform-test@example.invalid"]);
  fs.writeFileSync(path.join(repo, "README.md"), "base\n");
  git(repo, ["add", "README.md"]);
  git(repo, ["commit", "-m", "base"]);
  const baseSha = git(repo, ["rev-parse", "HEAD"]);
  git(repo, ["checkout", "-b", "clawo/run-1"]);
  fs.writeFileSync(path.join(repo, "change.txt"), "approved change\n");
  git(repo, ["add", "change.txt"]);
  git(repo, ["commit", "-m", "approved change"]);
  const commit = git(repo, ["rev-parse", "HEAD"]);
  git(repo, ["checkout", "main"]);
  return { repo, baseSha, commit };
}
function stateFixture(repo, baseSha, commit) {
  const judgeNodes = {
    judge_specification: { state: "succeeded", structured: { judge_role: "specification", verdict: "pass", report_id: "judge-specification-TASK-001" } },
    judge_code: { state: "succeeded", structured: { judge_role: "architecture_code", verdict: "pass", report_id: "judge-architecture-code-TASK-001" } },
    judge_testing: { state: "succeeded", structured: { judge_role: "testing", verdict: "pass", report_id: "judge-testing-TASK-001" } },
    judge_security: { state: "succeeded", structured: { judge_role: "security", verdict: "pass", report_id: "judge-security-TASK-001" } }
  };
  return {
    ok: true,
    runId: "run-1",
    workflow: "agentic-engineering-platform",
    state: "completed",
    execution: "completed",
    outcome: "verified",
    createdAt: "2026-12-28T10:00:00Z",
    endedAt: "2026-12-28T10:10:00Z",
    baseSha,
    evidenceId: "ev-final",
    contractHashes: { run: "contract-sha256" },
    runContractVerdict: { node: "verification", evidenceId: "ev-final", passed: true },
    isolation: { repo, worktree: path.join(repo, ".clawo-worktree"), branch: "clawo/run-1", baseSha, linked: [], commit, removed: true },
    nodes: {
      specification: { state: "succeeded", structured: { task_id: "TASK-001" } },
      verification_pre: { state: "succeeded", evidenceId: "ev-pre" },
      pre_verification_router: { state: "succeeded" },
      ...judgeNodes,
      adjudication: { state: "succeeded", structured: { decision: "accept", human_approval_required: false, judge_roles: ROLES, judge_reports: ["judge-specification-TASK-001", "judge-architecture-code-TASK-001", "judge-testing-TASK-001", "judge-security-TASK-001"] } },
      verification: { state: "succeeded", evidenceId: "ev-final" },
      approval_gate: { state: "succeeded" },
      exception_gate: { state: "skipped" }
    }
  };
}

test("export-release создаёт bundle только для принятого verified run", async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aep-delivery-"));
  const fixture = createFixture(temp);
  const state = stateFixture(fixture.repo, fixture.baseSha, fixture.commit);
  const server = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.headers.authorization !== "Bearer test-token") {
      response.writeHead(401);
      response.end(JSON.stringify({ ok: false }));
      return;
    }
    if (request.url === "/workflow/run-1/state") {
      response.end(JSON.stringify(state));
      return;
    }
    if (request.url === "/workflow/run-1/evidence?evidenceId=ev-final") {
      response.end(JSON.stringify({ ok: true, evidence: { id: "ev-final", checks: [{ id: "CHECK-001", passed: true }] } }));
      return;
    }
    response.writeHead(404);
    response.end(JSON.stringify({ ok: false }));
  });
  server.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const out = path.join(temp, "exports", "run-1");
  const result = await runAsync(process.execPath, [EXPORTER, "--run-id", "run-1", "--repo", fixture.repo, "--out", out], {
    encoding: "utf8",
    env: { ...process.env, CLAWO_API_URL: "http://127.0.0.1:" + server.address().port, OPENCLAW_SERVER_TOKEN: "test-token" }
  });
  assert.equal(result.status, 0, result.stderr);
  const manifest = JSON.parse(fs.readFileSync(path.join(out, "manifest.json"), "utf8"));
  assert.equal(manifest.outcome, "verified");
  assert.equal(manifest.adjudication_decision, "accept");
  assert.equal(manifest.commit_sha, fixture.commit);
  assert.equal(manifest.judge_reports.length, 4);
  assert.equal(fs.existsSync(path.join(out, "changes.bundle")), true);
  assert.equal(fs.existsSync(path.join(out, "run-state.json")), true);
  assert.equal(fs.existsSync(path.join(out, "evidence.json")), true);
  assert.match(git(fixture.repo, ["bundle", "verify", path.join(out, "changes.bundle")]), /bundle/);
});
