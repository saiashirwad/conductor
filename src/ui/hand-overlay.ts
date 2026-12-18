import type { Point } from "../gestures/tracking.ts";
import { fitCanvas } from "./dom.ts";
export function project(p: Point, w: number, h: number, vw: number, vh: number) {
  const scale = Math.max(w / vw, h / vh);
  return { x: w / 2 + (0.5 - p.x) * vw * scale, y: h / 2 + (p.y - 0.5) * vh * scale };
}

export function handOverlay(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  const c = canvas.getContext("2d")!;
  const colors = ["#40e3d1", "#459aff", "#a870ff", "#ff619f", "#ffb563"];
  return (hand: Point[]) => {
    const { w, h, dpr } = fitCanvas(canvas);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    if (hand.length !== 21 || !video.videoWidth) return [];
    const tips: Point[] = [];
    const at = (i: number) => project(hand[i], w, h, video.videoWidth, video.videoHeight);
    const wrist = at(0);
    for (const [i, color] of colors.entries()) {
      c.beginPath();
      c.moveTo(wrist.x, wrist.y);
      for (let j = 1; j <= 4; j++) {
        const p = at(i * 4 + j);
        c.lineTo(p.x, p.y);
      }
      c.lineWidth = 1.2;
      c.globalAlpha = 0.48;
      c.strokeStyle = color;
      c.stroke();
      const tip = at(i * 4 + 4);
      tips.push({ x: tip.x / w, y: tip.y / h });
      c.globalAlpha = 1;
      c.save();
      c.shadowBlur = 14;
      c.shadowColor = color;
      c.beginPath();
      c.arc(tip.x, tip.y, 3.2, 0, 2 * Math.PI);
      c.fillStyle = color;
      c.fill();
      c.restore();
      c.beginPath();
      c.arc(tip.x, tip.y, 7, 0, 2 * Math.PI);
      c.globalAlpha = 0.6;
      c.stroke();
      c.globalAlpha = 1;
    }
    return tips;
  };
}
