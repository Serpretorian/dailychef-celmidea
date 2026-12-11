/**
 * Single source of truth for the physical appliance panel.
 * Verified from the official Chilean listing (mideastore.cl) for MY-PC6007B:
 * "Saltear / Asar / Cocción lenta / Carne, Curry, Sopa, Caldo, Vapor,
 *  Verduras, Pollo, Legumbres, Arroz / Inicio retardado".
 * The TrendTIC recipe for this model confirms the extra "Mi Receta" key used
 * for manual cooking times.
 */

export const DEVICE = Object.freeze({
  model: "MY-PC6007B",
  label: "Midea Daily Food 5.7 L",
  capacityLiters: 5.7,
  powerWatts: 1000,

  /** Buttons that start a cooking program. */
  functions: Object.freeze([
    "Carne",
    "Pollo",
    "Verduras",
    "Legumbres",
    "Arroz",
    "Sopa",
    "Caldo",
    "Vapor",
    "Curry",
    "Saltear",
    "Asar",
    "Cocción Lenta",
    "Mi Receta",
  ]),

  /** Panel actions that are not cooking programs by themselves. */
  actions: Object.freeze(["Liberar presión", "Mantener Caliente"]),

  /** Programs where the appliance runs its own countdown and beeps when done. */
  machinePrograms: Object.freeze([
    "Carne",
    "Pollo",
    "Verduras",
    "Legumbres",
    "Arroz",
    "Sopa",
    "Caldo",
    "Vapor",
    "Curry",
    "Asar",
    "Cocción Lenta",
  ]),

  /** "Mi Sabor" pressure/flavour levels. */
  levels: Object.freeze(["Suave", "A Punto", "Fuerte"]),

  /** Pressure valve positions. */
  valves: Object.freeze(["Sealing", "Venting"]),

  /** Lid states. */
  lids: Object.freeze(["abierta", "cerrada"]),
});

export const CATEGORIES = Object.freeze([
  "Carnes",
  "Aves",
  "Pescados y mariscos",
  "Sopas y cazuelas",
  "Arroces y granos",
  "Legumbres",
  "Pastas",
  "Verduras y guarniciones",
  "Dulces y postres",
  "Desayunos y bases",
]);

export const DIFFICULTIES = Object.freeze(["facil", "media", "dificil"]);

export const RISKS = Object.freeze(["legumbres", "liquidos-espumosos"]);

/** Confidence in the timings, used for the amber "estimada" warning. */
export const CONFIDENCES = Object.freeze(["verificada", "estimada"]);

export function isDeviceFunction(value) {
  return value == null || DEVICE.functions.includes(value) || DEVICE.actions.includes(value);
}

/** True when the appliance (not the app) owns the countdown for this program. */
export function isMachineProgram(value) {
  return DEVICE.machinePrograms.includes(value);
}
