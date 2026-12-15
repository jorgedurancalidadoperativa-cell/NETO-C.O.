const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { inspectProject, packageNameFromSpecifier } = require("./check-build-integrity.cjs");

function write(filePath, contents) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

function addPackage(root, name) {
  const packageDirectory = path.join(root, "node_modules", name);
  write(path.join(packageDirectory, "package.json"), JSON.stringify({ name, version: "1.0.0", main: "index.js", types: "index.d.ts" }));
  write(path.join(packageDirectory, "index.js"), "module.exports = {};\n");
  write(path.join(packageDirectory, "index.d.ts"), "declare const value: unknown; export default value;\n");
}

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "neto-co-build-integrity-"));
try {
  assert.equal(packageNameFromSpecifier("@aws-sdk/client-s3"), "@aws-sdk/client-s3");
  assert.equal(packageNameFromSpecifier("lucide-react"), "lucide-react");
  assert.equal(packageNameFromSpecifier("@/lib/db"), null);
  assert.equal(packageNameFromSpecifier("./local"), null);

  const project = path.join(tempRoot, "valid");
  write(path.join(project, "package.json"), JSON.stringify({ dependencies: { bcryptjs: "^3.0.2" }, devDependencies: {} }));
  write(path.join(project, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "Bundler", strict: true, paths: { "@/*": ["./src/*"] } } }));
  write(path.join(project, "src", "lib", "local.ts"), "export const ok = true;\n");
  write(path.join(project, "src", "route.ts"), 'import bcrypt from "bcryptjs";\nimport { ok } from "@/lib/local";\nimport path from "node:path";\nvoid bcrypt; void ok; void path;\n');
  addPackage(project, "bcryptjs");

  let result = inspectProject(project);
  assert.deepEqual(result.failures, [], "declared and installed npm module plus alias and builtin should pass");
  assert.equal(result.importsScanned, 3);

  const missingDeclaration = path.join(tempRoot, "missing-declaration");
  write(path.join(missingDeclaration, "package.json"), JSON.stringify({ dependencies: {}, devDependencies: {} }));
  write(path.join(missingDeclaration, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "Bundler", strict: true } }));
  write(path.join(missingDeclaration, "src", "route.ts"), 'import bcrypt from "bcryptjs";\nvoid bcrypt;\n');
  addPackage(missingDeclaration, "bcryptjs");
  result = inspectProject(missingDeclaration);
  assert.ok(result.failures.some((message) => message.includes('"bcryptjs" no está declarado')), "an installed transitive-only module must fail without a direct manifest declaration");

  const missingInstall = path.join(tempRoot, "missing-install");
  write(path.join(missingInstall, "package.json"), JSON.stringify({ dependencies: { bcryptjs: "^3.0.2" }, devDependencies: {} }));
  write(path.join(missingInstall, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "Bundler", strict: true } }));
  write(path.join(missingInstall, "src", "route.ts"), 'import bcrypt from "bcryptjs";\nvoid bcrypt;\n');
  result = inspectProject(missingInstall);
  assert.ok(result.failures.some((message) => message.includes("no puede resolver")), "a declared but missing npm module must fail");

  console.log("Build-integrity tests passed: package declaration, actual installation, TS path alias, built-in and regression fixtures.");
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
