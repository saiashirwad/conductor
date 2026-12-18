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
void test("moving an open hand preserves the measured finger extension", () => {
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

function at(x: number, y: number) {
  const g = conductor();
  g.detect(hand(0.5), 0, { x, y });
  return g.frame(180).controls;
}
void test("screen axes change dynamics and tone independently, with a neutral center", () => {
  assert.ok(at(0.5, 0.1).gain > at(0.5, 0.9).gain);
  assert.ok(at(0.9, 0.5).tone > at(0.1, 0.5).tone);
  assert.equal(at(0.5, 0.1).tone, at(0.5, 0.9).tone);
  assert.equal(at(0.1, 0.5).gain, at(0.9, 0.5).gain);
  assert.deepEqual(at(0.48, 0.52), at(0.5, 0.5));
});
void test("a quick opening accents a chord, a snap shut damps it, reacquisition does neither", () => {
  const g = conductor();
  g.detect(hand(0.5, false), 0);
  g.frame(10);
  g.detect(hand(0.5), 40);
  const accented = g.frame(75).controls;
  for (let t = 80; t < 500; t += 40) {
    g.detect(hand(0.5), t);
    g.frame(t);
  }
  assert.ok(accented.gain > g.frame(510).controls.gain);
  g.detect(hand(0.5, false), 520);
  assert.ok(g.frame(530).controls.damp > 0.5);
  g.frame(800);
  g.detect(hand(0.5), 850);
  const newHand = g.frame(1000).controls;
  assert.equal(newHand.damp, 0);
  assert.ok(newHand.gain <= 1.31);
});
void test("small repeated finger curls increase vibrato without a cutoff", () => {
  const g = conductor();
  let peak = 1;
  for (let t = 0; t <= 1200; t += 30) {
    const pose = hand(0.5);
    if (Math.floor(t / 120) % 2) pose[8] = pose[5];
    g.detect(pose, t);
    const state = g.frame(t).controls;
    peak = Math.max(peak, state.vibrato);
    assert.equal(state.damp, 0);
  }
  assert.ok(peak > 1.3);
});
void test("openness only ignores position and fast closures", () => {
  const g = conductor({ vertical: "Reverb", horizontal: "Vibrato", classic: true });
  g.detect(hand(0.5), 0, { x: 0.9, y: 0.05 });
  g.frame(30);
  g.detect(hand(0.5, false), 55, { x: 0.1, y: 0.9 });
  const state = g.frame(70).controls;
  assert.equal(state.damp, 0);
  assert.equal(state.room, 0);
  assert.equal(state.vibrato, 1);
});
