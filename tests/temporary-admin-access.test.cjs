const test = require('node:test');
const assert = require('node:assert/strict');
const { getTemporaryAdminSession } = require('../src/lib/temporary-admin-access.cjs');

test('temporary direct mode always resolves the authorized administrator identity', () => {
  const session = getTemporaryAdminSession();
  assert.deepEqual(session, {
    sub: 'cc1ac5a0-a746-446c-95fd-ea486d449381',
    role: 'admin',
    name: 'Administrador NETO C.O.',
    employeeNumber: '01180069',
  });
});

test('the root entry redirects straight to the admin modules', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rootPage = fs.readFileSync(path.join(__dirname, '../src/app/page.tsx'), 'utf8');
  const adminPage = fs.readFileSync(path.join(__dirname, '../src/app/admin/page.tsx'), 'utf8');
  assert.match(rootPage, /redirect\("\/admin"\)/);
  assert.doesNotMatch(adminPage, /authSubmit|Acceso administrativo/);
  assert.match(adminPage, /ACCESO DIRECTO TEMPORAL/);
});

test('server sessions fall back to the temporary administrator for protected admin APIs', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const sessionSource = fs.readFileSync(path.join(__dirname, '../src/lib/session.ts'), 'utf8');
  assert.match(sessionSource, /if \(!token\) return getTemporaryAdminSession\(\)/);
  assert.match(sessionSource, /return getTemporaryAdminSession\(\)/);
});
