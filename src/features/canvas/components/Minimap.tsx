"use client";

import { useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";

import { getNodeBounds, type DiagramNode } from "@/features/diagrams/model";

import { getVisibleWorldRect, type Camera, type Point, type Size } from "../camera";
import { useDiagramStore } from "../store";

interface MinimapProps {
  camera: Camera;
  canvasSize: Size;
  width?: number;
  height?: number;
  onCameraChange: (camera: Camera) => void;
}

const PADDING = 40;

export function Minimap({
  camera,
  canvasSize,
  width = 176,
  height = 112,
  onCameraChange,
}: MinimapProps) {
  const nodes = useDiagramStore((state) => state.diagram.nodes);
  const draggingRef = useRef(false);

  const bounds = useMemo(() => {
    if (nodes.length === 0) return null;
    const boxes = nodes.map(getNodeBounds);
    return {
      left: Math.min(...boxes.map((box) => box.left)) - PADDING,
      top: Math.min(...boxes.map((box) => box.top)) - PADDING,
      right: Math.max(...boxes.map((box) => box.right)) + PADDING,
      bottom: Math.max(...boxes.map((box) => box.bottom)) + PADDING,
    };
  }, [nodes]);

  if (!bounds) return null;

  const worldWidth = bounds.right - bounds.left;
  const worldHeight = bounds.bottom - bounds.top;
  const scale = Math.min(width / worldWidth, height / worldHeight);
  const offsetX = (width - worldWidth * scale) / 2 - bounds.left * scale;
  const offsetY = (height - worldHeight * scale) / 2 - bounds.top * scale;

  const visible = getVisibleWorldRect(camera, canvasSize);
  const viewport = {
    x: visible.left * scale + offsetX,
    y: visible.top * scale + offsetY,
    width: visible.width * scale,
    height: visible.height * scale,
  };

  const centerOn = (miniX: number, miniY: number) => {
    const world = {
      x: (miniX - offsetX) / scale,
      y: (miniY - offsetY) / scale,
    };
    onCameraChange({
      ...camera,
      x: canvasSize.width / 2 - world.x * camera.zoom,
      y: canvasSize.height / 2 - world.y * camera.zoom,
    });
  };

  const localPoint = (event: ReactPointerEvent<SVGSVGElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    const point = localPoint(event);
    centerOn(point.x, point.y);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    event.stopPropagation();
    const point = localPoint(event);
    centerOn(point.x, point.y);
  };

  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    draggingRef.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <div
      className="absolute top-20 left-5 overflow-hidden rounded-xl border border-line bg-raised/80 shadow-lg shadow-black/30 backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Minimapa del diagrama"
        className="block cursor-crosshair"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {nodes.map((node: DiagramNode) => {
          const box = getNodeBounds(node);
          return (
            <rect
              key={node.id}
              x={box.left * scale + offsetX}
              y={box.top * scale + offsetY}
              width={Math.max(2, box.right - box.left) * scale}
              height={Math.max(2, box.bottom - box.top) * scale}
              rx={1.5}
              fill="var(--color-line-strong)"
            />
          );
        })}
        <rect
          x={viewport.x}
          y={viewport.y}
          width={viewport.width}
          height={viewport.height}
          fill="var(--color-accent-soft)"
          stroke="var(--color-accent)"
          strokeWidth={1.5}
          rx={2}
          pointerEvents="none"
        />
      </svg>
    </div>
  );
}
