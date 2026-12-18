/**
 * Utilidades de nombres para generar identificadores válidos en Prisma y
 * Drizzle a partir de las etiquetas libres del diagrama.
 */

/** Divide una etiqueta en palabras (camelCase, PascalCase, snake_case…). */
export function words(value: string): string[] {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

export function camelCase(value: string, fallback = "campo"): string {
  const parts = words(value);
  if (parts.length === 0) return fallback;

  const [first, ...rest] = parts;
  return (
    first.toLowerCase() +
    rest
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join("")
  );
}

export function pascalCase(value: string, fallback = "Modelo"): string {
  const parts = words(value);
  if (parts.length === 0) return fallback;

  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join("");
}

export function snakeCase(value: string, fallback = "campo"): string {
  const joined = words(value).join("_").toLowerCase();
  return joined || fallback;
}

/** Identificador conservando mayúsculas (valores de enum, nombres de modelo). */
export function sanitizeIdentifier(value: string, fallback: string): string {
  const cleaned = value.replace(/[^A-Za-z0-9_]/g, "_");
  const trimmed = cleaned.replace(/^_+/, "");
  if (!trimmed) return fallback;
  return /^[0-9]/.test(trimmed) ? `_${trimmed}` : trimmed;
}

export function singularize(word: string): string {
  const value = word.trim();
  if (!value) return value;

  if (/ies$/i.test(value)) return value.slice(0, -3) + "y";
  if (/(ches|shes|xes|zes|sses)$/i.test(value)) return value.slice(0, -2);
  if (/ss$/i.test(value)) return value;
  if (/s$/i.test(value)) return value.slice(0, -1);
  return value;
}

export function pluralize(word: string): string {
  const value = word.trim();
  if (!value) return value;

  if (/(ches|sh|x|z|s)$/i.test(value)) return `${value}es`;
  if (/[^aeiou]y$/i.test(value)) return value.slice(0, -1) + "ies";
  return `${value}s`;
}

/** Devuelve un nombre único dentro de `used` (añade 2, 3, … si hace falta). */
export function uniqueName(base: string, used: Set<string>): string {
  let name = base;
  let suffix = 2;
  while (used.has(name)) {
    name = `${base}${suffix}`;
    suffix += 1;
  }
  used.add(name);
  return name;
}
