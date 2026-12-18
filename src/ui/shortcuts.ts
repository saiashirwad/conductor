import { changeMapping, defaults, readMapping } from "../gestures/position.ts";
import { byId } from "./dom.ts";

export function positionShortcuts() {
  const key = "conductor.position.v1";
  const mapping = { ...defaults };
  try {
    Object.assign(mapping, readMapping(localStorage.getItem(key)));
  } catch {
    /* Storage is optional. */
  }
  const status = byId("position");
  let timer: number | undefined;
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.code === "Escape") {
      status.textContent = "";
      return;
    }
    if (!changeMapping(mapping, e.code)) return;
    e.preventDefault();
    status.textContent = mapping.classic
      ? "Openness only · 0 to restore expression"
      : "↔ " + mapping.horizontal + "   ·   ↕ " + mapping.vertical + "   ·   0 for openness only";
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      status.textContent = "";
    }, 2600);
    try {
      localStorage.setItem(key, JSON.stringify(mapping));
    } catch {
      /* Keep the in-memory mapping. */
    }
  });
  return mapping;
}
