/**
 * Catálogo de tipos común del diagrama y mapeos por ORM.
 *
 * Los atributos del diagrama guardan el tipo tal como lo escribió el usuario
 * o como lo encontró el importador. Aquí se normalizan y se traducen a los
 * scalars de Prisma y a las funciones de columna de Drizzle (PostgreSQL).
 */

import type { SchemaEnum } from "./model";

export interface DrizzleColumnSpec {
  /** Función de columna o variable de enum (`text`, `integer`, `roleEnum`…). */
  fn: string;
  /** Opciones extra: `{ length: 255 }`, `{ precision: 10, scale: 2 }`… */
  args?: string;
  /** Tipo de lista (`.array()` en Drizzle). */
  array: boolean;
  /** Nombre del enum definido en el modelo, si el tipo lo referencia. */
  enum?: string;
  /** Tipo no reconocido: se degrada a `text` en Drizzle. */
  unsupported?: string;
}

interface RawType {
  base: string;
  /** Nombre original sin parámetros, conservando mayúsculas. */
  original: string;
  params: string[];
  array: boolean;
}

function parseRawType(raw: string): RawType {
  const trimmed = raw.trim();
  const array = /\[\]\s*$/.test(trimmed);
  const withoutArray = trimmed.replace(/\[\]\s*$/, "").trim();
  const match = withoutArray.match(/^([A-Za-z_][\w.]*)\s*(?:\(([^)]*)\))?$/);
  const original = match?.[1] ?? withoutArray;

  return {
    base: original.toLowerCase(),
    original,
    params:
      match?.[2] != null
        ? match[2]
            .split(",")
            .map((param) => param.trim())
            .filter(Boolean)
        : [],
    array,
  };
}

function findEnum(raw: string, enums: SchemaEnum[]): SchemaEnum | undefined {
  const normalized = raw.trim().replace(/\[\]\s*$/, "");
  return enums.find((item) => item.name.toLowerCase() === normalized.toLowerCase());
}

const PRISMA_TYPES: Record<string, string> = {
  string: "String",
  text: "String",
  varchar: "String",
  char: "String",
  citext: "String",
  uuid: "String",
  int: "Int",
  integer: "Int",
  serial: "Int",
  smallint: "Int",
  smallserial: "Int",
  tinyint: "Int",
  bigint: "BigInt",
  bigserial: "BigInt",
  long: "BigInt",
  float: "Float",
  real: "Float",
  double: "Float",
  doubleprecision: "Float",
  decimal: "Decimal",
  numeric: "Decimal",
  boolean: "Boolean",
  bool: "Boolean",
  datetime: "DateTime",
  timestamp: "DateTime",
  timestamptz: "DateTime",
  date: "DateTime",
  time: "DateTime",
  timetz: "DateTime",
  json: "Json",
  jsonb: "Json",
  bytes: "Bytes",
  bytea: "Bytes",
  blob: "Bytes",
};

/** Traduce un tipo del diagrama a un scalar de Prisma. */
export function prismaType(raw: string, enums: SchemaEnum[]): string {
  const enumMatch = findEnum(raw, enums);
  const { array } = parseRawType(raw);

  if (enumMatch) return array ? `${enumMatch.name}[]` : enumMatch.name;

  const { base, original } = parseRawType(raw);
  const scalar = PRISMA_TYPES[base] ?? original;
  return array ? `${scalar}[]` : scalar;
}

function optionsObject(entries: [string, string | undefined][]): string | undefined {
  const parts = entries.filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (parts.length === 0) return undefined;
  return `{ ${parts.map(([key, value]) => `${key}: ${value}`).join(", ")} }`;
}

function numericOptions(params: string[]): string | undefined {
  if (params.length >= 2) {
    return optionsObject([
      ["precision", params[0]],
      ["scale", params[1]],
    ]);
  }
  if (params.length === 1) return optionsObject([["precision", params[0]]]);
  return undefined;
}

function timestampOptions(params: string[]): string | undefined {
  return optionsObject([["precision", params[0]]]);
}

function timeOptions(params: string[]): string | undefined {
  return optionsObject([["precision", params[0]]]);
}

interface DrizzleMapping {
  fn: string;
  options?: (params: string[]) => string | undefined;
}

const DRIZZLE_TYPES: Record<string, DrizzleMapping> = {
  string: { fn: "text" },
  text: { fn: "text" },
  citext: { fn: "text" },
  varchar: { fn: "varchar", options: (p) => optionsObject([["length", p[0] ?? "255"]]) },
  char: { fn: "char", options: (p) => optionsObject([["length", p[0] ?? "1"]]) },
  int: { fn: "integer" },
  integer: { fn: "integer" },
  smallint: { fn: "smallint" },
  tinyint: { fn: "smallint" },
  serial: { fn: "serial" },
  smallserial: { fn: "smallserial" },
  bigint: { fn: "bigint", options: () => optionsObject([["mode", "number"]]) },
  bigserial: { fn: "bigserial", options: () => optionsObject([["mode", "number"]]) },
  float: { fn: "real" },
  real: { fn: "real" },
  double: { fn: "doublePrecision" },
  doubleprecision: { fn: "doublePrecision" },
  decimal: { fn: "numeric", options: numericOptions },
  numeric: { fn: "numeric", options: numericOptions },
  boolean: { fn: "boolean" },
  bool: { fn: "boolean" },
  datetime: { fn: "timestamp", options: timestampOptions },
  timestamp: { fn: "timestamp", options: timestampOptions },
  timestamptz: {
    fn: "timestamp",
    options: (p) =>
      optionsObject([
        ["precision", p[0]],
        ["withTimezone", "true"],
      ]),
  },
  date: { fn: "date" },
  time: { fn: "time", options: timeOptions },
  timetz: {
    fn: "time",
    options: (p) =>
      optionsObject([
        ["precision", p[0]],
        ["withTimezone", "true"],
      ]),
  },
  json: { fn: "json" },
  jsonb: { fn: "jsonb" },
  uuid: { fn: "uuid" },
  bytes: { fn: "bytea" },
  bytea: { fn: "bytea" },
  blob: { fn: "bytea" },
};

/** Traduce un tipo del diagrama a una función de columna de Drizzle. */
export function drizzleColumnType(raw: string, enums: SchemaEnum[]): DrizzleColumnSpec {
  const { base, params, array } = parseRawType(raw);

  const enumMatch = findEnum(raw, enums);
  if (enumMatch) {
    return { fn: "text", array, enum: enumMatch.name };
  }

  const mapping = DRIZZLE_TYPES[base];
  if (!mapping) {
    return { fn: "text", array, unsupported: raw.trim() };
  }

  return {
    fn: mapping.fn,
    args: mapping.options?.(params),
    array,
  };
}
