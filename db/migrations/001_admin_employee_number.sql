-- NETO C.O. migration: enable administrator sign-in by employee number and safely claim the bootstrap account.
-- This database was created without existing administrator accounts; the reserved 01180069 seed is marked pending.
ALTER TABLE public.app_admins
  ADD COLUMN IF NOT EXISTS employee_number varchar(32);

ALTER TABLE public.app_admins
  ALTER COLUMN email DROP NOT NULL;

ALTER TABLE public.app_admins
  ADD COLUMN IF NOT EXISTS setup_pending boolean NOT NULL DEFAULT false;

ALTER TABLE public.app_admins
  ALTER COLUMN setup_pending SET DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS app_admins_employee_number_uidx
  ON public.app_admins(employee_number)
  WHERE employee_number IS NOT NULL;
