# Corrección del acceso administrativo NETO C.O.

## Cambios de esta revisión

- La conexión a Neon reconoce `DATABASE_URL` y nombres habituales de integración (`POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `NEON_DATABASE_URL`, `NEON_POSTGRES_URL`, `NEON_URL`, `NETO_DATABASE_URL`, `PGDATABASE_URL`, `POSTGRES_CONNECTION_STRING`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_PRISMA_URL_NON_POOLING` y `DATABASE_URL_UNPOOLED`).
- `DATABASE_URL` conserva prioridad; todas las cadenas permanecen exclusivamente en el servidor.
- El generador de sesión usa `SESSION_SECRET`, `AUTH_SECRET`, `NEXTAUTH_SECRET` o `JWT_SECRET` cuando existe un secreto de al menos 32 caracteres. Si ninguno está disponible, deriva una clave estable desde la cadena privada de Neon seleccionada.
- La ruta de acceso ya no realiza lecturas ni escrituras innecesarias en `login_attempts`: el flujo anterior borraba un intento aun cuando el número correcto ya había sido validado y podía fallar por permisos de escritura. El acceso administrativo requiere leer `app_admins` y emitir la cookie de sesión.
- La ruta reporta un código diagnóstico por etapa (`DATABASE_CONNECTION`, `ADMIN_LOOKUP` o `SESSION_CREATE`) sin devolver credenciales ni detalles internos.
- La pantalla conserva el mismo diseño y muestra ese código junto al error genérico para facilitar un diagnóstico sin inspeccionar secretos.
- No se cambia el número autorizado `01180069`, la tabla `app_admins`, los documentos ni los módulos funcionales.

## Estado de Neon

La rama `main` del proyecto `neto-co-calidad-operativa` contiene una cuenta activa para `01180069`. La tabla `app_admins` existe y el administrador se conserva sin crear duplicados. El acceso administrativo no depende de la tabla auxiliar `login_attempts`. La base verificada se llama `netoco`.

## Requisito de despliegue

La aplicación necesita una variable de entorno de conexión PostgreSQL que apunte a la base `netoco` del proyecto NETO C.O. El código detecta varios nombres de variables comunes, pero no puede crear una variable de entorno ausente en una cuenta Vercel a la que no tiene acceso. No se incluye ningún secreto dentro del ZIP o del repositorio.

Después de subir el ZIP al repositorio, el pipeline vinculado debe desplegarlo. Si falta toda variable de conexión, la ruta mostrará el código `ADMIN_LOGIN_DATABASE_CONNECTION`; si la conexión llega a otra base o el esquema no coincide, mostrará `ADMIN_LOGIN_ADMIN_LOOKUP` o el código de la etapa que falle.
