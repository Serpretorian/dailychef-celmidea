import { validateRecipes } from "./schema.js";
import { getSettings } from "./store.js";
import * as guided from "./views/guided.js";
import * as history from "./views/history.js";
import * as library from "./views/library.js";
import * as recipe from "./views/recipe.js";
import * as settings from "./views/settings.js";

const view = document.getElementById("view");
let ctx = null;

function applyFontSize() {
  const { fontSize } = getSettings();
  document.documentElement.dataset.fontsize = fontSize;
}

function setActiveTab(section) {
  const tab = section === "recipe" ? "library" : section;
  document.querySelectorAll(".tab").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.tab === tab);
  });
}

function route() {
  if (!ctx) return;

  // Views may install delegated click handlers on the persistent container;
  // clear them so they never leak into the next view.
  view.onclick = null;

  const raw = location.hash.replace(/^#\/?/, "");
  const parts = (raw || "library").split("/").filter(Boolean);
  const section = parts[0] || "library";
  const param = parts[1] ? decodeURIComponent(parts[1]) : null;
  const action = parts[2] || null;

  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  setActiveTab(section);
  document.body.classList.toggle("is-cooking", section === "recipe" && action === "cook");

  if (section === "recipe" && param && action === "cook") {
    guided.render(view, ctx, param);
  } else if (section === "recipe" && param) {
    recipe.render(view, ctx, param);
  } else if (section === "history") {
    history.render(view, ctx);
  } else if (section === "settings") {
    settings.render(view, ctx);
  } else {
    library.render(view, ctx);
  }
}

async function boot() {
  applyFontSize();

  try {
    const [recipesResponse, metaResponse] = await Promise.all([
      fetch("data/recipes.json", { cache: "no-cache" }),
      fetch("data/recipes.meta.json", { cache: "no-cache" }),
    ]);

    if (!recipesResponse.ok) {
      throw new Error(`No se pudo cargar el recetario (HTTP ${recipesResponse.status}).`);
    }

    const data = await recipesResponse.json();
    const meta = metaResponse.ok ? await metaResponse.json() : null;
    const { valid, invalid } = validateRecipes(data.recipes ?? []);

    if (invalid.length) {
      console.warn(
        `[DailyChef] ${invalid.length} receta(s) inválida(s) excluida(s):`,
        invalid.map(({ recipe, error }) => `${recipe?.id ?? "sin-id"}: ${error.message}`),
      );
    }
    if (!valid.length) {
      throw new Error("El recetario no contiene recetas válidas.");
    }

    ctx = {
      recipes: valid,
      byId: new Map(valid.map((r) => [r.id, r])),
      meta,
    };

    if (!location.hash) {
      history.replaceState(null, "", "#/library");
    }

    window.addEventListener("hashchange", route);
    route();
  } catch (error) {
    console.error("[DailyChef]", error);
    view.innerHTML = `
      <div class="page">
        <div class="empty">
          <span class="empty__icon">⚠️</span>
          <h2>No se pudo cargar la app</h2>
          <p>${String(error.message ?? error)}</p>
          <p>Si abriste el archivo directamente, prueba a servirlo con un servidor local o desde la URL instalada.</p>
        </div>
      </div>`;
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    console.warn("[DailyChef] No se pudo registrar el service worker.", error);
  });
}

registerServiceWorker();
boot();
