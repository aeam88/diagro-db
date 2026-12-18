import { useNoticeStore } from "@/features/auth/noticeStore";
import { useDiagramStore } from "@/features/canvas/store";

import { schemaToDiagram } from "./layout";
import type { SchemaModel } from "./model";
import { parseDrizzleSchema } from "./drizzle";
import { parsePrismaSchema } from "./prisma";
import { ORM_LABELS, type Orm } from "./orm";

export class SchemaParseError extends Error {}

export interface ParseResult {
  orm: Orm;
  model: SchemaModel;
}

const PRISMA_EXTENSIONS = new Set(["prisma"]);
const DRIZZLE_EXTENSIONS = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "mts",
  "cts",
  "mjs",
  "cjs",
]);

/**
 * Detecta el ORM por extensión o por contenido y devuelve el modelo
 * intermedio. Lanza `SchemaParseError` con un mensaje listo para mostrar.
 */
export function parseSchemaText(fileName: string, text: string): ParseResult {
  if (!text.trim()) {
    throw new SchemaParseError("El archivo está vacío.");
  }

  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  let orm: Orm | null = null;

  if (PRISMA_EXTENSIONS.has(extension)) {
    orm = "prisma";
  } else if (DRIZZLE_EXTENSIONS.has(extension)) {
    orm = "drizzle";
  } else if (/\b(model|enum)\s+[A-Za-z_]\w*\s*\{/.test(text) && text.includes("@")) {
    orm = "prisma";
  } else if (/\b(pgTable|mysqlTable|sqliteTable|pgEnum|relations)\s*\(/.test(text)) {
    orm = "drizzle";
  }

  if (!orm) {
    throw new SchemaParseError(
      "No se reconoce el formato. Usa un archivo .prisma o un schema de Drizzle (.ts).",
    );
  }

  const model = orm === "prisma" ? parsePrismaSchema(text) : parseDrizzleSchema(text);

  if (model.entities.length === 0) {
    throw new SchemaParseError(
      orm === "prisma"
        ? "No se encontraron modelos en el schema de Prisma."
        : "No se encontraron tablas en el schema de Drizzle.",
    );
  }

  return { orm, model };
}

/**
 * Lee un archivo, lo parsea y sustituye el diagrama actual por el importado.
 * La sustitución pasa por el historial, de modo que se puede deshacer.
 */
export async function importSchemaFile(file: File): Promise<void> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    useNoticeStore.getState().show("No se pudo leer el archivo.");
    return;
  }

  let result: ParseResult;
  try {
    result = parseSchemaText(file.name, text);
  } catch (error) {
    useNoticeStore
      .getState()
      .show(error instanceof Error ? error.message : "Error al importar el schema.");
    return;
  }

  const store = useDiagramStore.getState();
  const diagram = schemaToDiagram(result.model, {
    id: store.diagram.id,
    name: diagramNameFromFileName(file.name),
    createdAt: store.diagram.createdAt,
  });

  store.setDiagram(diagram);
  store.setSelectedIds([]);

  const { model, orm } = result;
  const parts = [
    `${model.entities.length} ${model.entities.length === 1 ? "entidad" : "entidades"}`,
    `${model.relations.length} ${model.relations.length === 1 ? "relación" : "relaciones"}`,
  ];
  if (model.enums.length > 0) {
    parts.push(
      `${model.enums.length} ${model.enums.length === 1 ? "enumeración" : "enumeraciones"}`,
    );
  }

  useNoticeStore
    .getState()
    .show(`Importado desde ${ORM_LABELS[orm]}: ${parts.join(", ")}.`);
}

function diagramNameFromFileName(fileName: string): string {
  const base = fileName
    .split("/")
    .pop()
    ?.split(".")
    .slice(0, -1)
    .join(".");
  return base?.trim() || "Diagrama importado";
}
