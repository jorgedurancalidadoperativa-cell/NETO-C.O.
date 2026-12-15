-- Legacy-compatible migration: add the dedicated admin employee identifier.
-- Does not create a password/email-based admin flow.
ALTER TABLE public.app_admins
  ADD COLUMN IF NOT EXISTS employee_number varchar(32);

CREATE UNIQUE INDEX IF NOT EXISTS app_admins_employee_number_uidx
  ON public.app_admins(employee_number)
  WHERE employee_number IS NOT NULL;
