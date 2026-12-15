# NETO C.O. — Calidad Operativa

Aplicación web PWA independiente para Calidad Operativa. DEMIAN es el asistente de la interfaz; la aplicación valida el acceso de colaboradores por número de empleado y entrega documentos cargados y autorizados por administración.

## Identidad visual implementada

- Fondo negro absoluto `#000000`.
- Mensajes de DEMIAN: cristal azul rey neón `#145BFF`.
- Mensajes del colaborador: cristal naranja neón `#FF7900`.
- Acabado Liquid Glass con transparencias, desenfoque, reflejos y bordes luminosos.
- Personaje de DEMIAN incluido como recurso visual de la app.

## Stack

- Next.js 15.5.29 / React 19.1.10 (versiones con parches de seguridad aplicados).
- Neon PostgreSQL para padrón, administración, catálogo documental y conversaciones.
- Neon Object Storage con bucket privado `netoco-documentos` para archivos originales.
- PWA instalable en Android, iPhone y escritorio.

## Funcionalidad incluida en esta primera base

- Acceso de colaborador por número de empleado activo.
- Panel administrativo con configuración inicial de una cuenta.
- Alta individual de colaboradores, actualización de datos por reimportación CSV y baja/reactivación de acceso.
- Importación CSV de hasta 5,000 colaboradores por operación.
- Carga de PDF, Word, Excel, PowerPoint, PNG, JPG, WEBP y TXT (máximo 25 MB).
- Versionado: al publicar un documento con el mismo título y categoría, se conserva la versión anterior y la nueva queda como vigente.
- Chat de DEMIAN con búsqueda documental por título, descripción, categoría y etiquetas; no inventa archivos cuando no hay coincidencias.
- Descargas con enlaces firmados de corta duración; el bucket permanece privado.
- Historial de conversación por colaborador. No se registra auditoría de descargas.

## Variables de entorno

Copia `.env.example` a `.env.local` para ejecución local. En Vercel, agrega las mismas variables en el entorno del proyecto:

- `DATABASE_URL`: cadena privada de conexión Neon al proyecto `neto-co-calidad-operativa`, base `netoco`.
- `SESSION_SECRET`: valor aleatorio de al menos 32 caracteres.
- `ADMIN_SETUP_KEY`: secreto de un solo uso para registrar el primer administrador. Después de crear la cuenta, cambia o elimina esta variable.
- `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`: credenciales S3 de alcance limitado para el bucket privado Neon.
- `STORAGE_BUCKET=netoco-documentos`.

## Primer arranque

1. En un entorno con acceso al registro npm, instala dependencias con `npm install`; conserva `package-lock.json` en Git cuando esté generado.
2. Ejecuta `npm audit` y corrige cualquier vulnerabilidad que reporte.
3. Ejecuta `npm run verify`; este comando ejecuta primero `npm run typecheck` y después `npm run build`. No despliegues hasta que ambos terminen correctamente.
4. Cada Pull Request y cada push a `main` ejecutan la misma validación mediante GitHub Actions (`.github/workflows/verify.yml`).
5. Configura las variables de entorno descritas arriba.
6. Ejecuta `npm run dev`.
7. Abre `/admin` y crea el único administrador inicial usando `ADMIN_SETUP_KEY`.
8. Importa el padrón de colaboradores desde CSV. Encabezados requeridos: `numero_empleado,nombre_completo`. Opcionales: `region,tienda,puesto`.
9. Carga los documentos y agrega descripciones y etiquetas para mejorar la búsqueda de DEMIAN.
10. Los colaboradores ingresan desde `/` con su número de empleado activo.

## Verificación del padrón CSV

Ejemplo:

```csv
numero_empleado,nombre_completo,region,tienda,puesto
100245,María López,Veracruz Sur,Av Cri-Cri,Encargada
100246,Carlos Pérez,Veracruz Sur,Potrerillo,Cajero
```

## Corrección de compilación y control de calidad

- El cliente Neon se tipa explícitamente con `neon<false, false>` y se configura con `arrayMode: false` y `fullResults: false`. De este modo, las consultas devuelven filas como arreglos de objetos; el tipo no se ensancha a la unión que incluye `FullQueryResults`.
- Las rutas de chat usan `getOrCreateConversationId()`: cada resultado SQL se conserva en una constante distinta y no se reasigna un resultado `SELECT` a una variable cuyo tipo se infiera de otra consulta `INSERT`.
- Node queda fijado a la línea `26.x` en `package.json`, `.nvmrc` y GitHub Actions. `@types/node` está alineado a la rama 26. `.npmrc` usa `engine-strict=true`, y los scripts `preinstall`, `prebuild` y `verify` comprueban el runtime real y detienen instalación/compilación si no es Node 26. Vercel toma `engines.node` como prioridad frente a la selección del panel.
- `npm run verify` ejecuta el chequeo de TypeScript y la compilación de producción; `prebuild` registra y valida el runtime `26.x` antes de compilar.
- GitHub Actions ejecuta instalación, `npm audit --audit-level=high` y `npm run verify` en cada Pull Request hacia `main` y en cada push a `main`.

La revisión del despliegue detectó que una entrega anterior no había incorporado el cambio de tipado de Neon al repositorio que Vercel compiló. Esta entrega conserva la corrección de `src/lib/db.ts` y el uso de resultados independientes en `src/app/api/chat/route.ts`. El runtime está fijado ahora a Node.js `26.x` en `package.json`, `.nvmrc` y GitHub Actions. La instalación y compilación integrales aún deben ejecutarse en Vercel o en un runner con acceso al registro npm; el entorno local de esta sesión no pudo resolver `registry.npmjs.org` y no permitió instalar todas las dependencias. No se declara como aprobada una compilación que no se pudo ejecutar.

## Estado y límites

La base de datos Neon `netoco` y el bucket privado `netoco-documentos` ya fueron creados en la cuenta conectada. Proyecto Neon: `flat-water-49539434`; rama principal: `br-late-sound-beeod0zx`; endpoint S3: `https://br-late-sound-beeod0zx.storage.c-9.us-east-2.aws.neon.tech`. El frontend y las rutas API están preparados. La publicación en Vercel requiere permisos de creación de proyecto y configuración de variables secretas; la cuenta conectada rechazó la creación de un nuevo proyecto con HTTP 403. Por ello, esta carpeta contiene el código fuente y no debe confundirse con una app ya publicada.

La búsqueda actual es por metadatos y texto completo de documentos. La integración de un modelo generativo de pago no está activada: DEMIAN entrega únicamente archivos encontrados en la biblioteca vigente.


## Ajustes de interfaz y acceso administrativo

- La ilustración principal de DEMIAN usa `public/images/demian-avatar.png`, un recorte cuadrado de rostro y torso, dentro de un contenedor circular con `overflow: hidden`; los avatares pequeños del chat conservan el recurso original.
- El primer administrador se activa desde `/admin` con número de empleado, nombre completo y contraseña de al menos 12 caracteres. El correo es opcional. El identificador reservado `01180069` aparece precargado en el formulario de configuración inicial.
- El acceso administrativo acepta número de empleado o correo electrónico más contraseña. El número no basta por sí solo para entrar.
- La tabla `app_admins` requiere la migración `db/migrations/001_admin_employee_number.sql` antes de desplegar estos cambios. Esta migración agrega `employee_number`, permite correo nulo, crea un índice único parcial y permite distinguir cuentas de configuración pendientes.
- Los administradores se mantienen separados del padrón de colaboradores; su número no se registra automáticamente en `employees`. La cuenta reservada solo queda habilitada después de que el titular complete la configuración con `ADMIN_SETUP_KEY` y defina su contraseña.
