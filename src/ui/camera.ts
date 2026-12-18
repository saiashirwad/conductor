import type { Instrument } from "../audio/instrument.ts";
import { conductor, type Point } from "../gestures/tracking.ts";
import { byId, canvasById, videoById } from "./dom.ts";
import { handOverlay, project } from "./hand-overlay.ts";
import { ribbons } from "./ribbons.ts";
import { positionShortcuts } from "./shortcuts.ts";

type WorkerMessage = { type: "ready" } | { type: "error" } | { type: "hand"; hand: Point[] };

export function mountConductor(model: Instrument, unlock: () => void) {
  const camera = byId("camera");
  camera.addEventListener("click", () => void start());
  const status = byId("tracking");
  const video = videoById("camera-feed");
  const overlay = canvasById("skeleton");
  const field = canvasById("light");
  const paint = handOverlay(overlay, video);
  const gesture = conductor(positionShortcuts());
  const draw = ribbons(model.root, field);
  let stream: MediaStream | undefined;
  let worker: Worker | undefined;
  let ready = false,
    busy = false,
    enabled = false;
  let lastFrame = -1,
    generation = 0;

  function stop(message = "") {
    camera.setAttribute("aria-pressed", "false");
    camera.title = "Start camera (Space)";
    generation++;
    enabled = ready = busy = false;
    lastFrame = -1;
    gesture.reset();
    worker?.terminate();
    worker = undefined;
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    video.srcObject = null;
    video.hidden = true;
    status.textContent = message;
    model.settings.expression = gesture.frame(performance.now()).controls;
  }
  async function start() {
    if (enabled) {
      stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      stop("Camera needs HTTPS or localhost");
      return;
    }
    const session = ++generation;
    enabled = true;
    camera.title = "Cancel camera request (Space)";
    unlock();
    status.textContent = "Waiting for camera access…";
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (session !== generation) {
        input.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = input;
      const track = input.getVideoTracks()[0];
      track.addEventListener("ended", () => {
        if (session === generation) stop("Camera disconnected");
      });
      video.srcObject = input;
      await video.play();
      if (session !== generation) return;
      video.hidden = false;
      camera.setAttribute("aria-pressed", "true");
      camera.title = "Stop camera (Space)";
      status.textContent = "";
      worker = new Worker(new URL("../gestures/hand.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.addEventListener("error", () => {
        if (session === generation) stop("Tracker unavailable. Retry camera.");
      });
      worker.addEventListener("message", ({ data }: MessageEvent<WorkerMessage>) => {
        if (session !== generation) return;
        if (data.type === "error") {
          stop("Tracker unavailable. Retry camera.");
          return;
        }
        busy = false;
        if (data.type === "ready") {
          ready = true;
          return;
        }
        ready = true;

        const palm = data.hand[9];
        if (palm && video.videoWidth && video.videoHeight) {
          const w = field.clientWidth,
            h = field.clientHeight;
          if (!w || !h) return;
          const { x, y } = project(palm, w, h, video.videoWidth, video.videoHeight);
          gesture.detect(data.hand, performance.now(), { x: x / w, y: y / h });
        }
      });
    } catch (error) {
      if (session === generation)
        stop(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "Allow camera access to conduct"
            : "Camera unavailable",
        );
    }
  }
  function animate(now: number) {
    if (ready && !busy && video.readyState >= 2 && video.currentTime !== lastFrame) {
      lastFrame = video.currentTime;
      busy = true;
      const session = generation;
      void createImageBitmap(video, {
        resizeWidth: 640,
        resizeHeight: Math.round((640 * video.videoHeight) / video.videoWidth),
      })
        .then((bitmap) => {
          if (session !== generation || !worker) {
            bitmap.close();
            return;
          }
          worker.postMessage(bitmap, [bitmap]);
        })
        .catch(() => {
          if (session === generation) stop("Camera interrupted");
        });
    }
    const state = gesture.frame(now);
    model.settings.expression = state.controls;
    const tips = paint(state.hand);
    draw(now, tips, state.flex);
    requestAnimationFrame(animate);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && enabled) stop();
  });
  window.addEventListener("pagehide", () => stop());
  window.addEventListener("keydown", (e) => {
    if (
      e.code === "Space" &&
      !(e.target instanceof HTMLButtonElement) &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey
    ) {
      e.preventDefault();
      if (!e.repeat) void start();
    }
    if (e.key === "Escape" && enabled) stop();
  });
  requestAnimationFrame(animate);
}
