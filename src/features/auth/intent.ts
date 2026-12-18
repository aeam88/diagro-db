/**
 * Acciones que requieren cuenta. Se guardan en la URL para poder pedir
 * autenticación y volver a ellas después del login/registro.
 */
export const AUTH_INTENTS = ["save", "export"] as const;

export type AuthIntent = (typeof AUTH_INTENTS)[number];

export const INTENT_MESSAGES: Record<AuthIntent, string> = {
  save: "El guardado en la nube llegará en la Fase 6.",
  export: "La exportación a Prisma o Drizzle llegará en la Fase 8.",
};

export function isAuthIntent(value: unknown): value is AuthIntent {
  return (
    typeof value === "string" &&
    (AUTH_INTENTS as readonly string[]).includes(value)
  );
}

export function parseIntent(
  value: string | string[] | undefined,
): AuthIntent | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first && isAuthIntent(first) ? first : null;
}

/** Solo permite rutas relativas propias (evita redirects abiertos). */
export function sanitizeNext(next: string | string[] | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value.split("\r")[0].split("\n")[0];
}

function withIntent(path: string, intent: AuthIntent | null): string {
  if (!intent) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}intent=${encodeURIComponent(intent)}`;
}

export function buildCallbackUrl(
  next: string | string[] | undefined,
  intent: AuthIntent | null,
): string {
  return withIntent(sanitizeNext(next), intent);
}

export function buildLoginHref(
  next: string | string[] | undefined,
  intent: AuthIntent | null,
): string {
  return buildAuthHref("/login", next, intent);
}

export function buildRegisterHref(
  next: string | string[] | undefined,
  intent: AuthIntent | null,
): string {
  return buildAuthHref("/register", next, intent);
}

function buildAuthHref(
  route: "/login" | "/register",
  next: string | string[] | undefined,
  intent: AuthIntent | null,
): string {
  const path = sanitizeNext(next);
  const params = new URLSearchParams();
  if (path !== "/") params.set("next", path);
  if (intent) params.set("intent", intent);
  const query = params.toString();
  return query ? `${route}?${query}` : route;
}
