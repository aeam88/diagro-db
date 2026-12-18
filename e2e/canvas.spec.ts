import { expect, test } from "@playwright/test";

test("el lienzo carga con la barra de herramientas y el enlace al panel", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.locator("svg[data-canvas]")).toBeVisible();
  await expect(page.getByRole("link", { name: "Panel" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Entidad", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar" })).toBeVisible();
});

test("coloca una entidad y muestra el minimapa", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Entidad", exact: true }).click();

  const canvas = page.locator("svg[data-canvas]");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("El lienzo no tiene tamaño");

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect(
    page.locator("svg[data-canvas] text", { hasText: "Entidad" }),
  ).toBeVisible();
  await expect(
    page.locator("[aria-label='Minimapa del diagrama']"),
  ).toBeVisible();
});

test("exporta el lienzo como SVG y PNG", async ({ page }) => {
  await page.goto("/");

  // Coloca una entidad para que haya contenido que exportar.
  await page.getByRole("button", { name: "Entidad", exact: true }).click();
  const canvas = page.locator("svg[data-canvas]");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("El lienzo no tiene tamaño");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.getByRole("button", { name: "Seleccionar", exact: true }).click();

  await page.getByRole("button", { name: "Imagen", exact: true }).click();

  const svgDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar SVG" }).click();
  const svgDownload = await svgDownloadPromise;
  expect(svgDownload.suggestedFilename()).toBe("diagrama-sin-título.svg");

  await page.getByRole("button", { name: "Imagen", exact: true }).click();
  const pngDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar PNG" }).click();
  const pngDownload = await pngDownloadPromise;
  expect(pngDownload.suggestedFilename()).toBe("diagrama-sin-título.png");
});
