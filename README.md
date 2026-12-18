# Diagro DB

Aplicación web para diseñar diagramas entidad-relación en un lienzo tipo
whiteboard (tema oscuro, grilla de puntos, barra flotante de herramientas) y
exportarlos a esquemas de **Prisma** o **Drizzle**.

## Stack

- **Next.js 16** (App Router + Turbopack) y **React 19**.
- **Tailwind CSS v4** para el tema oscuro.
- **Prisma 7** con adapter `pg` y **Neon PostgreSQL**.
- **Better Auth** (correo/contraseña) con adapter de Prisma.
- **SVG propio** para el lienzo, **Zustand** para el estado y **dagre** para el
  auto-layout de importaciones.
- **Yjs** para la colaboración en tiempo real entre pestañas.

## Desarrollo

```bash
npm install
npx prisma generate
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Variables de entorno (`.env`):

| Variable           | Descripción                              |
| ------------------ | ---------------------------------------- |
| `DATABASE_URL`     | Cadena de conexión de Neon PostgreSQL.   |
| `BETTER_AUTH_SECRET` | Secreto de Better Auth.                |
| `BETTER_AUTH_URL`  | URL pública de la app (opcional en local). |

## Scripts

| Comando            | Descripción                                  |
| ------------------ | -------------------------------------------- |
| `npm run dev`      | Servidor de desarrollo.                      |
| `npm run build`    | Build de producción.                         |
| `npm run start`    | Sirve el build de producción.                |
| `npm run lint`     | ESLint.                                      |
| `npm run typecheck`| `tsc --noEmit`.                              |
| `npm run test`     | Tests unitarios con Vitest.                  |
| `npm run test:e2e` | Tests e2e con Playwright (inicia `next dev`).|

## Funciones

- Canvas con pan/zoom, grilla, minimapa, guías de alineación y snap a grilla.
- Entidades, entidades débiles, atributos, relaciones, texto y conectores con
  cardinalidades y estilos de línea.
- Undo/redo, autoguardado en `localStorage` e importación de schemas de Prisma
  y Drizzle con auto-layout.
- Guardado en la nube, dashboard con búsqueda/orden/CRUD y enlaces públicos de
  solo lectura (`/share/[shareId]`).
- Exportación a Prisma/Drizzle y del lienzo como SVG o PNG.
- Plantillas de universidad, e-commerce y ERP.
- Colaboración en tiempo real entre pestañas con Yjs.

## Despliegue en Vercel + Neon

1. Crea una base en [Neon](https://neon.tech) y copia su `DATABASE_URL`.
2. Importa este repositorio en [Vercel](https://vercel.com/new).
3. Define en **Settings → Environment Variables**:
   - `DATABASE_URL` (Neon).
   - `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).
   - `BETTER_AUTH_URL` (la URL de producción, sin `/` final).
4. `npx prisma migrate deploy` aplica las migraciones; Vercel las ejecuta si
   configuras el build con `prisma generate && next build` (las migraciones se
   aplican manualmente o desde tu máquina/CI).
5. `npx playwright install --with-deps chromium` es suficiente para CI; el
   workflow de `.github/workflows/ci.yml` ya corre lint, tipos, tests y e2e.

> La colaboración Yjs incluida sincroniza entre pestañas del mismo navegador.
> Para colaboración entre dispositivos monta un relay `y-websocket` (Vercel no
> admite WebSockets en funciones serverless).
