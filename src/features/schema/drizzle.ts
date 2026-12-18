import { nanoid } from "nanoid";

import type {
  RelationCardinality,
  SchemaAttribute,
  SchemaEntity,
  SchemaEnum,
  SchemaModel,
  SchemaRelation,
} from "./model";
import {
  extractStringLiterals,
  findAssignedName,
  findCalls,
  findMatching,
  indexOfOutsideStrings,
  parseOptionsObject,
  splitTopLevel,
  stripComments,
  unquoteOption,
} from "./parserUtils";

const TABLE_CALLEES = ["pgTable", "mysqlTable", "sqliteTable"];
const ENUM_CALLEES = ["pgEnum", "mysqlEnum", "sqliteEnum"];

interface ColumnReference {
  targetTable: string;
  targetColumn: string;
}

interface ColumnInfo {
  key: string;
  sqlName?: string;
  dataType: string;
  primaryKey: boolean;
  unique: boolean;
  nullable: boolean;
  reference?: ColumnReference;
}

interface TableInfo {
  variable: string;
  name: string;
  columns: ColumnInfo[];
}

interface RelationCandidate {
  id: string;
  from: string;
  to: string;
  fromCardinality: RelationCardinality;
  toCardinality: RelationCardinality;
  name?: string;
  fromAttribute?: string;
  toAttribute?: string;
  fromAttributes?: string[];
  toAttributes?: string[];
  fromOptional?: boolean;
  toOptional?: boolean;
}

function findTopLevelColon(text: string): number {
  let depth = 0;
  let quote: string | null = null;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      continue;
    }

    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }

    if (char === "(" || char === "[" || char === "{") depth += 1;
    else if (char === ")" || char === "]" || char === "}") depth -= 1;
    else if (char === ":" && depth === 0) return i;
  }

  return -1;
}

/** Methods encadenados de una columna: `.notNull()`, `.references(() => ...)`… */
function parseChain(remainder: string): { name: string; args: string }[] {
  const methods: { name: string; args: string }[] = [];
  let depth = 0;
  let quote: string | null = null;
  let i = 0;

  while (i < remainder.length) {
    const char = remainder[i];

    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      i += 1;
      continue;
    }

    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      i += 1;
      continue;
    }

    if (char === "(" || char === "[" || char === "{") {
      depth += 1;
      i += 1;
      continue;
    }
    if (char === ")" || char === "]" || char === "}") {
      depth = Math.max(0, depth - 1);
      i += 1;
      continue;
    }

    if (char === "." && depth === 0) {
      let cursor = i + 1;
      while (cursor < remainder.length && /[\w$]/.test(remainder[cursor])) {
        cursor += 1;
      }
      const name = remainder.slice(i + 1, cursor);

      let look = cursor;
      while (look < remainder.length && /\s/.test(remainder[look])) look += 1;

      if (name && remainder[look] === "(") {
        const close = findMatching(remainder, look, "(", ")");
        if (close !== -1) {
          methods.push({
            name,
            args: remainder.slice(look + 1, close),
          });
          i = close + 1;
          continue;
        }
      }

      i = cursor;
      continue;
    }

    i += 1;
  }

  return methods;
}

function parseReferenceTarget(args: string): ColumnReference | undefined {
  const match = args.match(
    /=>\s*([A-Za-z_$][\w$]*)\s*\.\s*([A-Za-z_$][\w$]*)/,
  );
  if (!match) return undefined;
  return { targetTable: match[1], targetColumn: match[2] };
}

function formatColumnType(
  typeFn: string,
  options: Record<string, string>,
  enumVarToName: Map<string, string>,
): string {
  const enumName = enumVarToName.get(typeFn);
  if (enumName) return enumName;

  if (
    (typeFn === "timestamp" || typeFn === "time") &&
    unquoteOption(options.withTimezone) === "true"
  ) {
    return typeFn === "timestamp" ? "timestamptz" : "timetz";
  }

  const params: string[] = [];
  const length = unquoteOption(options.length);
  const precision = unquoteOption(options.precision);
  const scale = unquoteOption(options.scale);

  if (length !== undefined) params.push(length);
  if (precision !== undefined) params.push(precision);
  if (scale !== undefined) params.push(scale);

  return params.length > 0 ? `${typeFn}(${params.join(",")})` : typeFn;
}

function parseColumn(
  key: string,
  expression: string,
  enumVarToName: Map<string, string>,
): ColumnInfo {
  const typeMatch = expression.match(/^\s*([A-Za-z_$][\w$]*)\s*\(/);
  const typeFn = typeMatch?.[1] ?? "unknown";

  let args = "";
  let remainder = "";
  const openParen = indexOfOutsideStrings(expression, "(");
  if (openParen !== -1) {
    const close = findMatching(expression, openParen, "(", ")");
    if (close !== -1) {
      args = expression.slice(openParen + 1, close);
      remainder = expression.slice(close + 1);
    }
  }

  const sqlName = extractStringLiterals(args)[0];
  const options = parseOptionsObject(args);
  const methods = parseChain(remainder);

  let primaryKey = false;
  let unique = false;
  let notNull = false;
  let reference: ColumnReference | undefined;

  for (const method of methods) {
    if (method.name === "primaryKey") primaryKey = true;
    else if (method.name === "unique") unique = true;
    else if (method.name === "notNull") notNull = true;
    else if (method.name === "references") {
      reference = parseReferenceTarget(method.args);
    }
  }

  return {
    key,
    sqlName,
    dataType: formatColumnType(typeFn, options, enumVarToName),
    primaryKey,
    unique,
    nullable: !notNull && !primaryKey,
    reference,
  };
}

function parseColumns(
  arg: string,
  enumVarToName: Map<string, string>,
): ColumnInfo[] {
  const open = indexOfOutsideStrings(arg, "{");
  if (open === -1) return [];
  const close = findMatching(arg, open, "{", "}");
  if (close === -1) return [];

  const columns: ColumnInfo[] = [];
  for (const entry of splitTopLevel(arg.slice(open + 1, close))) {
    const colon = findTopLevelColon(entry);
    if (colon === -1) continue;

    const key = entry
      .slice(0, colon)
      .trim()
      .replace(/^["'`]|["'`]$/g, "");
    if (!key) continue;

    columns.push(
      parseColumn(key, entry.slice(colon + 1).trim(), enumVarToName),
    );
  }

  return columns;
}

function extractDrizzleColumns(
  args: string,
): { table?: string; column: string }[] {
  const match = args.match(/columns\s*:\s*\[([^\]]*)\]/);
  if (!match) return [];

  return splitTopLevel(match[1])
    .map((item) => {
      const parts = item.trim().split(".");
      if (parts.length >= 2) {
        return { table: parts[0], column: parts.slice(1).join(".") };
      }
      return { column: parts[0] };
    })
    .filter((item) => Boolean(item.column));
}

/** Restricciones de tabla de Drizzle (`(t) => [primaryKey(...)]`). */
function applyTableConstraints(table: TableInfo, thirdArg: string): void {
  for (const call of findCalls(thirdArg, "primaryKey", { depthZeroOnly: false })) {
    for (const column of extractDrizzleColumns(call.args)) {
      const found = table.columns.find(
        (item) => item.key === column.column || item.sqlName === column.column,
      );
      if (found) {
        found.primaryKey = true;
        found.nullable = false;
      }
    }
  }

  for (const call of findCalls(thirdArg, "unique", { depthZeroOnly: false })) {
    for (const column of extractDrizzleColumns(call.args)) {
      const found = table.columns.find(
        (item) => item.key === column.column || item.sqlName === column.column,
      );
      if (found) found.unique = true;
    }
  }
}

function extractFieldArray(
  text: string,
  key: string,
): { table?: string; column: string }[] {
  const match = text.match(new RegExp(`${key}\\s*:\\s*\\[([^\\]]*)\\]`));
  if (!match) return [];

  return splitTopLevel(match[1])
    .map((item) => {
      const parts = item.trim().split(".");
      if (parts.length >= 2) {
        return { table: parts[0], column: parts.slice(1).join(".") };
      }
      return { column: parts[0] };
    })
    .filter((item) => Boolean(item.column));
}

function extractReturnedObject(callback: string): string | null {
  const arrow = callback.indexOf("=>");
  if (arrow === -1) return null;

  // Admite tanto la expresión directa `=> ({...})` como el bloque
  // `=> { return {...}; }`.
  const returned = callback.slice(arrow).match(/return\s*\{/);
  const open = returned
    ? arrow + (returned.index ?? 0) + returned[0].length - 1
    : indexOfOutsideStrings(callback, "{", arrow);
  if (open === -1) return null;

  const close = findMatching(callback, open, "{", "}");
  if (close === -1) return null;
  return callback.slice(open + 1, close);
}

export function parseDrizzleSchema(source: string): SchemaModel {
  const code = stripComments(source);

  const enumVarToName = new Map<string, string>();
  const enums: SchemaEnum[] = [];

  for (const callee of ENUM_CALLEES) {
    for (const call of findCalls(code, callee)) {
      const args = splitTopLevel(call.args);
      const name =
        extractStringLiterals(args[0] ?? "")[0] ??
        findAssignedName(code, call.start) ??
        "";
      if (!name) continue;

      const variable = findAssignedName(code, call.start);
      if (variable) enumVarToName.set(variable, name);

      enums.push({
        id: name,
        name,
        values: args[1] ? extractStringLiterals(args[1]) : [],
      });
    }
  }

  const tables: TableInfo[] = [];
  const varToTable = new Map<string, TableInfo>();

  for (const callee of TABLE_CALLEES) {
    for (const call of findCalls(code, callee)) {
      const args = splitTopLevel(call.args);
      const variable = findAssignedName(code, call.start) ?? "";
      const name =
        extractStringLiterals(args[0] ?? "")[0] || variable || "tabla";
      const columns = parseColumns(args[1] ?? "", enumVarToName);

      const table: TableInfo = { variable, name, columns };
      tables.push(table);
      if (variable) varToTable.set(variable, table);

      if (args[2]) applyTableConstraints(table, args[2]);
    }
  }

  const entities: SchemaEntity[] = tables.map((table) => ({
    id: table.variable || table.name,
    name: table.name,
    weak: false,
    attributes: table.columns.map<SchemaAttribute>((column) => ({
      id: nanoid(10),
      name: column.key,
      type: column.dataType,
      primaryKey: column.primaryKey,
      unique: column.unique,
      nullable: column.nullable,
    })),
  }));

  const entityIds = new Set(entities.map((entity) => entity.id));
  const candidates: RelationCandidate[] = [];

  // Claves foráneas declaradas en la propia columna.
  for (const table of tables) {
    const from = table.variable || table.name;
    for (const column of table.columns) {
      if (!column.reference) continue;
      const targetTable = varToTable.get(column.reference.targetTable);
      const to = targetTable?.variable || column.reference.targetTable;
      candidates.push({
        id: `rel_${nanoid(8)}`,
        from,
        to,
        fromCardinality: "N",
        toCardinality: "1",
        fromAttribute: column.key,
        toAttribute: column.reference.targetColumn,
        fromAttributes: [column.key],
        toAttributes: [column.reference.targetColumn],
        toOptional: column.nullable,
      });
    }
  }

  // Declaraciones `relations()`: completan etiquetas y relaciones sin FK.
  for (const call of findCalls(code, "relations")) {
    const args = splitTopLevel(call.args);
    const ownerVariable = args[0]?.trim() ?? "";
    const ownerTable = varToTable.get(ownerVariable);
    const owner = ownerTable?.variable || ownerVariable;
    const body = extractReturnedObject(args[1] ?? "");
    if (!owner || !body) continue;

    for (const entry of splitTopLevel(body)) {
      const colon = findTopLevelColon(entry);
      if (colon === -1) continue;

      const key = entry
        .slice(0, colon)
        .trim()
        .replace(/^["'`]|["'`]$/g, "");
      const value = entry.slice(colon + 1).trim();
      if (!key) continue;

      const many = value.match(/^many\s*\(\s*([A-Za-z_$][\w$]*)/);
      const one = value.match(/^one\s*\(\s*([A-Za-z_$][\w$]*)/);

      if (many) {
        const targetTable = varToTable.get(many[1]);
        const target = targetTable?.variable || many[1];
        const existing = candidates.find(
          (candidate) => candidate.from === target && candidate.to === owner,
        );
        if (existing) {
          if (!existing.name) existing.name = key;
        } else {
          candidates.push({
            id: `rel_${nanoid(8)}`,
            from: owner,
            to: target,
            fromCardinality: "1",
            toCardinality: "N",
            name: key,
          });
        }
        continue;
      }

      if (one) {
        const targetTable = varToTable.get(one[1]);
        const target = targetTable?.variable || one[1];
        const fields = extractFieldArray(value, "fields");
        const references = extractFieldArray(value, "references");
        const fk = fields[0];
        const ref = references[0];

        const existing = candidates.find(
          (candidate) =>
            candidate.from === owner &&
            candidate.to === target &&
            (!fk ||
              candidate.fromAttribute === fk.column ||
              (fk.table != null &&
                candidate.fromAttribute === `${fk.table}.${fk.column}`)),
        );

        if (existing) {
          // La declaración `one` es la más descriptiva: prevalece sobre `many`.
          existing.name = key;
          if (fk && !existing.fromAttribute) existing.fromAttribute = fk.column;
          if (ref && !existing.toAttribute) existing.toAttribute = ref.column;
          if (!existing.fromAttributes) {
            existing.fromAttributes = fields.map((field) => field.column);
          }
          if (!existing.toAttributes) {
            existing.toAttributes = references.map((field) => field.column);
          }
        } else {
          candidates.push({
            id: `rel_${nanoid(8)}`,
            from: owner,
            to: target,
            fromCardinality: "N",
            toCardinality: "1",
            name: key,
            fromAttribute: fk?.column,
            toAttribute: ref?.column,
            fromAttributes: fields.map((field) => field.column),
            toAttributes: references.map((field) => field.column),
          });
        }
      }
    }
  }

  // Tablas referenciadas definidas en otro archivo: se crean entidades vacías
  // para no perder la relación.
  for (const candidate of candidates) {
    for (const id of [candidate.from, candidate.to]) {
      if (!entityIds.has(id)) {
        entities.push({ id, name: id, weak: false, attributes: [] });
        entityIds.add(id);
      }
    }
  }

  const relations: SchemaRelation[] = candidates
    .filter((candidate) => entityIds.has(candidate.from) && entityIds.has(candidate.to))
    .map((candidate) => ({
      id: candidate.id,
      name: candidate.name,
      from: candidate.from,
      to: candidate.to,
      fromCardinality: candidate.fromCardinality,
      toCardinality: candidate.toCardinality,
      fromOptional: candidate.fromOptional,
      toOptional: candidate.toOptional,
      fromAttribute: candidate.fromAttribute,
      toAttribute: candidate.toAttribute,
      fromAttributes: candidate.fromAttributes,
      toAttributes: candidate.toAttributes,
    }));

  return { entities, relations, enums };
}
