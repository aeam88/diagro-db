"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Logo } from "@/components/Logo";
import { getNodeBounds } from "@/features/diagrams/model";
import { cn } from "@/lib/utils";

import {
  fitCamera,
  getVisibleWorldRect,
  zoomAt,
  type Camera,
  type Point,
} from "./camera";
import { useElementSize } from "./hooks/useElementSize";
import { useDiagramStore } from "./store";
import { ZoomControls } from "./ZoomControls";

const GRID_SIZE = 24;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(containerRef);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [panning, setPanning] = useState(false);

  const diagram = useDiagramStore((state) => state.diagram);
  const tool = useDiagramStore((state) => state.tool);

  // Rueda: Ctrl/Cmd hace zoom al cursor; sin modificadores, desplaza.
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

  // Barra espaciadora para desplazar el lienzo.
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

  const panRef = useRef<{
    pointerId: number;
    start: Point;
    camera: Camera;
  } | null>(null);

  const pointerPosition = (
    event: ReactPointerEvent<HTMLDivElement>,
  ): Point => {
    const rect = containerRef.current?.getBoundingClientRect();
    return {
      x: event.clientX - (rect?.left ?? 0),
      y: event.clientY - (rect?.top ?? 0),
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button === 2) return;

    const panRequested = event.button === 1 || spacePressed || tool === "pan";
    if (!panRequested) return;

    event.preventDefault();
    containerRef.current?.setPointerCapture(event.pointerId);
    panRef.current = {
      pointerId: event.pointerId,
      start: pointerPosition(event),
      camera,
    };
    setPanning(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;

    const position = pointerPosition(event);
    setCamera({
      ...pan.camera,
      x: pan.camera.x + (position.x - pan.start.x),
      y: pan.camera.y + (position.y - pan.start.y),
    });
  };

  const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panRef.current?.pointerId !== event.pointerId) return;
    panRef.current = null;
    setPanning(false);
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

  const cursor = panning
    ? "cursor-grabbing"
    : spacePressed || tool === "pan"
      ? "cursor-grab"
      : "cursor-default";

  return (
    <div
      ref={containerRef}
      className={cn(
        "bg-background relative h-dvh w-full touch-none overflow-hidden select-none",
        cursor,
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
      onContextMenu={(event) => event.preventDefault()}
    >
      <svg className="absolute inset-0 h-full w-full">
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
        </g>
      </svg>

      {/* Viñeta suave en los bordes. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(0_0_0/0.4)_100%)]" />

      {/* Marca. */}
      <div className="pointer-events-none absolute top-5 left-5">
        <Logo />
      </div>

      {/* Ayuda. */}
      <div className="absolute bottom-5 left-5 rounded-lg border border-line bg-raised/70 px-3 py-2 text-xs text-muted backdrop-blur">
        <span className="font-medium text-foreground">Espacio</span> + arrastrar
        para mover · <span className="font-medium text-foreground">Ctrl</span> +
        rueda para zoom
      </div>

      <ZoomControls
        zoom={camera.zoom}
        onZoomIn={() => zoomBy(1.2)}
        onZoomOut={() => zoomBy(1 / 1.2)}
        onReset={resetZoom}
        onFit={fitToContent}
      />
    </div>
  );
}
