const fs = require("node:fs");
const path = require("node:path");

function checkAdminAuth(root = path.resolve(__dirname, "..")) {
  const failures = [];
  const expect = (condition, message) => {
    if (!condition) failures.push(message);
  };
  const readRequired = (relativePath) => {
    const fullPath = path.join(root, relativePath);
    if (!fs.existsSync(fullPath)) {
      failures.push(`Required project file is missing: ${relativePath}`);
      return "";
    }
    return fs.readFileSync(fullPath, "utf8");
  };

  const adminPage = readRequired("src/app/admin/page.tsx");
  const loginRoute = readRequired("src/app/api/admin/login/route.ts");
  const setupRoute = readRequired("src/app/api/admin/setup/route.ts");
  const statusRoute = readRequired("src/app/api/admin/status/route.ts");
  const employeeAdminRoute = readRequired("src/app/api/admin/employees/route.ts");
  const session = readRequired("src/lib/session.ts");
  const sessionRoute = readRequired("src/app/api/auth/session/route.ts");
  const schema = readRequired("db/schema.sql");
  const packageJsonText = readRequired("package.json");
  let packageJson = {};

  try {
    packageJson = JSON.parse(packageJsonText);
  } catch (error) {
    failures.push(`package.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }

  // .env.example is documentation for local setup, not a build input. Some source
  // exports intentionally omit dotfiles, so absence must never stop a Vercel build.
  const envExamplePath = path.join(root, ".env.example");
  if (fs.existsSync(envExamplePath)) {
    const envExample = fs.readFileSync(envExamplePath, "utf8");
    expect(!/ADMIN_SETUP_KEY/.test(envExample), "environment template must not require ADMIN_SETUP_KEY");
  }

  expect(!/password|contrase[nñ]a|correo|\bemail\b|setupKey|ADMIN_SETUP_KEY|api\/admin\/setup/i.test(adminPage), "admin UI must not ask for password/email or call setup endpoint");
  expect(!/bcryptjs|password|contrase[nñ]a|\bemail\b/i.test(loginRoute), "admin login route must use only employee number");
  expect(/body\.employeeNumber/.test(loginRoute), "admin login route must read employeeNumber");
  expect(/status:\s*410/.test(setupRoute) && !/bcryptjs|password_hash|ADMIN_SETUP_KEY/.test(setupRoute), "legacy setup route must be retired with HTTP 410 and no stale dependencies");
  expect(!/setup_pending|\bemail\b/.test(statusRoute), "admin status must match number-only schema");
  expect(/FROM app_admins AS a/.test(employeeAdminRoute) && /adminNumberConflicts/.test(employeeAdminRoute), "collaborator registration must reserve active admin employee numbers");
  expect(!/email\??:/.test(session), "signed session type must not include administrator email");
  expect(!/session\.email|\bemail\s*:\s*session/.test(sessionRoute), "session endpoint must not expose email");
  expect(!/password_hash|setup_pending|\bemail\s+varchar/i.test(schema), "fresh database schema must not create legacy password/email admin fields");
  expect(packageJson.engines && packageJson.engines.node === "26.x", "Node runtime must remain pinned to 26.x");
  expect(packageJson.dependencies && packageJson.dependencies.bcryptjs, "retain bcryptjs temporarily as a build-compatibility safeguard for stale repository files");

  const sourceRoot = path.join(root, "src");
  if (!fs.existsSync(sourceRoot)) {
    failures.push("Required source directory is missing: src");
  } else {
    function walk(directory) {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|js|cjs|mjs)$/.test(entry.name)) {
          const source = fs.readFileSync(full, "utf8");
          expect(
            !/from\s+["']bcryptjs["']|require\(["']bcryptjs["']\)/.test(source),
            `active source must not import bcryptjs: ${path.relative(root, full)}`,
          );
        }
      }
    }
    walk(sourceRoot);
  }

  return failures;
}

function main() {
  const failures = checkAdminAuth();
  if (failures.length > 0) {
    console.error("Admin-auth consistency checks failed:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exit(1);
  }

  console.log("Admin-auth consistency checks passed: number-only UI/API/schema; retired setup route; no stale bcrypt imports.");
}

if (require.main === module) main();

module.exports = { checkAdminAuth };
