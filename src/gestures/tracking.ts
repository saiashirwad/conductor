import { oneEuro } from "./filter.ts";
import { defaults, type Mapping, type Target } from "./position.ts";
export type Point = { x: number; y: number; z?: number };
export const neutral = { gain: 1, tone: 0, vibrato: 1, room: 0, damp: 0 };
export type Expression = typeof neutral;
function unit(n: number) {
  return Math.max(0, Math.min(1, n));
}
function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function extension(hand: Point[]) {
  const wrist = hand[0];
  const span = Math.max(0.001, distance(hand[5], hand[17]));
  return [0, 1, 2, 3, 4].map((i) => {
    const tip = hand[4 + i * 4],
      joint = hand[2 + i * 4],
      base = hand[1 + i * 4];
    if (!i) return unit((distance(tip, hand[17]) / span - 1.04) / 0.59);
    const length = Math.max(0.001, distance(base, joint) + distance(joint, tip));
    const straight = unit((distance(tip, base) / length - 0.68) / 0.29);
    const reach = unit((distance(tip, wrist) - distance(joint, wrist)) / (0.46 * span));
    return straight * reach;
  });
}

// Use the base of the middle finger for position. Curling fingers shouldn't
// move the position controls. Positive values mean screen right and up.
function axis(value: number) {
  const delta = value - 0.5;
  return Math.sign(delta) * unit((Math.abs(delta) - 0.035) / 0.36);
}
export function conductor(mapping: Mapping = { ...defaults }) {
  let hand: Point[] = [];
  let flex = [0, 0, 0, 0, 0];
  let lastSeen = -Infinity,
    lastFrame = 0;
  const filterOpen = oneEuro(2, 4),
    filterX = oneEuro(1.4, 3),
    filterY = oneEuro(1.4, 3);
  let openness = 0.75,
    raw = 0.75,
    filtered = 0.75,
    x = 0,
    y = 0;
  let accent = 0,
    damp = 0,
    flutter = 0;
  let turn = 0,
    direction = 0,
    extreme = 0,
    lastStrike = -Infinity;
  let history: { time: number; value: number }[] = [];

  function detect(
    points: Point[],
    now: number,
    screen: Point = { x: 1 - (points[9]?.x ?? 0.5), y: points[9]?.y ?? 0.5 },
  ) {
    if (points.length !== 21) return;
    const dt = now - lastSeen;
    lastSeen = now;
    hand = points;
    flex = extension(hand);
    raw = flex.reduce((sum, f) => sum + f, 0) / 5;
    filtered = filterOpen(raw, dt);
    x = axis(filterX(screen.x, dt));
    y = axis(filterY(1 - screen.y, dt));
    if (dt > 150 || dt <= 0 || mapping.classic) {
      history = [];
      extreme = filtered;
      direction = 0;
      turn = now;
      accent = damp = flutter = 0;
    }
    // A short window rejects camera jitter and ignores slow swells.
    history = history.filter((sample) => now - sample.time <= 135);
    history.push({ time: now, value: filtered });
    const change = filtered - history[0].value;
    if (Math.abs(change) > 0.36 && now - lastStrike > 125) {
      lastStrike = now;
      const strength = unit((Math.abs(change) - 0.32) * 3.5);
      accent = change > 0 ? strength : 0;
      damp = change < 0 ? strength : 0;
      flutter = 0;
      history = [];
    }
    // Only repeated small reversals add vibrato. A steady palm stays steady.
    const delta = filtered - extreme;
    if (direction * delta > 0) extreme = filtered;
    else if (Math.abs(delta) > 0.038) {
      const interval = now - turn;
      if (
        direction &&
        interval >= 60 &&
        interval < 270 &&
        Math.abs(change) < 0.26 &&
        now - lastStrike > 250
      )
        flutter = Math.min(1, flutter + 0.55);
      turn = now;
      direction = Math.sign(delta);
      extreme = filtered;
    }
  }
  function frame(now: number) {
    const dt = Math.max(0, now - lastFrame);
    lastFrame = now;
    if (now - lastSeen > 200 && hand.length) {
      hand = [];
      flex = [0, 0, 0, 0, 0];
      x = y = accent = damp = flutter = 0;
    }
    const classic = mapping.classic;
    const target = hand.length ? (classic ? raw : filtered) : 0.75;
    const tau = !hand.length ? 150 : classic ? 75 : damp > 0.1 ? 18 : accent > 0.1 ? 25 : 48;
    openness += (target - openness) * (1 - Math.exp(-dt / tau));
    const amount = (key: Target) =>
      classic
        ? 0
        : Math.max(
            -1,
            Math.min(1, (mapping.horizontal === key ? x : 0) + (mapping.vertical === key ? y : 0)),
          );
    const attack = classic ? 0 : accent;
    const shimmer = classic ? 0 : flutter;
    const controls = {
      gain: (0.1 + 1.2 * openness) * (1 + 0.36 * amount("Dynamics")) * (1 + 0.38 * attack),
      tone: Math.max(
        -0.6,
        Math.min(
          0.6,
          0.8 * (openness - 0.75) + 0.3 * amount("Brightness") + 0.14 * attack + 0.04 * shimmer,
        ),
      ),
      vibrato: 1 + 0.9 * amount("Vibrato") + 0.95 * shimmer,
      room: 0.34 * amount("Reverb"),
      damp: classic ? 0 : damp,
    };
    accent *= Math.exp(-dt / 115);
    damp *= Math.exp(-dt / 180);
    flutter *= Math.exp(-dt / 280);
    return { hand, flex, controls };
  }
  function reset() {
    lastSeen = -Infinity;
    openness = 0.75;
  }
  return { detect, frame, reset };
}
