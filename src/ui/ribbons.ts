import tgpu, { common, d, std } from "typegpu";

import type { Point } from "../gestures/tracking.ts";

// Five luminous strings bend toward the mirrored fingertips. Each finger
// adds a traveling pulse at its own frequency on the shared WebGPU device.
export function ribbons(root: Awaited<ReturnType<typeof tgpu.init>>, canvas: HTMLCanvasElement) {
  const context = root.configureContext({ canvas, alphaMode: "opaque" });
  const scene = root.createUniform(d.vec4f);
  const tips = root.createUniform(d.arrayOf(d.vec4f, 5));
  const colors = root.createUniform(d.arrayOf(d.vec4f, 5), [
    d.vec4f(0.25, 0.89, 0.82, 1),
    d.vec4f(0.27, 0.6, 1, 1),
    d.vec4f(0.66, 0.43, 1, 1),
    d.vec4f(1, 0.38, 0.65, 1),
    d.vec4f(1, 0.71, 0.39, 1),
  ]);
  const pipe = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: tgpu.fragmentFn({ in: { uv: d.vec2f }, out: d.vec4f })(({ uv }) => {
      "use gpu";
      const t = scene.$.x;
      const aspect = scene.$.y;
      const x = uv.x;
      const y = uv.y;
      let rgb = d.vec3f(0.025, 0.034, 0.066);
      const star = std.fract(
        std.sin(std.floor(x * 270 * aspect) * 12.9898 + std.floor(y * 270) * 78.233) * 43758.54,
      );
      for (let i = d.u32(0); i < 5; i++) {
        const finger = tips.$[i];
        const color = colors.$[i];
        const u = d.f32(i);
        const dx = (x - finger.x) * aspect;
        const envelope = std.exp(-dx * dx * 4);
        const base = 0.49 + (u - 2) * 0.064 + 0.077 * std.sin(x * 7 + t * 0.53 + u * 0.81);
        const center = std.mix(base, finger.y, envelope * 0.94);
        const wave =
          std.sin(dx * (12 + u * 2) - t * 2.2 + u) * (0.045 + 0.065 * finger.z) * (1 - envelope);
        const delta = y - center - wave;
        const width = 0.014 + 0.024 * (1 + std.cos(x * 12 + u + t * 0.72)) + 0.023 * finger.z;
        const v = delta / width;
        const strand = std.pow(0.5 + 0.5 * std.cos(24 * v + u + t), 8);
        const dist = std.sqrt(dx * dx + (y - finger.y) * (y - finger.y));
        const core = std.exp(-dist * 85) * finger.z;
        const pulse = std.exp(-std.abs(dist - finger.w * 0.48) * 65) * (1 - finger.w) * finger.z;
        const glow = (0.11 + 0.26 * finger.z) * std.exp(-std.abs(v) * 0.9);
        const filaments =
          (0.12 + 0.58 * finger.z) * std.exp(-v * v) * (strand + 0.6 * std.exp(-std.abs(v) * 14));
        const energy = glow + filaments + 1.6 * core + 0.44 * pulse;
        rgb = std.add(rgb, std.mul(color.xyz, energy));
      }
      const dust = std.smoothstep(0.997, 1, star) * (0.15 + 0.13 * std.sin(t * 2 + star * 3830));
      return d.vec4f(rgb.x + dust, rgb.y + dust, rgb.z + dust, 1);
    }),
    targets: { format: navigator.gpu.getPreferredCanvasFormat() },
  });
  const last = Array.from({ length: 5 }, (_, i) => d.vec4f(0.18 + 0.16 * i, 0.5, 0, 1));
  const seed = Math.random() * 80;
  return (now: number, hand: Point[], flex: number[], beat: boolean) => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(1, 1200 / w);
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    for (const [i, p] of last.entries()) {
      const tip = hand[4 + i * 4];
      p.x += 0.29 * ((tip ? 1 - tip.x : 0.18 + 0.16 * i) - p.x);
      p.y += 0.29 * ((tip?.y ?? 0.49 + 0.065 * (i - 2)) - p.y);
      if (beat || (flex[i] > 0.5 && p.z < 0.1)) p.w = 0;
      p.w = Math.min(1, p.w + 0.026);
      p.z += 0.21 * (flex[i] - p.z);
    }
    scene.write(d.vec4f(now * 0.001 + seed, w / h, 0, 0));
    tips.write(last);
    pipe
      .withColorAttachment({
        view: context,
        clearValue: [0, 0, 0, 1],
        loadOp: "clear",
        storeOp: "store",
      })
      .draw(3);
  };
}
