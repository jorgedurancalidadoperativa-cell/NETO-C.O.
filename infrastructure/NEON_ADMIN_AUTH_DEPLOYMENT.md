# NETO C.O. — Neon admin authentication

The `netoadmin` Neon Function has already been deployed to the `main` branch of the Neon project `neto-co-calidad-operativa`.

- Function slug: `netoadmin`
- Runtime: `nodejs24` (the current Neon Functions runtime)
- Active deployment: `3` (`completed`)
- Invocation URL: `https://br-late-sound-beeod0zx-netoadmin.compute.c-9.us-east-2.aws.neon.tech/`
- Health path: `/health`

The function uses the branch-injected `DATABASE_URL` to validate the active `app_admins` record for employee `01180069`. It signs a short-lived Ed25519 session token. The private signing key is derived inside the Neon Function from the server-only database credentials; neither the database URL nor the private key is included in this repository.

The Next.js app validates the signed token using only the public key in `src/lib/session.ts`, so the administrator can sign in without a Vercel `DATABASE_URL` environment variable.

Note: other database-backed application features still use `src/lib/db.ts` and require a valid database environment variable in Vercel. This change isolates the administrative sign-in path; it does not migrate every application query to Neon Functions.
