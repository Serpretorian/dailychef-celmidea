import { isMachineProgram } from "../device.js";
import {
  acknowledgeSafety,
  advance,
  finishRecipe,
  getProgress,
  getRating,
  goBack,
  restartRecipe,
  returnToProgress,
  setPersonalNote,
  setStars,
  startRecipe,
} from "../store.js";
import {
  formatClock,
  formatRemaining,
  getTimerState,
  isTimerFor,
  startTimer,
  stopTimer,
  subscribe,
} from "../timer.js";
import { deviceChips, esc, starRow } from "../ui.js";

const RISK_COPY = {
  legumbres: {
    title: "Legumbres y granos",
    intro:
      "Las legumbres y los granos hacen espuma al cocinarse a presión. Sigue estas reglas para que la válvula no se tape:",
    items: [
      "No llenes la olla más de la mitad de su capacidad.",
      "Usa la liberación de presión que indica la receta.",
      "Revisa la válvula y el filtro antes de cerrar la tapa.",
    ],
  },
  "liquidos-espumosos": {
    title: "Líquidos que espuman",
    intro:
      "Sopas cremosas, avena y preparaciones con mucha leche pueden formar espuma y obstruir la salida de vapor:",
    items: [
      "No superes un tercio de la capacidad de la olla.",
      "Deja liberar la presión de forma natural unos minutos antes de mover la válvula a Venting.",
      "Abre la tapa siempre alejando la cara y las manos del vapor.",
    ],
  },
};

let timerContext = null;

const STOPWORDS = new Set([
  "con", "sin", "para", "tipo", "fresco", "fresca", "picado", "picada",
  "rallado", "rallada", "en", "de", "la", "el", "los", "las", "y", "o",
  "al", "del", "un", "una", "unos", "unas", "grande", "grandes", "mediano",
  "mediana", "pequeno", "pequena", "troceado", "troceada", "cubos", "tiras",
  "rodajas", "laminado", "laminada", "molida", "entera", "entero",
]);

function normalizeText(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/** Ingredients whose name appears in the step text (best effort, no recipe changes). */
function matchedIngredients(recipe, step) {
  const text = normalizeText(step.text);
  return recipe.ingredients.filter((ingredient) => {
    const tokens = normalizeText(ingredient.item)
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
    return tokens.some((token) => text.includes(token) || text.includes(token.replace(/s$/, "")));
  });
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

function ingredientRowHTML(ingredient) {
  const qty = [ingredient.qty, ingredient.unit].filter(Boolean).join(" ");
  return `<li class="ing"><span class="ing__qty">${esc(qty) || "—"}</span><span class="ing__item">${esc(ingredient.item)}</span></li>`;
}

function closeSheet(sheet) {
  if (!sheet || sheet.hidden) return;
  sheet.classList.remove("is-open");
  document.body.classList.remove("sheet-open");
  window.setTimeout(() => {
    if (!sheet.classList.contains("is-open")) sheet.hidden = true;
  }, 180);
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const sheet = document.getElementById("ingredientSheet");
  if (sheet && !sheet.hidden) closeSheet(sheet);
});

subscribe(() => {
  const slot = document.getElementById("timerSlot");
  if (!slot || !timerContext) return;
  slot.innerHTML = timerInnerHTML(
    timerContext.recipeId,
    timerContext.stepIndex,
    timerContext.step,
    timerContext.machineStep,
  );
});

function timerInnerHTML(recipeId, stepIndex, step, machineStep = false) {
  const minutes = step.device?.timeMinutes;
  if (!minutes) return "";

  const active = getTimerState();
  const reminder = machineStep
    ? '<p class="timer-box__hint">La olla tiene su propio tiempo: este aviso es solo un recordatorio y no la detiene.</p>'
    : "";

  if (isTimerFor(recipeId, stepIndex)) {
    if (active && active.done) {
      return `
        <div class="timer-box__row">
          <span class="timer-box__label">${machineStep ? "Recordatorio cumplido" : "¡Tiempo cumplido!"}</span>
          <span class="timer-display is-done">${machineStep ? "Espera el bip de la olla" : "Listo"}</span>
        </div>
        <button type="button" class="btn btn--ghost" data-action="stop-timer">Detener alarma</button>`;
    }
    return `
      <div class="timer-box__row">
        <span class="timer-box__label">${machineStep ? "Recordatorio en curso" : "Temporizador en curso"}</span>
        <span class="timer-display">${formatRemaining(active ? active.remainingMs : 0)}</span>
      </div>
      <button type="button" class="btn btn--ghost" data-action="stop-timer">Detener temporizador</button>
      ${reminder}`;
  }

  if (active && !active.done) {
    return `
      <div class="timer-box__row">
        <span class="timer-box__label">Temporizador activo en otro paso</span>
        <span class="timer-display">${formatRemaining(active.remainingMs)}</span>
      </div>
      <button type="button" class="btn btn--ghost" data-action="stop-timer">Detener temporizador</button>`;
  }

  return `
    <div class="timer-box__row">
      <span class="timer-box__label">${machineStep ? "Recordatorio opcional" : "Temporizador del paso"}</span>
      <span class="timer-display">${formatClock(minutes)}</span>
    </div>
    ${reminder}
    <button type="button" class="btn btn--primary" data-action="start-timer">
      ${machineStep ? "Iniciar recordatorio" : "Iniciar temporizador"} (${minutes} min)
    </button>`;
}

export function render(container, ctx, recipeId) {
  const recipe = ctx.byId.get(recipeId);
  if (!recipe) {
    container.innerHTML = `
      <div class="page">
        <div class="empty">
          <span class="empty__icon">🍲</span>
          <h2>Receta no encontrada</h2>
          <a class="btn btn--primary" href="#/library">Volver a recetas</a>
        </div>
      </div>`;
    return;
  }

  let progress = getProgress(recipeId);
  if (!progress || progress.status === "done") {
    progress = startRecipe(recipeId);
  }

  const renderAll = () => {
    progress = getProgress(recipeId);
    if (!progress || progress.status !== "active") {
      progress = startRecipe(recipeId);
    }
    if (progress.viewingStep >= recipe.steps.length) {
      restartRecipe(recipeId);
      progress = getProgress(recipeId);
    }
    if (recipe.risk && !progress.safetyAcknowledged) {
      renderSafety();
      return;
    }
    renderStep();
  };

  const handleNext = () => {
    const result = advance(recipeId, recipe.steps.length);
    if (result.finished) {
      finishRecipe(recipeId);
      stopTimer();
      renderFinish();
      return;
    }
    renderStep();
  };

  container.onclick = (event) => {
    const starButton = event.target.closest("[data-star]");
    if (starButton) {
      const updated = setStars(recipeId, Number(starButton.dataset.star));
      const host = document.getElementById("finishStars");
      if (host) {
        host.innerHTML = starRow(updated.stars, { interactive: true });
      }
      return;
    }

    const button = event.target.closest("[data-action]");

    if (event.target.id === "ingredientSheet") {
      closeSheet(event.target);
      return;
    }

    if (!button) return;

    switch (button.dataset.action) {
      case "ack":
        acknowledgeSafety(recipeId);
        renderAll();
        break;
      case "open-ingredients": {
        const sheet = document.getElementById("ingredientSheet");
        if (sheet) {
          sheet.hidden = false;
          document.body.classList.add("sheet-open");
          requestAnimationFrame(() => sheet.classList.add("is-open"));
          sheet.querySelector(".sheet__close")?.focus();
        }
        break;
      }
      case "close-ingredients": {
        const sheet = document.getElementById("ingredientSheet");
        if (sheet) closeSheet(sheet);
        break;
      }
      case "back":
        goBack(recipeId);
        renderStep();
        break;
      case "next":
        handleNext();
        break;
      case "return":
        returnToProgress(recipeId);
        renderStep();
        break;
      case "restart":
        if (!window.confirm("¿Reiniciar esta receta desde el paso 1?")) return;
        restartRecipe(recipeId);
        stopTimer();
        renderAll();
        break;
      case "start-timer": {
        const current = getProgress(recipeId);
        const step = recipe.steps[current.viewingStep];
        if (step && step.device && step.device.timeMinutes) {
          startTimer({
            recipeId,
            stepIndex: current.viewingStep,
            minutes: step.device.timeMinutes,
            label: `Paso ${current.viewingStep + 1}`,
          });
          renderStep();
        }
        break;
      }
      case "stop-timer":
        stopTimer();
        renderStep();
        break;
      case "again":
        restartRecipe(recipeId);
        stopTimer();
        renderAll();
        break;
      case "library":
        location.hash = "#/library";
        break;
      case "detail":
        location.hash = `#/recipe/${recipeId}`;
        break;
      default:
        break;
    }
  };

  function renderSafety() {
    timerContext = null;
    const copy = RISK_COPY[recipe.risk];
    container.innerHTML = `
      <div class="page">
        <a class="back-link" href="#/recipe/${esc(recipe.id)}">← Salir</a>
        <div class="safety">
          <svg class="safety__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3 2.8 20.2h18.4L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M12 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <circle cx="12" cy="17.2" r="1.1" fill="currentColor"/>
          </svg>
          <h1>Antes de empezar: ${esc(copy.title)}</h1>
          <p style="color:var(--muted);font-size:0.9rem">${esc(copy.intro)}</p>
          <ul>${copy.items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
          <button type="button" class="btn btn--primary btn--lg" data-action="ack">Entendido, empezar</button>
        </div>
      </div>`;
  }

  function renderStep() {
    const current = getProgress(recipeId);
    if (!current) return;

    const total = recipe.steps.length;
    const index = Math.min(current.viewingStep, total - 1);
    const step = recipe.steps[index];
    const reviewing = index < current.progressStep;
    const isLast = index === total - 1 && index === current.progressStep;
    const percent = Math.round(((index + 1) / total) * 100);
    const machineStep = isMachineProgram(step.device?.function);
    const currentIngredients = matchedIngredients(recipe, step);
    const groups = groupIngredients(recipe.ingredients);

    timerContext = { recipeId, stepIndex: index, step, machineStep };

    container.innerHTML = `
      <div class="page cook">
        <div class="cook-top">
          <div class="cook-top__row">
            <a class="back-link" style="margin:0" href="#/recipe/${esc(recipe.id)}">← Salir</a>
            <span>Paso ${index + 1} de ${total}</span>
          </div>
          <div class="cook-top__row">
            <span class="cook-top__title">${esc(recipe.title)}</span>
            <div class="cook-top__tools">
              <button type="button" class="fchip" data-action="open-ingredients">Ingredientes</button>
              <button type="button" class="fchip" data-action="restart">Reiniciar</button>
            </div>
          </div>
          <div class="progressbar" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${index + 1}">
            <div class="progressbar__fill" style="width:${percent}%"></div>
          </div>
        </div>

        ${
          recipe.confidence === "estimada"
            ? `<div class="estimate-note">
                 <strong>Receta estimada.</strong>&nbsp;Los tiempos no están verificados en la olla; ajústalos la primera vez.
               </div>`
            : ""
        }

        ${
          reviewing
            ? `<div class="review-banner">
                 <p>Estás viendo un paso anterior. Tu avance está guardado en el paso ${current.progressStep + 1}.</p>
                 <button type="button" data-action="return">Volver a donde quedé (paso ${current.progressStep + 1})</button>
               </div>`
            : ""
        }

        <div class="step-card">
          <div class="step-number">Paso ${index + 1}</div>
          <p class="step-text">${esc(step.text)}</p>
          <div class="chips">${deviceChips(step, { targetTime: machineStep })}</div>
          ${
            machineStep && step.device?.timeMinutes
              ? `<div class="device-note">
                   <strong>La olla manda.</strong>&nbsp;Este programa tiene su propio tiempo y empieza a contar al alcanzar la presión, así que su bip puede llegar después de este recordatorio. Si el panel muestra otro tiempo, ajústalo con «+» / «−» antes de que empiece la cuenta.
                 </div>`
              : ""
          }
          ${step.tip ? `<div class="step-tip"><strong>Tip:</strong> ${esc(step.tip)}</div>` : ""}
          ${
            step.timer && step.device?.timeMinutes
              ? `<div class="timer-box" id="timerSlot">${timerInnerHTML(recipeId, index, step, machineStep)}</div>`
              : ""
          }
        </div>

        <div class="cook-actions">
          <button type="button" class="btn btn--ghost" data-action="back" ${index === 0 ? "disabled" : ""}>Atrás</button>
          <button type="button" class="btn btn--primary" data-action="next">${isLast ? "Terminar" : "Siguiente"}</button>
        </div>
      </div>

      <div class="sheet-backdrop" id="ingredientSheet" hidden>
          <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="ingredientSheetTitle">
            <div class="sheet__head">
              <div>
                <h2 class="sheet__title" id="ingredientSheetTitle">Ingredientes</h2>
                <p class="sheet__sub">Paso ${index + 1} de ${total} · ${recipe.servings} ${recipe.servings === 1 ? "porción" : "porciones"}</p>
              </div>
              <button type="button" class="sheet__close" data-action="close-ingredients" aria-label="Cerrar ingredientes">×</button>
            </div>
            <div class="sheet__body">
              ${
                currentIngredients.length
                  ? `<div class="sheet__current">
                       <div class="sheet__label">En este paso</div>
                       <ul class="ing-list">${currentIngredients.map(ingredientRowHTML).join("")}</ul>
                     </div>`
                  : ""
              }
              <div class="sheet__label">Toda la receta</div>
              ${groups
                .map(
                  ([group, items]) => `
                <div class="ing-group">
                  <div class="ing-group__name">${esc(group)}</div>
                  <ul class="ing-list">${items.map(ingredientRowHTML).join("")}</ul>
                </div>`,
                )
                .join("")}
            </div>
          </section>
        </div>`;
  }

  function renderFinish() {
    timerContext = null;
    const rating = getRating(recipeId);
    container.innerHTML = `
      <div class="page cook">
        <div class="finished">
          <div class="finished__icon">✓</div>
          <h1>¡Bien hecho!</h1>
          <p>Terminaste <strong>${esc(recipe.title)}</strong>. Quedó registrada como preparada hoy.</p>

          <div id="finishStars" class="finished__stars">
            ${starRow(rating.stars, { interactive: true })}
          </div>
          <p style="font-size:0.8rem;color:var(--muted);margin-top:-6px">¿Cómo te quedó? (opcional)</p>

          <textarea
            class="note-field"
            id="finishNote"
            maxlength="500"
            placeholder="Nota para la próxima vez…"
            style="text-align:left"
          >${esc(rating.personalNote)}</textarea>

          <div class="finished-actions">
            <a class="btn btn--primary btn--lg" href="#/library" data-action="library">Volver a recetas</a>
            <a class="btn btn--ghost" href="#/recipe/${esc(recipe.id)}" data-action="detail">Ver la receta</a>
            <button type="button" class="btn btn--ghost" data-action="again">Cocinar de nuevo</button>
          </div>
        </div>
      </div>`;

    const note = container.querySelector("#finishNote");
    let noteTimer = null;
    note.addEventListener("input", () => {
      if (noteTimer) clearTimeout(noteTimer);
      noteTimer = setTimeout(() => setPersonalNote(recipeId, note.value), 500);
    });
    note.addEventListener("blur", () => {
      if (noteTimer) clearTimeout(noteTimer);
      setPersonalNote(recipeId, note.value);
    });
  }

  renderAll();
}
