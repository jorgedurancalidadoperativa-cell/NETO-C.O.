# NETO C.O. — Calidad Operativa

Aplicación web PWA independiente para Calidad Operativa. DEMIAN es el asistente de la interfaz; la aplicación valida el acceso de colaboradores por número de empleado y entrega documentos cargados y autorizados por administración.

## Identidad visual implementada

- Fondo negro absoluto `#000000`.
- Mensajes de DEMIAN: cristal azul rey neón `#145BFF`.
- Mensajes del colaborador: cristal naranja neón `#FF7900`.
- Acabado Liquid Glass con transparencias, desenfoque, reflejos y bordes luminosos.
- Avatar principal de DEMIAN recortado para permanecer dentro de su círculo; los avatares del chat conservan la imagen original.

## Stack

- Node.js 26.x.
- Next.js 15.5.29 / React 19.1.10.
- Neon PostgreSQL para padrón, administración, catálogo documental y conversaciones.
- Neon Object Storage con bucket privado `netoco-documentos` para archivos originales.
- PWA instalable en Android, iPhone y escritorio.

## Administración

- `/admin` solicita exclusivamente el número de empleado autorizado.
- El administrador actual es `01180069`, almacenado en `app_admins` y separado de `employees`.
- No se solicita correo ni contraseña.
- El acceso normal de colaboradores rechaza un número registrado como administrador.
- La ruta heredada `/api/admin/setup` responde HTTP 410 para bloquear el registro antiguo con correo/contraseña.
- El endpoint administrativo limita intentos fallidos por IP. El acceso solo por número es menos seguro que una autenticación con segundo factor; se recomienda protección adicional de `/admin` desde la plataforma.

## Funcionalidad incluida

- Acceso de colaborador por número de empleado activo.
- Panel administrativo para altas y bajas lógicas de colaboradores.
- Importación CSV de hasta 5,000 colaboradores por operación.
- Carga de PDF, Word, Excel, PowerPoint, PNG, JPG, WEBP y TXT (máximo 25 MB).
- Versionado: al publicar un documento con el mismo título y categoría, se conserva la versión anterior y la nueva queda como vigente.
- Chat de DEMIAN con búsqueda documental por título, descripción, categoría y etiquetas; no inventa archivos cuando no hay coincidencias.
- Descargas con enlaces firmados de corta duración; el bucket permanece privado.
- Historial de conversación por colaborador. No se registra auditoría de descargas.

## Variables de entorno

Para ejecución local, copia `.env.example` a `.env.local` cuando el archivo de plantilla esté presente. Si tu copia del repositorio no incluye `.env.example`, crea `.env.local` con las variables indicadas abajo. **`.env.example` es documentación opcional y nunca es requisito para compilar o desplegar en Vercel.** En Vercel, configura estas variables en el entorno del proyecto:

- `DATABASE_URL`: cadena privada de conexión Neon a la base `netoco`.
- `SESSION_SECRET`: valor aleatorio de al menos 32 caracteres.
- `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`: credenciales S3 de alcance limitado para el bucket privado Neon.
- `STORAGE_BUCKET=netoco-documentos`.

## Base de datos

Para una base nueva, ejecuta `db/schema.sql`. Para una base creada con la versión anterior, ejecuta `db/migrations/002_admin_number_only.sql`. La migración es idempotente y deja la cuenta administrativa `01180069` activa en `app_admins`.

## Instalación y comprobación

1. Usa Node.js `26.x` (`.nvmrc` y `engines.node` están fijados a esa versión).
2. Instala dependencias con `npm install`.
3. Ejecuta `npm audit`.
4. Ejecuta `npm run verify`; incluye pruebas de acceso, control de imports/dependencias, TypeScript y build de producción.
5. Configura las variables de entorno descritas arriba.
6. Ejecuta `npm run dev`.
7. Los colaboradores ingresan desde `/` con su número activo; el administrador usa `/admin` con `01180069`.

## Importación CSV

Encabezados requeridos: `numero_empleado,nombre_completo`. Opcionales: `region,tienda,puesto`.

```csv
numero_empleado,nombre_completo,region,tienda,puesto
100245,María López,Veracruz Sur,Av Cri-Cri,Encargada
100246,Carlos Pérez,Veracruz Sur,Potrerillo,Cajero
```

## Compatibilidad y control de calidad

`bcryptjs` permanece en `dependencies` como salvaguarda temporal frente a una ruta heredada que todavía pudiera importarlo después de una sincronización parcial. La ruta actual `/api/admin/setup` devuelve HTTP 410 y no importa ese paquete. `scripts/check-admin-auth.cjs` verifica el contrato de acceso administrativo.

Además, `scripts/check-build-integrity.cjs` analiza los imports estáticos del código con el parser de TypeScript. En `prebuild` vuelve a comprobar la política administrativa y exige que los paquetes externos estén declarados directamente en `package.json` y que TypeScript pueda resolverlos después de instalar dependencias. Así se detectan referencias sin paquete antes de iniciar webpack/Next.

GitHub Actions ejecuta Node 26, instalación, chequeo de imports, `npm audit`, pruebas, tipado y compilación. El workflow se incluye en `.github/workflows/verify.yml`.

**Lockfile:** la base recibida no contiene `package-lock.json`. No se generó aquí porque el entorno no pudo resolver `registry.npmjs.org`. Por ahora se usa `npm install`; cuando se genere `package-lock.json` desde un entorno con acceso al registro, debe versionarse y después cambiar el workflow y las instalaciones de despliegue a `npm ci` para fijar exactamente el árbol de dependencias.

El aviso de npm `Unknown env config "cache-dir"` visto en un build anterior no causó el fallo de compilación; no está definido en el `.npmrc` del proyecto y debe corregirse en la configuración de entorno de Vercel si persiste.
