# Architecture Baseline

**Status:** Proposed baseline  
**Version:** 0.1  
**Date:** 2026-12-25  
**Inputs:** `PROJECT_CHARTER.md`, `REQUIREMENTS.md`, `TECHNOLOGY_RESEARCH.md`

This document records the initial architecture direction. It is not a claim that every component is already installed, configured, or security-verified.

## 1. Architecture decision

Use **Claw Orchestrator as the primary workflow runtime** for the first implementation increment.

Claw is selected as the initial orchestration foundation because it already provides workflow execution, agent fan-out/council patterns, durable run records, node-boundary resume, caller-supplied acceptance contracts, evidence bundles, and human-gate primitives. The platform must configure and compose these capabilities rather than reimplement an orchestration engine.

This is a conditional architecture decision: Claw remains subject to the execution-isolation and reliability gates in section 7. If those gates cannot be met without replacing Claw's core runtime, reassess the decision rather than building a parallel orchestrator.

## 2. Component responsibilities

| Component | Responsibility | Build or reuse |
|---|---|---|
| Claw Orchestrator | Workflow state, agent dispatch, retries/resume, gates, run ledger | Reuse |
| Coding agents / model CLIs | Specification assistance, implementation, review and analysis | Reuse; configure per role |
| Execution harness | Isolated checkout/worktree, process/resource limits, filesystem and network policy | Reuse existing container/VM technology; add only thin integration |
| Acceptance verifier | Execute caller-defined checks and collect machine-readable evidence | Reuse Claw contracts where safe; isolate execution |
| Judge layer | Independent specification, architecture/code, testing and security assessments | Configure separate roles and contexts; no custom LLM runtime |
| Adjudicator | Resolve conflicting judge findings and decide pass/revise/escalate | Workflow policy plus human gate |
| Git provider | Source revision, branches, patches and controlled delivery | Reuse Git/GitHub integration |
| Artifact/evaluation store | Specs, plans, prompts/config versions, diffs, judge reports, check logs and metrics | Start with Claw run artifacts plus versioned repository artifacts; add storage only when needed |

## 3. Functional workflow

The first target workflow is:

1. **Intake and specification:** turn an issue/task into a structured specification with scope, constraints and acceptance criteria.
2. **Planning:** inspect the target repository and create a dependency-aware implementation plan.
3. **Implementation:** assign bounded tasks to a coding agent in an isolated worktree.
4. **Independent judging:** run separate specification, code/architecture, testing and security judge roles against the specification, diff and relevant repository context. Judges must not share the implementer's private reasoning or be able to modify one another's reports.
5. **Adjudication:** consolidate findings; distinguish confirmed defects, disagreements and insufficient evidence. Reject or request repair when required criteria fail; escalate policy-defined risks to a human.
6. **Quality/security gates:** run repository tests and configured static/security checks in a separate verifier environment.
7. **Approval and delivery:** require explicit approval for protected actions; only then prepare or deliver the accepted change.
8. **Evaluation:** persist run configuration, source revision, artifacts, outcomes, duration, retries and resource/cost metrics.

## 4. Initial deployment shape

Use a **control-plane / execution-plane separation**:

- Control plane: Claw server and workflow metadata.
- Execution plane: disposable per-run workspace and isolated verifier environment.
- Repository source is mounted or checked out only into the run workspace.
- Credentials are not mounted into agent/verifier workspaces by default. Git write credentials are introduced only in the delivery step after approval.
- The Claw server must not expose its command-execution API to untrusted networks. Bind to loopback or a protected private interface and enforce authentication/firewall policy.
- Do not mount the host Docker socket into agent or verifier containers.
- Do not use privileged containers as the default isolation boundary.

The exact container/VM technology is intentionally not fixed until the host runtime and isolation capabilities are verified. The existing workstation's Docker availability must not be assumed from the presence of the Docker CLI.

## 5. Agent role model

Initial logical roles:

- **Specification Agent:** drafts and updates specification and acceptance criteria.
- **Planner:** inspects repository structure and produces a task/dependency plan.
- **Implementer:** changes code only within its assigned workspace and scope.
- **Specification Judge:** checks implementation against requirements and acceptance criteria.
- **Architecture & Code Judge:** evaluates correctness, design, maintainability and repository conventions.
- **Testing Judge:** evaluates test changes, coverage of acceptance criteria and test quality.
- **Security Judge:** evaluates changed code, dependencies, permissions and security implications.
- **Adjudicator:** compares independent reports and selects accept / revise / reject / human review.

These are workflow roles, not a requirement for eight different models or providers. Independence is established through separate invocations, role-specific prompts, read-only access for judges, protected evidence and separation from implementer context. Model/provider diversity is a strengthening measure, not a substitute for these controls.

- In Claw, use separate `agent` nodes with role-specific prompts and inputs for the Judge roles. A `fanout` node distributes one shared prompt and therefore is not, by itself, an implementation of differentiated Specification / Code / Testing / Security Judges.
- Set `permissionMode` explicitly on every Claw agent node. Claw's documented default for an `agent` node is `bypassPermissions`; this default is unacceptable for Judges and must never be relied upon implicitly. Judges must use a verified read-only mode.

### 5.1. Operating assumptions for constrained models

The initial workflow must use the model roster already selected for the project. Re-evaluating the roster or adding a model is not a standing workstream; a change requires evidence that an existing model cannot perform a required role after reasonable task decomposition, context preparation and configuration.

- Treat models as potentially weak at coding and reasoning, inconsistent at following instructions, limited in context, rate-limited and intermittently unavailable.
- Keep tasks narrow and bounded. Give each invocation only the relevant specification sections, acceptance criteria, changed files, repository conventions and verification evidence.
- Keep canonical state outside model conversations. Agents receive the current version of required artifacts; they must not rely on hidden reasoning or complete conversation history being available across sessions or engine fallback.
- Use deterministic tools as the primary authority for facts they can establish (builds, tests, static analysis, dependency and security scans). LLM Judges interpret requirements and evidence; they do not replace these checks.
- A Judge may return insufficient evidence. Do not force a verdict when the supplied context or evidence is inadequate.
- Separate Judge roles by task, prompt, input context, permissions and persisted report. Reusing the same model is allowed, but must not be described as model diversity or statistically independent expert consensus.
- Prefer sequential execution when local compute or provider limits make parallel execution unreliable. Use Claw's native session, budget, retry and concurrency controls where applicable; do not build a parallel model/resource manager.

## 6. Implementation boundary

Do not build:
- a custom workflow engine, scheduler, agent runtime or model router;
- a replacement for Claw's run ledger, retry or resume mechanisms;
- a second orchestration platform alongside Claw;
- custom MCP servers when an existing connector or CLI is sufficient.

Custom code is limited to:
- workflow definitions and role prompts;
- structured specification, plan, judge-report and adjudication schemas;
- policy/configuration for acceptance and security gates;
- thin adapters where existing tools cannot be composed directly;
- evaluation and reporting logic not provided by the selected components.

## 7. Blocking conditions before untrusted-code execution

No run against an untrusted repository is allowed until all of these are demonstrated:

1. Agent cannot read host home directories, SSH material, unrelated projects or secrets.
2. Agent cannot access host Docker/container daemon or host control sockets.
3. Network egress is denied by default or restricted to an explicit allowlist; local/private metadata endpoints are not reachable.
4. Verifier executes changed code in a separate disposable environment without agent credentials or host secrets.
5. Acceptance contracts, test suite, judge inputs and evidence are protected from modification by the implementer.
6. Judge roles are read-only and produce separately persisted reports.
7. Human approval blocks delivery actions in the actual workflow.
8. Run artifacts identify repository SHA, workflow/spec/contract versions, agent/model/tool versions and check results.
9. Resume/retry behavior is understood; external side effects are idempotent or gated against duplicate execution.

Claw's own agent sandbox flags are not accepted as proof that verifier commands are isolated. A minimal environment is not equivalent to filesystem, process or network isolation. The verifier runs outside the agent sandbox; therefore its command checks must execute inside the separately isolated verifier environment, not directly on the host.

## 8. First implementation increment

Build one end-to-end, low-risk workflow on a disposable copy of a suitable public repository or benchmark task:

- task → specification → plan → one implementation task;
- separate read-only Specification and Code Judges;
- caller-supplied acceptance contract;
- isolated test execution;
- adjudication result and explicit human approval before any delivery action;
- persisted run artifacts and a repeatable run configuration.

Do not start by configuring every advertised Claw engine. Start with one locally available agent path, then add a second independent judge path only after the first path is reliable. Existing smoke runs establish only that one OpenCode/Qwen3 invocation returned text once; they do not establish stable agent operation or a safe execution environment.

## 9. Deferred decisions

The following are intentionally not fixed yet:
- exact sandbox implementation (container, VM or remote runner);
- final Implementer and Judge model/provider roster;
- artifact database/object store beyond initial run artifacts;
- GitHub Actions/Jenkins integration details;
- benchmark suite and quantitative evaluation thresholds;
- multi-agent parallelism and resource scheduling.

These decisions should be made only when the first workflow requires them and the available host/runtime has been inspected.

## 10. Decision status

- Primary orchestration direction: **Claw Orchestrator — selected for initial implementation, conditional on security gates**.
- OpenHands: **not part of the initial mandatory stack**; may be evaluated later as an execution backend if it materially improves isolation or agent compatibility.
- Temporal and LangGraph: **not selected**; they would add another runtime or require implementing orchestration logic that Claw already supplies.
- Custom orchestrator: **explicitly rejected**.
- Untrusted repository execution: **No-Go until section 7 is verified**.
