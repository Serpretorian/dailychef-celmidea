/** Small presentation helpers shared by views. */

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

export function fmtMinutes(minutes) {
  const value = Number(minutes) || 0;
  if (value <= 0) return "";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function difficultyLabel(value) {
  return { facil: "Fácil", media: "Media", dificil: "Difícil" }[value] ?? value;
}

export function capitalize(value) {
  const text = String(value ?? "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Renders five stars. Static when `interactive` is false; otherwise emits
 * buttons with data-star attributes for the caller to wire up.
 */
export function starRow(stars, { interactive = false, extraClass = "" } = {}) {
  const value = Number(stars) || 0;
  const items = [1, 2, 3, 4, 5].map((n) => {
    const on = n <= value ? " is-on" : "";
    if (interactive) {
      return `<button type="button" class="star${on}" data-star="${n}" aria-label="★ ${n} de 5 estrellas">★</button>`;
    }
    return `<span class="star${on}" aria-hidden="true">★</span>`;
  });
  const label = value > 0 ? `${value} de 5 estrellas` : "Sin valorar";
  return `<span class="stars ${extraClass}" role="img" aria-label="${label}">${items.join("")}</span>`;
}

/** Device instruction chips for one recipe step. */
export function deviceChips(step, { targetTime = false } = {}) {
  const device = step.device ?? {};
  const chips = [];

  if (device.function) {
    chips.push(
      `<span class="chip chip--fn"><span class="chip__label">Función</span>${esc(device.function)}</span>`,
    );
  }
  if (device.timeMinutes) {
    chips.push(
      `<span class="chip chip--time"><span class="chip__label">${targetTime ? "Tiempo objetivo" : "Tiempo"}</span>${esc(fmtMinutes(device.timeMinutes))}</span>`,
    );
  }
  if (device.level) {
    chips.push(
      `<span class="chip chip--level"><span class="chip__label">Nivel</span>${esc(device.level)}</span>`,
    );
  }
  if (device.valve) {
    const kind = device.valve === "Sealing" ? "valve-sealing" : "valve-venting";
    chips.push(
      `<span class="chip chip--${kind}"><span class="chip__label">Válvula</span>${esc(device.valve)}</span>`,
    );
  }
  if (device.lid) {
    chips.push(
      `<span class="chip chip--lid"><span class="chip__label">Tapa</span>${esc(capitalize(device.lid))}</span>`,
    );
  }

  return chips.join("");
}

let toastTimer = null;

export function toast(message, duration = 2800) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("is-visible"));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("is-visible");
    setTimeout(() => {
      el.hidden = true;
    }, 220);
  }, duration);
}
