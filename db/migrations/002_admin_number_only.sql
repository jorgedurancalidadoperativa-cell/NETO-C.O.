-- NETO C.O. migration: administrators authenticate only with a provisioned employee number.
-- Pre-check before applying: no email or password hash data remains in app_admins.
ALTER TABLE public.app_admins DROP COLUMN IF EXISTS email;
ALTER TABLE public.app_admins DROP COLUMN IF EXISTS password_hash;
ALTER TABLE public.app_admins DROP COLUMN IF EXISTS setup_pending;

CREATE UNIQUE INDEX IF NOT EXISTS app_admins_employee_number_uidx
  ON public.app_admins(employee_number)
  WHERE employee_number IS NOT NULL;
