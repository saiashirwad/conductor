import assert from "node:assert/strict";
import test from "node:test";

import { chromium } from "playwright-core";
import { preview } from "vite";

void test("computer keyboard plays stereo audio and hand openness shapes the held chord", async (t) => {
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
    Object.defineProperty(navigator, "requestMIDIAccess", { value: undefined });
    window.energy = [];
    // Inspect scheduled PCM before Chromium mutes headless playback.
    const start = Reflect.get(AudioBufferSourceNode.prototype, "start");
    AudioBufferSourceNode.prototype.start = function (...args) {
      const b = this.buffer;
      if (
        b.numberOfChannels === 2 &&
        [0, 1].every((i) => b.getChannelData(i).some((x) => Math.abs(x) > 0.001))
      )
        window.stereo = true;
      window.energy.push(b.getChannelData(0).reduce((acc, x) => acc + x * x, 0));
      return start.apply(this, args);
    };
    // Chromium's test camera has no hand. Wait for real MediaPipe inference
    // before supplying a known pose to exercise expression.
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener("message", ({ data }) => {
          if (data.type !== "hand") return;
          window.inferred = true;
          data.hand = Array.from({ length: 21 }, (_, i) => ({
            x: 0.35 + Math.floor((i - 1) / 4) * 0.07,
            y: i === 0 ? 0.72 : 0.5 - ((i - 1) % 4) * (window.closedHand ? 0 : 0.07),
          }));
        });
      }
    };
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => document.querySelector("#hint").textContent.includes("Hold"));
  assert.equal(await page.locator("button,input,select,a").count(), 0);
  for (const key of ["z", "c", "b"]) await page.keyboard.down(key);
  await page.waitForFunction(() => window.stereo);
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.inferred);
  const track = await page
    .locator("video")
    .evaluateHandle((video) => video.srcObject.getVideoTracks()[0]);
  assert.equal(await page.locator("video").isVisible(), true);
  async function power(closed) {
    await page.evaluate((value) => {
      window.closedHand = value;
      window.energy = [];
    }, closed);
    await page.waitForFunction(() => window.energy.length >= 115);
    return page.evaluate(() => window.energy.slice(-30).reduce((sum, x) => sum + x, 0));
  }
  const open = await power(false),
    quiet = await power(true),
    reopened = await power(false);
  assert.ok(
    quiet > 0 && quiet < open * 0.5 && reopened > quiet * 2,
    JSON.stringify({ open, quiet, reopened }),
  );
  await page.keyboard.press("Escape");
  assert.equal(await track.evaluate((streamTrack) => streamTrack.readyState), "ended");
  assert.equal(await page.locator("video").isHidden(), true);
  assert.deepEqual(errors, []);
});
