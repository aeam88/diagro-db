# Diagro DB

> Diseña diagramas **entidad-relación** en un lienzo tipo whiteboard (tema oscuro,
> grilla de puntos, herramientas flotantes) e impórtalos/expórtalos como esquemas
> de **Prisma** o **Drizzle** listos para usar.

[![Demo en vivo](https://img.shields.io/badge/Demo-diagro--db.vercel.app-0f172a?style=for-the-badge&logo=vercel&logoColor=white)](https://diagro-db.vercel.app/)
[![Repositorio](https://img.shields.io/badge/GitHub-aeam88%2Fdiagro--db-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/aeam88/diagro-db)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon_Postgres-336791?style=for-the-badge&logo=postgresql&logoColor=white)
![Better Auth](https://img.shields.io/badge/Better_Auth-0f172a?style=for-the-badge)
![Yjs](https://img.shields.io/badge/Yjs-0E7490?style=for-the-badge)
![Zustand](https://img.shields.io/badge/Zustand-000000?style=for-the-badge)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)

---

## Tabla de contenidos

- [Descripción](#descripción)
- [Demo y enlaces](#demo-y-enlaces)
- [Funcionalidades](#funcionalidades)
- [Stack tecnológico](#stack-tecnológico)
- [Decisiones técnicas y retos](#decisiones-técnicas-y-retos)
- [Decisiones de arquitectura](#decisiones-de-arquitectura)
- [Testing y calidad](#testing-y-calidad)
- [Variables de entorno (`.env`)](#variables-de-entorno-env)
- [Instalación y desarrollo](#instalación-y-desarrollo)
- [Scripts disponibles](#scripts-disponibles)
- [Despliegue en Vercel + Neon](#despliegue-en-vercel--neon)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Hoja de ruta](#hoja-de-ruta)
- [Licencia](#licencia)

---

## Descripción

Diagro DB es una aplicación web para modelar bases de datos con la notación clásica
ER (rectángulo = entidad, rectángulo doble = entidad débil, óvalo = atributo,
rombo = relación, líneas con cardinalidades). El proyecto cubre el ciclo completo:
dibujar el modelo en un lienzo infinito con pan/zoom, refinarlo con alineación y
auto-layout, guardarlo localmente o en la nube, compartirlo mediante un enlace
público de solo lectura y convertirlo en código de **Prisma** o **Drizzle**.

El diseño es **guest-first**: todo el lienzo funciona sin cuenta. La autenticación
solo se pide cuando se quiere guardar en la nube o exportar a un ORM, y el flujo
devuelve al usuario exactamente a la acción que intentaba completar.

## Demo y enlaces

| Recurso | Enlace |
| --- | --- |
| **Aplicación en producción** | <https://diagro-db.vercel.app/> |
| Repositorio | <https://github.com/aeam88/diagro-db> |
| Base de datos | Neon PostgreSQL (serverless) |
| CI | GitHub Actions: lint → typecheck → tests → build → e2e |

## Funcionalidades

### Lienzo y experiencia

- Pan con **espacio**, botón central del ratón o herramienta mano; zoom con rueda
  (`Ctrl`/`Cmd`) anclado al cursor; la rueda sin modificadores desplaza el lienzo.
- Grilla de puntos dibujada en **coordenadas de mundo** (se escala con el zoom),
  viñeta y controles de zoom (+, −, porcentaje, reset, encajar contenido).
- **Minimapa interactivo** (clic o arrastre para navegar) y guías de alineación
  que ajustan bordes y centros contra otros nodos y contra la grilla.
- Barra flotante con 9 herramientas y atajos de teclado: `V` seleccionar, `H`
  mover lienzo, `E` entidad, `W` entidad débil, `A` atributo, `R` relación,
  `L` conector, `T` texto, `X` borrador.
- Selección por clic, `Shift`+clic y marquee; mover, redimensionar, duplicar y
  eliminar; edición de etiqueta en línea con doble clic.
- Panel de propiedades para una selección (tipo de dato, PK, unique, nullable) y
  para selección múltiple (alinear y distribuir).

### Modelado ER

- Entidades, entidades débiles, atributos (con PK subrayada y tipo de dato),
  relaciones y notas de texto, con snap a la grilla.
- Conectores con **rutado ortogonal** recalculado al mover nodos, handles en los
  lados de cada forma con vista previa, modo clic-clic y bucle para autoconexión.
- Cardinalidades `1`, `N`, `M`, `0..1`, `1..N`, `0..N` ciclando con un clic;
  estilos de línea sólida, discontinua y doble (participación total); etiqueta de
  relación en el punto medio; área de golpeo amplia y panel de conexión.

### Historial y persistencia

- Deshacer/rehacer con hasta **100 estados** y modo transitorio: un arrastre o
  redimensionado cuenta como un solo paso.
- Atajos `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl/Cmd+Y` y `Ctrl/Cmd+S`.
- Autoguardado en `localStorage` con indicador (`Guardando…` / `Guardado`) y
  debounce; el historial no se persiste.
- Exportación del lienzo como **SVG vectorial** o **PNG (2x)** con fondo y colores
  del tema.

### Importación y exportación de esquemas

- Importa `schema.prisma` o schemas de Drizzle (`.ts`/`.js`) desde el lienzo:
  arrastrar y soltar o selector en la barra superior; el archivo se lee en el
  cliente con `File.text()`.
- Parsers propios de Prisma (`model`, `enum`, `@id`, `@unique`, `@@id`,
  `@relation`, N:M implícitas, uno a uno) y de Drizzle (`pgTable`, `pgEnum`,
  `relations()`, `.references()`, restricciones de tabla).
- **Auto-layout con `dagre`** al importar: entidades y relaciones por rangos y
  atributos apilados sobre su entidad; la importación pasa por el historial y se
  puede deshacer.
- Exportación a **Prisma** o **Drizzle** con catálogo de tipos, vista previa,
  copiar y descargar (`.prisma` / `.ts`). Genera PKs sintéticas, `@@id` /
  `primaryKey()` compuestos, unicidades, enums y relaciones 1:N, 1:1 y N:M
  (tabla de unión en Drizzle), reutilizando FKs ya existentes para round-trips
  limpios.

### Cuentas y nube

- Registro e inicio de sesión con correo y contraseña (**Better Auth**), páginas
  `/login` y `/register`.
- Protección de rutas `/dashboard` y `/diagram/[id]` mediante `src/proxy.ts`.
- **Login contextual**: al pulsar "Guardar" o "Exportar" sin sesión, se pide
  autenticación y se vuelve a la acción pendiente.
- Guardado en la nube con concurrencia optimista: conflicto `409` con diálogo para
  sobrescribir o recargar.
- Dashboard `/dashboard` con miniaturas, búsqueda, ordenación (actualización,
  nombre, creación) y operaciones crear, renombrar, duplicar y eliminar.
- Edición remota en `/diagram/[id]`; 404 si el diagrama no pertenece al usuario.

### Compartir y colaborar

- Enlaces públicos de **solo lectura** (`/share/[shareId]`) generados al activar
  `isPublic`; diálogo "Compartir" con copia del enlace.
- Colaboración en tiempo real entre pestañas del mismo navegador con **Yjs**
  (`BroadcastChannel` + `IndexedDB`); el `Y.Doc` queda preparado para un relay
  `y-websocket` si se quiere colaboración entre dispositivos.
- Plantillas listas para aplicar: **universidad**, **e-commerce** y **ERP** (pasan
  por el historial, así que se pueden deshacer).

## Stack tecnológico

| Capa | Tecnología | Versión |
| --- | --- | --- |
| Framework | Next.js (App Router + Turbopack) | 16.5.3 |
| UI | React | 19.3.1 |
| Lenguaje | TypeScript (strict) | 5.x |
| Estilos | Tailwind CSS | 4.3.3 |
| Base de datos | PostgreSQL (Neon) + driver `pg` | 8.23.1 |
| ORM | Prisma con adapter `pg` | 7.10.1 |
| Autenticación | Better Auth + adapter de Prisma | 1.7.30 |
| Estado del lienzo | Zustand (+ `persist`) | 5.1.0 |
| Lienzo | SVG propio (sin librerías de whiteboard) | — |
| Auto-layout | dagre | 0.8.5 |
| Colaboración | Yjs + y-indexeddb | 13.6.33 |
| Utilidades | nanoid, clsx, tailwind-merge, lucide-react | — |
| Tests unitarios | Vitest | 3.2.7 |
| Tests e2e | Playwright (Chromium) | 1.66.1 |
| Calidad | ESLint (eslint-config-next) | 10.x |
| CI/CD | GitHub Actions + Vercel | — |

## Decisiones técnicas y retos

### 1. Guest-first con autenticación bajo demanda

El objetivo era poder abrir la app y modelar inmediatamente. Por eso el lienzo
no depende de sesión: el documento vive en el estado global y en `localStorage`.
La cuenta se introduce solo para persistencia en la nube y exportación, y el login
se hace **contextual** (`PendingIntentHandler` + `intent.ts`), guardando la
intención y la URL de retorno para no perder el contexto de trabajo.

### 2. Lienzo SVG propio con coordenadas de mundo y cámara

En lugar de adoptar una librería de whiteboard, el lienzo es un único SVG con un
grupo transformado por la cámara `(x, y, zoom)` y utilidades `screenToWorld` /
`worldToScreen`. Retos resueltos:

- La grilla se dibuja en espacio de mundo, por lo que escala con el zoom.
- El zoom anclado al cursor requiere recalcular el desplazamiento de la cámara.
- Pan, marquee, handles y snapping trabajan en coordenadas de mundo para que las
  interacciones sean independientes del nivel de zoom.

### 3. Historial con modo transitorio

Un arrastre genera decenas de actualizaciones; si cada una entrara en el
historial, deshacer devolvería píxel a píxel. Se implementó un **modo
transitorio** (`beginTransient` / `endTransient`) con una snapshot inicial: todo
el gesto cuenta como un solo paso, con tope de 100 entradas en `past` / `future`.

### 4. Persistencia local + nube con concurrencia optimista

- El invitado persiste en `localStorage` con el middleware `persist` de Zustand,
  persistiendo solo `diagram` (la sesión y el historial se quedan fuera).
- Al guardar en la nube se envía `expectedUpdatedAt`; si difiere del `updatedAt`
  del servidor, la API responde `409 CONFLICT` y el cliente muestra un diálogo
  para sobrescribir o recargar, evitando perder trabajo silenciosamente.
- Si el diagrama remoto desapareció (`404`), se reinta la creación automáticamente.

### 5. Modelo intermedio para importación/exportación (round-trip)

Para poder importar un schema, dibujarlo y volver a exportarlo sin pérdidas, se
definió un **modelo intermedio** `SchemaModel` (entities, attributes, relations,
enums) ajeno tanto al diagrama como a Prisma/Drizzle:

- Los parsers traducen schema → `SchemaModel` → `Diagram` (con dagre).
- La exportación hace el camino inverso `Diagram` → `SchemaModel` → código.
- Las aristas entidad ↔ atributo se reconocen por los **nodos conectados**, no por
  un campo `variant`, lo que permite exportar diagramas dibujados a mano.
- Las FKs ya existentes se reutilizan (simples y compuestas) para no duplicar
  columnas al reexportar un schema importado.

### 6. Parsers sin dependencias pesadas

Los parsers de Prisma y Drizzle se implementaron con un análisis léxico propio
(`parserUtils.ts`) por expresiones regulares y tokenización ligera, evitando
incluir el compilador de Prisma ni `drizzle-kit` en el bundle del cliente. El
resultado se verificó con `prisma validate` sobre los schemas generados y con
`tsc` contra `drizzle-orm` real.

### 7. Colaboración Yjs con limitación serverless

La sincronización entre pestañas usa `BroadcastChannel` + persistencia
`IndexedDB`, con `Y.Doc` y updates binarios en base64. **Reto:** Vercel no admite
WebSockets en funciones serverless, así que la colaboración entre dispositivos
requeriría un relay externo (`y-websocket`, PartyKit o Liveblocks). La
arquitecturación actual deja el `Y.Doc` preparado para ese salto.

### 8. Exportación de imagen coherente con el tema

El SVG exportado clona el lienzo, elimina la grilla y los elementos de UI
(`[data-ui]`), resuelve las variables CSS (`var(--color-*)`) contra los valores
computados y ajusta el viewBox al contenido con padding. El PNG rasteriza ese SVG
a 2x para mantener nitidez.

### 9. Seguridad en la API

- Todas las rutas de datos pasan por `getSession()` de Better Auth; sin sesión → `401`.
- Cada operación verifica propiedad (`row.userId === session.user.id`) antes de
  actuar; recurso ajeno → `404` (no se revela existencia).
- El cuerpo se valida con **type guards** estrictos (`parseDiagramPatch`,
  `isDiagramNode`, `isDiagramEdge`): datos inválidos → `400`.
- La visibilidad pública se gestiona con `isPublic` + `shareId` (nanoid de 16);
  la ruta `/share/[shareId]` solo devuelve filas con ambas condiciones.

## Decisiones de arquitectura

### Organización por features

El código vive en `src/features/<feature>` con sus componentes, hooks, stores y
tests juntos, y `src/lib` para las piezas de servidor/transversales. Esto mantiene
el límite de dependencias claro: las features no conocen detalles de otras y la
capa de servidor está aislada en `lib/`.

### App Router y componentes de servidor

Next 16 con App Router y Turbopack. Las páginas son Components de Servidor por
defecto (metadatos, carga inicial de datos de Prisma), y el lienzo es un
componente de cliente (`"use client"`) que encapsula toda la interactividad.

### Capa de datos y modelo de documento

`Diagram` / `DiagramNode` / `DiagramEdge` es un **documento versionable**, no un
grafo normalizado. En Postgres, `nodes` y `edges` se guardan como columnas `Json`
en `Diagram`, con índices en `userId` y `shareId`:

- **Ventaja:** esquema flexible, una sola escritura por autoguardado y versión
  completa recuperable para conflictos.
- **Contrapartida:** la integridad referencial entre nodos y aristas se valida en
  la capa de aplicación (type guards), no en la base de datos.

### Estado dividido por responsabilidad

| Store | Responsabilidad |
| --- | --- |
| `canvas/store.ts` | Documento, herramienta activa, selecciones e historial |
| `canvas/saveStore.ts` | Estado del autoguardado (`Guardando…` / `Guardado` / error) |
| `cloud/cloudStore.ts` | Diagrama remoto vinculado, `lastSavedUpdatedAt`, conflicto |
| `schema/exportStore.ts` | Estado del diálogo de exportación |
| `auth/noticeStore.ts` | Avisos y notificaciones de la interfaz |

Esto evita acoplar el historial del lienzo con la lógica de red o con la
persistencia local.

### API HTTP

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/diagrams` | Sí | Lista los diagramas del usuario |
| `POST` | `/api/diagrams` | Sí | Crea un diagrama |
| `GET` | `/api/diagrams/[id]` | Sí | Devuelve un diagrama propio |
| `PATCH` | `/api/diagrams/[id]` | Sí | Actualiza nombre/contenido/visibilidad; `409` por versión |
| `DELETE` | `/api/diagrams/[id]` | Sí | Elimina un diagrama propio |
| `*` | `/api/auth/[...all]` | — | Handler de Better Auth (email/contraseña) |

### Protección de rutas

`src/proxy.ts` intercepta `/dashboard` y `/diagram/*`: sin cookie de sesión
redirige a `/login?next=<ruta>`; con sesión, desde `/login` o `/register`
redirige de vuelta al `next` original (sanitizado para evitar open redirect).

### Prisma 7

- Generador `prisma-client` con salida en `src/app/generated/prisma`.
- Datasource `postgresql` sin URL embebida; la conexión se inyecta con
  `@prisma/adapter-pg` usando `DATABASE_URL` (`src/lib/prisma.ts`).
- La configuración `prisma7.config.ts` carga `.env` con `import "dotenv/config"`.
- Migraciones versionadas en `prisma/migrations` (init, Better Auth, `Diagram`,
  visibilidad pública).

## Testing y calidad

### Pirámide implementada

- **Unitarias (Vitest):** `src/**/*.test.ts`, entorno Node.
  - `features/canvas/geometry.test.ts`: snap a grilla, rutado ortogonal (inicio/fin,
    bucle de autoconexión), snap de límites y alineación con guías.
  - `features/templates/templates.test.ts`: las plantillas universidad, e-commerce
    y ERP generan diagramas válidos y con IDs estables.
  - `lib/diagrams.test.ts`: `parseDiagramPatch` acepta cambios de visibilidad,
    rechaza booleanos inválidos, valida nodos/aristas y parches vacíos.
- **End-to-end (Playwright, Chromium):** `e2e/canvas.spec.ts` con arranque
  automático de `next dev`.
  - Carga del lienzo, barra de herramientas y enlace al panel.
  - Colocación de una entidad y aparición del minimapa.
  - Exportación del lienzo como SVG y PNG con los nombres de archivo esperados.

### Pipeline de CI (`.github/workflows/ci.yml`)

Cada `push` y `pull_request` ejecuta, en orden:

1. `npm ci`
2. `npx prisma generate`
3. `npm run lint` (ESLint)
4. `npm run typecheck` (`tsc --noEmit`)
5. `npm run test` (Vitest)
6. `npm run build` (`prisma generate && next build`)
7. `npx playwright install --with-deps chromium`
8. `npm run test:e2e` (Playwright)

### Verificación adicional realizada

- `eslint`, `tsc --noEmit` y `next build` limpios.
- `prisma validate` sobre los schemas de Prisma generados por el exportador.
- Compilación con `tsc` contra `drizzle-orm` real del código Drizzle generado.
- Pruebas de humo en Chrome headless (colocar, arrastrar, redimensionar, duplicar,
  eliminar, renombrar, conectar, cardinalidades, undo/redo, persistencia, login
  contextual, dashboard completo, guardado en la nube y diálogo de conflicto).
- Verificación de la API con dos usuarios: `401` sin sesión, `404` entre cuentas,
  `409` por versión y `400` con datos inválidos.

## Variables de entorno (`.env`)

### Pasos para configurarlo

1. **Crea el archivo `.env` en la raíz del proyecto** (junto a `package.json`).
   El archivo está ignorado por Git (`.gitignore` incluye `.env*`), así que las
   credenciales nunca se suben al repositorio.
2. **`DATABASE_URL`** — crea una base en [Neon](https://neon.tech) (o usa
   `npx create-db`) y copia la cadena de conexión del *pooler* con SSL:
   ```bash
   DATABASE_URL="postgresql://usuario:contraseña@host-pooler.region.aws.neon.tech/neondb?sslmode=require"
   ```
3. **`BETTER_AUTH_SECRET`** — genera un secreto aleatorio (cámbialo por el valor
   que aparece en tu `.env` local; si algún valor se filtró, rómpelo y genera uno
   nuevo, lo que invalida las sesiones activas):
   ```bash
   openssl rand -base64 32
   ```
4. **`BETTER_AUTH_URL`** — URL pública de la app, sin barra final. En local:
   ```bash
   BETTER_AUTH_URL="http://localhost:3000"
   ```
5. **Carga de variables** — Next.js carga `.env` automáticamente en `next dev` /
   `next build`; Prisma 7 la carga gracias a `import "dotenv/config"` en
   `prisma7.config.ts`. No hace falta configurar nada adicional.
6. **Aplica las migraciones** para crear las tablas (`user`, `session`, `account`,
   `verification`, `diagram`):
   ```bash
   npx prisma migrate deploy
   ```

### Resumen de variables

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión de Neon PostgreSQL (con `sslmode=require`). |
| `BETTER_AUTH_SECRET` | Sí | Secreto para firmar cookies/sesiones de Better Auth. Genera una con `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | Recomendada | URL base pública (`http://localhost:3000` en local; la URL de Vercel en producción). |

> **Importante:** si algún secreto llegara a publicarse, regenera `BETTER_AUTH_SECRET`
> y rota las credenciales de la base de datos de inmediato.

## Instalación y desarrollo

### Requisitos

- Node.js 20 o superior (el CI usa Node 20).
- npm.
- Una base de datos PostgreSQL (Neon o local).

### Puesta en marcha

```bash
npm install                 # instala dependencias
npx prisma generate         # genera el cliente de Prisma en src/app/generated
npx prisma migrate deploy   # aplica migraciones (requiere DATABASE_URL)
npm run dev                 # http://localhost:3000
```

> `npm run build` ya ejecuta `prisma generate` antes de compilar.

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (Turbopack). |
| `npm run build` | `prisma generate` + build de producción. |
| `npm run start` | Sirve el build de producción. |
| `npm run lint` | ESLint. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run test` | Tests unitarios (Vitest). |
| `npm run test:watch` | Tests unitarios en modo observación. |
| `npm run test:e2e` | Tests e2e (Playwright, arranca `next dev`). |

## Estructura del proyecto

```
src/
  proxy.ts                    # protección de rutas con cuenta (Next 16)
  app/
    layout.tsx                # layout raíz, fuentes y metadatos
    page.tsx                  # lienzo principal
    globals.css               # tokens del tema oscuro
    login/page.tsx            # acceso
    register/page.tsx         # registro
    dashboard/page.tsx        # panel de diagramas
    diagram/[id]/page.tsx     # editor de un diagrama remoto
    share/[shareId]/page.tsx  # vista pública de solo lectura
    api/
      auth/[...all]/route.ts  # handler de Better Auth
      diagrams/route.ts       # GET lista, POST crear
      diagrams/[id]/route.ts  # GET, PATCH (conflicto), DELETE
  components/                 # Logo, Modal
  features/
    auth/                     # formulario, menú de cuenta, intenciones, avisos
    canvas/                   # lienzo SVG, cámara, geometría, stores, exportación
      nodes/                  # formas de los símbolos y capa de aristas
      components/             # Toolbar, TopBar, PropertiesPanel, Minimap…
      hooks/                  # teclado, medición de contenedor
    cloud/                    # guardado, recarga y ConflictDialog
    dashboard/                # tarjetas y miniaturas
    diagrams/model.ts         # Diagram, DiagramNode, DiagramEdge
    schema/                   # modelo intermedio, parsers, layout y generadores
    templates/                # universidad, e-commerce y ERP
    collab/collab.ts          # Yjs + BroadcastChannel + IndexedDB
  lib/
    auth.ts                   # betterAuth + adapter de Prisma
    auth-client.ts            # cliente React de autenticación
    session.ts                # getSession en servidor
    prisma.ts                 # PrismaClient con adapter pg
    diagrams.ts               # DTO y validación de nodos/aristas
    diagrams-api.ts           # cliente fetch de /api/diagrams
prisma/
  schema.prisma               # User, Session, Account, Verification, Diagram
  migrations/                 # migraciones versionadas
e2e/                          # pruebas de extremo a extremo (Playwright)
```

## Hoja de ruta

- **Colaboración entre dispositivos:** montar un relay `y-websocket` (servidor
  propio o servicios como PartyKit/Liveblocks); el `Y.Doc` ya está preparado.
- Ampliar la cobertura e2e (autenticación, dashboard, importación/exportación).
- Atajos y preferencias de accesibilidad sobre el lienzo.

## Licencia

Proyecto privado sin archivo `LICENSE`; todos los derechos permanecen con el
autor. Consulta con el propietario antes de reutilizar el código.
