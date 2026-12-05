import { getRating } from "../store.js";
import { esc, starRow } from "../ui.js";

let starFilter = "todas";

function formatDate(isoDate) {
  if (!isoDate) return "Sin fecha";
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function render(container, ctx) {
  const cooked = ctx.recipes
    .map((recipe) => ({ recipe, rating: getRating(recipe.id) }))
    .filter(({ rating }) => rating.timesCooked > 0)
    .sort((a, b) => {
      const da = a.rating.lastCookedAt ?? "";
      const db = b.rating.lastCookedAt ?? "";
      if (da !== db) return db.localeCompare(da);
      return a.recipe.title.localeCompare(b.recipe.title, "es");
    });

  const best = cooked.filter(({ rating }) => (rating.stars ?? 0) >= 4).length;
  const five = cooked.filter(({ rating }) => rating.stars === 5).length;

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <h1>Mis recetas</h1>
        <p>${cooked.length ? `${cooked.length} preparadas · ${best} con 4★ o más` : "Tu historial personal de cocina"}</p>
      </div>

      ${
        cooked.length
          ? `<div class="filters" id="historyFilters" role="group" aria-label="Filtrar por valoración">
              <button type="button" class="fchip${starFilter === "todas" ? " is-active" : ""}" data-stars="todas">Todas</button>
              <button type="button" class="fchip${starFilter === "4" ? " is-active" : ""}" data-stars="4">★ 4 o más</button>
              <button type="button" class="fchip${starFilter === "5" ? " is-active" : ""}" data-stars="5">★ 5</button>
            </div>`
          : ""
      }

      <div id="historyList" class="cards"></div>
    </div>
  `;

  const listHost = container.querySelector("#historyList");

  function paint() {
    const minStars = starFilter === "todas" ? 0 : Number(starFilter);
    const list = cooked.filter(({ rating }) => minStars === 0 || (rating.stars ?? 0) >= minStars);

    if (!cooked.length) {
      listHost.innerHTML = `
        <div class="empty" style="grid-column:1/-1">
          <span class="empty__icon">🍽️</span>
          <h2>Todavía no cocinaste nada</h2>
          <p>Cuando termines una receta, va a quedar acá con tu valoración para que sepas si repetirla.</p>
          <a class="btn btn--primary" href="#/library">Ver recetas</a>
        </div>`;
      return;
    }

    if (!list.length) {
      listHost.innerHTML = `
        <div class="empty" style="grid-column:1/-1">
          <span class="empty__icon">★</span>
          <h2>Sin recetas con esa valoración</h2>
          <p>Prueba con un filtro más amplio.</p>
        </div>`;
      return;
    }

    listHost.innerHTML = list
      .map(({ recipe, rating }) => {
        const times = rating.timesCooked;
        return `
          <a class="history-item" href="#/recipe/${esc(recipe.id)}" style="grid-column:1/-1">
            <div class="history-item__top">
              <span class="history-item__title">${esc(recipe.title)}</span>
              <span class="history-item__date">${esc(formatDate(rating.lastCookedAt))}</span>
            </div>
            <div class="history-item__meta">
              ${starRow(rating.stars, { extraClass: "stars--static" })}
              <span>${times === 1 ? "1 vez" : `${times} veces`}</span>
              <span>${esc(recipe.category)}</span>
            </div>
            ${rating.personalNote ? `<p class="history-item__note">“${esc(rating.personalNote)}”</p>` : ""}
          </a>
        `;
      })
      .join("");
  }

  const filterHost = container.querySelector("#historyFilters");
  if (filterHost) {
    filterHost.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-stars]");
      if (!chip) return;
      starFilter = chip.dataset.stars;
      filterHost.querySelectorAll(".fchip").forEach((el) => el.classList.toggle("is-active", el === chip));
      paint();
    });
  }

  paint();
}
