import {
  createDiagram,
  createEdge,
  createNode,
  type Cardinality,
  type Diagram,
  type EdgeStyle,
  type NodeKind,
} from "@/features/diagrams/model";

interface NodeSpec {
  key: string;
  kind: NodeKind;
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  dataType?: string;
  primaryKey?: boolean;
  unique?: boolean;
  nullable?: boolean;
}

interface LinkSpec {
  from: string;
  to: string;
  variant?: "attribute" | "relationship";
  fromCardinality?: Cardinality;
  toCardinality?: Cardinality;
  label?: string;
  style?: EdgeStyle;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  build: () => Diagram;
}

function buildTemplate(name: string, specs: NodeSpec[], links: LinkSpec[]): Diagram {
  const diagram = createDiagram(name);
  const ids = new Map<string, string>();

  for (const spec of specs) {
    const node = createNode({
      kind: spec.kind,
      label: spec.label,
      x: spec.x,
      y: spec.y,
      width: spec.width,
      height: spec.height,
      dataType: spec.dataType,
      primaryKey: spec.primaryKey,
      unique: spec.unique,
      nullable: spec.nullable,
    });
    ids.set(spec.key, node.id);
    diagram.nodes.push(node);
  }

  for (const link of links) {
    const from = ids.get(link.from);
    const to = ids.get(link.to);
    if (!from || !to) continue;
    diagram.edges.push(
      createEdge({
        from,
        to,
        variant: link.variant,
        fromCardinality: link.fromCardinality,
        toCardinality: link.toCardinality,
        label: link.label,
        style: link.style,
      }),
    );
  }

  return diagram;
}

function attrs(
  entityKey: string,
  items: Array<[string, string?]>,
): { specs: NodeSpec[]; links: LinkSpec[] } {
  const specs: NodeSpec[] = [];
  const links: LinkSpec[] = [];

  items.forEach(([key, dataType]) => {
    const uniqueKey = `${entityKey}_${key}`;
    specs.push({
      key: uniqueKey,
      kind: "attribute",
      label: key.replace(/_/g, " "),
      x: 0,
      y: 0,
      dataType,
    });
    links.push({ from: entityKey, to: uniqueKey, variant: "attribute" });
  });

  return { specs, links };
}

function university(): Diagram {
  const student = attrs("estudiante", [
    ["est_id", "Int"],
    ["nombre", "String"],
    ["email", "String"],
    ["telefono", "String?"],
  ]);
  const course = attrs("curso", [
    ["curso_id", "Int"],
    ["titulo", "String"],
    ["creditos", "Int"],
  ]);
  const teacher = attrs("profesor", [
    ["profesor_id", "Int"],
    ["nombre", "String"],
    ["departamento", "String"],
  ]);

  return buildTemplate(
    "Universidad",
    [
      { key: "estudiante", kind: "entity", label: "Estudiante", x: -460, y: -160 },
      { key: "curso", kind: "entity", label: "Curso", x: 0, y: -200 },
      { key: "profesor", kind: "entity", label: "Profesor", x: 460, y: -160 },
      { key: "matricula", kind: "relationship", label: "Matrícula", x: -230, y: 40 },
      { key: "imparte", kind: "relationship", label: "Imparte", x: 230, y: 40 },
      ...student.specs.map((spec, index) => ({
        ...spec,
        x: -700,
        y: -40 + index * 90,
      })),
      ...course.specs.map((spec, index) => ({
        ...spec,
        x: 0,
        y: -40 + index * 90 - 80,
      })),
      ...teacher.specs.map((spec, index) => ({
        ...spec,
        x: 700,
        y: -40 + index * 90,
      })),
    ],
    [
      { from: "estudiante", to: "matricula", fromCardinality: "1", toCardinality: "N" },
      { from: "matricula", to: "curso", fromCardinality: "N", toCardinality: "1" },
      { from: "profesor", to: "imparte", fromCardinality: "1", toCardinality: "N" },
      { from: "imparte", to: "curso", fromCardinality: "N", toCardinality: "1" },
      ...student.links,
      ...course.links,
      ...teacher.links,
    ],
  );
}

function ecommerce(): Diagram {
  const customer = attrs("cliente", [
    ["cliente_id", "Int"],
    ["nombre", "String"],
    ["email", "String"],
  ]);
  const order = attrs("pedido", [
    ["pedido_id", "Int"],
    ["fecha", "DateTime"],
    ["estado", "String"],
  ]);
  const product = attrs("producto", [
    ["producto_id", "Int"],
    ["nombre", "String"],
    ["precio", "Decimal"],
  ]);
  const payment = attrs("pago", [
    ["pago_id", "Int"],
    ["metodo", "String"],
    ["importe", "Decimal"],
  ]);

  return buildTemplate(
    "E-commerce",
    [
      { key: "cliente", kind: "entity", label: "Cliente", x: -460, y: -180 },
      { key: "pedido", kind: "entity", label: "Pedido", x: 0, y: -40 },
      { key: "producto", kind: "entity", label: "Producto", x: 460, y: -180 },
      { key: "pago", kind: "entity", label: "Pago", x: 0, y: 220 },
      { key: "realiza", kind: "relationship", label: "Realiza", x: -230, y: -140 },
      { key: "incluye", kind: "relationship", label: "Incluye", x: 230, y: -140 },
      { key: "tiene", kind: "relationship", label: "Tiene", x: 0, y: 100 },
      ...customer.specs.map((spec, index) => ({
        ...spec,
        x: -700,
        y: -20 + index * 80,
      })),
      ...order.specs.map((spec, index) => ({
        ...spec,
        x: -220,
        y: 220 + index * 80,
      })),
      ...product.specs.map((spec, index) => ({
        ...spec,
        x: 700,
        y: -20 + index * 80,
      })),
      ...payment.specs.map((spec, index) => ({
        ...spec,
        x: 220,
        y: 380 + index * 80,
      })),
    ],
    [
      { from: "cliente", to: "realiza", fromCardinality: "1", toCardinality: "N" },
      { from: "realiza", to: "pedido", fromCardinality: "N", toCardinality: "1" },
      { from: "pedido", to: "incluye", fromCardinality: "1", toCardinality: "N" },
      { from: "incluye", to: "producto", fromCardinality: "N", toCardinality: "M" },
      { from: "pedido", to: "tiene", fromCardinality: "1", toCardinality: "0..1" },
      { from: "tiene", to: "pago", fromCardinality: "0..1", toCardinality: "1" },
      ...customer.links,
      ...order.links,
      ...product.links,
      ...payment.links,
    ],
  );
}

function erp(): Diagram {
  const supplier = attrs("proveedor", [
    ["proveedor_id", "Int"],
    ["nombre", "String"],
    ["cif", "String"],
  ]);
  const product = attrs("producto", [
    ["producto_id", "Int"],
    ["nombre", "String"],
    ["precio", "Decimal"],
  ]);
  const warehouse = attrs("almacen", [
    ["almacen_id", "Int"],
    ["nombre", "String"],
    ["ubicacion", "String"],
  ]);
  const employee = attrs("empleado", [
    ["empleado_id", "Int"],
    ["nombre", "String"],
    ["email", "String"],
  ]);
  const department = attrs("departamento", [
    ["departamento_id", "Int"],
    ["nombre", "String"],
  ]);

  return buildTemplate(
    "ERP",
    [
      { key: "proveedor", kind: "entity", label: "Proveedor", x: -520, y: -200 },
      { key: "producto", kind: "entity", label: "Producto", x: -120, y: -240 },
      { key: "almacen", kind: "entity", label: "Almacén", x: 300, y: -200 },
      { key: "empleado", kind: "entity", label: "Empleado", x: -520, y: 160 },
      { key: "departamento", kind: "entity", label: "Departamento", x: -120, y: 200 },
      { key: "orden", kind: "relationship", label: "Orden de compra", x: 300, y: 40 },
      { key: "pertenece", kind: "relationship", label: "Pertenece", x: -320, y: 180 },
      { key: "stock", kind: "relationship", label: "Stock", x: 90, y: -40 },
      ...supplier.specs.map((spec, index) => ({
        ...spec,
        x: -800,
        y: -80 + index * 80,
      })),
      ...product.specs.map((spec, index) => ({
        ...spec,
        x: -120,
        y: -120 + index * 80,
      })),
      ...warehouse.specs.map((spec, index) => ({
        ...spec,
        x: 560,
        y: -80 + index * 80,
      })),
      ...employee.specs.map((spec, index) => ({
        ...spec,
        x: -800,
        y: 280 + index * 80,
      })),
      ...department.specs.map((spec, index) => ({
        ...spec,
        x: 140,
        y: 360 + index * 80,
      })),
    ],
    [
      { from: "proveedor", to: "orden", fromCardinality: "1", toCardinality: "N" },
      { from: "orden", to: "producto", fromCardinality: "N", toCardinality: "M" },
      { from: "empleado", to: "pertenece", fromCardinality: "N", toCardinality: "1" },
      { from: "pertenece", to: "departamento", fromCardinality: "1", toCardinality: "1" },
      { from: "producto", to: "stock", fromCardinality: "1", toCardinality: "N" },
      { from: "stock", to: "almacen", fromCardinality: "N", toCardinality: "1" },
      ...supplier.links,
      ...product.links,
      ...warehouse.links,
      ...employee.links,
      ...department.links,
    ],
  );
}

export const TEMPLATES: Template[] = [
  {
    id: "universidad",
    name: "Universidad",
    description: "Estudiantes, cursos, profesores y matrículas.",
    build: university,
  },
  {
    id: "ecommerce",
    name: "E-commerce",
    description: "Clientes, pedidos, productos y pagos.",
    build: ecommerce,
  },
  {
    id: "erp",
    name: "ERP",
    description: "Proveedores, productos, almacenes y empleados.",
    build: erp,
  },
];
