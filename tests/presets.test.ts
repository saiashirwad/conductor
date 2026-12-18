import assert from "node:assert/strict";
import test from "node:test";

import { presets, route } from "../src/gestures/mappings.ts";
import { readLibrary } from "../src/gestures/presets.ts";

void test("a damaged active preset does not erase a saved performance", () => {
  const saved = { name: "Evening", routes: [route("height", "hall", 10, 80)] };
  const invalid = { name: "Unknown", routes: [{}] };
  const library = readLibrary(JSON.stringify({ active: invalid, saved: [invalid, saved] }));
  assert.deepEqual(library, { active: presets[0], saved: [saved] });
});
void test("defaults are independent and editing a custom route survives reload", () => {
  const library = readLibrary("bad JSON");
  library.active.name = "";
  library.active.routes[0].max = 68;
  assert.equal(readLibrary(null).active.routes[0].max, 100);
  assert.deepEqual(readLibrary(JSON.stringify(library)), library);
});
