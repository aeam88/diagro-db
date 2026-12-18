"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { Logo } from "@/components/Logo";
import { importSchemaFile } from "@/features/schema/import";
import {
  getNodeBounds,
  type Cardinality,
  type DiagramNode,
  type NodeKind,
} from "@/features/diagrams/model";
import { cn } from "@/lib/utils";

import {
  fitCamera,
  getVisibleWorldRect,
  screenToWorld,
  worldToScreen,
  zoomAt,
  type Camera,
  type Point,
} from "./camera";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { SaveIndicator } from "./components/SaveIndicator";
import { Toolbar } from "./components/Toolbar";
import { useCanvasKeyboard } from "./hooks/useCanvasKeyboard";
import { useElementSize } from "./hooks/useElementSize";
import { EdgesLayer } from "./nodes/EdgesLayer";
import { NodeShape, type ResizeHandle } from "./nodes/NodeShape";
import {
  lineRectIntersection,
  snapBoundsToGrid,
  snapBoundsToGuides,
  snapToGrid,
} from "./geometry";
import { isNodeTool } from "./tools";
import { useDiagramStore } from "./store";
import { ZoomControls } from "./ZoomControls";
import { Minimap } from "./components/Minimap";

const GRID_SIZE = 24;
const MIN_WIDTH = 40;
const MIN_HEIGHT = 24;

interface MoveState {
  ids: string[];
  start: Point;
  originals: Map<string, { x: number; y: number }>;
}

interface ResizeState {
  id: string;
  handle: ResizeHandle;
  start: Point;
  original: { x: number; y: number; width: number; height: number };
}

interface MarqueeState {
  start: Point;
  current: Point;
  additive: boolean;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

function normalizeRect(a: Point, b: Point): Rect {
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    right: Math.max(a.x, b.x),
    bottom: Math.max(a.y, b.y),
  };
}

function intersects(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function pointInRect(point: Point, rect: Rect): boolean {
  return (
    point.x >= rect.left &&
    point.x <= rect.right &&
    point.y >= rect.top &&
    point.y <= rect.bottom
  );
}

const CARDINALITY_ORDER: Cardinality[] = ["1", "N", "M", "0..1", "1..N", "0..N"];

function getConnectionPreview(
  nodes: DiagramNode[],
  preview: { fromId: string; point: Point } | null,
) {
  if (!preview) return null;
  const from = nodes.find((node) => node.id === preview.fromId);
  if (!from) return null;

  const start = lineRectIntersection(
    { x: from.x, y: from.y },
    preview.point,
    getNodeBounds(from),
  );
  return { start, end: preview.point };
}

function resizeNode(
  original: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  dx: number,
  dy: number,
) {
  const left = original.x - original.width / 2;
  const top = original.y - original.height / 2;
  const right = original.x + original.width / 2;
  const bottom = original.y + original.height / 2;

  const newLeft = handle.includes("w")
    ? Math.min(left + dx, right - MIN_WIDTH)
    : left;
  const newRight = handle.includes("e")
    ? Math.max(right + dx, left + MIN_WIDTH)
    : right;
  const newTop = handle.includes("n")
    ? Math.min(top + dy, bottom - MIN_HEIGHT)
    : top;
  const newBottom = handle.includes("s")
    ? Math.max(bottom + dy, top + MIN_HEIGHT)
    : bottom;

  return {
    x: (newLeft + newRight) / 2,
    y: (newTop + newBottom) / 2,
    width: newRight - newLeft,
    height: newBottom - newTop,
  };
}

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(containerRef);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [panning, setPanning] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingConnection, setPendingConnection] = useState<string | null>(null);
  const [connectionPreview, setConnectionPreview] = useState<{
    fromId: string;
    point: Point;
  } | null>(null);
  const [marquee, setMarquee] = useState<MarqueeState | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [guides, setGuides] = useState<{
    vertical: number[];
    horizontal: number[];
  }>({ vertical: [], horizontal: [] });

  const diagram = useDiagramStore((state) => state.diagram);
  const tool = useDiagramStore((state) => state.tool);
  const selectedIds = useDiagramStore((state) => state.selectedIds);
  const selectedEdgeIds = useDiagramStore((state) => state.selectedEdgeIds);
  const canUndo = useDiagramStore((state) => state.past.length > 0);
  const canRedo = useDiagramStore((state) => state.future.length > 0);

  useCanvasKeyboard();

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const pointer = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };

      setCamera((current) => {
        if (event.ctrlKey || event.metaKey) {
          const factor = Math.exp(-event.deltaY * 0.002);
          return zoomAt(current, pointer, current.zoom * factor);
        }
        return {
          ...current,
          x: current.x - event.deltaX,
          y: current.y - event.deltaY,
        };
      });
    };

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || isEditableTarget(event.target)) return;
      event.preventDefault();
      setSpacePressed(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpacePressed(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setEditingId(null);
      setPendingConnection(null);
      setConnectionPreview(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const dragDepthRef = useRef(0);

  const hasFiles = (event: ReactDragEvent<HTMLDivElement>) =>
    Array.from(event.dataTransfer.types).includes("Files");

  const handleDragEnter = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDropActive(true);
  };

  const handleDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDropActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void importSchemaFile(file);
  };

  const panRef = useRef<{
    pointerId: number;
    start: Point;
    camera: Camera;
  } | null>(null);
  const moveRef = useRef<MoveState | null>(null);
  const resizeRef = useRef<ResizeState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);

  const pointerPosition = (clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    return {
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    };
  };

  const placeNode = (kind: NodeKind, point: Point) => {
    const state = useDiagramStore.getState();
    const id = state.addNode({
      kind,
      x: snapToGrid(point.x),
      y: snapToGrid(point.y),
    });
    state.setSelectedIds([id]);
  };

  const handleConnectorClick = (id: string) => {
    if (!pendingConnection) {
      setPendingConnection(id);
      return;
    }
    if (pendingConnection === id) {
      setPendingConnection(null);
      return;
    }
    useDiagramStore.getState().addEdge({ from: pendingConnection, to: id });
    setPendingConnection(null);
  };

  const handleSelectEdge = (id: string) => {
    useDiagramStore.getState().setSelectedEdgeIds([id]);
  };

  const handleCycleCardinality = (edgeId: string, end: "from" | "to") => {
    const state = useDiagramStore.getState();
    const edge = state.diagram.edges.find((item) => item.id === edgeId);
    if (!edge) return;

    const current = end === "from" ? edge.fromCardinality : edge.toCardinality;
    const index = current ? CARDINALITY_ORDER.indexOf(current) : -1;
    const next = CARDINALITY_ORDER[(index + 1) % CARDINALITY_ORDER.length];

    state.updateEdge(
      edgeId,
      end === "from"
        ? { fromCardinality: next }
        : { toCardinality: next },
    );
  };

  const handleConnectStart = (
    node: DiagramNode,
    event: ReactPointerEvent<SVGGElement>,
  ) => {
    const world = screenToWorld(
      camera,
      pointerPosition(event.clientX, event.clientY),
    );
    setPendingConnection(node.id);
    setConnectionPreview({ fromId: node.id, point: world });
  };

  const handleNodePointerDown =
    (node: DiagramNode) => (event: ReactPointerEvent<SVGGElement>) => {
      event.stopPropagation();
      const state = useDiagramStore.getState();

      if (state.tool === "eraser") {
        state.deleteNodes([node.id]);
        return;
      }
      if (state.tool === "connector") {
        handleConnectorClick(node.id);
        return;
      }
      if (state.tool !== "select" && !isNodeTool(state.tool)) return;

      const selected = state.selectedIds;
      let next: string[];
      if (event.shiftKey) {
        next = selected.includes(node.id)
          ? selected.filter((selectedId) => selectedId !== node.id)
          : [...selected, node.id];
      } else if (!selected.includes(node.id)) {
        next = [node.id];
      } else {
        next = selected;
      }
      state.setSelectedIds(next);
      state.beginTransient();

      const world = screenToWorld(
        camera,
        pointerPosition(event.clientX, event.clientY),
      );
      const originals = new Map<string, { x: number; y: number }>();
      next.forEach((id) => {
        const found = state.diagram.nodes.find((item) => item.id === id);
        if (found) originals.set(id, { x: found.x, y: found.y });
      });
      moveRef.current = { ids: next, start: world, originals };
    };

  const handleNodeDoubleClick =
    (node: DiagramNode) => (event: ReactPointerEvent<SVGGElement>) => {
      event.stopPropagation();
      if (useDiagramStore.getState().tool !== "select") return;
      setEditingId(node.id);
      setDraft(node.label);
    };

  const handleResizeStart =
    (node: DiagramNode, handle: ResizeHandle, event: ReactPointerEvent<SVGGElement>) => {
      event.stopPropagation();
      useDiagramStore.getState().beginTransient();
      const world = screenToWorld(
        camera,
        pointerPosition(event.clientX, event.clientY),
      );
      resizeRef.current = {
        id: node.id,
        handle,
        start: world,
        original: {
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
        },
      };
    };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button === 2) return;

    const state = useDiagramStore.getState();
    const world = screenToWorld(
      camera,
      pointerPosition(event.clientX, event.clientY),
    );

    const panRequested =
      event.button === 1 || spacePressed || state.tool === "pan";
    if (panRequested) {
      event.preventDefault();
      containerRef.current?.setPointerCapture(event.pointerId);
      panRef.current = {
        pointerId: event.pointerId,
        start: pointerPosition(event.clientX, event.clientY),
        camera,
      };
      setPanning(true);
      return;
    }

    if (isNodeTool(state.tool)) {
      placeNode(state.tool, world);
      return;
    }

    if (state.tool === "connector") {
      setPendingConnection(null);
      return;
    }

    if (state.tool === "eraser") return;

    const marqueeState: MarqueeState = {
      start: world,
      current: world,
      additive: event.shiftKey,
    };
    marqueeRef.current = marqueeState;
    setMarquee(marqueeState);
    if (!event.shiftKey) state.setSelectedIds([]);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const position = pointerPosition(event.clientX, event.clientY);

    if (connectionPreview) {
      setConnectionPreview({
        ...connectionPreview,
        point: screenToWorld(camera, position),
      });
      return;
    }

    if (panRef.current) {
      const pan = panRef.current;
      setCamera({
        ...pan.camera,
        x: pan.camera.x + (position.x - pan.start.x),
        y: pan.camera.y + (position.y - pan.start.y),
      });
      return;
    }

    if (moveRef.current) {
      const world = screenToWorld(camera, position);
      const { ids, start, originals } = moveRef.current;
      const dx = world.x - start.x;
      const dy = world.y - start.y;
      const state = useDiagramStore.getState();
      const dragged = new Set(ids);
      const others = state.diagram.nodes.filter((node) => !dragged.has(node.id));

      const proposed = ids
        .map((id) => {
          const original = originals.get(id);
          const node = state.diagram.nodes.find((item) => item.id === id);
          if (!original || !node) return null;
          const box = getNodeBounds(node);
          return {
            left: box.left + dx,
            top: box.top + dy,
            right: box.right + dx,
            bottom: box.bottom + dy,
          };
        })
        .filter((box): box is Rect => box !== null);

      if (proposed.length === 0) return;

      const group: Rect = {
        left: Math.min(...proposed.map((box) => box.left)),
        top: Math.min(...proposed.map((box) => box.top)),
        right: Math.max(...proposed.map((box) => box.right)),
        bottom: Math.max(...proposed.map((box) => box.bottom)),
      };

      const snapped = snapBoundsToGuides(group, others, GRID_SIZE, 8 / camera.zoom);
      const shiftX = snapped.bounds.left - group.left;
      const shiftY = snapped.bounds.top - group.top;

      ids.forEach((id) => {
        const original = originals.get(id);
        if (original) {
          state.updateNode(id, {
            x: original.x + dx + shiftX,
            y: original.y + dy + shiftY,
          });
        }
      });

      setGuides({
        vertical: snapped.vertical,
        horizontal: snapped.horizontal,
      });
      return;
    }

    if (resizeRef.current) {
      const world = screenToWorld(camera, position);
      const { id, handle, start, original } = resizeRef.current;
      const next = resizeNode(
        original,
        handle,
        world.x - start.x,
        world.y - start.y,
      );
      const bounds = {
        left: next.x - next.width / 2,
        top: next.y - next.height / 2,
        right: next.x + next.width / 2,
        bottom: next.y + next.height / 2,
      };
      const snapped = snapBoundsToGrid(bounds, GRID_SIZE, MIN_WIDTH, MIN_HEIGHT);
      useDiagramStore.getState().updateNode(id, {
        x: (snapped.left + snapped.right) / 2,
        y: (snapped.top + snapped.bottom) / 2,
        width: snapped.right - snapped.left,
        height: snapped.bottom - snapped.top,
      });
      return;
    }

    if (marqueeRef.current) {
      const next: MarqueeState = {
        ...marqueeRef.current,
        current: screenToWorld(camera, position),
      };
      marqueeRef.current = next;
      setMarquee(next);

      const rect = normalizeRect(next.start, next.current);
      const ids = useDiagramStore.getState().diagram.nodes
        .filter((node) => intersects(getNodeBounds(node), rect))
        .map((node) => node.id);
      const state = useDiagramStore.getState();
      state.setSelectedIds(
        next.additive
          ? Array.from(new Set([...state.selectedIds, ...ids]))
          : ids,
      );
    }
  };

  const endGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    useDiagramStore.getState().endTransient();
    if (panRef.current?.pointerId === event.pointerId) {
      panRef.current = null;
      setPanning(false);
    }
    moveRef.current = null;
    resizeRef.current = null;
    setGuides({ vertical: [], horizontal: [] });
    if (marqueeRef.current) {
      marqueeRef.current = null;
      setMarquee(null);
    }
    if (connectionPreview) {
      const world = screenToWorld(
        camera,
        pointerPosition(event.clientX, event.clientY),
      );
      const target = useDiagramStore.getState().diagram.nodes.find(
        (node) =>
          node.id !== connectionPreview.fromId &&
          pointInRect(world, getNodeBounds(node)),
      );
      if (target) {
        useDiagramStore.getState().addEdge({
          from: connectionPreview.fromId,
          to: target.id,
        });
      }
      setConnectionPreview(null);
      setPendingConnection(null);
    }
  };

  const bounds = useMemo(() => {
    if (diagram.nodes.length === 0) return null;
    const boxes = diagram.nodes.map(getNodeBounds);

    return {
      left: Math.min(...boxes.map((box) => box.left)),
      top: Math.min(...boxes.map((box) => box.top)),
      right: Math.max(...boxes.map((box) => box.right)),
      bottom: Math.max(...boxes.map((box) => box.bottom)),
    };
  }, [diagram.nodes]);

  const zoomBy = (factor: number) => {
    setCamera((current) =>
      zoomAt(
        current,
        { x: size.width / 2, y: size.height / 2 },
        current.zoom * factor,
      ),
    );
  };

  const resetZoom = () => {
    setCamera({ x: 0, y: 0, zoom: 1 });
  };

  const fitToContent = () => {
    setCamera(fitCamera(bounds, size));
  };

  const worldRect = getVisibleWorldRect(camera, size);
  const gridLeft = Math.floor(worldRect.left / GRID_SIZE) * GRID_SIZE;
  const gridTop = Math.floor(worldRect.top / GRID_SIZE) * GRID_SIZE;
  const gridRight =
    Math.ceil((worldRect.left + worldRect.width) / GRID_SIZE) * GRID_SIZE;
  const gridBottom =
    Math.ceil((worldRect.top + worldRect.height) / GRID_SIZE) * GRID_SIZE;

  const editingNode = editingId
    ? diagram.nodes.find((node) => node.id === editingId) ?? null
    : null;
  const editingScreen = editingNode
    ? worldToScreen(camera, editingNode)
    : null;

  const commitEdit = () => {
    if (editingNode && draft.trim()) {
      useDiagramStore.getState().updateNode(editingNode.id, {
        label: draft.trim(),
      });
    }
    setEditingId(null);
  };

  const cursor = panning
    ? "cursor-grabbing"
    : spacePressed || tool === "pan"
      ? "cursor-grab"
      : tool === "select"
        ? "cursor-default"
        : tool === "eraser"
          ? "cursor-cell"
          : "cursor-crosshair";

  const nodeCursor =
    tool === "select" ? "move" : tool === "eraser" ? "pointer" : "default";

  const connectionPreviewEndpoints = getConnectionPreview(
    diagram.nodes,
    connectionPreview,
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        "bg-background relative h-dvh w-full touch-none overflow-hidden select-none",
        cursor,
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onContextMenu={(event) => event.preventDefault()}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <svg data-canvas="true" className="absolute inset-0 h-full w-full">
        <defs>
          <pattern
            id="canvas-grid"
            width={GRID_SIZE}
            height={GRID_SIZE}
            patternUnits="userSpaceOnUse"
          >
            <circle cx={1.2} cy={1.2} r={1.2} fill="#2a2a31" />
          </pattern>
        </defs>
        <g
          transform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`}
        >
          <rect
            x={gridLeft}
            y={gridTop}
            width={gridRight - gridLeft}
            height={gridBottom - gridTop}
            fill="url(#canvas-grid)"
          />

          <EdgesLayer
            nodes={diagram.nodes}
            edges={diagram.edges}
            selectedEdgeIds={selectedEdgeIds}
            onSelectEdge={handleSelectEdge}
            onCycleCardinality={handleCycleCardinality}
          />

          {connectionPreviewEndpoints && (
            <line
              data-ui="true"
              x1={connectionPreviewEndpoints.start.x}
              y1={connectionPreviewEndpoints.start.y}
              x2={connectionPreviewEndpoints.end.x}
              y2={connectionPreviewEndpoints.end.y}
              stroke="var(--color-accent)"
              strokeWidth={1.5}
              strokeDasharray="5 4"
              pointerEvents="none"
            />
          )}

          {guides.vertical.map((x) => (
            <line
              key={`guide-v-${x}`}
              x1={x}
              y1={gridTop}
              x2={x}
              y2={gridBottom}
              stroke="var(--color-accent)"
              strokeWidth={1}
              strokeDasharray="4 4"
              pointerEvents="none"
            />
          ))}
          {guides.horizontal.map((y) => (
            <line
              key={`guide-h-${y}`}
              x1={gridLeft}
              y1={y}
              x2={gridRight}
              y2={y}
              stroke="var(--color-accent)"
              strokeWidth={1}
              strokeDasharray="4 4"
              pointerEvents="none"
            />
          ))}

          {diagram.nodes.map((node) => (
            <NodeShape
              key={node.id}
              node={node}
              selected={selectedIds.includes(node.id)}
              pending={pendingConnection === node.id}
              cursor={nodeCursor}
              connectionHandles={tool === "connector"}
              onPointerDown={handleNodePointerDown(node)}
              onDoubleClick={handleNodeDoubleClick(node)}
              onResizeStart={(handle, event) =>
                handleResizeStart(node, handle, event)
              }
              onConnectStart={(event) => handleConnectStart(node, event)}
            />
          ))}

          {marquee && (
            <rect
              data-ui="true"
              x={Math.min(marquee.start.x, marquee.current.x)}
              y={Math.min(marquee.start.y, marquee.current.y)}
              width={Math.abs(marquee.current.x - marquee.start.x)}
              height={Math.abs(marquee.current.y - marquee.start.y)}
              fill="var(--color-accent-soft)"
              stroke="var(--color-accent)"
              strokeWidth={1}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(0_0_0/0.4)_100%)]" />

      {dropActive && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-background/70 backdrop-blur-[1px]">
          <div className="rounded-2xl border-2 border-dashed border-accent bg-raised/80 px-8 py-6 text-center shadow-2xl shadow-black/40">
            <p className="text-sm font-medium text-foreground">
              Suelta el archivo para importar el schema
            </p>
            <p className="mt-1 text-xs text-muted">
              Prisma (.prisma) o Drizzle (.ts)
            </p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute top-5 left-5">
        <Logo />
      </div>
      <SaveIndicator />

      {pendingConnection && (
        <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 rounded-full border border-line bg-raised/80 px-3 py-1.5 text-xs text-muted shadow-lg shadow-black/20 backdrop-blur">
          Conector: selecciona el elemento destino
        </div>
      )}

      <Toolbar />
      <PropertiesPanel />

      <div className="pointer-events-none absolute bottom-5 left-5 rounded-lg border border-line bg-raised/70 px-3 py-2 text-xs text-muted backdrop-blur">
        <span className="font-medium text-foreground">Espacio</span> + arrastrar
        para mover · <span className="font-medium text-foreground">Ctrl</span> +
        rueda para zoom · <span className="font-medium text-foreground">Doble clic</span>{" "}
        para renombrar
      </div>

      <ZoomControls
        zoom={camera.zoom}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => useDiagramStore.getState().undo()}
        onRedo={() => useDiagramStore.getState().redo()}
        onZoomIn={() => zoomBy(1.2)}
        onZoomOut={() => zoomBy(1 / 1.2)}
        onReset={resetZoom}
        onFit={fitToContent}
      />

      <Minimap
        camera={camera}
        canvasSize={size}
        onCameraChange={setCamera}
      />

      {editingNode && editingScreen && (
        <input
          autoFocus
          value={draft}
          onPointerDown={(event) => event.stopPropagation()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitEdit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitEdit();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setEditingId(null);
            }
          }}
          style={{
            position: "absolute",
            left: editingScreen.x,
            top: editingScreen.y,
            transform: "translate(-50%, -50%)",
            width: Math.max(120, editingNode.width * camera.zoom),
            fontSize: Math.max(12, 14 * camera.zoom),
          }}
          className="bg-surface text-foreground z-10 rounded-md border border-accent px-2 py-1 text-center shadow-lg outline-none"
        />
      )}
    </div>
  );
}
