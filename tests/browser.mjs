import assert from "node:assert/strict";
import test from "node:test";

import { chromium } from "playwright-core";
import { preview } from "vite";

void test("MIDI produces stereo audio and the camera worker processes frames", async (t) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 0, open: false } });
  t.after(() => server.close());
  const browser = await chromium.launch({
    args: [
      "--enable-unsafe-webgpu",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      ...(process.platform === "darwin" ? ["--use-angle=metal"] : []),
    ],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), { id: "keys", state: "connected" });
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) }),
    });
    window.note = (status) =>
      port.dispatchEvent(
        Object.assign(new Event("midimessage"), { data: Uint8Array.of(status, 60, 100) }),
      );
    // Inspect scheduled PCM before Chromium mutes headless playback.
    const start = Reflect.get(AudioBufferSourceNode.prototype, "start");
    AudioBufferSourceNode.prototype.start = function (...args) {
      const b = this.buffer;
      if (
        b.numberOfChannels === 2 &&
        [0, 1].every((i) => b.getChannelData(i).some((x) => Math.abs(x) > 0.001))
      )
        window.stereo = true;
      return start.apply(this, args);
    };
    // Chromium's test camera has no hand. Wait for real MediaPipe inference
    // before supplying a known pose to exercise the gesture panel.
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", ({ data }) => {
          if (data.type !== "hand") return;
          window.inferred = true;
          data.hand = Array.from({ length: 21 }, (_, i) => ({
            x: 0.35 + Math.floor((i - 1) / 4) * 0.07,
            y: i === 0 ? 0.72 : 0.5 - ((i - 1) % 4) * 0.07,
          }));
        });
      }
    };
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => document.querySelector("#hint").textContent.length > 0);
  assert.match(await page.locator("#hint").textContent(), /Play/);
  await page.click("#mapping-toggle");
  assert.equal(await page.locator("summary").count(), 9);
  assert.equal(await page.locator(".preset-bar select").inputValue(), "Demo");
  await page.evaluate(() => window.note(144));
  await page.waitForFunction(() => window.stereo);
  await page.evaluate(() => window.note(128));
  await page.click("#camera");
  await page.waitForFunction(() => window.inferred && document.querySelector("meter").value > 0);
  const track = await page
    .locator("video")
    .evaluateHandle((video) => video.srcObject.getVideoTracks()[0]);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#mappings").isHidden(), true);
  await page.keyboard.press("Escape");
  assert.equal(await track.evaluate((streamTrack) => streamTrack.readyState), "ended");
  await page.click("#mapping-toggle");
  await page.locator("summary").nth(1).click();
  await page.getByRole("button", { name: "Invert" }).click();
  await page.getByRole("button", { name: "Save as" }).click();
  await page.getByPlaceholder("Preset name").fill("Leftward");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await page.waitForFunction(() => document.querySelector("#hint").textContent.length > 0);
  await page.click("#mapping-toggle");
  assert.equal(await page.locator(".preset-bar select").inputValue(), "Leftward");
  await page.locator("summary").nth(1).click();
  assert.equal(
    await page.getByRole("button", { name: "Invert" }).getAttribute("aria-pressed"),
    "true",
  );
  assert.deepEqual(errors, []);
});
