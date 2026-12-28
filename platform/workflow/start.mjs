#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RUNNER = path.join(ROOT, "platform", "harness", "run-check.mjs");
const SCHEMAS = path.join(ROOT, "contracts");
const SKILLS = path.join(ROOT, "platform", "skills");
function die(message) { console.error("[platform] " + message); process.exit(1); }
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (error) { die("не удалось прочитать " + file + ": " + error.message); }
}
function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
function normalizeRemote(value) {
  return String(value || "").trim().replace(/\.git$/, "").replace(/^git@github\.com:/, "https://github.com/").replace(/^ssh:\/\/git@github\.com\//, "https://github.com/");
}
function safeRelative(value, label) {
  const normalized = path.normalize(value || ".");
  if (path.isAbsolute(normalized) || normalized === ".." || normalized.startsWith(".." + path.sep)) {
    die(label + ": путь должен находиться внутри репозитория");
  }
  return normalized;
}
function schema(name) { return readJson(path.join(SCHEMAS, name)); }
function skill(name) {
  try { return fs.readFileSync(path.join(SKILLS, name + ".md"), "utf8"); }
  catch (error) { die("не удалось загрузить Skill " + name + ": " + error.message); }
}
function checkPodman(image) {
  const env = Object.fromEntries(["PATH", "HOME", "USER", "LANG", "TMPDIR", "XDG_RUNTIME_DIR"]
    .filter((key) => process.env[key]).map((key) => [key, process.env[key]]));
  let info;
  try {
    info = JSON.parse(execFileSync("podman", ["info", "--format", "json"], {
      encoding: "utf8", env, stdio: ["ignore", "pipe", "pipe"], timeout: 15000
    }));
  } catch (error) { die("rootless Podman не готов: " + error.message); }
  if (info?.host?.security?.rootless !== true) die("требуется rootless Podman");
  const found = spawnSync("podman", ["image", "exists", image], { env, stdio: "ignore" });
  if (found.error || found.status !== 0) die("локальный образ " + image + " не найден; pull запрещён");
}
function buildClawContract(contract, image) {
  if (!Array.isArray(contract.checks) || contract.checks.length === 0) die("в acceptance contract отсутствует checks[]");
  const checks = contract.checks.map((entry, index) => {
    if (!entry || typeof entry.id !== "string" || !entry.spec) die("checks[" + index + "] должен содержать id и spec");
    const spec = { ...entry.spec };
    if (spec.args !== undefined && (!Array.isArray(spec.args) || spec.args.some((arg) => typeof arg !== "string"))) die("checks[" + index + "].args должен быть массивом строк");
    if (spec.type === "command" || spec.type === "metric") {
      if (typeof spec.cmd !== "string" || !spec.cmd.trim()) die("checks[" + index + "]: cmd обязателен");
      if (spec.canary === true) die("canary запрещён: Claw запускает его вне контейнера");
      const checkCwd = safeRelative(spec.cwd || ".", "checks[" + index + "].cwd");
      const command = [spec.cmd, ...(Array.isArray(spec.args) ? spec.args : [])];
      spec.cmd = process.execPath;
      spec.args = [RUNNER, "--image", image, "--cwd", checkCwd, "--", ...command];
      spec.cwd = ".";
      delete spec.canary;
    } else if (spec.type !== "file" && spec.type !== "diff_policy") {
      die("checks[" + index + "]: тип " + String(spec.type) + " запрещён; HTTP/screenshot требуют отдельной сетевой политики");
    }
    return { id: entry.id, required: entry.required !== false, spec };
  });
  return {
    id: contract.contract_id,
    checks,
    protectTests: contract.protectTests !== false,
    protectPaths: Array.isArray(contract.protectPaths) ? contract.protectPaths : [],
    checkEnv: "minimal",
    tamperChecks: false,
    fixOnFailureRounds: 0
  };
}

const inputFile = process.argv[2];
if (!inputFile) die("использование: node platform/workflow/start.mjs <task-input.json>");
const input = readJson(path.resolve(inputFile));
const task = input.task;
const repository = input.repository;
const execution = input.execution;
if (typeof task?.task_id !== "string" || !/^TASK-[A-Za-z0-9._:-]+$/.test(task.task_id) || typeof task?.title !== "string" || !task.title || typeof task?.description !== "string" || !task.description) die("task: нужны task_id TASK-..., title и description");
if (!Array.isArray(task.scope?.in_scope) || task.scope.in_scope.length === 0 || task.scope.in_scope.some((x) => typeof x !== "string") || !Array.isArray(task.scope?.out_of_scope) || task.scope.out_of_scope.some((x) => typeof x !== "string")) die("task.scope должен содержать строковые in_scope (непустой) и out_of_scope");
if (task.constraints !== undefined && (!Array.isArray(task.constraints) || task.constraints.some((x) => typeof x !== "string"))) die("task.constraints должен быть массивом строк");
if (!repository?.path || !path.isAbsolute(repository.path) || !repository?.url || !/^[0-9a-f]{40}$/i.test(repository.revision || "")) {
  die("repository: нужны path, url и точный 40-символьный revision");
}
if (typeof execution?.image !== "string" || !execution.image.trim()) die("execution.image обязателен");
const maxBudgetUsd = execution.max_budget_usd ?? 2;
if (typeof maxBudgetUsd !== "number" || !Number.isFinite(maxBudgetUsd) || maxBudgetUsd <= 0 || maxBudgetUsd > 20) die("execution.max_budget_usd должен быть числом от 0 до 20");
if (task.risk_level && !["low", "medium", "high", "critical"].includes(task.risk_level)) die("task.risk_level должен быть low|medium|high|critical");
const repoPath = path.resolve(repository.path);
try { if (!fs.statSync(repoPath).isDirectory()) die("repository.path не является каталогом"); } catch (error) { die("repository.path недоступен: " + error.message); }
let head, remote;
try {
  const gitRoot = fs.realpathSync(git(repoPath, ["rev-parse", "--show-toplevel"]));
  if (gitRoot !== fs.realpathSync(repoPath)) die("repository.path должен указывать на корень Git-репозитория");
  head = git(repoPath, ["rev-parse", "HEAD"]);
  remote = git(repoPath, ["remote", "get-url", "origin"]);
} catch (error) { die("репозиторий не готов: " + error.message); }
if (head.toLowerCase() !== repository.revision.toLowerCase()) die("HEAD не совпадает с заданной revision");
if (git(repoPath, ["status", "--porcelain", "--untracked-files=all"])) die("рабочая копия не чистая; сначала зафиксируй или убери локальные изменения");
if (normalizeRemote(remote) !== normalizeRemote(repository.url)) die("origin не совпадает с repository.url");

if (!input.acceptance_contract_file) die("acceptance_contract_file обязателен");
if (!path.isAbsolute(input.acceptance_contract_file)) die("acceptance_contract_file должен быть абсолютным путём");
const contractPath = path.resolve(input.acceptance_contract_file);
if (!fs.existsSync(contractPath)) die("файл acceptance contract не найден");
const contract = readJson(contractPath);
if (contract.task_id !== task.task_id) die("task_id контракта не совпадает с task.task_id");
if (contract.repository?.revision?.toLowerCase() !== head.toLowerCase()) die("revision контракта не совпадает с HEAD");
if (normalizeRemote(contract.repository?.url) !== normalizeRemote(remote)) die("repository.url контракта не совпадает с origin");
if (!contract.contract_id) die("contract_id обязателен");
if (contract.tamperChecks === true) die("tamperChecks=true запрещён: canary запускается вне контейнера");
if (contract.protectTests === false) die("protectTests=false запрещён в стандартном workflow");
if (contract.checkEnv && contract.checkEnv !== "minimal") die("checkEnv должен быть minimal");
if (contract.fixOnFailureRounds && contract.fixOnFailureRounds !== 0) die("автоматический fixer отключён");
if (!Array.isArray(contract.acceptance_criteria) || contract.acceptance_criteria.length === 0) die("контракт должен содержать acceptance_criteria[]");
if (contract.acceptance_criteria.some((item) => !item.description || !["automated", "manual", "judge"].includes(item.verification))) die("каждый AC должен содержать description и verification: automated|manual|judge");
const criterionIds = new Set(contract.acceptance_criteria.map((item) => item.id));
if (criterionIds.size !== contract.acceptance_criteria.length || [...criterionIds].some((id) => !/^AC-[0-9]{3,}$/.test(id || ""))) die("AC должны иметь уникальные ID вида AC-001");
if (!Array.isArray(contract.checks) || contract.checks.length === 0) die("в acceptance contract отсутствует checks[]");
const checkIds = new Set();
const coveredCriteria = new Set();
for (const [index, entry] of contract.checks.entries()) {
  if (!entry || !/^CHECK-[0-9]{3,}$/.test(entry.id || "") || checkIds.has(entry.id)) die("checks[" + index + "]: ID должен быть уникальным и иметь вид CHECK-001");
  checkIds.add(entry.id);
  if (!Array.isArray(entry.criterion_ids) || entry.criterion_ids.length === 0) die("checks[" + index + "]: criterion_ids обязателен");
  for (const id of entry.criterion_ids) {
    if (!criterionIds.has(id)) die("checks[" + index + "]: неизвестный AC " + id);
    coveredCriteria.add(id);
  }
  if (entry.spec?.type === "file") safeRelative(entry.spec.path, "checks[" + index + "].path");
  if (entry.spec?.type === "diff_policy") {
    for (const key of ["forbidPaths", "requirePaths"]) for (const item of entry.spec[key] || []) safeRelative(item, "checks[" + index + "]." + key);
  }
}
for (const id of criterionIds) if (!coveredCriteria.has(id)) die("для " + id + " не задана ни одна проверка");
if (contract.passEnv?.length) die("passEnv запрещён: проверки не должны получать секреты хоста");
for (const item of contract.protectPaths || []) safeRelative(item, "protectPaths");
checkPodman(execution.image);

const contractHash = crypto.createHash("sha256").update(fs.readFileSync(contractPath)).digest("hex");
if (input.project_context_file && !path.isAbsolute(input.project_context_file)) die("project_context_file должен быть абсолютным путём");
const contextText = input.project_context_file
  ? fs.readFileSync(path.resolve(input.project_context_file), "utf8")
  : "Project Context не передан; исследуй только необходимые части репозитория.";
if (contextText.length > 20000) die("Project Context превышает 20 000 символов; передай сокращённый контекст без секретов.");
const request = {
  task,
  repository: { url: normalizeRemote(remote), base_ref: head, revision: head },
  scope: task.scope || {},
  constraints: task.constraints || [],
  risk_level: task.risk_level || "low",
  acceptance_criteria: contract.acceptance_criteria,
  acceptance_check_mapping: contract.checks.map((check) => ({ check_id: check.id, criterion_ids: check.criterion_ids })),
  acceptance_contract_id: contract.contract_id,
  acceptance_contract_sha256: contractHash,
  project_context: contextText
};
const requestText = JSON.stringify(request, null, 2);
const traceabilityText = JSON.stringify({ task_id: task.task_id, repository_revision: head, acceptance_criteria: contract.acceptance_criteria, acceptance_check_mapping: request.acceptance_check_mapping }, null, 2);
const readEngine = input.engines?.read_only || "opencode";
const writeEngine = input.engines?.write || "codex";
if (!["opencode", "codex", "claude", "grok", "cursor"].includes(readEngine)) die("engines.read_only не поддерживает read-only режим");
if (!["codex", "claude", "grok", "cursor"].includes(writeEngine)) {
  die("engines.write должен поддерживать OS sandbox workspace-write");
}
const taskSchema = schema("task-spec.schema.json");
const planSchema = schema("implementation-plan.schema.json");
const judgeSchema = schema("judge-report.schema.json");
const adjudicationSchema = schema("adjudication.schema.json");
const readOnly = { engine: readEngine, permissionMode: "default", sandboxMode: "read-only" };
const writable = { engine: writeEngine, permissionMode: "default", sandboxMode: "workspace-write" };
const reportIdForRole = (role) => "judge-" + role.replace(/_/g, "-") + "-" + task.task_id.replace(/[^a-zA-Z0-9._:-]/g, "-");
function judgePrompt(role, roleValue, focus) {
  const reportId = reportIdForRole(roleValue);
  return [
    "Ты независимый " + role + " Judge. Не исправляй файлы и не запускай команды.",
    skill("independent-review"),
    ...(roleValue === "security" ? [skill("security-review")] : []),
    focus,
    "Оцени фактический diff и исходный код. Не доверяй самоотчётам Implementer/Test Engineer.",
    "Для каждого AC спецификации создай ровно одну criteria_assessments запись; не пропускай критерии. Если оценка невозможна, используй insufficient_evidence. Для каждого finding укажи точные file:line в evidence_refs; не выдумывай ev-ID.",
    "Верни только JSON по JSON Schema: schema_version=1.0; judge_role=" + roleValue + "; task_id=" + task.task_id + "; evaluated_revision=" + head + "; report_id=" + reportId + ". Для finding используй допустимые severity/category схемы; findings=[] если дефектов нет.",
    requestText
  ].join("\n\n");
}
const nodes = [
  { id: "specification", kind: "agent", ...readOnly, timeoutMs: 1200000,
    prompt: "Сформируй спецификацию по входу. title и task_id передай без изменений; objective передай из task.description. Верни schema_version=1.0; repository.url и repository.base_ref должны совпадать с входом; acceptance_criteria копируй без изменения, включая verification и verification_details. Не добавляй требований. Если данных недостаточно — явно укажи блокировку. Только чтение. Верни JSON по схеме.\n\n" + skill("requirements-engineering") + "\n\n" + requestText,
    jsonSchema: taskSchema },
  { id: "planning", kind: "agent", ...readOnly, inputs: ["specification"], timeoutMs: 1200000,
    prompt: "Исследуй репозиторий на точной ревизии и составь минимальный план. Верни schema_version=1.0 и repository_revision ровно из входа. Создай одну задачу PLAN-001 с role=implementer; заполни все обязательные поля схемы, execution_order должен ссылаться на неё, acceptance_criteria — только существующие AC, depends_on — пустой массив если зависимостей нет. Не изменяй файлы и не запускай команды. Верни JSON по схеме.\n\n" + skill("repository-analysis-and-planning") + "\n\n" + requestText,
    jsonSchema: planSchema },
  { id: "implementation", kind: "agent", ...writable, continueConversation: true,
    inputs: ["specification", "planning", "test_engineering", "adjudication", "judge_specification", "judge_code", "judge_testing", "judge_security", "verification_pre", "verification"],
    timeoutMs: 2400000,
    prompt: "Реализуй только утверждённую задачу по спецификации и плану. При повторном посещении исправляй конкретные замечания из последних Judge/Adjudicator/Verifier outputs; не переписывай несвязанные части и не ослабляй критерии. Не меняй acceptance contract, политики платформы и защищённые тесты. Не запускай сборку/тесты на хосте. Не делай push, merge или deploy. Перечисли изменённые файлы и ограничения.\n\n" + skill("implementation-and-testing") + "\n\n" + requestText },
  { id: "test_engineering", kind: "agent", ...writable, continueConversation: true,
    inputs: ["specification", "planning", "implementation", "adjudication", "judge_specification", "judge_code", "judge_testing", "judge_security", "verification_pre", "verification"],
    timeoutMs: 1800000,
    prompt: "Добавь/уточни тесты для AC. При повторном посещении исправляй тестовые пробелы и дефекты, указанные в последних Judge/Adjudicator/Verifier outputs. Не ослабляй существующие проверки и не меняй acceptance contract. Тесты должны быть детерминированными. Не запускай их на хосте. Укажи связь тестов с AC и пробелы покрытия.\n\n" + skill("implementation-and-testing") + "\n\n" + requestText },
  { id: "verification_pre", kind: "verifier", contract: "run", onFailure: "continue", timeoutMs: 3600000 },
  { id: "pre_verification_router", kind: "router", routes: [{ when: { type: "node_succeeded", node: "verification_pre" }, to: "judge_specification" }], default: "exception_gate" },
  { id: "judge_specification", kind: "agent", ...readOnly, inputs: ["specification", "planning", "implementation", "test_engineering", "verification_pre"], timeoutMs: 1200000, onFailure: "continue",
    prompt: judgePrompt("Specification", "specification", "Проверь трассируемость исходных требований и каждого AC к diff. Отмечай пропуски, ослабление критериев и неподтверждённые утверждения."),
    jsonSchema: judgeSchema },
  { id: "judge_code", kind: "agent", ...readOnly, inputs: ["specification", "planning", "implementation", "verification_pre"], timeoutMs: 1200000, onFailure: "continue",
    prompt: judgePrompt("Architecture & Code", "architecture_code", "Проверь архитектурную согласованность, корректность, сопровождаемость, сложность, обработку ошибок и соглашения репозитория."),
    jsonSchema: judgeSchema },
  { id: "judge_testing", kind: "agent", ...readOnly, inputs: ["specification", "test_engineering", "implementation", "verification_pre"], timeoutMs: 1200000, onFailure: "continue",
    prompt: judgePrompt("Testing", "testing", "Проверь полноту и качество тестов, связь с AC, негативные/граничные сценарии, достоверность конфигурации и пробелы покрытия."),
    jsonSchema: judgeSchema },
  { id: "judge_security", kind: "agent", ...readOnly, inputs: ["specification", "implementation", "test_engineering", "verification_pre"], timeoutMs: 1200000, onFailure: "continue",
    prompt: judgePrompt("Security", "security", "Проверь уязвимости, обработку данных, секреты, зависимости, обход ограничений, опасные команды и границы доверия."),
    jsonSchema: judgeSchema },
  { id: "adjudication", kind: "agent", ...readOnly, inputs: ["judge_specification", "judge_code", "judge_testing", "judge_security", "verification_pre"],
    timeoutMs: 1200000, onFailure: "continue", jsonSchema: adjudicationSchema,
    prompt: "Ты Adjudicator. schema_version=1.0; task_id=" + task.task_id + "; evaluated_revision=" + head + "; judge_reports в точном порядке: " + [reportIdForRole("specification"), reportIdForRole("architecture_code"), reportIdForRole("testing"), reportIdForRole("security")].join(", ") + ".\n\n" + skill("adjudication") + "\n\n" + traceabilityText + "\n\nСопоставь четыре независимых Judge-отчёта. Все четыре обязательны. Если отсутствует хотя бы один валидный отчёт, есть блокирующее разногласие, недостаточно свидетельств или high/critical finding — decision не может быть accept. Не используй голосование большинством. Сопоставь результаты предварительного запуска неизменяемого acceptance contract (verification_pre) и четыре независимых Judge-отчёта. Если предварительная проверка не verified или любой Judge отсутствует/не прошёл, decision не может быть accept. Финальный verifier повторно запустит тот же контракт после Judge и арбитража. Верни report_id всех четырёх Judge и judge_roles ровно: specification, architecture_code, testing, security. evidence_refs должны ссылаться только на реально переданные judge-report IDs, evidence bundle или путь:строки.\n\n" + requestText },
  { id: "verification", kind: "verifier", contract: "run", onFailure: "continue", timeoutMs: 3600000 },
  { id: "decision_router", kind: "router",
    routes: [
      { when: { type: "and", all: [
        { type: "verified", node: "verification" },
        { type: "node_succeeded", node: "judge_specification" },
        { type: "node_succeeded", node: "judge_code" },
        { type: "node_succeeded", node: "judge_testing" },
        { type: "node_succeeded", node: "judge_security" },
        { type: "structured_eq", node: "judge_specification", field: "verdict", value: "pass" },
        { type: "structured_eq", node: "judge_code", field: "verdict", value: "pass" },
        { type: "structured_eq", node: "judge_testing", field: "verdict", value: "pass" },
        { type: "structured_eq", node: "judge_security", field: "verdict", value: "pass" },
        { type: "structured_eq", node: "adjudication", field: "decision", value: "accept" },
        { type: "structured_eq", node: "adjudication", field: "human_approval_required", value: false },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.0", value: "specification" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.1", value: "architecture_code" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.2", value: "testing" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.3", value: "security" },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.0", value: reportIdForRole("specification") },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.1", value: reportIdForRole("architecture_code") },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.2", value: reportIdForRole("testing") },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.3", value: reportIdForRole("security") }
      ]}, to: "approval_gate" },
      { when: { type: "and", all: [
        { type: "structured_eq", node: "adjudication", field: "decision", value: "revise" },
        { type: "structured_eq", node: "adjudication", field: "human_approval_required", value: false },
        { type: "structured_eq", node: "judge_security", field: "verdict", value: "pass" },
        { type: "node_succeeded", node: "verification" },
        { type: "node_succeeded", node: "judge_specification" },
        { type: "node_succeeded", node: "judge_code" },
        { type: "node_succeeded", node: "judge_testing" },
        { type: "node_succeeded", node: "judge_security" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.0", value: "specification" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.1", value: "architecture_code" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.2", value: "testing" },
        { type: "structured_eq", node: "adjudication", field: "judge_roles.3", value: "security" },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.0", value: reportIdForRole("specification") },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.1", value: reportIdForRole("architecture_code") },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.2", value: reportIdForRole("testing") },
        { type: "structured_eq", node: "adjudication", field: "judge_reports.3", value: reportIdForRole("security") },
        { type: "visits_lt", node: "implementation", n: 2 }
      ]}, to: "implementation" }
    ],
    default: "exception_gate" },
  { id: "approval_gate", kind: "human_gate",
    prompt: "Acceptance contract прошёл, четыре Judge и Adjudicator не выявили блокирующих проблем. Изучи diff и свидетельства. Одобрение подтверждает готовность к следующему этапу, но этот workflow не выполняет push, merge или deploy. Для отказа используй reject." },
  { id: "exception_gate", kind: "human_gate",
    prompt: "Результат не прошёл полный маршрут: verifier не смог выполниться, отсутствует Judge, есть high/critical или иное блокирующее замечание, требуется human review либо исчерпаны два цикла исправлений. Просмотри ошибки и свидетельства. Одобрение означает только ознакомление с исключением, не разрешение на доставку. Для отказа используй reject." }
];
const spec = { name: "agentic-engineering-platform", cwd: repoPath, isolation: { mode: "worktree", link: [] }, maxBudgetUsd, maxNodeVisits: 40, nodes };
const runtimeContract = buildClawContract(contract, execution.image);
const apiBase = (process.env.CLAWO_API_URL || "http://127.0.0.1:18796").replace(/\/$/, "");
let apiUrl;
try { apiUrl = new URL(apiBase); } catch { die("CLAWO_API_URL имеет неверный URL"); }
if (apiUrl.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(apiUrl.hostname) || apiUrl.pathname !== "/" || apiUrl.username || apiUrl.password || apiUrl.search || apiUrl.hash) die("Claw API разрешён только на loopback HTTP; удалённая передача токена запрещена");
const token = process.env.OPENCLAW_SERVER_TOKEN || (() => {
  try { return fs.readFileSync(path.join(os.homedir(), ".openclaw", "server-token"), "utf8").trim(); }
  catch { return ""; }
})();
if (!token) die("не найден токен Claw: ~/.openclaw/server-token или OPENCLAW_SERVER_TOKEN");
let response;
try {
  response = await fetch(apiBase + "/workflow/new", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + token },
    body: JSON.stringify({ spec, cwd: repoPath, contract: runtimeContract }),
    signal: AbortSignal.timeout(30000)
  });
} catch (error) { die("не удалось обратиться к Claw API " + apiBase + ": " + error.message); }
const result = await response.json().catch(() => ({}));
if (!response.ok || result.ok !== true) die("Claw отклонил запуск (HTTP " + response.status + "): " + JSON.stringify(result));
console.log(JSON.stringify({
  run_id: result.runId, state: result.state, workflow: spec.name, repository: repoPath,
  revision: head, acceptance_contract_id: contract.contract_id,
  acceptance_contract_sha256: contractHash,
  verification: "rootless Podman; network=none; read-only rootfs; only target worktree mounted"
}, null, 2));
