const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}
function assert(condition, message) {
  if (!condition) {
    console.error(`NETO C.O. admin access check failed: ${message}`);
    process.exit(1);
  }
}

const ui = read('src/app/admin/page.tsx');
const login = read('src/app/api/admin/login/route.ts');
const status = read('src/app/api/admin/status/route.ts');
const session = read('src/lib/session.ts');
const sessionApi = read('src/app/api/auth/session/route.ts');
const employeeLogin = read('src/app/api/auth/employee/route.ts');
const packageJson = JSON.parse(read('package.json'));
const schema = read('db/schema.sql');
const envExample = read('.env.example');

assert(!/type=["']password["']|Contraseña|Correo electrónico|ADMIN_SETUP_KEY|api\/admin\/setup/i.test(ui), 'admin UI must ask for employee number only');
assert(/employeeNumber:\s*adminEmployeeNumber/.test(ui), 'admin UI must submit employeeNumber');
assert(/employee_number\s*=\s*\$\{employeeNumber\}/.test(login), 'admin login must find the exact provisioned employee number');
assert(/FROM app_admins/.test(login) && /status\s*=\s*'active'/.test(login), 'admin login must require an active app_admins record');
assert(!/bcrypt|password|email/i.test(login), 'admin login must not use email or password credentials');
assert(/app_admins/.test(status) && /status\s*=\s*'active'/.test(status), 'admin status must be based on active provisioned accounts');
assert(!/email/.test(session) && !/email/.test(sessionApi), 'session payload must not expose admin email');
assert(/FROM app_admins/.test(employeeLogin) && /status:\s*403/.test(employeeLogin), 'employee login must reject administrator numbers');
assert(!packageJson.dependencies?.bcryptjs, 'bcryptjs must be removed from dependencies');
const adminSchema = schema.split('CREATE TABLE IF NOT EXISTS app_admins (')[1]?.split(');')[0] || '';
assert(adminSchema && !/email|password_hash|setup_pending/i.test(adminSchema), 'app_admins schema must not retain email/password/bootstrap columns');
assert(!/ADMIN_SETUP_KEY/.test(envExample), 'environment example must not request setup key');
assert(!fs.existsSync(path.join(root, 'src/app/api/admin/setup/route.ts')), 'legacy admin setup route must be removed');

console.log('NETO C.O. admin access verification passed: employee-number-only authentication.');
