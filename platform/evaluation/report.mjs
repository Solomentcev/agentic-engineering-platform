#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function die(message) { console.error("[evaluation] " + message); process.exit(1); }
const apiBase = (process.env.CLAWO_API_URL || "http://127.0.0.1:18796").replace(/\/$/, "");
let apiUrl;
try { apiUrl = new URL(apiBase); } catch { die("CLAWO_API_URL имеет неверный URL"); }
if (apiUrl.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(apiUrl.hostname) || apiUrl.pathname !== "/" || apiUrl.username || apiUrl.password) {
  die("Claw API разрешён только на loopback HTTP");
}
const token = process.env.OPENCLAW_SERVER_TOKEN || (() => {
  try { return fs.readFileSync(path.join(os.homedir(), ".openclaw", "server-token"), "utf8").trim(); }
  catch { return ""; }
})();
if (!token) die("не найден токен Claw: ~/.openclaw/server-token или OPENCLAW_SERVER_TOKEN");
const headers = { authorization: "Bearer " + token };
let response;
try {
  response = await fetch(apiBase + "/runs/outcomes?workflow=agentic-engineering-platform&limit=100&by=workflow", {
    headers, signal: AbortSignal.timeout(30000)
  });
} catch (error) { die("не удалось получить run outcomes из Claw: " + error.message); }
const payload = await response.json().catch(() => ({}));
if (!response.ok || payload.ok !== true || !Array.isArray(payload.rows)) die("Claw вернул ошибку: " + JSON.stringify(payload));
const rows = payload.rows;
const summary = payload.groups?.find((group) => group.key === "agentic-engineering-platform");
const reviewLatencies = [];
for (const row of rows) {
  try {
    const stateResponse = await fetch(apiBase + "/workflow/" + encodeURIComponent(row.runId) + "/state", {
      headers, signal: AbortSignal.timeout(10000)
    });
    if (!stateResponse.ok) continue;
    const statePayload = await stateResponse.json();
    const nodes = statePayload.nodes || {};
    const gate = nodes.approval_gate || nodes.exception_gate;
    if (gate?.startedAt && gate?.endedAt) {
      const ms = Date.parse(gate.endedAt) - Date.parse(gate.startedAt);
      if (Number.isFinite(ms) && ms >= 0) reviewLatencies.push(ms);
    }
  } catch { /* A missing historical run state does not invalidate the ledger row. */ }
}
function median(values) {
  const a = [...values].sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
const durations = rows.map((r) => r.durationMs).filter((n) => Number.isFinite(n) && n >= 0);
const verified = rows.filter((r) => r.outcome === "verified").length;
const refuted = rows.filter((r) => r.outcome === "refuted").length;
const releasesFile = path.join(
  path.resolve(process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share")),
  "agentic-engineering-platform", "release-outcomes.jsonl"
);
const releases = [];
if (fs.existsSync(releasesFile)) {
  for (const line of fs.readFileSync(releasesFile, "utf8").split("\n").filter(Boolean)) {
    try { releases.push(JSON.parse(line)); } catch { /* Ignore a torn final line. */ }
  }
}
const shipped = releases.filter((r) => r.status === "released" || r.status === "rolled_back");
const preDefects = shipped.reduce((sum, r) => sum + (r.pre_release_defects || 0), 0);
const escapedDefects = shipped.reduce((sum, r) => sum + (r.escaped_defects || 0), 0);
const rolledBack = shipped.filter((r) => r.status === "rolled_back").length;
const maintenanceHours = releases.reduce((sum, r) => sum + (r.maintenance_hours || 0), 0);
const maintenanceCost = {};
for (const r of releases) if (Number.isFinite(r.maintenance_cost) && r.currency) {
  maintenanceCost[r.currency] = (maintenanceCost[r.currency] || 0) + r.maintenance_cost;
}
console.log(JSON.stringify({
  source: "Claw /runs/outcomes + local release-outcomes.jsonl",
  window: "last 100 runs recorded by Claw",
  workflow_runs: rows.length,
  verified: verified,
  refuted: refuted,
  not_completed: summary?.notCompleted ?? null,
  unverified: rows.filter((r) => r.outcome === "unverified").length,
  verified_rate: summary?.verifiedRate ?? null,
  cycle_time_median_minutes: Number.isFinite(summary?.medianDurationMs) ? summary.medianDurationMs / 60000 : null,
  total_cost_usd: summary?.costUsd ?? null,
  cost_per_verified_usd: summary?.costPerVerified ?? null,
  review_latency_median_minutes: median(reviewLatencies) === null ? null : median(reviewLatencies) / 60000,
  releases_recorded: releases.length,
  defect_escape_rate: preDefects + escapedDefects ? escapedDefects / (preDefects + escapedDefects) : null,
  rollback_rate: shipped.length ? rolledBack / shipped.length : null,
  maintenance_effort_hours: maintenanceHours,
  maintenance_cost_by_currency: maintenanceCost
}, null, 2));
