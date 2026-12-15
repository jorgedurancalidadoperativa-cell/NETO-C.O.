-- NETO C.O. administrator authentication: employee number only.
-- Idempotent; removes legacy setup fields after migrating to employee_number.
ALTER TABLE public.app_admins
  ADD COLUMN IF NOT EXISTS employee_number varchar(32);

ALTER TABLE public.app_admins
  DROP COLUMN IF EXISTS email,
  DROP COLUMN IF EXISTS password_hash,
  DROP COLUMN IF EXISTS setup_pending;

CREATE UNIQUE INDEX IF NOT EXISTS app_admins_employee_number_uidx
  ON public.app_admins(employee_number)
  WHERE employee_number IS NOT NULL;

INSERT INTO public.app_admins(employee_number, full_name, status)
SELECT '01180069', 'Administrador NETO C.O.', 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM public.app_admins WHERE employee_number = '01180069'
);

ALTER TABLE public.app_admins
  ALTER COLUMN employee_number SET NOT NULL;
