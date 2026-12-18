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
  weak: boolean;
  attributes: SchemaAttribute[];
}

export type RelationCardinality = "1" | "N" | "M";

export interface SchemaRelation {
  id: string;
  name?: string;
  from: string;
  to: string;
  fromCardinality: RelationCardinality;
  toCardinality: RelationCardinality;
  fromOptional?: boolean;
  toOptional?: boolean;
  fromAttribute?: string;
  toAttribute?: string;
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
