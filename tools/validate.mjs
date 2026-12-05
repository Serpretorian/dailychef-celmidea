/**
 * Corpus validator. Fails the build if any recipe is invalid, duplicated or
 * uses a panel function that does not exist on the Chilean MY-PC6007B.
 *
 * Usage: node tools/validate.mjs
 */

import fs from "node:fs";
import { CATEGORIES } from "../js/device.js";
import { validateRecipes } from "../js/schema.js";

const recipesUrl = new URL("../data/recipes.json", import.meta.url);
const metaUrl = new URL("../data/recipes.meta.json", import.meta.url);

const payload = JSON.parse(fs.readFileSync(recipesUrl, "utf8"));
const recipes = payload.recipes;

const { valid, invalid } = validateRecipes(recipes);

if (invalid.length) {
  console.error(`✗ ${invalid.length} receta(s) inválida(s):`);
  for (const { recipe, error } of invalid) {
    console.error(`  - ${recipe?.id ?? "sin-id"}: ${error.message}`);
  }
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(metaUrl, "utf8"));
if (meta.count !== valid.length) {
  console.error(`✗ meta.count (${meta.count}) no coincide con el corpus (${valid.length}).`);
  process.exit(1);
}

const metaIds = new Set(meta.sources.flatMap((source) => source.recipes));
const missing = valid.filter((recipe) => !metaIds.has(recipe.id)).map((recipe) => recipe.id);
if (missing.length) {
  console.error(`✗ Recetas sin fuente registrada en recipes.meta.json: ${missing.join(", ")}`);
  process.exit(1);
}

const counts = new Map(CATEGORIES.map((category) => [category, 0]));
for (const recipe of valid) counts.set(recipe.category, (counts.get(recipe.category) ?? 0) + 1);

console.log(`✓ Corpus válido: ${valid.length} recetas`);
for (const category of CATEGORIES) {
  console.log(`  ${category.padEnd(24)} ${String(counts.get(category)).padStart(2)}`);
}

const risks = valid.filter((recipe) => recipe.risk).length;
const adapted = valid.filter((recipe) => recipe.source.kind === "adaptada").length;
const estimated = valid.filter((recipe) => recipe.confidence === "estimada").length;
console.log(`  Riesgos marcados: ${risks} · Adaptadas: ${adapted} · Estimadas: ${estimated}`);
