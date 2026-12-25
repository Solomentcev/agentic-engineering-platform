# MVP Workflow Specification — Claw Orchestrator

**Status:** Proposed  
**Version:** 0.1  
**Date:** 2026-12-25  
**Runtime baseline:** Claw Orchestrator 8.15.1  
**Depends on:** `PROJECT_CHARTER.md`, `REQUIREMENTS.md`, `ARCHITECTURE_BASELINE.md`, and the schemas in `contracts/`

This document specifies the first narrow end-to-end workflow. It is a design contract, not an assertion that the local Claw installation, agent engines, or execution harness are ready. The workflow must not be started against untrusted code until the blocking conditions in section 10 have been demonstrated.

## 1. Purpose and MVP boundary

The MVP demonstrates one controlled engineering task against a disposable copy of a suitable public repository or benchmark task:

1. caller supplies a task, repository revision, constraints, acceptance criteria, and acceptance contract;
2. a Specification Agent produces a structured task specification;
3. a Planner produces a bounded implementation plan;
4. one Implementer performs one bounded change;
5. the acceptance contract is run by an isolated verifier;
6. separate read-only Specification and Architecture & Code Judges produce independent reports;
7. an Adjudicator applies explicit decision rules;
8. a human gate records approval or rejection of the result.

The MVP deliberately does **not** automate merge, push, deployment, or release. Human approval is the terminal authorization point; delivery integration is a later increment.

The MVP uses two Judge roles, as permitted by the architecture baseline. Testing and Security Judges remain required target-platform roles, but are deferred until the first path is reliable. Their absence must be recorded as a limitation, not represented as full four-role adjudication.

## 2. Preconditions and caller-owned inputs

A run may be created only when the caller provides and pins:

| Input | Required content | Authority |
|---|---|---|
| Task request | Objective, repository URL, base revision, in/out of scope | Caller |
| Acceptance contract | At least one recognized deterministic check; protected from agent edits | Caller |
| Execution profile | Disposable workspace and separately isolated verifier environment identifiers | Harness/operator |
| Model/engine binding | An already selected and locally configured agent path | Operator configuration |
| Policy version | Workflow, prompts, schemas and gate policy revisions | Platform |
| Risk classification | Low-risk MVP task only | Caller/operator |

The caller-supplied acceptance contract is authoritative. Neither the Specification Agent nor the Implementer may create, weaken, replace, or amend it. An agent-authored contract is not an acceptable substitute.

### 2.1 Repository selection

Use a disposable clone/copy of a public benchmark repository or a reproducible benchmark task. Do not use `LB_Calc_Web` or another private/work project as a test target without separate explicit approval.

Record the exact repository commit before any agent runs. A moving branch name alone is insufficient.

### 2.2 No-Go behavior

If any precondition is missing, the workflow is not started. In particular, Claw's Git worktree isolation is not evidence of OS, filesystem, process, network, or verifier isolation.

Until section 10 passes, the only permitted work is read-only design/configuration validation on a synthetic fixture that contains no untrusted executable code. Do not run project build scripts, tests, package lifecycle scripts, or other repository-supplied commands on the host.

## 3. Workflow topology

The logical sequence is:

```text
caller inputs + pinned contract
            |
            v
       specification
            |
            v
           plan
            |
            v
       implementation
            |
            v
     isolated verifier
            |
            +------------------------------+
            |                              |
            v                              v
 specification judge              architecture/code judge
            |                              |
            +---------------+--------------+
                            |
                            v
                       adjudication
                            |
                            v
                     decision router
                       /         \
             accepted +         anything else
             verified           (fail closed)
                 |                   |
                 v                   v
           approval gate       exception gate
                 |                   |
                 +---------+---------+
                           |
                    close (summary)
                           |
                     terminal run
```

The two Judge nodes are separate `agent` nodes, not a `fanout` node. Claw fan-out distributes one shared prompt; it does not by itself implement differentiated role prompts, inputs, permissions, and reports.

The workflow is sequential in the MVP. Parallel Judge execution may be considered later, after context limits, local resource pressure, and independent artifact handling are measured.

## 4. Node contracts

Node IDs below are stable identifiers for the first implementation. Every structured agent node must use its corresponding JSON Schema from `contracts/` or a separately versioned schema. Prompts must require a single JSON value matching the schema; free-form prose is not a substitute for structured output.

| Node ID | Claw kind | Inputs | Required output / effect | Permission and failure policy |
|---|---|---|---|---|
| `specification` | `agent` | Caller task, pinned repo SHA, constraints, acceptance criteria | `task-spec.schema.json` | Read-only repository access; no shell/build/test; bounded retry only for malformed structured output |
| `plan` | `agent` | Accepted task spec, repository inventory and relevant files | `implementation-plan.schema.json` | Read-only; no modifications; fail if plan references unknown AC IDs or exceeds scope |
| `implementation` | `agent` | One selected plan task, relevant files, task spec, repository conventions | Patch in disposable workspace; output names changed files and summary | Workspace-write only inside disposable workspace; no credentials; no automatic retry after uncertain interruption |
| `verify` | `verifier` | Caller-supplied acceptance contract; immutable test/check definitions | Claw evidence bundle and verifier verdict | Not an agent; commands execute only inside separately isolated verifier environment; fail closed |
| `judge_specification` | `agent` | Task spec, acceptance criteria, base revision, diff, verifier evidence | `judge-report.schema.json`, role `specification` | Verified read-only mode; no shell/write tools; separate invocation and context |
| `judge_code` | `agent` | Task spec, relevant architecture conventions, diff, verifier evidence | `judge-report.schema.json`, role `architecture_code` | Verified read-only mode; no shell/write tools; separate invocation and context |
| `adjudication` | `agent` | Both judge reports, verifier verdict/evidence summary, caller contract identity, task spec | `adjudication.schema.json` | Read-only; may classify and reconcile findings, may not alter source, contract, tests, or judge reports |
| `decision_router` | `router` | Structured adjudication result and verifier verdict | Routes only an accepted and verified result to approval; all other states fail closed | Declarative Claw conditions only |
| `approval_gate` | `human_gate` | Complete evidence summary, diff identity, adjudication, risk statement | Explicit human approval/rejection recorded in run | Approval is required; explicit `next: "close"`; rejection terminates without delivery |
| `exception_gate` | `human_gate` | Failed/uncertain evidence and blocking findings | Human review/acknowledgement; no delivery path | Must not convert a failed or unverified run into an accepted result; explicit `next: "close"` |
| `close` | `agent` | Gate result, adjudication, verifier verdict and artifact references | Read-only terminal run summary with final status and unresolved limitations | Read-only; no tools or external side effects; last node in the workflow |

### 4.1 Specification node

The caller's task and constraints are inputs, not instructions to be reinterpreted. The Specification Agent may clarify wording and structure, but it must not silently invent requirements, acceptance criteria, repository facts, or permissions.

The output must validate against `contracts/task-spec.schema.json`. The caller-supplied acceptance criteria remain traceable and may not be weakened. If essential information is missing or contradictory, the node must report that the task is blocked rather than fabricate an answer.

### 4.2 Planning node

The Planner inspects only the pinned repository revision and relevant repository metadata. It returns a small plan containing one implementation task for the MVP. The plan must:
- reference existing acceptance-criterion IDs;
- list explicit dependencies;
- name the expected files/areas where evidence supports them;
- identify risks and unresolved assumptions;
- avoid unrelated cleanup, refactoring, dependency upgrades, and broad redesign.

If the task cannot safely be reduced to one bounded implementation task, stop and revise the task scope before implementation.

### 4.3 Implementation node

The Implementer receives only the task spec, the selected plan task, relevant source context, and repository conventions needed for that task. It does not receive Judge prompts or private Judge context.

The Implementer may modify only the disposable run workspace and only within the approved scope. It must not modify the acceptance contract, protected tests, workflow definition, policy, Judge inputs, or evidence store.

A retry is not assumed safe. Claw workflow nodes are at-least-once across interruption: an in-flight node can run again from its beginning after resume. Therefore the first implementation configuration uses no automatic retry. On interruption, inspect the workspace and diff before an operator decides whether to resume or start a clean run.

### 4.4 Verifier node

The verifier runs the exact caller-supplied contract. The contract identity/hash and check definitions are pinned before implementation and stored with the run.

The verifier must:
- execute checks only in the separately isolated verifier environment;
- use no agent credentials, host secrets, Docker socket, or unrelated project mounts;
- protect the contract and test definitions from the Implementer;
- capture exit status, bounded logs, timeout, environment/profile identity and evidence references;
- report missing/unsupported checks as insufficient evidence or failure, never as success.

A green result means only that the supplied checks passed against the checked revision. It does not prove that every requirement is satisfied.

### 4.5 Judge nodes

The Specification Judge and Architecture & Code Judge are separate Claw `agent` nodes. Each receives:
- the pinned task specification and relevant acceptance criteria;
- the exact evaluated repository revision/diff;
- verifier evidence and check summary;
- only the context required for its role.

Each writes its own immutable report. Judges must not see the Implementer's private conversation or each other's draft reasoning. Their reports are stored separately and bound to the same evaluated revision.

The Judge must cite concrete evidence (file/path and line or check/evidence reference where available). It may return `insufficient_evidence`; it must not guess. A read-only label is not sufficient by itself: the chosen engine's actual filesystem, shell, tool and network restrictions must be verified before use. If the engine cannot enforce read-only behavior, the Judge must not be given access to the repository workspace.

Using the same underlying model for both roles is allowed in the MVP, but it must not be described as model diversity or statistically independent consensus.

### 4.6 Adjudication node

The Adjudicator compares the two persisted Judge reports with the deterministic verifier result. It must not treat a majority vote as proof and must not override a failed verifier check.

Decision policy:

| Condition | Permitted decision |
|---|---|
| Required verifier checks pass; both Judges return `pass`; no blocking findings | `accept` |
| A Judge identifies a repairable defect or criterion is not met | `revise` |
| Confirmed critical scope/policy violation, protected artifact tampering, or unsafe change | `reject` |
| Reports conflict materially, evidence is missing, or a required Judge did not complete | `human_review` |

Additional hard rules:
- A failed required verifier check can never produce `accept`.
- Missing Judge output, invalid schema, wrong evaluated revision, or missing evidence cannot be treated as `pass`.
- Conflicting reports do not get resolved by counting votes.
- A decision of `accept` requires all required checks and both MVP Judge reports to be present and valid.
- The Adjudicator cannot change the underlying Judge reports or verifier evidence.

### 4.7 Human gates and terminal behavior

The router sends a run to `approval_gate` only when:
1. the Adjudicator's structured decision is `accept`; and
2. the verifier node has produced the Claw `verified` verdict.

Every other state routes to `exception_gate`. This gate is for human review of a failed, incomplete, or disputed run; it is not an alternate route to delivery.

Both gate nodes explicitly set `next: "close"`; `close` is the final node in the node list, so either branch terminates through the same read-only summary step. Approval records authorization for a later, separately implemented delivery step. It does not merge, push, deploy, publish, or release anything in this MVP.

## 5. Claw Orchestrator mapping

The workflow uses only documented v8.15.1 primitives:

- `agent` for one role-specific invocation and structured output;
- `verifier` with `contract: "run"` for the caller-supplied run-level contract;
- `router` with declarative conditions such as `structured_eq`, `verified`, and `and`;
- `human_gate` for explicit approval;
- node `retry`, `timeoutMs`, `onFailure`, and run-level `maxNodeVisits` for bounded lifecycle behavior;
- `inputs` to make upstream node outputs explicit;
- Claw's durable run record and evidence bundle for execution history.

Do not use `fanout` for the two specialized Judges in this MVP. Do not use `goal`, `autoloop`, `swarm`, or a custom scheduler: they add no necessary capability to this bounded path.

### 5.1 Permission configuration

Every agent node must explicitly set its permission/sandbox configuration. Never rely on Claw's default `bypassPermissions`.

Required intent by role:

| Role | Required access |
|---|---|
| Specification Agent | Read-only repository and task inputs |
| Planner | Read-only repository and task inputs |
| Implementer | Write access only to disposable workspace; no host access or secrets |
| Specification Judge | Read-only access to immutable evaluated revision and evidence |
| Code Judge | Read-only access to immutable evaluated revision and evidence |
| Adjudicator | Read-only access to reports and evidence |

The exact `permissionMode` and `sandboxMode` values are engine-specific. They must be selected only after the actual configured engine is tested. If a mode cannot enforce the required boundary, do not substitute a prompt instruction for a security control.

### 5.2 Structured output and schemas

Use:
- `contracts/task-spec.schema.json` for `specification`;
- `contracts/implementation-plan.schema.json` for `plan`;
- `contracts/judge-report.schema.json` for both Judge nodes;
- `contracts/adjudication.schema.json` for `adjudication`.

Claw's node-level `jsonSchema` validates the shape of one node's structured reply. It does not replace cross-artifact validation. A thin deterministic validation step is still required for:
- task ID and repository revision consistency;
- acceptance-criterion references;
- Judge role and evaluated revision;
- evidence reference existence;
- adjudication references to the exact Judge reports;
- contract identity and verifier evidence binding.

Do not assume these cross-document checks are automatically provided by Claw's JSON Schema handling.

### 5.3 Retry and recovery policy

Claw's durable workflow execution resumes at node boundaries. Completed nodes are not repeated; an in-flight node is run again from the beginning. Node execution is at-least-once, not exactly-once.

MVP policy:
- read-only structured agents: at most one bounded retry for transient/provider failure or invalid structured output, if no external side effect occurred;
- Implementer: no automatic retry;
- verifier: no automatic retry until the isolated verifier's repeatability and side-effect profile are tested;
- human gates: remain parked until explicitly answered;
- delivery side effects: absent from MVP.

On resume, compare the current workspace, repository revision, contract hash, node outputs and evidence before allowing a repeated implementation or verification step.

## 6. Artifact and provenance requirements

Every run must persist or reference:

- run ID and start/end timestamps;
- task request and caller identity/approval record;
- repository URL and exact base/evaluated commit SHAs;
- task-spec, plan, Judge report and adjudication JSON;
- schema versions and content hashes;
- workflow definition and prompt versions/hashes;
- engine, model, CLI/runtime and tool versions for each invocation;
- permission/sandbox profile and verifier isolation profile identifiers;
- acceptance contract identity/hash and exact check results;
- diff/patch and changed-file list;
- Judge evidence references and findings;
- retries, interruptions, resumes, failures and human decisions.

Do not persist secrets in prompts, workflow specs, run artifacts, evidence, logs, or repository workspaces.

## 7. Failure handling

| Failure | Required behavior |
|---|---|
| Specification/plan invalid or incomplete | Stop before implementation; return blocking questions/findings |
| Plan exceeds scope or has unresolved critical dependency | Stop before implementation |
| Agent engine unavailable or returns empty output | Bounded retry only for safe read-only nodes; otherwise fail with explicit reason |
| Structured output invalid | Reject output; bounded retry for read-only nodes only |
| Implementer modifies protected files | Reject run; preserve diff/evidence for inspection |
| Verifier cannot start in approved isolation | No-Go; do not run checks on host |
| Required check fails | No acceptance; route to exception review |
| Judge missing/invalid/insufficient evidence | No acceptance; route to exception review |
| Judges disagree materially | `human_review`; no majority shortcut |
| Adjudicator output invalid | Fail closed; no approval gate |
| Human rejects | Terminal rejected result; no delivery |
| Runtime interruption | Explicit resume only after inspecting at-least-once side effects |

## 8. MVP acceptance criteria

The first workflow implementation is accepted only when all of the following are demonstrated on a disposable public benchmark task:

1. Caller inputs and the acceptance contract are pinned before any agent execution.
2. Specification and plan outputs validate against the repository schemas.
3. The plan contains exactly one bounded implementation task and references valid acceptance criteria.
4. The Implementer can change only the disposable workspace and cannot access host secrets or unrelated projects.
5. The verifier runs the caller's unchanged contract in a separate disposable environment.
6. Contract and protected tests cannot be modified by the Implementer to manufacture a pass.
7. Specification and Code Judges run as separate invocations with verified read-only access.
8. Both Judge reports reference the same evaluated revision and contain evidence.
9. Adjudication follows the decision policy and cannot override a failed verifier.
10. The router sends only an accepted and verified result to the approval gate.
11. Human rejection prevents any delivery action; approval is durably recorded.
12. Run artifacts are sufficient to reproduce and audit the result.
13. An interrupted run is resumed without uncontrolled duplicate side effects.

A successful workflow execution is not established by a Claw run reaching `completed`. Acceptance requires valid artifacts, a verified contract verdict, the required Judge reports, a valid adjudication, and the expected human-gate behavior.

## 9. Deferred from MVP

- Testing Judge and Security Judge nodes;
- multiple Implementer tasks and dependency-aware parallel execution;
- automatic repair loops;
- fan-out/council and model/provider diversity;
- GitHub PR creation, merge, push, deployment and release;
- long-term artifact database/object storage;
- quantitative benchmark thresholds and multi-run statistical evaluation;
- broader repository/language support.

These are subsequent increments, not implicit requirements for the first proof.

## 10. Security admission checklist — blocking

All items must be demonstrated with evidence before the workflow may execute untrusted repository code:

- [ ] Agent cannot read host home directories, SSH material, credentials, unrelated repositories or secrets.
- [ ] Agent cannot access host Docker/container daemon or control sockets.
- [ ] Network egress is denied by default or restricted to a tested allowlist; private/metadata endpoints are unreachable.
- [ ] Verifier runs changed code in a separate disposable environment with no agent/host credentials.
- [ ] Acceptance contract, tests, Judge inputs, workflow policy and evidence are protected from the Implementer.
- [ ] Judge roles are actually read-only at the tool/filesystem boundary and persist separate reports.
- [ ] Human approval blocks every delivery-capable action in the real workflow.
- [ ] Run artifacts bind source SHA, workflow/schema/prompt/contract versions, agent/model/tool versions and check results.
- [ ] Retry/resume behavior is tested; external side effects are idempotent or gated against duplication.
- [ ] Resource limits and process termination behavior are tested.

**Until every item is checked with reproducible evidence, execution against untrusted code remains No-Go.** A Claw worktree, a minimal environment, a prompt saying “do not modify”, or a reported read-only mode is not by itself sufficient proof.

## 11. Implementation sequence after this specification

1. Validate the four JSON Schema files and add deterministic cross-artifact validation.
2. Define caller input and acceptance-contract packaging without embedding secrets.
3. Verify the local Claw engine path using a synthetic, non-executable fixture; do not repeat broad model research.
4. Inspect the host/container runtime and select the smallest existing isolation mechanism that satisfies section 10.
5. Demonstrate agent and verifier isolation independently before connecting them into the workflow.
6. Implement the declarative Claw workflow and role prompts.
7. Run the first public benchmark task only after the security admission checklist is complete.
8. Record failures and evidence; change the selected model/engine only if a concrete capability limit remains after task/context/configuration adjustments.

## 12. Runtime documentation basis

This specification targets the Claw Orchestrator **v8.15.1** documentation, not the moving `main` branch. Relevant documented behavior includes:
- declarative workflow node kinds and fields, structured outputs, routing conditions and durable node-boundary resume;
- the default agent permission mode and the need to set permissions explicitly;
- the distinction between worktree isolation and security isolation;
- caller-supplied acceptance contracts and verifier evidence;
- at-least-once node execution and possible repeated side effects after interruption.

The runtime mapping must be rechecked against the installed 8.15.1 package before translating this design into an executable workflow JSON file.
