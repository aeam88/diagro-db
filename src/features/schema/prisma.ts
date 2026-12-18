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
  findMatching,
  netDepth,
  parseAttributeList,
  splitTopLevel,
  stripComments,
} from "./parserUtils";

interface Block {
  keyword: string;
  name: string;
  body: string;
}

interface RelationEnd {
  owner: string;
  target: string;
  field: string;
  isList: boolean;
  optional: boolean;
  relationName?: string;
  fkFields: string[];
  refFields: string[];
}

/** Localiza los bloques top-level `model`, `enum`, `view`, `type`, etc. */
function extractBlocks(code: string): Block[] {
  const blocks: Block[] = [];
  const keywords = [
    "model",
    "enum",
    "type",
    "view",
    "datasource",
    "generator",
  ];
  let i = 0;

  while (i < code.length) {
    while (i < code.length && /\s/.test(code[i])) i += 1;
    if (i >= code.length) break;

    const rest = code.slice(i);
    const keyword = keywords.find((candidate) =>
      new RegExp(`^${candidate}\\b`).test(rest),
    );
    if (!keyword) {
      i += 1;
      continue;
    }

    let cursor = i + keyword.length;
    while (cursor < code.length && /\s/.test(code[cursor])) cursor += 1;

    const nameMatch = code.slice(cursor).match(/^[A-Za-z_]\w*/);
    if (!nameMatch) {
      i += keyword.length;
      continue;
    }
    const name = nameMatch[0];
    cursor += name.length;
    while (cursor < code.length && /\s/.test(code[cursor])) cursor += 1;

    if (code[cursor] !== "{") {
      i += keyword.length;
      continue;
    }

    const close = findMatching(code, cursor, "{", "}");
    if (close === -1) break;

    blocks.push({ keyword, name, body: code.slice(cursor + 1, close) });
    i = close + 1;
  }

  return blocks;
}

/**
 * Divide el cuerpo de un modelo en definiciones de field. Las líneas que
 * empiezan por `@` o que continuan una expresión sin cerrar se fusionan con
 * el field anterior.
 */
function splitFields(body: string): string[] {
  const fields: string[] = [];
  let current = "";

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    if (current && netDepth(current) > 0) {
      current = `${current} ${line}`;
      continue;
    }

    if (line.startsWith("@@")) {
      if (current) {
        fields.push(current);
        current = "";
      }
      continue;
    }

    if (current && line.startsWith("@")) {
      current = `${current} ${line}`;
      continue;
    }

    if (current) fields.push(current);
    current = line;
  }

  if (current) fields.push(current);
  return fields;
}

/** `@@id([...])` y `@@unique([...])` a nivel de modelo. */
function parseBlockAttributes(body: string): {
  pkFields: string[];
  uniqueFields: string[];
} {
  const pkFields: string[] = [];
  const uniqueFields: string[] = [];

  for (const rawLine of body.split("\n")) {
    const match = rawLine.trim().match(/^@@(id|unique)\s*(?:\((.*)\))?$/);
    if (!match) continue;

    const inner = match[2] ?? "";
    const groups = [...inner.matchAll(/\[([^\]]*)\]/g)].map(
      (group) => group[1],
    );
    const fields = (groups.length > 0 ? groups : [inner])
      .flatMap((group) => splitTopLevel(group))
      .map((item) => item.trim())
      .filter((item) => /^[A-Za-z_]\w*$/.test(item));

    if (match[1] === "id") pkFields.push(...fields);
    else uniqueFields.push(...fields);
  }

  return { pkFields, uniqueFields };
}

function extractArrayFields(args: string, key: string): string[] {
  const match = args.match(new RegExp(`${key}\\s*:\\s*\\[([^\\]]*)\\]`));
  if (!match) return [];
  return splitTopLevel(match[1])
    .map((item) => item.trim())
    .filter(Boolean);
}

const FIELD_RE =
  /^([A-Za-z_]\w*)\s+([A-Za-z_]\w*)((?:\s*\[\s*\])?)\s*(\?)?\s*(.*)$/;

export function parsePrismaSchema(source: string): SchemaModel {
  const code = stripComments(source);
  const blocks = extractBlocks(code);

  const enumBlocks = blocks.filter((block) => block.keyword === "enum");
  const modelBlocks = blocks.filter((block) => block.keyword === "model");
  const modelNames = new Set(modelBlocks.map((block) => block.name));

  const enums: SchemaEnum[] = enumBlocks.map((block) => {
    const values = block.body
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.match(/^([A-Za-z_]\w*)/)?.[1])
      .filter((value): value is string => Boolean(value));

    return { id: block.name, name: block.name, values: Array.from(new Set(values)) };
  });

  const entities: SchemaEntity[] = [];
  const ends: RelationEnd[] = [];

  for (const block of modelBlocks) {
    const { pkFields, uniqueFields } = parseBlockAttributes(block.body);
    const attributes: SchemaAttribute[] = [];

    for (const fieldText of splitFields(block.body)) {
      const match = fieldText.match(FIELD_RE);
      if (!match) continue;

      const name = match[1];
      const baseType = match[2];
      const isList = match[3].includes("[");
      const optional = Boolean(match[4]);
      const rest = match[5] ?? "";
      const fieldAttributes = parseAttributeList(rest);

      if (modelNames.has(baseType)) {
        const relationAttribute = fieldAttributes.find(
          (attribute) => attribute.name === "relation",
        );
        ends.push({
          owner: block.name,
          target: baseType,
          field: name,
          isList,
          optional,
          relationName: extractStringLiterals(
            relationAttribute?.args ?? "",
          )[0],
          fkFields: extractArrayFields(relationAttribute?.args ?? "", "fields"),
          refFields: extractArrayFields(
            relationAttribute?.args ?? "",
            "references",
          ),
        });
        continue;
      }

      const primaryKey =
        fieldAttributes.some((attribute) => attribute.name === "id") ||
        pkFields.includes(name);
      const unique =
        fieldAttributes.some((attribute) => attribute.name === "unique") ||
        uniqueFields.includes(name);

      attributes.push({
        id: nanoid(10),
        name,
        type: isList ? `${baseType}[]` : baseType,
        primaryKey,
        unique,
        nullable: optional,
      });
    }

    entities.push({
      id: block.name,
      name: block.name,
      weak: false,
      attributes,
    });
  }

  const relations = pairRelations(ends);

  return { entities, relations, enums };
}

function cardFor(
  first: RelationEnd,
  second: RelationEnd,
): { first: RelationCardinality; second: RelationCardinality } {
  if (first.isList && second.isList) return { first: "N", second: "M" };
  if (first.isList && !second.isList) return { first: "1", second: "N" };
  if (!first.isList && second.isList) return { first: "N", second: "1" };
  return { first: "1", second: "1" };
}

function pairRelations(ends: RelationEnd[]): SchemaRelation[] {
  const relations: SchemaRelation[] = [];
  const used = new Set<number>();

  for (let i = 0; i < ends.length; i += 1) {
    if (used.has(i)) continue;
    const first = ends[i];

    let j = -1;
    if (first.relationName) {
      j = ends.findIndex(
        (other, index) =>
          index !== i &&
          !used.has(index) &&
          other.relationName === first.relationName,
      );
    }
    if (j === -1) {
      j = ends.findIndex(
        (other, index) =>
          index !== i &&
          !used.has(index) &&
          other.target === first.owner &&
          other.owner === first.target,
      );
    }

    if (j === -1) {
      // Relación declarada en un solo lado: se sobreentiende 1:N.
      const from = first.isList ? first.target : first.owner;
      const to = first.isList ? first.owner : first.target;
      const fromAttributes = first.isList ? undefined : first.fkFields;
      const toAttributes = first.isList ? undefined : first.refFields;
      relations.push({
        id: `rel_${nanoid(8)}`,
        name: first.relationName ?? first.field,
        from,
        to,
        fromCardinality: "N",
        toCardinality: "1",
        fromOptional: false,
        toOptional: first.isList ? false : first.optional,
        fromAttribute: fromAttributes?.[0],
        toAttribute: toAttributes?.[0],
        fromAttributes,
        toAttributes,
      });
      used.add(i);
      continue;
    }

    const second = ends[j];
    used.add(i);
    used.add(j);

    const cards = cardFor(first, second);
    let from: string;
    let to: string;
    let fromCardinality: RelationCardinality;
    let toCardinality: RelationCardinality;

    if (first.fkFields.length > 0) {
      from = first.owner;
      fromCardinality = cards.first;
      to = second.owner;
      toCardinality = cards.second;
    } else if (second.fkFields.length > 0) {
      from = second.owner;
      fromCardinality = cards.second;
      to = first.owner;
      toCardinality = cards.first;
    } else {
      from = first.owner;
      fromCardinality = cards.first;
      to = second.owner;
      toCardinality = cards.second;
    }

    const fkSide =
      first.fkFields.length > 0
        ? first
        : second.fkFields.length > 0
          ? second
          : null;

    let fromAttributes: string[] | undefined;
    let toAttributes: string[] | undefined;
    if (fkSide) {
      if (from === fkSide.owner) {
        fromAttributes = fkSide.fkFields;
        toAttributes = fkSide.refFields;
      } else {
        toAttributes = fkSide.fkFields;
        fromAttributes = fkSide.refFields;
      }
    }

    const fromEnd = first.owner === from ? first : second.owner === from ? second : null;
    const toEnd = first.owner === to ? first : second.owner === to ? second : null;

    relations.push({
      id: `rel_${nanoid(8)}`,
      name: first.relationName ?? second.relationName ?? fkSide?.field ?? first.field,
      from,
      to,
      fromCardinality,
      toCardinality,
      fromOptional: toEnd?.optional ?? false,
      toOptional: fromEnd?.optional ?? false,
      fromAttribute: fromAttributes?.[0],
      toAttribute: toAttributes?.[0],
      fromAttributes,
      toAttributes,
    });
  }

  return relations;
}
