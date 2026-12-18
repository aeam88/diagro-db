"use client";

import { getNodeBounds } from "@/features/diagrams/model";

import { useDiagramStore } from "./store";

const PADDING = 48;

function sanitizeName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñü._-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "diagrama";
}

export function contentBounds() {
  const nodes = useDiagramStore.getState().diagram.nodes;
  if (nodes.length === 0) return null;

  const boxes = nodes.map(getNodeBounds);
  return {
    left: Math.min(...boxes.map((box) => box.left)) - PADDING,
    top: Math.min(...boxes.map((box) => box.top)) - PADDING,
    right: Math.max(...boxes.map((box) => box.right)) + PADDING,
    bottom: Math.max(...boxes.map((box) => box.bottom)) + PADDING,
  };
}

function inlineCssVariables(svg: string): string {
  const computed = getComputedStyle(document.documentElement);
  const pattern = /var\((--color-[a-z-]+)\)/g;

  return svg.replace(pattern, (match, name: string) => {
    const value = computed.getPropertyValue(name).trim();
    return value || match;
  });
}

function buildExportSvg(): { svg: string; width: number; height: number } | null {
  const source = document.querySelector<SVGSVGElement>("svg[data-canvas]");
  const bounds = contentBounds();
  if (!source || !bounds) return null;

  const clone = source.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.removeAttribute("class");
  clone.removeAttribute("style");

  clone.querySelectorAll("rect[fill='url(#canvas-grid)']").forEach((node) => {
    node.remove();
  });
  clone.querySelectorAll("[data-ui]").forEach((node) => node.remove());

  const group = clone.querySelector("g");
  group?.removeAttribute("transform");

  const width = Math.max(1, Math.round(bounds.right - bounds.left));
  const height = Math.max(1, Math.round(bounds.bottom - bounds.top));

  const background = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "rect",
  );
  background.setAttribute("x", String(bounds.left));
  background.setAttribute("y", String(bounds.top));
  background.setAttribute("width", String(width));
  background.setAttribute("height", String(height));
  background.setAttribute("fill", "var(--color-background)");
  group?.insertBefore(background, group.firstChild);

  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("viewBox", `${bounds.left} ${bounds.top} ${width} ${height}`);
  clone.setAttribute(
    "font-family",
    "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  );

  return { svg: inlineCssVariables(new XMLSerializer().serializeToString(clone)), width, height };
}

function triggerDownload(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function downloadCanvasSvg(): boolean {
  const built = buildExportSvg();
  if (!built) return false;

  const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${sanitizeName(useDiagramStore.getState().diagram.name)}.svg`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function downloadCanvasPng(scale = 2): Promise<boolean> {
  const built = buildExportSvg();
  if (!built) return false;

  const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  try {
    const image = new Image();
    image.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("No se pudo rasterizar el SVG"));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = built.width * scale;
    canvas.height = built.height * scale;
    const context = canvas.getContext("2d");
    if (!context) return false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const png = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!png) return false;

    const pngUrl = URL.createObjectURL(png);
    triggerDownload(
      pngUrl,
      `${sanitizeName(useDiagramStore.getState().diagram.name)}.png`,
    );
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}
