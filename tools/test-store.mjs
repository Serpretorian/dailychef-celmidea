/**
 * Store semantics tests. Runs in Node with an in-memory localStorage shim.
 * Usage: node tools/test-store.mjs
 */

import assert from "node:assert/strict";

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

globalThis.localStorage = new MemoryStorage();

const store = await import("../js/store.js");

const ID = "test-recipe";
const STEPS = 6;
let checks = 0;

function ok(condition, message) {
  assert.ok(condition, message);
  checks += 1;
}

/* --- start --- */
let progress = store.startRecipe(ID);
ok(progress.progressStep === 0, "arranca en el paso 0");
ok(progress.viewingStep === 0, "arranca viendo el paso 0");
ok(progress.status === "active", "arranca activa");
ok(store.getRating(ID).timesCooked === 0, "sin preparaciones al inicio");

/* --- advance three times --- */
for (let i = 0; i < 3; i += 1) store.advance(ID, STEPS);
progress = store.getProgress(ID);
ok(progress.progressStep === 3, "avanzar 3 veces deja el progreso en 3");
ok(progress.viewingStep === 3, "avanzar 3 veces deja la vista en 3");

/* --- back never reduces real progress --- */
store.goBack(ID);
store.goBack(ID);
progress = store.getProgress(ID);
ok(progress.viewingStep === 1, "Atrás dos veces deja la vista en el paso 1");
ok(progress.progressStep === 3, "Atrás NUNCA reduce el progreso real");

/* --- next while reviewing only moves the viewer --- */
let result = store.advance(ID, STEPS);
ok(result.finished === false, "avanzar en revisión no termina la receta");
ok(result.progress.viewingStep === 2, "Siguiente en revisión mueve solo la vista");
ok(result.progress.progressStep === 3, "Siguiente en revisión no toca el progreso");

store.advance(ID, STEPS);
result = store.advance(ID, STEPS);
ok(result.progress.progressStep === 4, "al alcanzar el punto de avance, Siguiente avanza el progreso");

store.returnToProgress(ID);
progress = store.getProgress(ID);
ok(progress.viewingStep === 4, "Volver a donde quedé salta al punto de progreso");

/* --- finish on the last step --- */
store.advance(ID, STEPS);
progress = store.getProgress(ID);
ok(progress.progressStep === 5, "llega al último paso");
result = store.advance(ID, STEPS);
ok(result.finished === true, "Siguiente en el último paso reporta terminada");
ok(store.getProgress(ID).progressStep === 5, "terminar no mueve el puntero de progreso");

store.finishRecipe(ID);
let rating = store.getRating(ID);
ok(store.getProgress(ID).status === "done", "la receta queda marcada como terminada");
ok(rating.timesCooked === 1, "terminar suma una preparación");
ok(typeof rating.lastCookedAt === "string" && rating.lastCookedAt.length === 10, "guarda la fecha de cocción");

/* --- cooking again starts a fresh active session --- */
progress = store.startRecipe(ID);
ok(progress.progressStep === 0 && progress.status === "active", "volver a cocinar arranca de cero");
ok(store.getRating(ID).timesCooked === 1, "volver a cocinar no borra el historial");

/* --- ratings --- */
store.setStars(ID, 5);
ok(store.getRating(ID).stars === 5, "guarda 5 estrellas");
store.setStars(ID, 9);
ok(store.getRating(ID).stars === null, "rechaza valoraciones fuera de rango");
store.setStars(ID, 4);
store.setPersonalNote(ID, "menos sal la próxima");
ok(store.getRating(ID).personalNote === "menos sal la próxima", "guarda nota personal");

/* --- persistence --- */
const raw = JSON.parse(globalThis.localStorage.getItem(store.STATE_KEY_EXPORT));
ok(raw.ratings[ID].stars === 4, "el estado quedó persistido en localStorage");
ok(raw.progress[ID].status === "active", "el progreso también quedó persistido");

/* --- export, reset, import --- */
const backup = store.exportData();
store.resetAllData();
ok(store.getRating(ID).timesCooked === 0, "borrar datos deja el store limpio");
const imported = store.importData(backup);
ok(imported.ratingsImported >= 1, "importar recupera valoraciones");
ok(store.getRating(ID).stars === 4, "importar conserva las estrellas");
ok(store.getRating(ID).personalNote === "menos sal la próxima", "importar conserva la nota");
ok(store.getRating(ID).timesCooked === 1, "importar conserva el conteo");

console.log(`✓ ${checks} comprobaciones de estado y semántica de progreso OK`);
