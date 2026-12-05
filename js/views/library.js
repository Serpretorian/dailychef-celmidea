import { CATEGORIES } from "../device.js";
import { getProgress, getRating } from "../store.js";
import { difficultyLabel, esc, fmtMinutes, starRow } from "../ui.js";

const filters = {
  query: "",
  category: "todas",
  difficulty: "todas",
  status: "todas",
};

const ICONS = {
  clock:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.4" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.6V12l3 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  users:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9.5" cy="8.5" r="3.1" stroke="currentColor" stroke-width="1.7"/><path d="M4 19c.6-3 2.7-4.6 5.5-4.6S14.4 16 15 19" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="16.6" cy="9.6" r="2.3" stroke="currentColor" stroke-width="1.6"/><path d="M16.4 13.6c2.2.2 3.6 1.6 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};

const normalize = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

function matchesQuery(recipe, query) {
  if (!query) return true;
  const haystack = normalize(
    [
      recipe.title,
      recipe.category,
      ...(recipe.tags ?? []),
      ...(recipe.ingredients ?? []).map((ing) => ing.item),
    ].join(" "),
  );
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(normalize(token)));
}

function sortedRecipes(recipes) {
  return [...recipes].sort((a, b) => {
    const pa = getProgress(a.id);
    const pb = getProgress(b.id);
    const activeA = pa && pa.status === "active" ? 1 : 0;
    const activeB = pb && pb.status === "active" ? 1 : 0;
    if (activeA !== activeB) return activeB - activeA;

    const ra = getRating(a.id);
    const rb = getRating(b.id);
    const sa = ra.stars ?? 0;
    const sb = rb.stars ?? 0;
    if (sa !== sb) return sb - sa;

    return a.title.localeCompare(b.title, "es");
  });
}

function cardHTML(recipe) {
  const progress = getProgress(recipe.id);
  const rating = getRating(recipe.id);
  const isActive = progress && progress.status === "active";
  const isMine = recipe.source.kind === "usuario";
  const stars = rating.stars;

  const badges = [];
  if (isActive) {
    badges.push(`<span class="badge badge--active">En curso · paso ${progress.progressStep + 1}</span>`);
  }
  if (isMine) {
    badges.push('<span class="badge badge--mine">Mía</span>');
  }
  if (recipe.confidence === "estimada") {
    badges.push('<span class="badge badge--estimate">Estimada</span>');
  }
  if (!isMine && rating.timesCooked > 0) {
    badges.push(`<span class="badge badge--done">Preparada${rating.timesCooked > 1 ? ` ×${rating.timesCooked}` : ""}</span>`);
  }

  const ratingHTML =
    stars != null
      ? `<span class="card__rating" aria-label="${stars} de 5 estrellas">${"★".repeat(stars)}${"☆".repeat(5 - stars)}</span>`
      : `<span class="card__rating card__rating--empty">Sin valorar</span>`;

  return `
    <a class="card${isMine ? " card--mine" : ""}" href="#/recipe/${esc(recipe.id)}">
      <div class="card__top">
        <div>
          <div class="card__title">${esc(recipe.title)}</div>
          <div class="card__cat">${esc(recipe.category)}</div>
        </div>
        <div class="card__badges">${badges.join("")}</div>
      </div>
      <div class="card__meta">
        <span>${ICONS.clock}${esc(fmtMinutes(recipe.totalMinutes))}</span>
        <span>${ICONS.users}${recipe.servings} ${recipe.servings === 1 ? "porción" : "porciones"}</span>
        <span>${esc(difficultyLabel(recipe.difficulty))}</span>
      </div>
      <div class="card__bottom">
        ${ratingHTML}
      </div>
    </a>
  `;
}

function visibleRecipes(ctx) {
  const query = normalize(filters.query).trim();
  return sortedRecipes(
    ctx.recipes.filter((recipe) => {
      if (filters.category !== "todas" && recipe.category !== filters.category) return false;
      if (filters.difficulty !== "todas" && recipe.difficulty !== filters.difficulty) return false;

      const rating = getRating(recipe.id);
      const progress = getProgress(recipe.id);
      const tried = rating.timesCooked > 0;

      if (filters.status === "probadas" && !tried) return false;
      if (filters.status === "sin-probar" && tried) return false;
      if (filters.status === "mias" && recipe.source.kind !== "usuario") return false;
      if (filters.status === "en-curso" && !(progress && progress.status === "active")) return false;

      return matchesQuery(recipe, query);
    }),
  );
}

export function render(container, ctx) {
  const activeCount = ctx.recipes.filter((r) => {
    const p = getProgress(r.id);
    return p && p.status === "active";
  }).length;

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <h1>Recetas</h1>
        <p>${ctx.recipes.length} recetas para tu Midea Daily Food 5.7 L${
          activeCount ? ` · <strong>${activeCount}</strong> en curso` : ""
        }</p>
      </div>

      <div class="search">
        ${ICONS.search}
        <input
          type="search"
          id="librarySearch"
          placeholder="Buscar por receta o ingrediente…"
          autocomplete="off"
          value="${esc(filters.query)}"
          aria-label="Buscar recetas"
        />
      </div>

      <div class="filters" id="categoryFilters" role="group" aria-label="Filtrar por categoría">
        <button type="button" class="fchip${filters.category === "todas" ? " is-active" : ""}" data-category="todas">Todas</button>
        ${CATEGORIES.map(
          (category) =>
            `<button type="button" class="fchip${filters.category === category ? " is-active" : ""}" data-category="${esc(category)}">${esc(category)}</button>`,
        ).join("")}
      </div>

      <div class="filter-row">
        <select id="difficultyFilter" aria-label="Filtrar por dificultad">
          <option value="todas"${filters.difficulty === "todas" ? " selected" : ""}>Toda dificultad</option>
          <option value="facil"${filters.difficulty === "facil" ? " selected" : ""}>Fácil</option>
          <option value="media"${filters.difficulty === "media" ? " selected" : ""}>Media</option>
          <option value="dificil"${filters.difficulty === "dificil" ? " selected" : ""}>Difícil</option>
        </select>
        <select id="statusFilter" aria-label="Filtrar por estado">
          <option value="todas"${filters.status === "todas" ? " selected" : ""}>Todas</option>
          <option value="mias"${filters.status === "mias" ? " selected" : ""}>Mías</option>
          <option value="en-curso"${filters.status === "en-curso" ? " selected" : ""}>En curso</option>
          <option value="sin-probar"${filters.status === "sin-probar" ? " selected" : ""}>Sin probar</option>
          <option value="probadas"${filters.status === "probadas" ? " selected" : ""}>Probadas</option>
        </select>
      </div>

      <div id="libraryCount" class="count-line"></div>
      <div id="libraryList" class="cards"></div>
    </div>
  `;

  const listHost = container.querySelector("#libraryList");
  const countHost = container.querySelector("#libraryCount");
  const searchInput = container.querySelector("#librarySearch");

  function paintList() {
    const list = visibleRecipes(ctx);
    countHost.textContent = `${list.length} ${list.length === 1 ? "receta" : "recetas"}`;
    listHost.innerHTML = list.length
      ? list.map(cardHTML).join("")
      : `<div class="empty" style="grid-column:1/-1">
          <span class="empty__icon">🍲</span>
          <h2>Sin resultados</h2>
          <p>Prueba con otro término o quita los filtros.</p>
        </div>`;
  }

  searchInput.addEventListener("input", () => {
    filters.query = searchInput.value;
    paintList();
  });

  container.querySelector("#categoryFilters").addEventListener("click", (event) => {
    const chip = event.target.closest("[data-category]");
    if (!chip) return;
    filters.category = chip.dataset.category;
    container
      .querySelectorAll("#categoryFilters .fchip")
      .forEach((el) => el.classList.toggle("is-active", el === chip));
    paintList();
  });

  container.querySelector("#difficultyFilter").addEventListener("change", (event) => {
    filters.difficulty = event.target.value;
    paintList();
  });

  container.querySelector("#statusFilter").addEventListener("change", (event) => {
    filters.status = event.target.value;
    paintList();
  });

  paintList();
}
