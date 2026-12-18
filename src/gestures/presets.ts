import { parseRoutes, presets, type Route } from "./mappings.ts";

export type Preset = { name: string; routes: Route[] };
export type Library = { active: Preset; saved: Preset[] };

function parse(value: unknown): Preset | undefined {
  if (
    !value ||
    typeof value !== "object" ||
    !("routes" in value) ||
    !("name" in value) ||
    typeof value.name !== "string"
  )
    return undefined;
  const routes = parseRoutes(value.routes);
  return routes ? { name: value.name, routes } : undefined;
}

// A corrupt entry should not make the rest of the player's library disappear.
export function readLibrary(raw: string | null): Library {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    data = null;
  }
  if (!data || typeof data !== "object") return { active: structuredClone(presets[0]), saved: [] };
  const active = ("active" in data && parse(data.active)) || structuredClone(presets[0]);
  const builtin = presets.find((p) => p.name === active.name);
  // Editing a built-in clears its name. Only refresh unedited defaults.
  if (builtin) active.routes = structuredClone(builtin.routes);
  const saved: Preset[] = [];
  if ("saved" in data && Array.isArray(data.saved)) {
    for (const entry of data.saved) {
      const preset = parse(entry);
      if (preset) saved.push(preset);
    }
  }
  return { active, saved };
}
