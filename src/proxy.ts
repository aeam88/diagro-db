import { NextResponse, type NextRequest } from "next/server";

import { isAuthIntent } from "@/features/auth/intent";

/**
 * Rutas que solo son útiles con cuenta (Fase 6 en adelante). El proxy hace
 * una comprobación optimista con la cookie de sesión; la autorización real
 * se verifica en cada ruta/controlador con la base de datos.
 */
const PROTECTED_PREFIXES = ["/dashboard", "/diagram"];
const AUTH_ROUTES = ["/login", "/register"];

const SESSION_COOKIE = "better-auth.session_token";

function hasSession(request: NextRequest): boolean {
  return Boolean(request.cookies.get(SESSION_COOKIE)?.value);
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Solo permite rutas relativas propias (evita redirects abiertos). */
function sanitizeNext(value: string | null): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value.split("\r")[0].split("\n")[0];
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    if (!hasSession(request)) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  }

  if (AUTH_ROUTES.includes(pathname) && hasSession(request)) {
    const next = sanitizeNext(request.nextUrl.searchParams.get("next"));
    const intentParam = request.nextUrl.searchParams.get("intent");
    const url = new URL(next, request.url);

    if (intentParam && isAuthIntent(intentParam)) {
      url.searchParams.set("intent", intentParam);
    }

    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
