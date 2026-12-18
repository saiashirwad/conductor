export const targets = ["Off", "Dynamics", "Brightness", "Vibrato", "Reverb"] as const;
export type Target = (typeof targets)[number];
export type Mapping = { horizontal: Target; vertical: Target; classic: boolean };
export const defaults: Mapping = { horizontal: "Brightness", vertical: "Dynamics", classic: false };

export function readMapping(raw: string | null): Mapping {
  try {
    const saved: unknown = JSON.parse(raw ?? "null");
    if (
      saved &&
      typeof saved === "object" &&
      "horizontal" in saved &&
      "vertical" in saved &&
      "classic" in saved &&
      typeof saved.classic === "boolean"
    ) {
      const horizontal = targets.find((t) => t === saved.horizontal);
      const vertical = targets.find((t) => t === saved.vertical);
      if (horizontal && vertical) return { horizontal, vertical, classic: saved.classic };
    }
  } catch {
    /* Ignore malformed preferences. */
  }
  return { ...defaults };
}

export function changeMapping(m: Mapping, code: string) {
  if (code === "Digit0") m.classic = !m.classic;
  else if (code === "Digit1") Object.assign(m, defaults);
  else if (code !== "Slash") {
    const horizontal = code === "ArrowLeft" || code === "ArrowRight";
    if (!horizontal && code !== "ArrowUp" && code !== "ArrowDown") return false;
    const axis = horizontal ? "horizontal" : "vertical";
    const step = code === "ArrowRight" || code === "ArrowUp" ? 1 : -1;
    m[axis] = targets[(targets.indexOf(m[axis]) + step + targets.length) % targets.length];
    m.classic = false;
  }
  return true;
}
