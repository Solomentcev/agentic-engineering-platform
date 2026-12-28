#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

function die(message) { console.error("[delivery] " + message); process.exit(1); }
function git(repoPath, args, options = {}) {
  return execFileSync("git", ["-C", repoPath, ...args], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options
  }).trim();
}
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!["--run-id", "--repo", "--out"].includes(key)) die("неизвестный аргумент: " + key);
    const value = argv[++i];
    if (!value) die("после " + key + " требуется значение");
    out[key.slice(2).replace(/-([a-z])/g, (_, x) => x.toUpperCase())] = value;
  }
  if (!out.runId || !out.repo || !out.out) die("использование: export-release.mjs --run-id RUN_ID --repo /absolute/repo --out /absolute/output-dir");
  if (!/^[A-Za-z0-9._:-]+$/.test(out.runId)) die("недопустимый run-id");
  if (!path.isAbsolute(out.repo) || !path.isAbsolute(out.out)) die("--repo и --out должны быть абсолютными путями");
  return out;
}
const args = parseArgs(process.argv.slice(2));
const repoPath = fs.realpathSync(args.repo);
if (git(repoPath, ["rev-parse", "--show-toplevel"]) !== repoPath) die("--repo должен указывать на корень Git-репозитория");
if (git(repoPath, ["status", "--porcelain", "--untracked-files=all"])) die("исходный checkout должен быть чистым");
const parent = path.dirname(args.out);
fs.mkdirSync(parent, { recursive: true });
const outParent = fs.realpathSync(parent);
const outDir = path.join(outParent, path.basename(args.out));
const relOut = path.relative(repoPath, outDir);
if (relOut === "" || (!relOut.startsWith("..") && !path.isAbsolute(relOut))) die("--out должен находиться вне целевого репозитория");
if (fs.existsSync(outDir)) die("каталог результата уже существует: " + outDir);

const apiBase = (process.env.CLAWO_API_URL || "http://127.0.0.1:18796").replace(/\/$/, "");
let apiUrl;
try { apiUrl = new URL(apiBase); } catch { die("CLAWO_API_URL имеет неверный URL"); }
if (apiUrl.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(apiUrl.hostname) ||
    apiUrl.pathname !== "/" || apiUrl.username || apiUrl.password || apiUrl.search || apiUrl.hash) {
  die("Claw API разрешён только на loopback HTTP");
}
const token = process.env.OPENCLAW_SERVER_TOKEN || (() => {
  try { return fs.readFileSync(path.join(os.homedir(), ".openclaw", "server-token"), "utf8").trim(); }
  catch { return ""; }
})();
if (!token) die("не найден токен Claw: ~/.openclaw/server-token или OPENCLAW_SERVER_TOKEN");
async function apiGet(endpoint) {
  let response;
  try {
    response = await fetch(apiBase + endpoint, {
      headers: { authorization: "Bearer " + token },
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) { die("ошибка Claw API: " + error.message); }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.ok !== true) die("Claw API вернул ошибку: " + JSON.stringify(payload));
  return payload;
}
const statePayload = await apiGet("/workflow/" + encodeURIComponent(args.runId) + "/state");
const state = statePayload;
if (state.runId !== args.runId || state.workflow !== "agentic-engineering-platform") die("run_id/workflow не совпадают");
if (state.state !== "completed" || state.execution !== "completed" || state.outcome !== "verified") {
  die("доставка запрещена: run должен быть completed + verified");
}
const nodes = state.nodes || {};
if (nodes.approval_gate?.state !== "succeeded" || nodes.exception_gate?.state === "succeeded") {
  die("доставка запрещена: требуется успешный approval_gate, exception_gate не должен быть принят");
}
if (nodes.adjudication?.structured?.decision !== "accept" || nodes.adjudication?.structured?.human_approval_required !== false) die("доставка запрещена: Adjudicator не принял результат или потребовал human review");
if (nodes.verification_pre?.state !== "succeeded" || nodes.pre_verification_router?.state !== "succeeded" || nodes.verification?.state !== "succeeded") die("предварительный verifier gate и оба verifier должны завершиться успешно");
if (!state.runContractVerdict?.passed || state.runContractVerdict.node !== "verification") die("финальный run contract verdict отсутствует или не пройден");
if (!state.contractHashes?.run) die("отсутствует fingerprint caller-owned contract");
const expectedRoles = ["specification", "architecture_code", "testing", "security"];
const judgeNodes = [
  ["judge_specification", "specification"],
  ["judge_code", "architecture_code"],
  ["judge_testing", "testing"],
  ["judge_security", "security"]
];
const judgeReports = judgeNodes.map(([nodeId, role]) => {
  const report = nodes[nodeId]?.structured;
  if (nodes[nodeId]?.state !== "succeeded" || !report || report.judge_role !== role || report.verdict !== "pass" || !report.report_id) {
    die("отсутствует успешный Judge report: " + role);
  }
  return { role, report_id: report.report_id, verdict: report.verdict };
});
const adjudication = nodes.adjudication.structured;
if (!Array.isArray(adjudication.judge_roles) || expectedRoles.some((role) => !adjudication.judge_roles.includes(role))) {
  die("Adjudicator не подтвердил все четыре Judge-роли");
}
if (!Array.isArray(adjudication.judge_reports) || judgeReports.some((r) => !adjudication.judge_reports.includes(r.report_id))) {
  die("Adjudicator не сослался на все четыре Judge report");
}
const isolation = state.isolation;
if (!isolation?.branch || !isolation.commit || !isolation.baseSha || isolation.removed !== true || isolation.saveError || (isolation.linked || []).length !== 0) {
  die("Claw worktree не сохранён корректно");
}
if (fs.realpathSync(isolation.repo) !== repoPath) die("worktree создан для другого репозитория");
if (state.baseSha && state.baseSha !== isolation.baseSha) die("base SHA run и worktree расходятся");
const branchCommit = git(repoPath, ["rev-parse", isolation.branch]);
if (branchCommit !== isolation.commit) die("локальная ветка не совпадает с сохранённым commit");
try { git(repoPath, ["merge-base", "--is-ancestor", isolation.baseSha, isolation.commit]); }
catch { die("base SHA не является предком release commit"); }
const evidenceId = state.runContractVerdict.evidenceId;
if (!evidenceId || state.evidenceId !== evidenceId) die("нет финального evidence bundle");
const evidencePayload = await apiGet("/workflow/" + encodeURIComponent(args.runId) + "/evidence?evidenceId=" + encodeURIComponent(evidenceId));
fs.mkdirSync(outDir, { recursive: false });
const bundlePath = path.join(outDir, "changes.bundle");
try {
  git(repoPath, ["bundle", "create", bundlePath, isolation.branch, "^" + isolation.baseSha]);
  git(repoPath, ["bundle", "verify", bundlePath]);
} catch (error) { die("не удалось собрать git bundle: " + error.message); }
fs.chmodSync(bundlePath, 0o600);
const statePath = path.join(outDir, "run-state.json");
const evidencePath = path.join(outDir, "evidence.json");
fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
fs.writeFileSync(evidencePath, JSON.stringify(evidencePayload.evidence, null, 2) + "\n", { mode: 0o600 });
const sha = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const manifest = {
  schema_version: "1.0",
  run_id: state.runId,
  workflow: state.workflow,
  task_id: nodes.specification?.structured?.task_id,
  state: state.state,
  outcome: state.outcome,
  created_at: state.createdAt,
  ended_at: state.endedAt,
  repository: repoPath,
  base_sha: isolation.baseSha,
  branch: isolation.branch,
  commit_sha: isolation.commit,
  contract_sha256: state.contractHashes.run,
  preliminary_evidence_id: nodes.verification_pre.evidenceId,
  final_evidence_id: evidenceId,
  judge_reports: judgeReports,
  adjudication_decision: adjudication.decision,
  human_approval: nodes.approval_gate.state,
  files: {
    bundle: { path: "changes.bundle", sha256: sha(bundlePath) },
    run_state: { path: "run-state.json", sha256: sha(statePath) },
    evidence: { path: "evidence.json", sha256: sha(evidencePath) }
  },
  delivery: "local bundle only; push/merge/deploy are not performed"
};
const manifestPath = path.join(outDir, "manifest.json");
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
console.log(JSON.stringify({ exported: true, run_id: args.runId, branch: isolation.branch, commit: isolation.commit, output: outDir }, null, 2));
