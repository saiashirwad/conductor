import "./ui/style.css";
import { createInstrument } from "./audio/instrument.ts";
import { mountKeyboard } from "./audio/keyboard.ts";
import { playback } from "./audio/playback.ts";
import { mountConductor } from "./ui/camera.ts";
import { byId } from "./ui/dom.ts";

const hint = byId("hint");
function fail(error: unknown) {
  console.error(error);
  hint.classList.remove("quiet");
  hint.textContent = "Audio unavailable. Reload to try again.";
}
async function init() {
  if (!navigator.gpu) {
    hint.textContent = "Conductor needs a browser with WebGPU.";
    return;
  }
  const model = await createInstrument();
  const player = playback(model, fail);
  function unlock() {
    const audio = player.unlock();
    if (audio.state === "running") hint.classList.add("quiet");
    else
      audio.addEventListener(
        "statechange",
        () => {
          if (audio.state === "running") hint.classList.add("quiet");
        },
        { once: true },
      );
  }
  mountConductor(model, unlock);
  mountKeyboard(
    unlock,
    (note, velocity) => {
      unlock();
      return player.start(note, velocity);
    },
    (amount) => {
      model.settings.pressure = amount;
    },
  );
  hint.textContent = "Hold Z + C + B to play a chord · Space for camera · Esc to stop";
}
void init().catch(fail);
