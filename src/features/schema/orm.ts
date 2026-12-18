/** ORMs soportados por el importador/exportador del MVP. */
export type Orm = "prisma" | "drizzle";

export const ORMS: Orm[] = ["prisma", "drizzle"];

export const ORM_LABELS: Record<Orm, string> = {
  prisma: "Prisma",
  drizzle: "Drizzle",
};

export const ORM_EXTENSIONS: Record<Orm, string> = {
  prisma: ".prisma",
  drizzle: ".ts",
};
