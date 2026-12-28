import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LAUNCHER = path.join(ROOT, "platform/workflow/start.mjs");

function git(repo, args) {
  return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
}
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

test("launcher отправляет в Claw 8.15.1 полный workflow и caller-owned contract", async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "aep-launcher-"));
  const repo = path.join(temp, "repository");
  fs.mkdirSync(repo);
  execFileSync("git", ["init", "--initial-branch=main", repo], { stdio: "ignore" });
  git(repo, ["config", "user.name", "Platform Test"]);
  git(repo, ["config", "user.email", "platform-test@example.invalid"]);
  fs.writeFileSync(path.join(repo, "README.md"), "fixture\n");
  git(repo, ["add", "README.md"]);
  git(repo, ["commit", "-m", "fixture"]);
  git(repo, ["remote", "add", "origin", "https://github.com/owner/repository"]);
  const revision = git(repo, ["rev-parse", "HEAD"]);

  const contractFile = path.join(temp, "acceptance-contract.json");
  fs.writeFileSync(contractFile, JSON.stringify({
    contract_id: "CONTRACT-001",
    task_id: "TASK-001",
    repository: { url: "https://github.com/owner/repository", revision },
    acceptance_criteria: [{
      id: "AC-001",
      description: "Тесты проходят",
      verification: "automated",
      verification_details: "CHECK-001"
    }],
    checks: [{
      id: "CHECK-001",
      criterion_ids: ["AC-001"],
      required: true,
      spec: { type: "command", cmd: "mvn", args: ["-B", "test"], cwd: ".", timeoutMs: 900000, expectExit: 0 }
    }],
    protectTests: true,
    protectPaths: ["src/test"],
    checkEnv: "minimal",
    tamperChecks: false,
    fixOnFailureRounds: 0
  }));
  const taskFile = path.join(temp, "task-input.json");
  fs.writeFileSync(taskFile, JSON.stringify({
    task: {
      task_id: "TASK-001",
      title: "Тестовая задача",
      description: "Проверить сборку и тесты",
      scope: { in_scope: ["проверка"], out_of_scope: ["деплой"] },
      constraints: ["не менять публичный API"],
      risk_level: "low"
    },
    repository: { path: repo, url: "https://github.com/owner/repository", revision },
    acceptance_contract_file: contractFile,
    execution: { image: "localhost/engineering-runner:latest" },
    engines: { read_only: "opencode", write: "codex" }
  }));

  const bin = path.join(temp, "bin");
  fs.mkdirSync(bin);
  const podman = path.join(bin, "podman");
  fs.writeFileSync(podman, [
    "#!/bin/sh",
    'if [ "$1" = "info" ]; then printf \'%s\\n\' \'{"host":{"security":{"rootless":true}}}\'; exit 0; fi',
    'if [ "$1" = "image" ] && [ "$2" = "exists" ]; then exit 0; fi',
    "exit 1",
    ""
  ].join("\n"));
  fs.chmodSync(podman, 0o755);

  let posted;
  const server = createServer(async (request, response) => {
    response.setHeader("content-type", "application/json");
    if (request.headers.authorization !== "Bearer test-token" || request.method !== "POST" || request.url !== "/workflow/new") {
      response.writeHead(401);
      response.end(JSON.stringify({ ok: false }));
      return;
    }
    let body = "";
    for await (const chunk of request) body += chunk;
    posted = JSON.parse(body);
    response.end(JSON.stringify({ ok: true, runId: "wf-test" }));
  });
  server.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const result = await runAsync(process.execPath, [LAUNCHER, taskFile], {
    env: {
      ...process.env,
      PATH: bin + path.delimiter + process.env.PATH,
      CLAWO_API_URL: "http://127.0.0.1:" + server.address().port,
      OPENCLAW_SERVER_TOKEN: "test-token"
    }
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /wf-test/);
  assert.ok(posted);
  assert.equal(posted.cwd, repo);
  assert.equal(posted.spec.name, "agentic-engineering-platform");
  assert.deepEqual(posted.spec.isolation, { mode: "worktree", link: [] });
  assert.equal(posted.spec.maxBudgetUsd, 2);
  assert.equal(posted.spec.maxNodeVisits, 40);
  assert.equal(posted.spec.forum, undefined);
  assert.equal(posted.contract.id, "CONTRACT-001");
  assert.equal(posted.contract.protectTests, true);
  assert.equal(posted.contract.checkEnv, "minimal");
  assert.equal(posted.contract.fixOnFailureRounds, 0);
  assert.equal(posted.contract.tamperChecks, false);
  assert.equal(posted.contract.checks[0].id, "CHECK-001");
  assert.equal(posted.contract.checks[0].spec.type, "command");

  const nodes = posted.spec.nodes;
  const ids = nodes.map((node) => node.id);
  for (const id of [
    "specification", "planning", "implementation", "test_engineering",
    "verification_pre", "pre_verification_router", "judge_specification",
    "judge_code", "judge_testing", "judge_security", "adjudication",
    "verification", "decision_router", "approval_gate", "exception_gate"
  ]) assert.ok(ids.includes(id), "missing workflow node " + id);

  const implementer = nodes.find((node) => node.id === "implementation");
  assert.equal(implementer.engine, "codex");
  assert.equal(implementer.sandboxMode, "workspace-write");
  assert.equal(implementer.continueConversation, true);
  assert.ok(implementer.inputs.includes("adjudication"));
  assert.ok(implementer.inputs.includes("judge_security"));
  const judge = nodes.find((node) => node.id === "judge_code");
  assert.equal(judge.engine, "opencode");
  assert.match(judge.prompt, /acceptance_check_mapping/);
  assert.match(nodes.find((node) => node.id === "adjudication").prompt, /CHECK-001/);
  assert.equal(judge.sandboxMode, "read-only");
  assert.equal(nodes.find((node) => node.id === "test_engineering").continueConversation, true);

  const preRouter = nodes.find((node) => node.id === "pre_verification_router");
  assert.equal(preRouter.routes[0].when.type, "node_succeeded");
  assert.equal(preRouter.routes[0].to, "judge_specification");
  assert.equal(preRouter.default, "exception_gate");

  const decisionRouter = nodes.find((node) => node.id === "decision_router");
  const conditions = decisionRouter.routes[0].when.all;
  assert.ok(conditions.some((condition) => condition.field === "judge_reports.3"));
  assert.ok(conditions.some((condition) => condition.field === "judge_roles.3"));
  assert.equal(conditions.length, 19);
  const reviseConditions = decisionRouter.routes[1].when.all;
  assert.ok(reviseConditions.some((condition) => condition.type === "visits_lt" && condition.node === "implementation" && condition.n === 2));
  assert.ok(reviseConditions.some((condition) => condition.type === "node_succeeded" && condition.node === "verification"));
  assert.ok(reviseConditions.some((condition) => condition.field === "decision" && condition.value === "revise"));
  assert.ok(reviseConditions.some((condition) => condition.field === "human_approval_required" && condition.value === false));
});
