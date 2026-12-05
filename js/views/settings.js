import {
  exportData,
  getSettings,
  importData,
  resetAllData,
  setSettings,
} from "../store.js";
import { esc, toast } from "../ui.js";

function downloadBackup() {
  const blob = new Blob([exportData()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const today = new Date();
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;
  link.href = url;
  link.download = `dailychef-respaldo-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function render(container, ctx) {
  const settings = getSettings();
  const meta = ctx.meta ?? {};
  const userCount = ctx.recipes.filter((recipe) => recipe.source.kind === "usuario").length;
  const compiled = meta.compiledAt
    ? new Date(`${meta.compiledAt}T12:00:00`).toLocaleDateString("es-CL", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "sin fecha";

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <h1>Ajustes</h1>
        <p>Todo funciona en tu teléfono, sin internet y sin cuentas.</p>
      </div>

      <div class="settings-group">
        <div class="setting-row">
          <div class="setting-row__text">
            <span class="setting-row__title">Tamaño de texto</span>
            <span class="setting-row__hint">Más grande ayuda a leer con las manos ocupadas.</span>
          </div>
          <div class="segmented" id="fontControl" role="group" aria-label="Tamaño de texto">
            <button type="button" data-size="normal" class="${settings.fontSize === "normal" ? "is-active" : ""}">Normal</button>
            <button type="button" data-size="grande" class="${settings.fontSize === "grande" ? "is-active" : ""}">Grande</button>
          </div>
        </div>

        <div class="setting-row">
          <div class="setting-row__text">
            <span class="setting-row__title">Sonido y vibración</span>
            <span class="setting-row__hint">Alarma cuando termina un temporizador.</span>
          </div>
          <button
            type="button"
            class="switch"
            id="soundSwitch"
            role="switch"
            aria-checked="${settings.soundOn ? "true" : "false"}"
            aria-label="Activar sonido y vibración"
          ></button>
        </div>
      </div>

      <div class="settings-group">
        <div class="setting-row">
          <div class="setting-row__text">
            <span class="setting-row__title">Exportar mis datos</span>
            <span class="setting-row__hint">Avanza recetas, valoraciones, notas y recetas propias.</span>
          </div>
          <button type="button" class="btn btn--ghost" id="exportButton">Exportar</button>
        </div>
        <div class="setting-row">
          <div class="setting-row__text">
            <span class="setting-row__title">Importar respaldo</span>
            <span class="setting-row__hint">Fusiona un respaldo exportado antes.</span>
          </div>
          <button type="button" class="btn btn--ghost" id="importButton">Importar</button>
          <input type="file" id="importFile" class="hidden-input" accept="application/json,.json" />
        </div>
      </div>

      <div class="settings-group">
        <div class="setting-row">
          <div class="setting-row__text">
            <span class="setting-row__title">Borrar todos mis datos</span>
            <span class="setting-row__hint">Progreso, valoraciones, notas y recetas creadas. No se puede deshacer.</span>
          </div>
          <button type="button" class="btn btn--danger" id="resetButton">Borrar</button>
        </div>
      </div>

      <section class="panel">
        <div class="panel__head"><h2>Sobre esta app</h2></div>
        <div class="panel__body" style="display:flex;flex-direction:column;gap:6px;font-size:0.82rem;color:var(--muted)">
          <span>DailyChef ${esc(meta.appVersion ?? "1.1.0")} · uso personal</span>
          <span>${ctx.recipes.length} recetas en total${userCount ? ` · ${userCount} creadas por ti` : ""} · corpus actualizado el ${esc(compiled)}</span>
          <span>Midea Daily Food 5.7 L (MY-PC6007B) · 12 programas</span>
          <span>Tus datos se guardan solo en este dispositivo.</span>
        </div>
      </section>

      <p class="app-version">Hecho para cocinar sin distracciones.</p>
    </div>
  `;

  container.querySelector("#fontControl").addEventListener("click", (event) => {
    const button = event.target.closest("[data-size]");
    if (!button) return;
    const size = button.dataset.size;
    setSettings({ fontSize: size });
    document.documentElement.dataset.fontsize = size;
    container
      .querySelectorAll("#fontControl button")
      .forEach((el) => el.classList.toggle("is-active", el === button));
  });

  const soundSwitch = container.querySelector("#soundSwitch");
  soundSwitch.addEventListener("click", () => {
    const next = soundSwitch.getAttribute("aria-checked") !== "true";
    soundSwitch.setAttribute("aria-checked", String(next));
    setSettings({ soundOn: next });
  });

  container.querySelector("#exportButton").addEventListener("click", () => {
    downloadBackup();
    toast("Respaldo descargado.");
  });

  const fileInput = container.querySelector("#importFile");
  container.querySelector("#importButton").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importData(text);
      if (typeof ctx.refresh === "function") ctx.refresh();
      toast(
        `Respaldo importado: ${result.ratingsImported} valoraciones, ${result.progressImported} avances${
          result.userRecipesImported ? ` y ${result.userRecipesImported} recetas propias` : ""
        }.`,
      );
      render(container, ctx);
    } catch (error) {
      toast(error.message || "No se pudo importar el archivo.");
    } finally {
      fileInput.value = "";
    }
  });

  container.querySelector("#resetButton").addEventListener("click", () => {
    const confirmed = window.confirm(
      "¿Borrar todo tu progreso, valoraciones y notas? Esta acción no se puede deshacer.",
    );
    if (!confirmed) return;
    resetAllData();
    toast("Datos borrados.");
    render(container, ctx);
  });
}
