// One Euro filter. Samples arrive on the camera clock, independently of GPU frames.
export function oneEuro(minHz: number, beta: number) {
  let raw = 0,
    filtered = 0,
    velocity = 0;
  return (value: number, dtMs: number) => {
    if (dtMs <= 0 || dtMs > 150) {
      raw = filtered = value;
      velocity = 0;
      return value;
    }
    const dt = dtMs / 1000;
    const alpha = (hz: number) => 1 / (1 + 1 / (2 * Math.PI * hz * dt));
    velocity += alpha(1) * ((value - raw) / dt - velocity);
    raw = value;
    filtered += alpha(minHz + beta * Math.abs(velocity)) * (value - filtered);
    return filtered;
  };
}
