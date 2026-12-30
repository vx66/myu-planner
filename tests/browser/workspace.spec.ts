import { test, expect } from "@playwright/test";
test("login, tarea, persistencia y navegación responsive", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await page.getByLabel("Nombre de usuario").fill("testmyu");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.TEST_PASSWORD!);
  await page.getByRole("button", { name: "Entrar a mi espacio" }).click();
  await expect(page.getByRole("heading", { name: /Test Myu/ })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Reducir cinco minutos" }).click();
  await expect(page.getByRole("timer")).toHaveText("25:00");
  await page.getByRole("button", { name: "Comenzar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pausar", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pausar", exact: true }).click();
  await page.getByRole("button", { name: "Reiniciar temporizador" }).click();
  await expect(page.getByRole("timer")).toHaveText("25:00");
  await page
    .getByRole("textbox", { name: "Agregar tarea para hoy" })
    .fill("Organizar referencias de cosplay");
  await page.getByRole("button", { name: "Guardar tarea para hoy" }).click();
  await expect(
    page.getByRole("textbox", { name: "Agregar tarea para hoy" }),
  ).toHaveValue("");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/home-desktop-light.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Nueva tarea", exact: true }).click();
  await page
    .getByLabel("Título", { exact: true })
    .fill("Tarea desde navegador");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.goto("/tasks");
  await expect(
    page.getByRole("heading", { name: "Tarea desde navegador" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tarea desde navegador" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/tasks-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Cambiar tema" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tarea desde navegador" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: "test-results/tasks-dark.png",
    fullPage: true,
  });
  await page.goto("/calendar");
  await expect(
    page.getByRole("heading", { name: "Tu calendario" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/calendar-desktop-dark.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: /\+ \d+ más/ })
    .first()
    .click();
  await expect(page.getByLabel("Vista del calendario")).toHaveValue("day");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Test Myu/ })).toBeVisible();
  await page.screenshot({
    path: "test-results/home-mobile.png",
    fullPage: true,
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await page.getByRole("button", { name: "Abrir navegación" }).click();
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Calendario", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tu calendario" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
