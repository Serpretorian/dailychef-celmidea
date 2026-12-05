/**
 * Recipe schema validation. Every recipe in data/recipes.json must pass this
 * so the app never renders a step that cannot be executed on the real panel.
 */

import {
  CATEGORIES,
  CONFIDENCES,
  DEVICE,
  DIFFICULTIES,
  RISKS,
  isDeviceFunction,
} from "./device.js";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(recipe, message) {
  const id = recipe && recipe.id ? `"${recipe.id}"` : "(sin id)";
  throw new Error(`Receta ${id}: ${message}`);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateRecipe(recipe) {
  if (!isPlainObject(recipe)) throw new Error("La receta no es un objeto.");

  if (typeof recipe.id !== "string" || !SLUG_RE.test(recipe.id)) {
    fail(recipe, "id inválido (se espera slug en minúsculas, ej. 'arroz-blanco').");
  }
  if (typeof recipe.title !== "string" || recipe.title.trim() === "") {
    fail(recipe, "falta el título.");
  }
  if (!CATEGORIES.includes(recipe.category)) {
    fail(recipe, `categoría inválida (${recipe.category}).`);
  }
  if (!Number.isInteger(recipe.servings) || recipe.servings <= 0) {
    fail(recipe, "servings debe ser un entero positivo.");
  }
  if (!DIFFICULTIES.includes(recipe.difficulty)) {
    fail(recipe, `difficulty inválida (${recipe.difficulty}).`);
  }
  if (!Number.isInteger(recipe.totalMinutes) || recipe.totalMinutes <= 0) {
    fail(recipe, "totalMinutes debe ser un entero positivo.");
  }
  if (!Array.isArray(recipe.tags) || recipe.tags.some((t) => typeof t !== "string")) {
    fail(recipe, "tags debe ser un arreglo de strings.");
  }

  const risk = recipe.risk ?? null;
  if (risk !== null && !RISKS.includes(risk)) {
    fail(recipe, `risk inválido (${risk}).`);
  }

  if (recipe.confidence != null && !CONFIDENCES.includes(recipe.confidence)) {
    fail(recipe, `confidence inválida (${recipe.confidence}).`);
  }

  if (!isPlainObject(recipe.source)) {
    fail(recipe, "falta source.");
  }
  if (!["original", "comunitaria", "adaptada", "usuario"].includes(recipe.source.kind)) {
    fail(recipe, `source.kind inválido (${recipe.source.kind}).`);
  }
  if (typeof recipe.source.name !== "string" || recipe.source.name.trim() === "") {
    fail(recipe, "source.name es obligatorio.");
  }
  if (recipe.source.url != null && typeof recipe.source.url !== "string") {
    fail(recipe, "source.url debe ser string o null.");
  }

  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
    fail(recipe, "ingredients debe ser un arreglo no vacío.");
  }
  recipe.ingredients.forEach((ing, index) => {
    const where = `ingrediente #${index + 1}`;
    if (!isPlainObject(ing)) fail(recipe, `${where} no es un objeto.`);
    if (typeof ing.item !== "string" || ing.item.trim() === "") {
      fail(recipe, `${where} sin item.`);
    }
    if (ing.qty != null && typeof ing.qty !== "string") fail(recipe, `${where}: qty debe ser string.`);
    if (ing.unit != null && typeof ing.unit !== "string") fail(recipe, `${where}: unit debe ser string.`);
    if (ing.group != null && typeof ing.group !== "string") fail(recipe, `${where}: group debe ser string.`);
  });

  if (!Array.isArray(recipe.steps) || recipe.steps.length === 0) {
    fail(recipe, "steps debe ser un arreglo no vacío.");
  }
  recipe.steps.forEach((step, index) => {
    const where = `paso #${index + 1}`;
    if (!isPlainObject(step)) fail(recipe, `${where} no es un objeto.`);
    if (typeof step.text !== "string" || step.text.trim() === "") {
      fail(recipe, `${where} sin texto.`);
    }
    if (step.tip != null && typeof step.tip !== "string") {
      fail(recipe, `${where}: tip debe ser string o null.`);
    }
    if (step.timer != null && typeof step.timer !== "boolean") {
      fail(recipe, `${where}: timer debe ser booleano.`);
    }

    const device = step.device ?? {};
    if (!isPlainObject(device)) fail(recipe, `${where}: device debe ser objeto.`);

    if (!isDeviceFunction(device.function ?? null)) {
      fail(recipe, `${where}: función "${device.function}" no existe en el panel.`);
    }
    if (device.timeMinutes != null && (!Number.isFinite(device.timeMinutes) || device.timeMinutes <= 0)) {
      fail(recipe, `${where}: timeMinutes inválido.`);
    }
    if (device.level != null && !DEVICE.levels.includes(device.level)) {
      fail(recipe, `${where}: nivel "${device.level}" inválido.`);
    }
    if (device.valve != null && !DEVICE.valves.includes(device.valve)) {
      fail(recipe, `${where}: válvula "${device.valve}" inválida.`);
    }
    if (device.lid != null && !DEVICE.lids.includes(device.lid)) {
      fail(recipe, `${where}: tapa "${device.lid}" inválida.`);
    }
    if (step.timer === true && !(device.timeMinutes > 0)) {
      fail(recipe, `${where}: timer activo sin timeMinutes.`);
    }
  });

  if (!Array.isArray(recipe.notes) || recipe.notes.some((n) => typeof n !== "string")) {
    fail(recipe, "notes debe ser un arreglo de strings.");
  }
  if (recipe.equipment != null) {
    if (!Array.isArray(recipe.equipment) || recipe.equipment.some((e) => typeof e !== "string" || e.trim() === "")) {
      fail(recipe, "equipment debe ser un arreglo de strings.");
    }
  }
  if (recipe.image != null && typeof recipe.image !== "string") {
    fail(recipe, "image debe ser string o null.");
  }

  return true;
}

export function validateRecipes(recipes) {
  if (!Array.isArray(recipes)) {
    throw new Error("El corpus de recetas debe ser un arreglo.");
  }
  const valid = [];
  const invalid = [];
  const seen = new Set();

  for (const recipe of recipes) {
    try {
      validateRecipe(recipe);
      if (seen.has(recipe.id)) {
        throw new Error(`Receta "${recipe.id}": id duplicado.`);
      }
      seen.add(recipe.id);
      valid.push(recipe);
    } catch (error) {
      invalid.push({ recipe, error });
    }
  }

  return { valid, invalid };
}
