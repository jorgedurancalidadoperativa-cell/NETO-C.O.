const TEMPORARY_ADMIN_DIRECT_ACCESS_ENABLED = true;

const TEMPORARY_ADMIN_SESSION = Object.freeze({
  sub: 'cc1ac5a0-a746-446c-95fd-ea486d449381',
  role: 'admin',
  name: 'Administrador NETO C.O.',
  employeeNumber: '01180069',
});

function getTemporaryAdminSession() {
  return TEMPORARY_ADMIN_DIRECT_ACCESS_ENABLED
    ? { ...TEMPORARY_ADMIN_SESSION }
    : null;
}

module.exports = { getTemporaryAdminSession };
