-- NETO C.O. migration: add a dedicated administrator employee-number identifier.
ALTER TABLE public.app_admins
  ADD COLUMN IF NOT EXISTS employee_number varchar(32);

CREATE UNIQUE INDEX IF NOT EXISTS app_admins_employee_number_uidx
  ON public.app_admins(employee_number)
  WHERE employee_number IS NOT NULL;
