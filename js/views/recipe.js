import {
  deleteUserRecipe,
  getProgress,
  getRating,
  returnToProgress,
  setPersonalNote,
  setStars,
  startRecipe,
} from "../store.js";
import { difficultyLabel, esc, fmtMinutes, starRow, toast } from "../ui.js";

const SOURCE_KIND_LABEL = {
  original: "Fuente original",
  comunitaria: "Aporte comunitario",
  adaptada: "Adaptada a tu olla",
  usuario: "Receta propia",
};

function formatDate(isoDate) {
  if (!isoDate) return "";
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
}

function groupIngredients(ingredients) {
  const groups = new Map();
  for (const ingredient of ingredients) {
    const name = ingredient.group || "Ingredientes";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(ingredient);
  }
  return [...groups.entries()];
}

function deriveEquipment(recipe) {
  const functions = new Set(
    recipe.steps.map((step) => step.device?.function).filter(Boolean),
  );
  const items = new Set();

  if (functions.has("Vapor")) items.add("Canasto o rejilla de vapor");
  if (functions.has("Saltear") || functions.has("Asar")) items.add("Espátula de silicona");
  if (functions.has("Arroz") || functions.has("Caldo") || functions.has("Sopa")) {
    items.add("Vaso medidor");
  }
  if (recipe.steps.some((step) => step.device?.valve === "Venting")) {
    items.add("Paño de cocina seco");
  }

  return [...items];
}

export function render(container, ctx, recipeId) {
  const recipe = ctx.byId.get(recipeId);
  if (!recipe) {
    container.innerHTML = `
      <div class="page">
        <div class="empty">
          <span class="empty__icon">🍲</span>
          <h2>Receta no encontrada</h2>
          <p>Puede que el enlace esté roto o la receta no exista en este corpus.</p>
          <a class="btn btn--primary" href="#/library">Volver a recetas</a>
        </div>
      </div>`;
    return;
  }

  const progress = getProgress(recipe.id);
  const isActive = progress && progress.status === "active";
  const isMine = recipe.source.kind === "usuario";
  const rating = getRating(recipe.id);
  const equipment = [...new Set([...(recipe.equipment ?? []), ...deriveEquipment(recipe)])];

  const ratingStats =
    rating.timesCooked > 0
      ? `<span class="rating-label">Preparada ${rating.timesCooked === 1 ? "1 vez" : `${rating.timesCooked} veces`}${
          rating.lastCookedAt ? ` · última: ${esc(formatDate(rating.lastCookedAt))}` : ""
        }</span>`
      : `<span class="rating-label">Todavía no la preparaste</span>`;

  const primaryCTA = isActive
    ? `<button type="button" class="btn btn--primary btn--lg btn--block" data-primary="continue">
         Continuar en el paso ${progress.progressStep + 1}
       </button>`
    : `<button type="button" class="btn btn--primary btn--lg btn--block" data-primary="start">
         ${rating.timesCooked > 0 ? "Cocinar de nuevo" : "Empezar a cocinar"}
       </button>`;

  const ingredientsHTML = groupIngredients(recipe.ingredients)
    .map(
      ([group, items]) => `
        <div class="ing-group">
          <div class="ing-group__name">${esc(group)}</div>
          <ul class="ing-list">
            ${items
              .map(
                (ing) => `
                <li class="ing">
                  <span class="ing__qty">${esc([ing.qty, ing.unit].filter(Boolean).join(" ")) || "—"}</span>
                  <span class="ing__item">${esc(ing.item)}</span>
                </li>`,
              )
              .join("")}
          </ul>
        </div>`,
    )
    .join("");

  container.innerHTML = `
    <div class="page">
      <div>
        <a class="back-link" href="#/library">← Recetas</a>
        <div class="recipe-hero">
          <h1>${esc(recipe.title)}</h1>
          <div class="recipe-meta">
            <span class="meta-pill">${esc(recipe.category)}</span>
            <span class="meta-pill">⏱ ${esc(fmtMinutes(recipe.totalMinutes))}</span>
            <span class="meta-pill">${recipe.servings} ${recipe.servings === 1 ? "porción" : "porciones"}</span>
            <span class="meta-pill">${esc(difficultyLabel(recipe.difficulty))}</span>
            ${isMine ? '<span class="meta-pill meta-pill--mine">Creada por ti</span>' : ""}
            ${recipe.confidence === "estimada" ? '<span class="meta-pill meta-pill--estimate">Tiempos estimados</span>' : ""}
            ${recipe.risk ? `<span class="badge badge--risk">Atención de seguridad</span>` : ""}
          </div>
          <div class="rating-row" id="ratingRow">
            ${starRow(rating.stars, { interactive: true })}
            ${ratingStats}
          </div>
        </div>
      </div>

      ${
        isActive
          ? `<div class="review-banner">
               <p>Tienes esta receta en curso: paso ${progress.progressStep + 1} de ${recipe.steps.length}.</p>
               <button type="button" data-primary="continue">Seguir cocinando</button>
             </div>`
          : ""
      }

      <div class="recipe-actions">
        ${primaryCTA}
        ${
          isActive
            ? `<button type="button" class="btn btn--ghost btn--block" data-action="restart">Reiniciar receta</button>`
            : ""
        }
        ${
          isMine
            ? `<a class="btn btn--ghost btn--block" href="#/create/${esc(recipe.id)}">Editar receta</a>
               <button type="button" class="btn btn--danger btn--block" data-action="delete-recipe">Eliminar receta</button>`
            : ""
        }
      </div>

      ${
        recipe.confidence === "estimada"
          ? `<div class="estimate-note">
               <strong>Receta estimada.</strong>&nbsp;Los tiempos no fueron verificados en la olla. Ajusta la primera vez que la prepares.
             </div>`
          : ""
      }

      ${
        recipe.risk
          ? `<div class="safety" style="padding:16px">
               <p style="font-size:0.85rem;color:var(--muted)">${
                 recipe.risk === "legumbres"
                   ? "Legumbres y granos: no llenes más de la mitad de la olla. La espuma puede tapar la válvula."
                   : "Líquidos que espuman: no superes un tercio de la capacidad y liberá la presión con cuidado."
               }</p>
             </div>`
          : ""
      }

      <section class="panel">
        <div class="panel__head">
          <h2>Ingredientes</h2>
          <span class="count-line">${recipe.servings} porciones</span>
        </div>
        <div class="panel__body">${ingredientsHTML}</div>
      </section>

      ${
        equipment.length
          ? `<section class="panel">
               <div class="panel__head"><h2>Equipo</h2></div>
               <div class="panel__body equipment">
                 ${equipment.map((item) => `<span>${esc(item)}</span>`).join("")}
               </div>
             </section>`
          : ""
      }

      ${
        recipe.notes.length
          ? `<section class="panel">
               <div class="panel__head"><h2>Notas</h2></div>
               <div class="panel__body"><ul class="notes">
                 ${recipe.notes.map((note) => `<li>${esc(note)}</li>`).join("")}
               </ul></div>
             </section>`
          : ""
      }

      <section class="panel">
        <div class="panel__head"><h2>Mi nota personal</h2></div>
        <div class="panel__body">
          <textarea
            class="note-field"
            id="personalNote"
            maxlength="500"
            placeholder="Ej.: la próxima con menos sal, cocinar 5 min más…"
          >${esc(rating.personalNote)}</textarea>
        </div>
      </section>

      <p class="source-line">
        ${esc(SOURCE_KIND_LABEL[recipe.source.kind] ?? "Fuente")}: ${esc(recipe.source.name)}
        ${recipe.source.url ? ` · <span>${esc(recipe.source.url)}</span>` : ""}
      </p>
    </div>
  `;

  const goCook = () => {
    // Continue always resumes at the real progress point, not a reviewed step.
    if (isActive) {
      returnToProgress(recipe.id);
    }
    location.hash = `#/recipe/${recipe.id}/cook`;
  };

  container.querySelectorAll('[data-primary="continue"], [data-primary="start"]').forEach((button) => {
    button.addEventListener("click", goCook);
  });

  const restartButton = container.querySelector('[data-action="restart"]');
  if (restartButton) {
    restartButton.addEventListener("click", () => {
      if (!window.confirm("¿Reiniciar esta receta desde el paso 1? Se pierde el avance guardado.")) return;
      startRecipe(recipe.id);
      location.hash = `#/recipe/${recipe.id}/cook`;
    });
  }

  const deleteButton = container.querySelector('[data-action="delete-recipe"]');
  if (deleteButton) {
    deleteButton.addEventListener("click", () => {
      const confirmed = window.confirm(
        "¿Eliminar esta receta creada por ti? Se borran también su progreso y valoración. No se puede deshacer.",
      );
      if (!confirmed) return;
      deleteUserRecipe(recipe.id);
      if (typeof ctx.refresh === "function") ctx.refresh();
      toast("Receta eliminada.");
      location.hash = "#/library";
    });
  }

  const ratingRow = container.querySelector("#ratingRow");
  ratingRow.addEventListener("click", (event) => {
    const star = event.target.closest("[data-star]");
    if (!star) return;
    const updated = setStars(recipe.id, Number(star.dataset.star));
    const stats = getRating(recipe.id);
    ratingRow.innerHTML = `
      ${starRow(updated.stars, { interactive: true })}
      <span class="rating-label">${
        stats.timesCooked > 0
          ? `Preparada ${stats.timesCooked === 1 ? "1 vez" : `${stats.timesCooked} veces`}${
              stats.lastCookedAt ? ` · última: ${esc(formatDate(stats.lastCookedAt))}` : ""
            }`
          : "Todavía no la preparaste"
      }</span>`;
  });

  const noteField = container.querySelector("#personalNote");
  let noteTimer = null;
  const saveNote = () => {
    setPersonalNote(recipe.id, noteField.value);
  };
  noteField.addEventListener("input", () => {
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(saveNote, 600);
  });
  noteField.addEventListener("blur", () => {
    if (noteTimer) clearTimeout(noteTimer);
    saveNote();
  });
}
