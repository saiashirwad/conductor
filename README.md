# Conductor

Play an orchestra with one hand and conduct it with the other.

**[Try the original demo](https://conductor.texoport.in)** · [Run locally](#run-locally) · [How it works](#how-it-works)

Play notes on a MIDI or computer keyboard. Your left hand shapes the sound, and five ribbons follow your fingertips. The browser synthesizes the orchestra in real time on the GPU.

![Conductor showing the five ribbons and the vibrato controls in the gesture editor](docs/conductor.png)

## Play your first chord

1. Open Conductor in a browser with WebGPU. Click anywhere to enable audio.
2. Hold **Z + C + B** for a C major chord, or play your MIDI keyboard. Try **Z–M** and **Q–I** for two octaves.
3. Click the camera icon and raise your open left hand. Keep holding the chord while you move. The camera is optional.

The **Demo** preset in this repository uses four gestures. The original live site opens with a different preset.

| Move your left hand                        | What you hear                         |
| ------------------------------------------ | ------------------------------------- |
| Raise or lower your palm                   | The chord swells or fades.            |
| Move from left to right                    | Vibrato gets stronger.                |
| Open your fingers                          | The sound gets brighter.              |
| Lift your hand, then bring it down quickly | A brief accent lands on the downbeat. |

Use the sliders icon to assign gestures, adjust sensitivity and smoothing, or save a preset in your browser. To recreate **Demo** on the original site, start with **Essentials** and map **Left / right** to **Vibrato**. Set the range to **24–100%**, sensitivity to **232%**, and smoothing to **146 ms**.

**Esc** closes the mapping panel first. With the panel closed, **Esc** releases notes and stops the camera.

## Run locally

Use Node.js 24 or later. From a checkout of this repository, run

```sh
npm ci
npm run dev
```

Open [localhost:5196](http://localhost:5196) or the address Vite prints. Camera access requires localhost or HTTPS. If MIDI is unavailable, the computer keyboard still works.

## How it works

- **[Sound](src/audio/orchestra.ts)** — Each of eight notes can drive four simulated players in each of twelve sections. With 32 resonances per player, the GPU updates up to 12,288 vibration modes. [TypeGPU](https://typegpu.xyz/) runs the synthesis, [stereo mix and room reflections](src/audio/stereo.ts). [Web Audio](src/audio/playback.ts) plays the result in 512-frame blocks at 48 kHz.
- **[Gestures](src/gestures/tracking.ts)** — [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) finds hand landmarks in a worker. [Mappings](src/gestures/mappings.ts) turn movement into changes in expression. Camera frames stay on your device. Conductor never requests microphone access.
- **[Ribbons](src/ui/ribbons.ts)** — A WebGPU shader bends one ribbon toward each fingertip. Finger extension changes its brightness, and a downbeat sends a pulse through all five.

## Development

`npm run check` checks formatting, lint, unit tests, types and the production build. `npm run build` writes the static site to `dist/`.

To test the production build in Chromium on a WebGPU-capable machine, install the headless browser once and run the browser test.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright-core install chromium --only-shell
npm run test:browser
```

The test sends simulated MIDI, checks both audio channels, and runs the hand tracker on Chromium’s test camera. It supplies a synthetic pose after inference to check the gesture panel. It needs no MIDI device or webcam.

## Credits

Conductor shares its synthesis engine and hand tracker with [Finger Orchestra](https://github.com/saiashirwad/finger-orchestra/tree/55e88ac). The [tone calibration](src/audio/radiation.ts) uses harmonic measurements from 114 sustained notes in [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0). All notes are synthesized during playback.
