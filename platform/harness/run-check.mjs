#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

function fail(message, code = 125) {
  console.error("[harness] " + message);
  process.exit(code);
}
function parse(argv) {
  const out = { image: "", cwd: ".", command: [], separated: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      out.separated = true;
      out.command = argv.slice(i + 1);
      break;
    }
    if (arg === "--image" || arg === "--cwd") {
      const value = argv[++i];
      if (!value) fail("после " + arg + " требуется значение", 2);
      out[arg === "--image" ? "image" : "cwd"] = value;
    } else fail("неизвестный аргумент: " + arg, 2);
  }
  if (!out.image || !out.separated || out.command.length === 0) {
    fail("использование: run-check.mjs --image IMAGE --cwd RELATIVE_DIR -- COMMAND [ARG...]", 2);
  }
  return out;
}
const options = parse(process.argv.slice(2));
const hostEnv = Object.fromEntries(
  ["PATH", "HOME", "USER", "LANG", "LC_ALL", "TMPDIR", "XDG_RUNTIME_DIR"]
    .filter((key) => process.env[key])
    .map((key) => [key, process.env[key]])
);
let repoRoot;
try { repoRoot = fs.realpathSync(process.cwd()); }
catch (error) { fail("не удалось определить корень рабочей области: " + error.message); }
if (!fs.statSync(repoRoot).isDirectory()) fail("рабочая область не является каталогом");
const relativeCwd = path.normalize(options.cwd || ".");
if (path.isAbsolute(relativeCwd) || relativeCwd === ".." || relativeCwd.startsWith(".." + path.sep)) {
  fail("рабочий каталог проверки должен находиться внутри репозитория", 2);
}
const checkDir = path.resolve(repoRoot, relativeCwd);
const relativeCheckDir = path.relative(repoRoot, checkDir);
if (relativeCheckDir.startsWith("..") || path.isAbsolute(relativeCheckDir)) {
  fail("рабочий каталог проверки выходит за пределы репозитория", 2);
}
let info;
try {
  info = JSON.parse(execFileSync("podman", ["info", "--format", "json"], {
    encoding: "utf8", env: hostEnv, stdio: ["ignore", "pipe", "pipe"], timeout: 15000
  }));
} catch (error) {
  fail("Podman недоступен: " + error.message);
}
if (info?.host?.security?.rootless !== true) fail("требуется rootless Podman; rootful режим запрещён");
const imageCheck = spawnSync("podman", ["image", "exists", options.image], { env: hostEnv, stdio: "ignore" });
if (imageCheck.error || imageCheck.status !== 0) {
  fail("образ " + options.image + " не найден локально; автоматическая загрузка запрещена");
}
const uid = process.getuid?.();
const gid = process.getgid?.();
if (!Number.isInteger(uid) || !Number.isInteger(gid)) fail("не удалось определить UID/GID хоста");
const podmanArgs = [
  "run", "--rm", "--pull=never", "--network=none", "--read-only",
  "--cap-drop=ALL", "--security-opt=no-new-privileges", "--userns=keep-id",
  "--user", String(uid) + ":" + String(gid),
  "--pids-limit=512", "--memory=4g", "--cpus=2",
  "--tmpfs", "/tmp:rw,nosuid,nodev,size=1g",
  "--env", "HOME=/tmp", "--env", "TMPDIR=/tmp",
  "--mount", "type=bind,src=" + repoRoot + ",dst=/workspace,rw",
  "--workdir", relativeCheckDir ? "/workspace/" + relativeCheckDir : "/workspace",
  options.image, ...options.command
];
const result = spawnSync("podman", podmanArgs, { env: hostEnv, stdio: "inherit" });
if (result.error) fail("не удалось запустить Podman: " + result.error.message);
if (result.signal) fail("проверка остановлена сигналом " + result.signal);
process.exit(Number.isInteger(result.status) ? result.status : 125);
