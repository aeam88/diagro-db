/**
 * Modelo intermedio entre el diagrama ER y los ORMs.
 *
 * Los parsers (Prisma, Drizzle) producen un SchemaModel y los generadores
 * lo consumen, de modo que añadir un ORM no toque la lógica del canvas.
 */

export interface SchemaAttribute {
  id: string;
  name: string;
  type: string;
  primaryKey: boolean;
  unique: boolean;
  nullable: boolean;
}

export interface SchemaEntity {
  id: string;
  name: string;
  /** Entidad débil: depende de otra para existir. */
  weak: boolean;
  attributes: SchemaAttribute[];
}

export type RelationCardinality = "1" | "N" | "M";

export interface SchemaRelation {
  id: string;
  name?: string;
  /** Entidad origen. */
  from: string;
  /** Entidad destino. */
  to: string;
  fromCardinality: RelationCardinality;
  toCardinality: RelationCardinality;
  /** El extremo admite cero (0..1 / 0..N). */
  fromOptional?: boolean;
  toOptional?: boolean;
  /** Atributo que actúa como clave foránea, si el ORM lo necesita. */
  fromAttribute?: string;
  toAttribute?: string;
  /** Claves foráneas completas (la primera coincide con fromAttribute). */
  fromAttributes?: string[];
  toAttributes?: string[];
}

export interface SchemaEnum {
  id: string;
  name: string;
  values: string[];
}

export interface SchemaModel {
  entities: SchemaEntity[];
  relations: SchemaRelation[];
  enums: SchemaEnum[];
}
