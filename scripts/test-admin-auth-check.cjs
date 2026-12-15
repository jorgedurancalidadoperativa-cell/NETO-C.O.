const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "neto-co-admin-auth-check-"));

function runChecker(root) {
  const checkerPath = path.join(root, "scripts", "check-admin-auth.cjs");
  return spawnSync(process.execPath, [checkerPath], {
    cwd: root,
    encoding: "utf8",
    timeout: 15_000,
  });
}

try {
  // Copy only the files the checker needs. Deliberately omit .env.example to
  // reproduce the exact Vercel checkout that previously failed with ENOENT.
  for (const relativePath of ["src", "db/schema.sql", "package.json", "scripts/check-admin-auth.cjs"]) {
    const source = path.join(projectRoot, relativePath);
    const destination = path.join(temporaryRoot, relativePath);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.cpSync(source, destination, { recursive: true });
  }

  let result = runChecker(temporaryRoot);
  assert.equal(result.error, undefined, "checker process must start when .env.example is absent");
  assert.equal(result.status, 0, `checker must pass without .env.example:\n${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /Admin-auth consistency checks passed/);

  fs.writeFileSync(path.join(temporaryRoot, ".env.example"), "DATABASE_URL=postgresql://example\nSESSION_SECRET=replace-me\n");
  result = runChecker(temporaryRoot);
  assert.equal(result.status, 0, `a valid optional .env.example must pass:\n${result.stdout}\n${result.stderr}`);

  fs.writeFileSync(path.join(temporaryRoot, ".env.example"), "ADMIN_SETUP_KEY=legacy\n");
  result = runChecker(temporaryRoot);
  assert.equal(result.status, 1, "a legacy ADMIN_SETUP_KEY must be rejected when the optional file exists");
  assert.match(result.stderr, /environment template must not require ADMIN_SETUP_KEY/);

  console.log("Admin-auth checker tests passed: real CLI with absent .env.example, valid template, and legacy ADMIN_SETUP_KEY regression.");
} finally {
  fs.rmSync(temporaryRoot, { recursive: true, force: true });
}
