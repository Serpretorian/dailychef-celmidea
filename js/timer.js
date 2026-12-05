/**
 * Global kitchen timer. Keeps running across navigation and survives reloads
 * (endsAt epoch is persisted). A single timer exists at a time by design:
 * one pot, one countdown.
 */

import { getSettings } from "./store.js";

const TIMER_KEY = "dailychef.timer.v1";
const TICK_MS = 500;

let timer = load();
let ticker = null;
let audioContext = null;
const listeners = new Set();

function load() {
  try {
    const raw = globalThis.localStorage?.getItem(TIMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.endsAt !== "number") return null;
    return {
      recipeId: String(parsed.recipeId ?? ""),
      stepIndex: Number.isInteger(parsed.stepIndex) ? parsed.stepIndex : 0,
      label: String(parsed.label ?? "Paso"),
      minutes: Number(parsed.minutes) || 0,
      endsAt: parsed.endsAt,
      fired: Boolean(parsed.fired),
    };
  } catch {
    return null;
  }
}

function persist() {
  try {
    if (!timer) {
      globalThis.localStorage?.removeItem(TIMER_KEY);
    } else {
      globalThis.localStorage?.setItem(TIMER_KEY, JSON.stringify(timer));
    }
  } catch {
    /* Storage may be unavailable in private mode; the timer still works in memory. */
  }
}

function emit() {
  for (const listener of listeners) {
    try {
      listener(getTimerState());
    } catch (error) {
      console.warn("[DailyChef] Error en listener del temporizador.", error);
    }
  }
}

function ensureTicker() {
  if (ticker || !timer) return;
  ticker = setInterval(() => {
    if (!timer) return;
    const remaining = timer.endsAt - Date.now();
    if (remaining <= 0 && !timer.fired) {
      timer.fired = true;
      persist();
      fireAlarm();
    }
    emit();
    if (!timer) {
      clearInterval(ticker);
      ticker = null;
    }
  }, TICK_MS);
}

function fireAlarm() {
  const settings = getSettings();
  if (settings.soundOn) beep();
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate([320, 120, 320, 120, 520]);
  }
}

function beep() {
  try {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    if (!audioContext) audioContext = new Ctx();
    if (audioContext.state === "suspended") audioContext.resume();

    const base = audioContext.currentTime;
    [0, 0.42, 0.84].forEach((offset, index) => {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = "sine";
      osc.frequency.value = 880 + index * 110;
      gain.gain.setValueAtTime(0.0001, base + offset);
      gain.gain.exponentialRampToValueAtTime(0.28, base + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, base + offset + 0.3);
      osc.connect(gain).connect(audioContext.destination);
      osc.start(base + offset);
      osc.stop(base + offset + 0.32);
    });
  } catch {
    /* Audio is best-effort; vibration and the on-screen alert remain. */
  }
}

/** Called from a user gesture (start button) so the AudioContext is unlocked. */
export function primeAudio() {
  try {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    if (!audioContext) audioContext = new Ctx();
    if (audioContext.state === "suspended") audioContext.resume();
  } catch {
    /* ignore */
  }
}

export function getTimerState() {
  if (!timer) return null;
  return {
    ...timer,
    remainingMs: Math.max(0, timer.endsAt - Date.now()),
    done: Date.now() >= timer.endsAt,
  };
}

export function startTimer({ recipeId, stepIndex, minutes, label }) {
  primeAudio();
  timer = {
    recipeId,
    stepIndex,
    label: label || "Paso",
    minutes,
    endsAt: Date.now() + minutes * 60_000,
    fired: false,
  };
  persist();
  ensureTicker();
  emit();
  return getTimerState();
}

export function stopTimer() {
  timer = null;
  persist();
  if (ticker) {
    clearInterval(ticker);
    ticker = null;
  }
  emit();
}

export function isTimerFor(recipeId, stepIndex) {
  return Boolean(timer && timer.recipeId === recipeId && timer.stepIndex === stepIndex);
}

export function subscribe(listener) {
  listeners.add(listener);
  ensureTicker();
  return () => listeners.delete(listener);
}

export function formatRemaining(ms) {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Formats a duration in minutes as a clock (e.g. 35 -> "35:00", 480 -> "8:00:00"). */
export function formatClock(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return hours > 0 ? `${hours}:${String(rest).padStart(2, "0")}:00` : `${total}:00`;
}

/** Resume the ticker if the app loads with a timer already running. */
if (timer && !timer.fired && timer.endsAt > Date.now()) {
  ensureTicker();
}
