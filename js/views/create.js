import { CATEGORIES, DEVICE, DIFFICULTIES } from "../device.js";
import { validateRecipe } from "../schema.js";
import { getUserRecipe, upsertUserRecipe } from "../store.js";
import { esc, toast } from "../ui.js";

const RISK_OPTIONS = [
  { value: "", label: "Ninguno" },
  { value: "legumbres", label: "Legumbres (máx. ½ olla)" },
  { value: "liquidos-espumosos", label: "Líquidos que espuman (máx. ⅓)" },
];

function option(value, label, selected) {
  return `<option value="${esc(value)}"${selected ? " selected" : ""}>${esc(label)}</option>`;
}

function functionOptions(selected) {
  return [
    option("", "— Sin función —", !selected),
    ...DEVICE.functions.map((fn) => option(fn, fn, selected === fn)),
    ...DEVICE.actions.map((fn) => option(fn, fn, selected === fn)),
  ].join("");
}

function levelOptions(selected) {
  return [
    option("", "— Sin nivel —", !selected),
    ...DEVICE.levels.map((level) => option(level, level, selected === level)),
  ].join("");
}

function lidOptions(selected) {
  return [
    option("", "— Sin indicar —", !selected),
    option("abierta", "Abierta", selected === "abierta"),
    option("cerrada", "Cerrada", selected === "cerrada"),
  ].join("");
}

function valveOptions(selected) {
  return [
    option("", "— Sin válvula —", !selected),
    ...DEVICE.valves.map((valve) => option(valve, valve, selected === valve)),
  ].join("");
}

function ingredientRow(ingredient = {}) {
  return `
    <div class="ing-row" data-ing-row>
      <input data-ing="qty" placeholder="Cant." aria-label="Cantidad" value="${esc(ingredient.qty ?? "")}" />
      <input data-ing="unit" placeholder="Unidad" aria-label="Unidad" value="${esc(ingredient.unit ?? "")}" />
      <input data-ing="item" placeholder="Ingrediente" aria-label="Ingrediente" value="${esc(ingredient.item ?? "")}" />
      <button type="button" class="remove-btn" data-remove-ingredient aria-label="Quitar ingrediente">×</button>
    </div>`;
}

function stepEditor(step = {}, index = 0) {
  const device = step.device ?? {};
  return `
    <div class="step-editor" data-step-box>
      <div class="step-editor__head">
        <span class="step-editor__num">Paso <span data-step-number>${index + 1}</span></span>
        <button type="button" class="remove-btn" data-remove-step aria-label="Quitar paso">×</button>
      </div>

      <div class="field">
        <label>Instrucción</label>
        <textarea data-step="text" placeholder="Describe qué hacer en este paso…">${esc(step.text ?? "")}</textarea>
      </div>

      <div class="grid-2">
        <div class="field">
          <label>Función del panel</label>
          <select data-step="function">${functionOptions(device.function ?? "")}</select>
        </div>
        <div class="field">
          <label>Tiempo (min)</label>
          <input type="number" data-step="timeMinutes" min="0" step="1" placeholder="—" value="${device.timeMinutes ?? ""}" />
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label>Tapa</label>
          <select data-step="lid">${lidOptions(device.lid ?? "")}</select>
        </div>
        <div class="field">
          <label>Válvula</label>
          <select data-step="valve">${valveOptions(device.valve ?? "")}</select>
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label>Nivel de presión</label>
          <select data-step="level">${levelOptions(device.level ?? "")}</select>
        </div>
        <div class="field" style="justify-content:flex-end">
          <label class="check-line">
            <input type="checkbox" data-step="timer" ${step.timer ? "checked" : ""} />
            Usar temporizador
          </label>
        </div>
      </div>

      <div class="field">
        <label>Tip del paso (opcional)</label>
        <input data-step="tip" placeholder="Consejo para este paso" value="${esc(step.tip ?? "")}" />
      </div>
    </div>`;
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function readField(root, name) {
  const element = root.querySelector(`[data-field="${name}"]`);
  return element ? element.value.trim() : "";
}

export function render(container, ctx, recipeId) {
  const editing = recipeId ? getUserRecipe(recipeId) : null;
  if (recipeId && !editing) {
    container.innerHTML = `
      <div class="page">
        <a class="back-link" href="#/create">← Crear receta</a>
        <div class="empty">
          <span class="empty__icon">🍲</span>
          <h2>No encontramos esa receta</h2>
          <p>Puede que la hayas borrado.</p>
          <a class="btn btn--primary" href="#/create">Crear una nueva</a>
        </div>
      </div>`;
    return;
  }

  const base = editing ?? {
    title: "",
    category: CATEGORIES[0],
    servings: 4,
    difficulty: "facil",
    totalMinutes: 30,
    tags: [],
    risk: null,
    ingredients: [{ qty: "", unit: "", item: "" }],
    steps: [{ text: "", device: {}, timer: false, tip: null }],
    notes: [],
    equipment: [],
    source: { kind: "usuario", name: "Receta propia", url: null },
  };

  const ingredients = base.ingredients.length ? base.ingredients : [{ qty: "", unit: "", item: "" }];
  const steps = base.steps.length ? base.steps : [{ text: "", device: {}, timer: false, tip: null }];

  container.innerHTML = `
    <div class="page">
      <div>
        <a class="back-link" href="${editing ? `#/recipe/${esc(editing.id)}` : "#/library"}">← ${editing ? "Volver a la receta" : "Recetas"}</a>
        <div class="page-head">
          <h1>${editing ? "Editar receta" : "Crear receta"}</h1>
          <p>Tu receta queda guardada en este teléfono y funciona sin internet.</p>
        </div>
      </div>

      <form id="recipeForm" class="form" novalidate>
        <section class="form-section">
          <div class="form-section__head">
            <h2>Datos básicos</h2>
            <span class="form-section__hint">Solo el título es obligatorio</span>
          </div>

          <div class="field">
            <label for="recipeTitle">Título</label>
            <input id="recipeTitle" data-field="title" placeholder="Ej.: Pollo al ajillo de mi abuela" value="${esc(base.title)}" />
          </div>

          <div class="grid-2">
            <div class="field">
              <label for="recipeCategory">Categoría</label>
              <select id="recipeCategory" data-field="category">
                ${CATEGORIES.map((category) => option(category, category, base.category === category)).join("")}
              </select>
            </div>
            <div class="field">
              <label for="recipeDifficulty">Dificultad</label>
              <select id="recipeDifficulty" data-field="difficulty">
                ${DIFFICULTIES.map((value) => option(value, { facil: "Fácil", media: "Media", dificil: "Difícil" }[value], base.difficulty === value)).join("")}
              </select>
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label for="recipeServings">Porciones</label>
              <input id="recipeServings" data-field="servings" type="number" min="1" step="1" value="${base.servings}" />
            </div>
            <div class="field">
              <label for="recipeMinutes">Tiempo total (min)</label>
              <input id="recipeMinutes" data-field="totalMinutes" type="number" min="1" step="1" value="${base.totalMinutes}" />
            </div>
          </div>

          <div class="field">
            <label for="recipeTags">Etiquetas (separadas por coma)</label>
            <input id="recipeTags" data-field="tags" placeholder="rápido, familiar, chileno" value="${esc((base.tags ?? []).join(", "))}" />
          </div>

          <div class="field">
            <label for="recipeRisk">Advertencia de seguridad</label>
            <select id="recipeRisk" data-field="risk">
              ${RISK_OPTIONS.map((risk) => option(risk.value, risk.label, (base.risk ?? "") === risk.value)).join("")}
            </select>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section__head">
            <h2>Ingredientes</h2>
            <span class="form-section__hint">Cantidad, unidad y nombre</span>
          </div>
          <div id="ingredientsHost" style="display:flex;flex-direction:column;gap:8px">
            ${ingredients.map(ingredientRow).join("")}
          </div>
          <button type="button" class="add-btn" data-add="ingredient">＋ Agregar ingrediente</button>
        </section>

        <section class="form-section">
          <div class="form-section__head">
            <h2>Equipo</h2>
            <span class="form-section__hint">Opcional</span>
          </div>
          <div class="field">
            <label for="recipeEquipment">Utensilios necesarios</label>
            <input id="recipeEquipment" data-field="equipment" placeholder="canasto de vapor, licuadora, molde" value="${esc((base.equipment ?? []).join(", "))}" />
          </div>
        </section>

        <section class="form-section">
          <div class="form-section__head">
            <h2>Paso a paso</h2>
            <span class="form-section__hint">Función, tiempo, tapa y válvula</span>
          </div>
          <div id="stepsHost" style="display:flex;flex-direction:column;gap:12px">
            ${steps.map((step, index) => stepEditor(step, index)).join("")}
          </div>
          <button type="button" class="add-btn" data-add="step">＋ Agregar paso</button>
        </section>

        <section class="form-section">
          <div class="form-section__head">
            <h2>Notas</h2>
            <span class="form-section__hint">Una por línea</span>
          </div>
          <div class="field">
            <textarea data-field="notes" placeholder="Ej.: la próxima con menos sal.">${esc((base.notes ?? []).join("\n"))}</textarea>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section__head">
            <h2>Fuente</h2>
            <span class="form-section__hint">Dónde la encontraste</span>
          </div>
          <div class="field">
            <label for="recipeSource">Nombre o canal</label>
            <input id="recipeSource" data-field="sourceName" placeholder="Ej.: canal de YouTube Cocina Fácil" value="${esc(base.source?.name ?? "Receta propia")}" />
          </div>
          <div class="field">
            <label for="recipeSourceUrl">Enlace (opcional)</label>
            <input id="recipeSourceUrl" data-field="sourceUrl" type="url" inputmode="url" placeholder="https://…" value="${esc(base.source?.url ?? "")}" />
          </div>
        </section>

        <div class="form-actions">
          <a class="btn btn--ghost" href="${editing ? `#/recipe/${esc(editing.id)}` : "#/library"}">Cancelar</a>
          <button type="submit" class="btn btn--primary">${editing ? "Guardar cambios" : "Guardar receta"}</button>
        </div>
      </form>
    </div>
  `;

  const form = container.querySelector("#recipeForm");
  const ingredientsHost = container.querySelector("#ingredientsHost");
  const stepsHost = container.querySelector("#stepsHost");

  const renumber = () => {
    stepsHost.querySelectorAll("[data-step-number]").forEach((label, index) => {
      label.textContent = String(index + 1);
    });
  };

  container.onclick = (event) => {
    const add = event.target.closest("[data-add]");
    if (add) {
      if (add.dataset.add === "ingredient") {
        ingredientsHost.insertAdjacentHTML("beforeend", ingredientRow());
        const last = ingredientsHost.lastElementChild;
        last?.querySelector('[data-ing="qty"]')?.focus();
      } else {
        stepsHost.insertAdjacentHTML("beforeend", stepEditor({}, stepsHost.children.length));
        const last = stepsHost.lastElementChild;
        renumber();
        last?.querySelector("textarea")?.focus();
      }
      return;
    }

    const removeIngredient = event.target.closest("[data-remove-ingredient]");
    if (removeIngredient) {
      const rows = ingredientsHost.querySelectorAll("[data-ing-row]");
      if (rows.length === 1) {
        rows[0].querySelectorAll("input").forEach((input) => {
          input.value = "";
        });
      } else {
        removeIngredient.closest("[data-ing-row]").remove();
      }
      return;
    }

    const removeStep = event.target.closest("[data-remove-step]");
    if (removeStep) {
      const boxes = stepsHost.querySelectorAll("[data-step-box]");
      if (boxes.length === 1) {
        boxes[0].querySelectorAll("textarea, input").forEach((input) => {
          if (input.type === "checkbox") input.checked = false;
          else input.value = "";
        });
        boxes[0].querySelectorAll("select").forEach((select) => {
          select.value = "";
        });
      } else {
        removeStep.closest("[data-step-box]").remove();
        renumber();
      }
    }
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const title = readField(form, "title");
    if (!title) {
      toast("Ponle un título a la receta.");
      container.querySelector("#recipeTitle")?.focus();
      return;
    }

    const servings = Number(readField(form, "servings"));
    const totalMinutes = Number(readField(form, "totalMinutes"));

    const ingredients = [...ingredientsHost.querySelectorAll("[data-ing-row]")]
      .map((row) => ({
        qty: row.querySelector('[data-ing="qty"]').value.trim(),
        unit: row.querySelector('[data-ing="unit"]').value.trim(),
        item: row.querySelector('[data-ing="item"]').value.trim(),
      }))
      .filter((ingredient) => ingredient.item);

    const steps = [...stepsHost.querySelectorAll("[data-step-box]")]
      .map((box) => {
        const text = box.querySelector('[data-step="text"]').value.trim();
        const functionName = box.querySelector('[data-step="function"]').value;
        const timeRaw = box.querySelector('[data-step="timeMinutes"]').value;
        const timeMinutes = timeRaw ? Number(timeRaw) : null;
        const lid = box.querySelector('[data-step="lid"]').value;
        const valve = box.querySelector('[data-step="valve"]').value;
        const level = box.querySelector('[data-step="level"]').value;
        const tip = box.querySelector('[data-step="tip"]').value.trim();
        const timer = box.querySelector('[data-step="timer"]').checked && timeMinutes > 0;

        const device = {};
        if (functionName) device.function = functionName;
        if (timeMinutes > 0) device.timeMinutes = timeMinutes;
        if (lid) device.lid = lid;
        if (valve) device.valve = valve;
        if (level) device.level = level;

        return { text, device, tip: tip || null, timer };
      })
      .filter((step) => step.text);

    if (!ingredients.length) {
      toast("Agrega al menos un ingrediente con nombre.");
      return;
    }
    if (!steps.length) {
      toast("Agrega al menos un paso con instrucción.");
      return;
    }

    const splitList = (value) =>
      String(value)
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean);

    const notes = readField(form, "notes")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const recipe = {
      id: editing ? editing.id : uniqueRecipeId(title, ctx),
      title,
      category: readField(form, "category"),
      servings: Number.isFinite(servings) && servings > 0 ? Math.round(servings) : 4,
      difficulty: readField(form, "difficulty"),
      totalMinutes: Number.isFinite(totalMinutes) && totalMinutes > 0 ? Math.round(totalMinutes) : 30,
      tags: splitList(readField(form, "tags")),
      risk: readField(form, "risk") || null,
      source: {
        kind: "usuario",
        name: readField(form, "sourceName") || "Receta propia",
        url: readField(form, "sourceUrl") || null,
      },
      ingredients,
      steps,
      notes,
      equipment: splitList(readField(form, "equipment")),
      image: null,
    };

    try {
      validateRecipe(recipe);
    } catch (error) {
      toast(error.message);
      return;
    }

    const saved = upsertUserRecipe(recipe);
    if (typeof ctx.refresh === "function") ctx.refresh();
    toast(editing ? "Cambios guardados." : "Receta guardada.");
    location.hash = `#/recipe/${saved.id}`;
  });
}

function uniqueRecipeId(title, ctx) {
  const base = slugify(title) || "mi-receta";
  let id = base;
  let attempt = 0;
  while (ctx.byId.has(id) || getUserRecipe(id)) {
    attempt += 1;
    id = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (attempt > 20) break;
  }
  return id;
}
