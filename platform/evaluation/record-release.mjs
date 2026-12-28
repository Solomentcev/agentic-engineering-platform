#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function die(message) { console.error("[evaluation] " + message); process.exit(1); }
const inputFile = process.argv[2];
if (!inputFile) die("использование: node platform/evaluation/record-release.mjs <release-outcome.json>");
const record = (() => {
  try { return JSON.parse(fs.readFileSync(path.resolve(inputFile), "utf8")); }
  catch (error) { die("не удалось прочитать запись: " + error.message); }
})();
if (!/^REL-[A-Za-z0-9._:-]+$/.test(record.release_id || "")) die("release_id должен иметь формат REL-...");
if (!record.run_id || !record.task_id) die("run_id и task_id обязательны");
if (!["released", "rolled_back", "not_released"].includes(record.status)) die("status: released|rolled_back|not_released");
if (record.status !== "not_released" && (!record.released_at || !Number.isFinite(Date.parse(record.released_at)))) die("released_at должен быть корректной датой ISO 8601");
for (const key of ["pre_release_defects", "escaped_defects"]) {
  if (!Number.isInteger(record[key]) || record[key] < 0) die(key + " должен быть неотрицательным целым числом");
}
if (typeof record.maintenance_hours !== "number" || !Number.isFinite(record.maintenance_hours) || record.maintenance_hours < 0) {
  die("maintenance_hours должен быть неотрицательным числом");
}
if (record.maintenance_cost !== undefined && (typeof record.maintenance_cost !== "number" || !Number.isFinite(record.maintenance_cost) || record.maintenance_cost < 0)) {
  die("maintenance_cost должен быть неотрицательным числом");
}
if (record.maintenance_cost !== undefined && !/^[A-Z]{3}$/.test(record.currency || "")) die("для maintenance_cost укажи трёхбуквенный currency");
const dataHome = path.resolve(process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share"));
const directory = path.join(dataHome, "agentic-engineering-platform");
const file = path.join(directory, "release-outcomes.jsonl");
fs.mkdirSync(directory, { recursive: true });
if (fs.existsSync(file)) {
  const existing = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  for (const line of existing) {
    try { if (JSON.parse(line).release_id === record.release_id) die("release_id уже записан: " + record.release_id); }
    catch (error) { if (String(error.message).startsWith("release_id уже записан")) throw error; }
  }
}
fs.appendFileSync(file, JSON.stringify(record) + "\n", { mode: 0o600 });
console.log(JSON.stringify({ saved: true, release_id: record.release_id, file }, null, 2));
