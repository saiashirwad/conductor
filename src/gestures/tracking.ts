export type Point = { x: number; y: number; z?: number };
export const neutral = { gain: 1, tone: 0 };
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

// Hold through short gaps in detection, then ease back to keyboard dynamics.
export function conductor() {
  let hand: Point[] = [];
  let flex = [0, 0, 0, 0, 0];
  let lastSeen = -Infinity;
  let lastFrame = 0;
  let openness = 0.75;
  function detect(points: Point[], now: number) {
    if (points.length !== 21) return;
    hand = points;
    flex = extension(points);
    lastSeen = now;
  }
  function frame(now: number) {
    const dt = Math.max(0, now - lastFrame);
    lastFrame = now;
    if (now - lastSeen > 200 && hand.length) {
      hand = [];
      flex = [0, 0, 0, 0, 0];
    }
    const target = hand.length ? flex.reduce((sum, f) => sum + f, 0) / 5 : 0.75;
    openness += (target - openness) * (1 - Math.exp(-dt / (hand.length ? 75 : 150)));
    return { hand, flex, controls: { gain: 0.1 + 1.2 * openness, tone: 0.8 * (openness - 0.75) } };
  }
  function reset() {
    lastSeen = -Infinity;
    openness = 0.75;
  }
  return { detect, frame, reset };
}
