/**
 * Generadores de código del modelo intermedio a Prisma y Drizzle.
 *
 * Los nombres se derivan de las etiquetas del diagrama respetando las
 * convenciones de cada ORM: modelos PascalCase en Prisma y variables
 * camelCase con columnas snake_case en Drizzle.
 */

import {
  camelCase,
  pascalCase,
  pluralize,
  sanitizeIdentifier,
  singularize,
  snakeCase,
  uniqueName,
} from "./names";
import type { Orm } from "./orm";
import type {
  SchemaAttribute,
  SchemaEntity,
  SchemaModel,
  SchemaRelation,
} from "./model";
import {
  drizzleColumnType,
  prismaType,
  type DrizzleColumnSpec,
} from "./types";

export function generateSchema(model: SchemaModel, orm: Orm): string {
  return orm === "prisma" ? generatePrisma(model) : generateDrizzle(model);
}

interface AttrField {
  attr: SchemaAttribute;
  /** Nombre de campo en Prisma y de clave en Drizzle (camelCase). */
  name: string;
  /** Nombre de columna SQL (snake_case). */
  sqlName: string;
  prismaType: string;
  drizzle: DrizzleColumnSpec;
}

interface EntityPlan {
  entity: SchemaEntity;
  prismaModel: string;
  drizzleTable: string;
  drizzleVariable: string;
  fields: AttrField[];
  pk: AttrField[];
  allocate: (desired: string) => string;
  allocateSql: (desired: string) => string;
}

interface FkField {
  name: string;
  sqlName: string;
  prismaType: string;
  drizzle: DrizzleColumnSpec;
  refName: string;
  /** Atributo ya presente en la entidad que actúa como FK. */
  existing?: AttrField;
}

type RelationKind = "one-to-many" | "one-to-one" | "many-to-many";

interface RelationPlan {
  relation: SchemaRelation;
  kind: RelationKind;
  name: string;
  from: EntityPlan;
  to: EntityPlan;
  fromMany: boolean;
  toMany: boolean;
  fromOptional: boolean;
  toOptional: boolean;
  owner?: EntityPlan;
  other?: EntityPlan;
  ownerOptional?: boolean;
  otherOptional?: boolean;
  fk?: FkField[];
  ownerField?: string;
  otherField?: string;
  fromField?: string;
  toField?: string;
}

function push(list: string[] | undefined, line: string): string[] {
  const next = list ?? [];
  next.push(line);
  return next;
}

function pushMap(map: Map<string, string[]>, key: string, line: string): void {
  map.set(key, push(map.get(key), line));
}

function isMany(cardinality: string): boolean {
  return cardinality === "N" || cardinality === "M";
}

function buildEnumVars(model: SchemaModel): Map<string, string> {
  const used = new Set<string>();
  const vars = new Map<string, string>();

  for (const item of model.enums) {
    const variable = uniqueName(`${camelCase(item.name, "enum")}Enum`, used);
    vars.set(item.name.toLowerCase(), variable);
  }

  return vars;
}

/** La FK nunca debe ser `serial`: se referencia la PK con un tipo plano. */
function fkDrizzleSpec(target: AttrField): DrizzleColumnSpec {
  if (target.drizzle.enum) return { ...target.drizzle, array: false };

  switch (target.drizzle.fn) {
    case "serial":
      return { fn: "integer", array: false };
    case "bigserial":
      return { fn: "bigint", args: '{ mode: "number" }', array: false };
    case "smallserial":
      return { fn: "smallint", array: false };
    default:
      return { ...target.drizzle, array: false };
  }
}

function buildEntityPlans(
  model: SchemaModel,
  enumVars: Map<string, string>,
): EntityPlan[] {
  const usedModels = new Set<string>();
  const usedTables = new Set<string>();
  const usedVariables = new Set<string>();

  return model.entities.map((entity) => {
    const prismaModel = uniqueName(pascalCase(entity.name, "Modelo"), usedModels);
    const drizzleTable = uniqueName(snakeCase(entity.name, "tabla"), usedTables);
    const drizzleVariable = uniqueName(
      camelCase(entity.name, "tabla"),
      usedVariables,
    );

    const usedNames = new Set<string>();
    const usedSql = new Set<string>();

    const fields: AttrField[] = entity.attributes.map((attr) => {
      const name = uniqueName(camelCase(attr.name, "campo"), usedNames);
      const sqlName = uniqueName(snakeCase(attr.name, "campo"), usedSql);
      const drizzle = drizzleColumnType(attr.type, model.enums);

      return {
        attr,
        name,
        sqlName,
        prismaType: prismaType(attr.type, model.enums),
        drizzle: drizzle.enum
          ? { ...drizzle, fn: enumVars.get(drizzle.enum.toLowerCase()) ?? "text" }
          : drizzle,
      };
    });

    let pk = fields.filter((field) => field.attr.primaryKey);
    if (pk.length === 0) {
      const synthetic: AttrField = {
        attr: {
          id: "__synthetic_id",
          name: "id",
          type: "Int",
          primaryKey: true,
          unique: false,
          nullable: false,
        },
        name: uniqueName("id", usedNames),
        sqlName: uniqueName("id", usedSql),
        prismaType: "Int",
        drizzle: { fn: "serial", array: false },
      };
      fields.unshift(synthetic);
      pk = [synthetic];
    }

    // Una PK numérica de un solo campo es auto-incremental en Drizzle.
    if (pk.length === 1 && !pk[0].drizzle.enum) {
      if (pk[0].drizzle.fn === "integer") {
        pk[0].drizzle = { fn: "serial", array: false };
      } else if (pk[0].drizzle.fn === "bigint") {
        pk[0].drizzle = {
          fn: "bigserial",
          args: '{ mode: "number" }',
          array: false,
        };
      }
    }

    return {
      entity,
      prismaModel,
      drizzleTable,
      drizzleVariable,
      fields,
      pk,
      allocate: (desired) => uniqueName(desired, usedNames),
      allocateSql: (desired) => uniqueName(desired, usedSql),
    };
  });
}

function relationName(
  relation: SchemaRelation,
  from: EntityPlan,
  to: EntityPlan,
): string {
  const raw = relation.name?.trim();
  if (raw) {
    const cleaned = raw
      .replace(/[^A-Za-z0-9_ ]/g, "")
      .replace(/\s+/g, "_")
      .trim();
    if (cleaned) return cleaned;
  }
  return `${from.prismaModel}_${to.prismaModel}`;
}

function buildRelationPlans(
  model: SchemaModel,
  plans: EntityPlan[],
): RelationPlan[] {
  const byId = new Map(plans.map((plan) => [plan.entity.id, plan]));
  const result: RelationPlan[] = [];

  for (const relation of model.relations) {
    const from = byId.get(relation.from);
    const to = byId.get(relation.to);
    if (!from || !to) continue;

    const fromMany = isMany(relation.fromCardinality);
    const toMany = isMany(relation.toCardinality);
    const fromOptional = relation.fromOptional ?? false;
    const toOptional = relation.toOptional ?? false;

    const kind: RelationKind =
      fromMany && toMany
        ? "many-to-many"
        : fromMany !== toMany
          ? "one-to-many"
          : "one-to-one";

    const base: Omit<RelationPlan, "kind" | "owner" | "other" | "fk" | "ownerField" | "otherField"> = {
      relation,
      name: relationName(relation, from, to),
      from,
      to,
      fromMany,
      toMany,
      fromOptional,
      toOptional,
    };

    if (kind === "many-to-many") {
      result.push({
        ...base,
        kind,
        fromField: from.allocate(
          camelCase(pluralize(singularize(to.prismaModel))),
        ),
        toField: to.allocate(
          camelCase(pluralize(singularize(from.prismaModel))),
        ),
      });
      continue;
    }

    let owner: EntityPlan;
    let other: EntityPlan;

    if (kind === "one-to-many") {
      if (fromMany) {
        owner = from;
        other = to;
      } else {
        owner = to;
        other = from;
      }
    } else if (relation.fromAttribute) {
      owner = from;
      other = to;
    } else if (relation.toAttribute) {
      owner = to;
      other = from;
    } else if (!toOptional) {
      // La FK debe estar en el lado requerido: el opuesto es opcional.
      owner = from;
      other = to;
    } else if (!fromOptional) {
      owner = to;
      other = from;
    } else {
      owner = to;
      other = from;
    }

    // El campo de relación de una entidad es opcional cuando la cardinalidad
    // del extremo opuesto admite cero. En Prisma la FK debe estar en el lado
    // requerido, así que el propietario nunca es opcional en 1:1.
    const ownerOptional =
      kind === "one-to-one"
        ? false
        : other === from
          ? fromOptional
          : toOptional;
    // En 1:1 Prisma exige que el lado sin FK sea opcional: un 1:1
    // obligatorio en ambos sentidos no se puede imponer en la base de datos.
    const otherOptional =
      kind === "one-to-one"
        ? true
        : owner === from
          ? fromOptional
          : toOptional;

    const ownerAttributes =
      owner === from ? relation.fromAttributes : relation.toAttributes;
    const primaryAttribute =
      owner === from ? relation.fromAttribute : relation.toAttribute;
    const generatedBase = `${camelCase(singularize(other.prismaModel))}Id`;
    const relationKey = relation.name?.trim();
    const candidateFk = primaryAttribute
      ? camelCase(primaryAttribute, generatedBase)
      : relationKey
        ? `${camelCase(relationKey)}Id`
        : generatedBase;

    // Si la FK ya existe como atributo (típico al importar), se reutiliza.
    const existingByName = new Map(
      owner.fields.map((field) => [field.name.toLowerCase(), field]),
    );

    const fk: FkField[] = other.pk.map((target, index) => {
      const explicit = ownerAttributes?.[index];
      const desired = explicit
        ? camelCase(explicit, generatedBase)
        : index === 0
          ? candidateFk
          : `${camelCase(singularize(other.prismaModel))}${pascalCase(target.attr.name)}`;
      const reused = explicit || index === 0
        ? existingByName.get(desired.toLowerCase())
        : undefined;

      if (reused) {
        reused.attr = {
          ...reused.attr,
          nullable: ownerOptional,
          unique: kind === "one-to-one" && other.pk.length === 1,
        };
        reused.prismaType = target.prismaType;
        reused.drizzle = fkDrizzleSpec(target);

        return {
          name: reused.name,
          sqlName: reused.sqlName,
          prismaType: target.prismaType,
          drizzle: reused.drizzle,
          refName: target.name,
          existing: reused,
        };
      }

      return {
        name: owner.allocate(desired),
        sqlName: owner.allocateSql(snakeCase(desired, "ref")),
        prismaType: target.prismaType,
        drizzle: fkDrizzleSpec(target),
        refName: target.name,
      };
    });

    result.push({
      ...base,
      kind,
      owner,
      other,
      ownerOptional,
      otherOptional,
      fk,
      ownerField: owner.allocate(camelCase(singularize(other.prismaModel))),
      otherField: other.allocate(
        camelCase(
          kind === "one-to-many"
            ? pluralize(singularize(owner.prismaModel))
            : singularize(owner.prismaModel),
        ),
      ),
    });
  }

  return result;
}

function prismaPkDefault(field: AttrField): string | null {
  const raw = field.attr.type.toLowerCase();

  if (field.prismaType === "Int" || field.prismaType === "BigInt") {
    return "@default(autoincrement())";
  }
  if (raw.includes("uuid")) return "@default(uuid())";
  if (field.prismaType === "String") return "@default(cuid())";
  return null;
}

function prismaFieldLine(plan: EntityPlan, field: AttrField): string {
  const isPk = plan.pk.some((item) => item.name === field.name);
  const optional = field.attr.nullable && !isPk;
  const parts = [`  ${field.name} ${field.prismaType}${optional ? "?" : ""}`];

  const modifiers: string[] = [];
  if (isPk && plan.pk.length === 1) modifiers.push("@id");
  if (field.attr.unique && !isPk) modifiers.push("@unique");
  if (isPk && plan.pk.length === 1) {
    const defaultValue = prismaPkDefault(field);
    if (defaultValue) modifiers.push(defaultValue);
  }
  if (modifiers.length > 0) parts.push(modifiers.join(" "));

  return parts.join(" ");
}

function pushPrismaRelation(
  plan: RelationPlan,
  extraFields: Map<string, string[]>,
  blockAttrs: Map<string, string[]>,
): void {
  if (plan.kind === "many-to-many") {
    pushMap(
      extraFields,
      plan.from.entity.id,
      `  ${plan.fromField} ${plan.to.prismaModel}[] @relation("${plan.name}")`,
    );
    pushMap(
      extraFields,
      plan.to.entity.id,
      `  ${plan.toField} ${plan.from.prismaModel}[] @relation("${plan.name}")`,
    );
    return;
  }

  const owner = plan.owner!;
  const other = plan.other!;
  const fk = plan.fk!;
  const fkNames = fk.map((field) => field.name);
  const refNames = fk.map((field) => field.refName);

  for (const field of fk) {
    // Si la FK ya existe como atributo, su línea ya se emite con el modelo.
    if (field.existing) continue;

    const parts = [
      `  ${field.name} ${field.prismaType}${plan.ownerOptional ? "?" : ""}`,
    ];
    if (plan.kind === "one-to-one" && fk.length === 1) parts.push("@unique");
    pushMap(extraFields, owner.entity.id, parts.join(" "));
  }

  pushMap(
    extraFields,
    owner.entity.id,
    `  ${plan.ownerField} ${other.prismaModel}${plan.ownerOptional ? "?" : ""} ` +
      `@relation("${plan.name}", fields: [${fkNames.join(", ")}], references: [${refNames.join(", ")}])`,
  );

  if (plan.kind === "one-to-one" && fk.length > 1) {
    pushMap(
      blockAttrs,
      owner.entity.id,
      `  @@unique([${fkNames.join(", ")}])`,
    );
  }

  if (plan.kind === "one-to-many") {
    pushMap(
      extraFields,
      other.entity.id,
      `  ${plan.otherField} ${owner.prismaModel}[] @relation("${plan.name}")`,
    );
  } else {
    pushMap(
      extraFields,
      other.entity.id,
      `  ${plan.otherField} ${owner.prismaModel}${plan.otherOptional ? "?" : ""} ` +
        `@relation("${plan.name}")`,
    );
  }
}

function generatePrisma(model: SchemaModel): string {
  const plans = buildEntityPlans(model, buildEnumVars(model));
  const relations = buildRelationPlans(model, plans);

  const extraFields = new Map<string, string[]>();
  const blockAttrs = new Map<string, string[]>();
  for (const plan of relations) pushPrismaRelation(plan, extraFields, blockAttrs);

  const out: string[] = [
    "generator client {",
    '  provider = "prisma-client-js"',
    "}",
    "",
    "datasource db {",
    '  provider = "postgresql"',
    "}",
    "",
  ];

  for (const item of model.enums) {
    const values = Array.from(
      new Set(item.values.map((value) => sanitizeIdentifier(value, "VALUE"))),
    );
    out.push(`enum ${sanitizeIdentifier(item.name, "Enum")} {`);
    for (const value of values.length > 0 ? values : ["VALUE"]) {
      out.push(`  ${value}`);
    }
    out.push("}");
    out.push("");
  }

  for (const plan of plans) {
    out.push(`model ${plan.prismaModel} {`);
    for (const field of plan.fields) out.push(prismaFieldLine(plan, field));
    for (const line of extraFields.get(plan.entity.id) ?? []) out.push(line);
    if (plan.pk.length > 1) {
      out.push(`  @@id([${plan.pk.map((field) => field.name).join(", ")}])`);
    }
    for (const line of blockAttrs.get(plan.entity.id) ?? []) out.push(line);
    out.push("}");
    out.push("");
  }

  return `${out.join("\n").trimEnd()}\n`;
}

interface DrizzleColumnOptions {
  notNull?: boolean;
  primaryKey?: boolean;
  unique?: boolean;
  reference?: string;
  defaultRandom?: boolean;
}

function drizzleColumnExpression(
  sqlName: string,
  spec: DrizzleColumnSpec,
  options: DrizzleColumnOptions = {},
): string {
  let expression = `${spec.fn}("${sqlName}"${spec.args ? `, ${spec.args}` : ""})`;

  if (spec.array) expression += ".array()";
  if (options.reference) expression += `.references(${options.reference})`;
  if (options.unique) expression += ".unique()";
  if (options.defaultRandom) expression += ".defaultRandom()";
  if (options.notNull) expression += ".notNull()";
  if (options.primaryKey) expression += ".primaryKey()";

  return expression;
}

/** Cierre de línea de columna: el comentario va después de la coma. */
function drizzleLineEnd(spec: DrizzleColumnSpec): string {
  return spec.unsupported ? `, // tipo no reconocido: ${spec.unsupported}` : ",";
}

function drizzleEnumValues(item: SchemaModel["enums"][number]): string[] {
  const values = Array.from(
    new Set(item.values.map((value) => sanitizeIdentifier(value, "VALUE"))),
  );
  return values.length > 0 ? values : ["VALUE"];
}

function generateDrizzle(model: SchemaModel): string {
  const enumVars = buildEnumVars(model);
  const plans = buildEntityPlans(model, enumVars);
  const relations = buildRelationPlans(model, plans);

  const usedFunctions = new Set<string>(["pgTable"]);
  const extraColumns = new Map<string, string[]>();
  const tableConstraints = new Map<string, string[]>();
  const relationEntries = new Map<string, string[]>();
  const existingReferences = new Map<string, Map<string, string>>();
  const junctionTables: string[] = [];
  const usedVariables = new Set(plans.map((plan) => plan.drizzleVariable));
  const usedTables = new Set(plans.map((plan) => plan.drizzleTable));
  let usesRelations = false;

  for (const plan of relations) {
    if (plan.kind === "many-to-many") {
      usesRelations = true;
      junctionTables.push(
        buildJunctionTable(plan, usedFunctions, usedVariables, usedTables),
      );
      pushMap(
        relationEntries,
        plan.from.entity.id,
        `  ${plan.fromField}: many(${plan.to.drizzleVariable}),`,
      );
      pushMap(
        relationEntries,
        plan.to.entity.id,
        `  ${plan.toField}: many(${plan.from.drizzleVariable}),`,
      );
      continue;
    }

    const owner = plan.owner!;
    const other = plan.other!;
    const fk = plan.fk!;

    for (const field of fk) {
      if (field.existing) {
        // La FK ya existe como columna: solo hay que añadirle `.references()`.
        const references = existingReferences.get(owner.entity.id) ?? new Map();
        references.set(
          field.name,
          `() => ${other.drizzleVariable}.${field.refName}`,
        );
        existingReferences.set(owner.entity.id, references);
        continue;
      }

      if (!field.drizzle.enum) usedFunctions.add(field.drizzle.fn);
      pushMap(
        extraColumns,
        owner.entity.id,
        `  ${field.name}: ${drizzleColumnExpression(field.sqlName, field.drizzle, {
          notNull: !plan.ownerOptional,
          reference: `() => ${other.drizzleVariable}.${field.refName}`,
          unique: plan.kind === "one-to-one" && fk.length === 1,
        })}${drizzleLineEnd(field.drizzle)}`,
      );
    }

    usesRelations = true;
    pushMap(
      relationEntries,
      owner.entity.id,
      `  ${plan.ownerField}: one(${other.drizzleVariable}, { ` +
        `fields: [${fk.map((field) => `${owner.drizzleVariable}.${field.name}`).join(", ")}], ` +
        `references: [${fk.map((field) => `${other.drizzleVariable}.${field.refName}`).join(", ")}] }),`,
    );

    if (plan.kind === "one-to-many") {
      pushMap(
        relationEntries,
        other.entity.id,
        `  ${plan.otherField}: many(${owner.drizzleVariable}),`,
      );
    } else {
      pushMap(
        relationEntries,
        other.entity.id,
        `  ${plan.otherField}: one(${owner.drizzleVariable}),`,
      );
      if (fk.length > 1) {
        usedFunctions.add("unique");
        pushMap(
          tableConstraints,
          owner.entity.id,
          `  unique({ columns: [${fk.map((field) => `t.${field.name}`).join(", ")}] }),`,
        );
      }
    }
  }

  const tableBlocks: string[] = [];
  for (const plan of plans) {
    const lines: string[] = [];

    for (const field of plan.fields) {
      const isPk = plan.pk.some((item) => item.name === field.name);
      const isSinglePk = isPk && plan.pk.length === 1;

      if (!field.drizzle.enum) usedFunctions.add(field.drizzle.fn);
      const existingReference = existingReferences
        .get(plan.entity.id)
        ?.get(field.name);

      lines.push(
        `  ${field.name}: ${drizzleColumnExpression(field.sqlName, field.drizzle, {
          notNull: !field.attr.nullable || isPk,
          primaryKey: isSinglePk,
          unique: field.attr.unique && !isPk,
          reference: existingReference,
          defaultRandom:
            isSinglePk && field.attr.type.toLowerCase().includes("uuid"),
        })}${drizzleLineEnd(field.drizzle)}`,
      );
    }

    for (const line of extraColumns.get(plan.entity.id) ?? []) lines.push(line);

    const constraints = tableConstraints.get(plan.entity.id) ?? [];
    if (plan.pk.length > 1) {
      usedFunctions.add("primaryKey");
      constraints.unshift(
        `  primaryKey({ columns: [${plan.pk.map((field) => `t.${field.name}`).join(", ")}] }),`,
      );
    }

    let block = `export const ${plan.drizzleVariable} = pgTable("${plan.drizzleTable}", {\n${lines.join("\n")}\n}`;
    if (constraints.length > 0) {
      block += `, (t) => [\n${constraints.join("\n")}\n]`;
    }
    tableBlocks.push(`${block});`);
  }

  const relationBlocks: string[] = [];
  for (const plan of plans) {
    const entries = relationEntries.get(plan.entity.id);
    if (!entries || entries.length === 0) continue;

    relationBlocks.push(
      [
        `export const ${plan.drizzleVariable}Relations = relations(${plan.drizzleVariable}, ({ one, many }) => ({`,
        ...entries,
        "}));",
      ].join("\n"),
    );
  }

  const out: string[] = [];
  if (model.enums.length > 0) usedFunctions.add("pgEnum");
  const imports = Array.from(usedFunctions).sort();
  out.push(`import { ${imports.join(", ")} } from "drizzle-orm/pg-core";`);
  if (usesRelations) {
    out.push(`import { relations } from "drizzle-orm";`);
  }
  out.push("");

  for (const item of model.enums) {
    const variable = enumVars.get(item.name.toLowerCase()) ?? `${camelCase(item.name)}Enum`;
    const values = drizzleEnumValues(item).map((value) => `"${value}"`);
    out.push(
      `export const ${variable} = pgEnum("${snakeCase(item.name, "enum")}", [${values.join(", ")}]);`,
    );
    out.push("");
  }

  for (const block of tableBlocks) {
    out.push(block);
    out.push("");
  }
  for (const table of junctionTables) {
    out.push(table);
    out.push("");
  }
  for (const block of relationBlocks) {
    out.push(block);
    out.push("");
  }

  return `${out.join("\n").trimEnd()}\n`;
}

function buildJunctionTable(
  plan: RelationPlan,
  usedFunctions: Set<string>,
  usedVariables: Set<string>,
  usedTables: Set<string>,
): string {
  const from = plan.from;
  const to = plan.to;
  const variable = uniqueName(
    `${from.drizzleVariable}${pascalCase(to.drizzleVariable)}`,
    usedVariables,
  );
  const table = uniqueName(
    `${from.drizzleTable}_${to.drizzleTable}`,
    usedTables,
  );

  const usedNames = new Set<string>();
  const usedSql = new Set<string>();
  const lines: string[] = [];

  for (const side of [from, to]) {
    side.pk.forEach((target, index) => {
      const desired =
        index === 0
          ? `${camelCase(singularize(side.prismaModel))}Id`
          : `${camelCase(singularize(side.prismaModel))}${pascalCase(target.attr.name)}`;
      const name = uniqueName(desired, usedNames);
      const sqlName = uniqueName(snakeCase(desired, "ref"), usedSql);
      const spec = fkDrizzleSpec(target);
      if (!spec.enum) usedFunctions.add(spec.fn);

      lines.push(
        `  ${name}: ${drizzleColumnExpression(sqlName, spec, {
          notNull: true,
          reference: `() => ${side.drizzleVariable}.${target.name}`,
        })}${drizzleLineEnd(spec)}`,
      );
    });
  }

  return `export const ${variable} = pgTable("${table}", {\n${lines.join("\n")}\n});`;
}
