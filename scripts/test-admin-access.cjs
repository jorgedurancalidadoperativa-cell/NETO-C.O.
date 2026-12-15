const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

const projectRoot = path.resolve(__dirname, "..");
const sourcePath = path.join(projectRoot, "src/lib/admin-access.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    strict: true,
  },
  reportDiagnostics: true,
});
const errors = (compiled.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
assert.equal(errors.length, 0, "admin-access.ts must transpile without errors");
const loaded = new Module(sourcePath, module);
loaded.filename = sourcePath;
loaded.paths = Module._nodeModulePaths(path.dirname(sourcePath));
loaded._compile(compiled.outputText, sourcePath);
const {
  normalizeAdminEmployeeNumber,
  isValidAdminEmployeeNumber,
  isBlockedUntil,
  authenticateAdminByNumber,
} = loaded.exports;

(async () => {
  let tests = 0;
  const check = (condition, message) => { assert.ok(condition, message); tests += 1; };

  check(normalizeAdminEmployeeNumber(" 01180069 ") === "01180069", "trim outer whitespace");
  check(normalizeAdminEmployeeNumber("01 180 069") === "01180069", "remove embedded whitespace");
  check(normalizeAdminEmployeeNumber(null) === "", "null becomes empty string");
  check(isValidAdminEmployeeNumber("01180069"), "known admin identifier is valid");
  check(isValidAdminEmployeeNumber("12345"), "minimum length accepted");
  check(isValidAdminEmployeeNumber("12345678901234567890123456789012"), "maximum length accepted");
  check(!isValidAdminEmployeeNumber("1234"), "too-short number rejected");
  check(!isValidAdminEmployeeNumber("123456789012345678901234567890123"), "too-long number rejected");
  check(!isValidAdminEmployeeNumber("0118A069"), "letters rejected");
  check(!isValidAdminEmployeeNumber(""), "blank rejected");
  check(isBlockedUntil(new Date(2000, 0, 1).toISOString(), Date.now()) === false, "expired block is false");
  check(isBlockedUntil(new Date(Date.now() + 60_000).toISOString(), Date.now()) === true, "future block is true");
  check(isBlockedUntil("not-a-date", Date.now()) === false, "invalid block timestamp fails open for malformed DB value");

  let lookedUp = 0, failed = 0, cleared = 0;
  const invalidDeps = {
    isRateLimited: async () => false,
    findActiveAdmin: async () => { lookedUp += 1; return null; },
    recordFailedAttempt: async () => { failed += 1; },
    clearFailedAttempts: async () => { cleared += 1; },
  };
  let result = await authenticateAdminByNumber("abcd", invalidDeps);
  check(result.status === "invalid-number" && lookedUp === 0, "invalid input is rejected before database lookup");

  result = await authenticateAdminByNumber("01180069", {
    ...invalidDeps,
    isRateLimited: async () => true,
  });
  check(result.status === "rate-limited" && lookedUp === 0, "rate-limited IP is rejected before database lookup");

  result = await authenticateAdminByNumber("09999999", invalidDeps);
  check(result.status === "not-authorized" && failed === 1, "unknown number records failed attempt");

  const admin = { id: "admin-id", employee_number: "01180069", full_name: "Administrador NETO C.O." };
  result = await authenticateAdminByNumber(" 01180069 ", {
    ...invalidDeps,
    findActiveAdmin: async number => number === "01180069" ? admin : null,
  });
  check(result.status === "authenticated" && result.admin.id === "admin-id", "registered admin number authenticates");
  check(cleared === 1, "successful admin login clears failed attempts");

  // High-volume deterministic input validation (100,000 distinct inputs).
  for (let i = 0; i < 100_000; i += 1) {
    const n = String(10_000 + i).padStart(5, "0");
    check(isValidAdminEmployeeNumber(n), `valid generated number ${i}`);
  }
  for (let i = 0; i < 10_000; i += 1) {
    check(!isValidAdminEmployeeNumber(`x${String(i).padStart(5, "0")}`), `invalid generated number ${i}`);
  }

  console.log(`Admin access policy tests passed: ${tests.toLocaleString("en-US")} assertions.`);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
