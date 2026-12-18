import assert from "node:assert/strict";
import test from "node:test";

import { conductor, extension } from "../src/gestures/tracking.ts";

function hand(y: number, open = true) {
  const points = [{ x: 0.5, y: y + 0.25 }];
  for (let i = 0; i < 5; i++) {
    const x = 0.4 + 0.08 * (i - 1);
    for (let j = 0; j < 4; j++)
      points.push({ x: i === 0 ? 0.38 - (open ? 0.09 : 0) * j : x, y: y - (open ? 0.08 * j : 0) });
  }
  return points;
}

void test("a sustained note grows brighter and louder as the hand opens", () => {
  const g = conductor();
  g.detect(hand(0.5, false), 0);
  const closed = g.frame(180).controls;
  assert.ok(closed.gain > 0 && closed.gain < 0.3);
  g.detect(hand(0.5), 190);
  const mid = g.frame(230).controls;
  const open = g.frame(380).controls;
  assert.ok(closed.gain < mid.gain && mid.gain < open.gain && open.gain > 1);
  assert.ok(closed.tone < mid.tone && mid.tone < open.tone);
});
void test("moving an open hand does not change expression", () => {
  const a = extension(hand(0.4)),
    b = extension(hand(0.65).map((p) => ({ ...p, x: p.x + 0.2 })));
  assert.deepEqual(a, b);
});
void test("camera off restores normal keyboard dynamics", () => {
  const g = conductor();
  g.detect(hand(0.5, false), 0);
  g.frame(110);
  g.reset();
  const state = g.frame(120);
  assert.equal(state.hand.length, 0);
  assert.ok(Math.abs(state.controls.gain - 1) < 1e-6);
  assert.equal(state.controls.tone, 0);
});
