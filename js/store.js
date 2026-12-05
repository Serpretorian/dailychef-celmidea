/**
 * User state persistence.
 * Everything that must survive app restarts lives here, under one localStorage
 * key. No other module touches localStorage for user data.
 *
 * Shape (v1):
 * {
 *   progress: { [recipeId]: { progressStep, viewingStep, status, ... } },
 *   ratings:  { [recipeId]: { stars, timesCooked, lastCookedAt, personalNote } },
 *   settings: { fontSize: "normal" | "grande", soundOn: boolean }
 * }
 */

const STATE_KEY = "dailychef.state.v1";

function defaultState() {
  return {
    progress: {},
    ratings: {},
    userRecipes: [],
    settings: { fontSize: "normal", soundOn: true },
  };
}

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;

  if (raw.progress && typeof raw.progress === "object") {
    for (const [id, p] of Object.entries(raw.progress)) {
      if (!p || typeof p !== "object") continue;
      base.progress[id] = {
        progressStep: Number.isInteger(p.progressStep) ? Math.max(0, p.progressStep) : 0,
        viewingStep: Number.isInteger(p.viewingStep) ? Math.max(0, p.viewingStep) : 0,
        status: p.status === "done" ? "done" : "active",
        safetyAcknowledged: Boolean(p.safetyAcknowledged),
        startedAt: typeof p.startedAt === "string" ? p.startedAt : new Date().toISOString(),
        updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : new Date().toISOString(),
      };
    }
  }

  if (raw.ratings && typeof raw.ratings === "object") {
    for (const [id, r] of Object.entries(raw.ratings)) {
      if (!r || typeof r !== "object") continue;
      base.ratings[id] = {
        stars: Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= 5 ? r.stars : null,
        timesCooked: Number.isInteger(r.timesCooked) && r.timesCooked >= 0 ? r.timesCooked : 0,
        lastCookedAt: typeof r.lastCookedAt === "string" ? r.lastCookedAt : null,
        personalNote: typeof r.personalNote === "string" ? r.personalNote : "",
      };
    }
  }

  if (raw.settings && typeof raw.settings === "object") {
    base.settings = {
      fontSize: raw.settings.fontSize === "grande" ? "grande" : "normal",
      soundOn: raw.settings.soundOn !== false,
    };
  }

  if (Array.isArray(raw.userRecipes)) {
    base.userRecipes = raw.userRecipes.filter(
      (recipe) =>
        recipe &&
        typeof recipe === "object" &&
        typeof recipe.id === "string" &&
        typeof recipe.title === "string",
    );
  }

  return base;
}

function readStorage() {
  try {
    const raw = globalThis.localStorage?.getItem(STATE_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch (error) {
    console.warn("[DailyChef] Estado guardado ilegible; se parte de cero.", error);
    return defaultState();
  }
}

let state = readStorage();

function persist() {
  try {
    globalThis.localStorage?.setItem(STATE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("[DailyChef] No se pudo guardar el estado.", error);
  }
}

function nowIso() {
  return new Date().toISOString();
}

function todayIsoDate() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/* --------------------------------------------------------------------------
 * Reading
 * ------------------------------------------------------------------------ */

export function getState() {
  return state;
}

export function getSettings() {
  return { ...state.settings };
}

export function getProgress(recipeId) {
  return state.progress[recipeId] ?? null;
}

export function getActiveProgress() {
  return Object.entries(state.progress)
    .filter(([, p]) => p.status === "active")
    .map(([id, p]) => ({ id, ...p }));
}

export function getRating(recipeId) {
  const rating = state.ratings[recipeId];
  if (!rating) {
    return { stars: null, timesCooked: 0, lastCookedAt: null, personalNote: "" };
  }
  return { ...rating };
}

export function isCooked(recipeId) {
  const rating = state.ratings[recipeId];
  return Boolean(rating && rating.timesCooked > 0);
}

/* --------------------------------------------------------------------------
 * User-created recipes (stored on this device, included in backups)
 * ------------------------------------------------------------------------ */

export function getUserRecipes() {
  return state.userRecipes.map((recipe) => ({ ...recipe }));
}

export function getUserRecipe(recipeId) {
  const recipe = state.userRecipes.find((item) => item.id === recipeId);
  return recipe ? { ...recipe } : null;
}

export function isUserRecipe(recipeId) {
  return state.userRecipes.some((item) => item.id === recipeId);
}

export function upsertUserRecipe(recipe) {
  const now = new Date().toISOString();
  const index = state.userRecipes.findIndex((item) => item.id === recipe.id);
  const record = {
    ...recipe,
    source: { ...recipe.source, kind: "usuario" },
    createdAt: recipe.createdAt ?? (index >= 0 ? state.userRecipes[index].createdAt : now),
    updatedAt: now,
  };

  if (index >= 0) {
    state.userRecipes[index] = record;
  } else {
    state.userRecipes.push(record);
  }
  persist();
  return { ...record };
}

export function deleteUserRecipe(recipeId) {
  const before = state.userRecipes.length;
  state.userRecipes = state.userRecipes.filter((item) => item.id !== recipeId);
  if (state.userRecipes.length === before) return false;
  delete state.progress[recipeId];
  delete state.ratings[recipeId];
  persist();
  return true;
}

/* --------------------------------------------------------------------------
 * Progress mutations
 * ------------------------------------------------------------------------ */

export function startRecipe(recipeId) {
  const existing = state.progress[recipeId];
  if (existing && existing.status === "active") return { ...existing };

  const now = nowIso();
  state.progress[recipeId] = {
    progressStep: 0,
    viewingStep: 0,
    status: "active",
    safetyAcknowledged: false,
    startedAt: now,
    updatedAt: now,
  };
  persist();
  return { ...state.progress[recipeId] };
}

export function acknowledgeSafety(recipeId) {
  const progress = state.progress[recipeId];
  if (!progress) return;
  progress.safetyAcknowledged = true;
  progress.updatedAt = nowIso();
  persist();
}

/**
 * Moves the viewing pointer one step forward.
 * - If reviewing an earlier step, only the viewing pointer moves.
 * - Otherwise the real progress pointer advances too.
 * - On the last step, reports `finished: true` without mutating.
 */
export function advance(recipeId, stepCount) {
  const progress = state.progress[recipeId];
  if (!progress) return { finished: false, progress: null };

  if (progress.viewingStep < progress.progressStep) {
    progress.viewingStep = Math.min(progress.progressStep, progress.viewingStep + 1);
  } else if (progress.progressStep < stepCount - 1) {
    progress.progressStep += 1;
    progress.viewingStep = progress.progressStep;
  } else {
    return { finished: true, progress: { ...progress } };
  }

  progress.updatedAt = nowIso();
  persist();
  return { finished: false, progress: { ...progress } };
}

/** Moves the viewing pointer one step back. Never touches real progress. */
export function goBack(recipeId) {
  const progress = state.progress[recipeId];
  if (!progress) return null;
  progress.viewingStep = Math.max(0, progress.viewingStep - 1);
  progress.updatedAt = nowIso();
  persist();
  return { ...progress };
}

/** Jumps the viewing pointer back to the real progress point. */
export function returnToProgress(recipeId) {
  const progress = state.progress[recipeId];
  if (!progress) return null;
  progress.viewingStep = progress.progressStep;
  progress.updatedAt = nowIso();
  persist();
  return { ...progress };
}

export function restartRecipe(recipeId) {
  const progress = state.progress[recipeId];
  if (!progress) return startRecipe(recipeId);
  progress.progressStep = 0;
  progress.viewingStep = 0;
  progress.status = "active";
  progress.startedAt = nowIso();
  progress.updatedAt = nowIso();
  persist();
  return { ...progress };
}

/**
 * Marks a recipe as cooked today and bumps its counter. Keeps existing stars
 * and note so finishing a recipe twice does not erase the user's rating.
 */
export function finishRecipe(recipeId) {
  const progress = state.progress[recipeId];
  const now = nowIso();
  if (progress) {
    progress.status = "done";
    progress.updatedAt = now;
  }

  const rating = state.ratings[recipeId] ?? {
    stars: null,
    timesCooked: 0,
    lastCookedAt: null,
    personalNote: "",
  };
  rating.timesCooked += 1;
  rating.lastCookedAt = todayIsoDate();
  state.ratings[recipeId] = rating;
  persist();
}

export function discardActiveProgress(recipeId) {
  const progress = state.progress[recipeId];
  if (!progress) return;
  progress.status = "done";
  progress.updatedAt = nowIso();
  persist();
}

/* --------------------------------------------------------------------------
 * Ratings
 * ------------------------------------------------------------------------ */

export function setStars(recipeId, stars) {
  const value = Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null;
  const rating = state.ratings[recipeId] ?? {
    stars: null,
    timesCooked: 0,
    lastCookedAt: null,
    personalNote: "",
  };
  rating.stars = value;
  state.ratings[recipeId] = rating;
  persist();
  return { ...rating };
}

export function setPersonalNote(recipeId, note) {
  const rating = state.ratings[recipeId] ?? {
    stars: null,
    timesCooked: 0,
    lastCookedAt: null,
    personalNote: "",
  };
  rating.personalNote = String(note).slice(0, 500);
  state.ratings[recipeId] = rating;
  persist();
  return { ...rating };
}

/* --------------------------------------------------------------------------
 * Settings
 * ------------------------------------------------------------------------ */

export function setSettings(partial) {
  state.settings = { ...state.settings, ...partial };
  persist();
  return { ...state.settings };
}

/* --------------------------------------------------------------------------
 * Backup: export / import
 * ------------------------------------------------------------------------ */

export function exportData() {
  return JSON.stringify(
    {
      app: "dailychef",
      version: 1,
      exportedAt: nowIso(),
      progress: state.progress,
      ratings: state.ratings,
      userRecipes: state.userRecipes,
      settings: state.settings,
    },
    null,
    2,
  );
}

export function importData(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  if (!parsed || parsed.app !== "dailychef" || typeof parsed !== "object") {
    throw new Error("El archivo no corresponde a un respaldo de DailyChef.");
  }

  const incoming = normalizeState(parsed);
  let ratingsImported = 0;
  let progressImported = 0;
  let userRecipesImported = 0;

  for (const [id, incomingRating] of Object.entries(incoming.ratings)) {
    const current = state.ratings[id];
    if (!current) {
      state.ratings[id] = incomingRating;
      ratingsImported += 1;
      continue;
    }
    state.ratings[id] = {
      stars: incomingRating.stars ?? current.stars,
      timesCooked: Math.max(current.timesCooked, incomingRating.timesCooked),
      lastCookedAt:
        (incomingRating.lastCookedAt ?? "") > (current.lastCookedAt ?? "")
          ? incomingRating.lastCookedAt
          : current.lastCookedAt,
      personalNote: incomingRating.personalNote || current.personalNote,
    };
    ratingsImported += 1;
  }

  for (const [id, incomingProgress] of Object.entries(incoming.progress)) {
    const current = state.progress[id];
    if (!current || incomingProgress.updatedAt > current.updatedAt) {
      state.progress[id] = incomingProgress;
      progressImported += 1;
    }
  }

  for (const incomingRecipe of incoming.userRecipes) {
    const index = state.userRecipes.findIndex((item) => item.id === incomingRecipe.id);
    if (index === -1) {
      state.userRecipes.push(incomingRecipe);
      userRecipesImported += 1;
    } else if ((incomingRecipe.updatedAt ?? "") > (state.userRecipes[index].updatedAt ?? "")) {
      state.userRecipes[index] = incomingRecipe;
      userRecipesImported += 1;
    }
  }

  state.settings = { ...state.settings, ...incoming.settings };
  persist();
  return { ratingsImported, progressImported, userRecipesImported };
}

export function resetAllData() {
  state = defaultState();
  persist();
}

export const STATE_KEY_EXPORT = STATE_KEY;
