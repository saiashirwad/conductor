import assert from "node:assert/strict";
import test from "node:test";

import { drive, orchestraModes } from "../src/audio/orchestra.ts";
import { radiationGains } from "../src/audio/radiation.ts";
import { plays, register, sections } from "../src/audio/sections.ts";

void test("the orchestration keeps the demo balance and register roles", () => {
  assert.deepEqual(
    sections.map((s) => s.role),
    "Chord Inner Chord Bass Top Top Inner Bass Inner Top Chord Bass".split(" "),
  );
  assert.deepEqual(
    [sections[0].gain, sections[4].gain, sections[8].gain],
    [0.9 * 0.84, 0.63 * 0.58, 0.76 * 0.52],
  );
});
void test("a part can play the full chord, melody, bass, or interior", () => {
  const notes = [220, 330, 440, 550];
  for (const [role, expected] of [
    ["Chord", notes],
    ["Top", [550]],
    ["Bass", [220]],
    ["Inner", [330, 440]],
  ] as const) {
    assert.deepEqual(
      notes.filter((hz) => plays(role, hz, 220, 550, 4)),
      expected,
    );
    assert.ok(plays(role, 220, 220, 220, 1));
  }
});
void test("each key stays in range without changing pitch class", () => {
  for (const [i, s] of sections.entries()) {
    for (let key = 0; key < 128; key++) {
      const pitch = register(key, i);
      assert.ok(pitch >= s.low && pitch <= s.high);
      assert.equal(Math.abs(pitch - key) % 12, 0);
    }
  }
});

void test("physical drivers respond to their returning wave and remain bounded", () => {
  assert.equal(orchestraModes, 12288);
  for (const s of sections.keys()) {
    assert.notEqual(drive(s, 0.18, 0.7, -0.4), drive(s, 0.18, 0.7, 0.4));
    let wave = 0;
    for (let t = 0; t < 4096; t++) {
      wave = 0.52 * drive(s, (t % 128) / 128, (t % 512) / 511, wave) + 0.48 * wave;
      assert.ok(Number.isFinite(wave) && Math.abs(wave) < 3);
    }
  }
});

void test("every desk has a bounded calibration for each resonant mode", () => {
  assert.equal(radiationGains.length, sections.length);
  for (const row of radiationGains) {
    assert.equal(row.length, 32);
    assert.ok(row.every((v) => v > 0 && Number.isFinite(v) && v < 16));
  }
});
