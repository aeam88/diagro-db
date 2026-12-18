export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Cámara del lienzo: traslación en píxeles de pantalla y zoom. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(camera: Camera, point: Point): Point {
  return {
    x: (point.x - camera.x) / camera.zoom,
    y: (point.y - camera.y) / camera.zoom,
  };
}

export function worldToScreen(camera: Camera, point: Point): Point {
  return {
    x: point.x * camera.zoom + camera.x,
    y: point.y * camera.zoom + camera.y,
  };
}

/** Rectángulo del mundo visible, en coordenadas de mundo. */
export function getVisibleWorldRect(camera: Camera, size: Size) {
  const topLeft = screenToWorld(camera, { x: 0, y: 0 });
  const bottomRight = screenToWorld(camera, {
    x: size.width,
    y: size.height,
  });

  return {
    left: topLeft.x,
    top: topLeft.y,
    width: bottomRight.x - topLeft.x,
    height: bottomRight.y - topLeft.y,
  };
}

/** Aplica zoom manteniendo fijo el punto del mundo que está bajo `pointer`. */
export function zoomAt(camera: Camera, pointer: Point, nextZoom: number): Camera {
  const zoom = clampZoom(nextZoom);
  const world = screenToWorld(camera, pointer);

  return {
    zoom,
    x: pointer.x - world.x * zoom,
    y: pointer.y - world.y * zoom,
  };
}

/** Cámara que encaja los límites dados (o vuelve al origen si no hay contenido). */
export function fitCamera(bounds: Bounds | null, size: Size, padding = 96): Camera {
  const origin: Camera = { x: 0, y: 0, zoom: 1 };

  if (!bounds || bounds.right <= bounds.left || bounds.bottom <= bounds.top) {
    return origin;
  }

  const width = bounds.right - bounds.left;
  const height = bounds.bottom - bounds.top;
  const zoom = clampZoom(
    Math.min(
      (size.width - padding * 2) / width,
      (size.height - padding * 2) / height,
    ),
  );
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;

  return {
    zoom,
    x: size.width / 2 - centerX * zoom,
    y: size.height / 2 - centerY * zoom,
  };
}
