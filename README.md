# Conductor

Play chords on your computer keyboard and shape them with your left hand. Five ribbons follow your fingertips over a mirrored, full-screen camera feed.

![Conductor with the camera off](docs/conductor.png)

## Play

1. Hold **Z + C + B** for a C major chord. The two rows **Z–M** and **Q–I** play two octaves. Use the intervening letter and number keys for sharps and flats.
2. Click the camera icon or press **Space** and allow camera access. Raise your left hand and slowly close it while holding the chord. The sound softens and darkens. Open your hand to bring it back up.
3. Press **Space** again to turn off the camera without interrupting the music. **Esc** releases notes and stops the camera.

The keyboard works without a camera or MIDI device. To connect a MIDI keyboard, click the keyboard icon in the top right or press the backtick key. Click the icon again to disconnect. The camera shapes the sound of notes you play. It never triggers notes.

## Expression

Try holding a chord and keeping your open palm near the center of the screen. Raise it for more volume, lower it for less. Move left for a darker sound and right for a brighter one. The axes follow the mirrored image, with a small neutral zone around the center.

Open your fingers slowly for a swell or snap them open for an accent. A slow close fades the sound. A sharp close briefly damps it, even if the keys stay down. Repeated small finger curls deepen the vibrato.

| Key   | Action                                                                 |
| ----- | ---------------------------------------------------------------------- |
| ← / → | Cycle the horizontal mapping                                           |
| ↓ / ↑ | Cycle the vertical mapping                                             |
| /     | Show current mappings briefly                                          |
| 0     | Switch between expressive mode and the original openness-only response |
| 1     | Restore the default axes and expressive mode                           |

Each axis can control dynamics, brightness, vibrato or reverb, or be off. Your choices stay in this browser. The position and openness signals use a [One Euro filter](https://gery.casiez.net/1euro/) to steady slow gestures while keeping quick movements responsive.

## Run locally

Use Node.js 24 or later. From a checkout of this repository, run

```sh
npm ci
npm run dev
```

Open [localhost:5196](http://localhost:5196) or the address Vite prints. Camera access requires localhost or HTTPS. If MIDI is unavailable, the computer keyboard still works.

## How it works

- **[Sound](src/audio/orchestra.ts)** — Each of eight notes can drive four simulated players in each of twelve sections. With 32 resonances per player, the GPU updates up to 12,288 vibration modes. [TypeGPU](https://typegpu.xyz/) runs the synthesis, [stereo mix and room reflections](src/audio/stereo.ts). [Web Audio](src/audio/playback.ts) plays the result in 512-frame blocks at 48 kHz.
- **[Gestures](src/gestures/tracking.ts)** — [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) finds hand landmarks in a worker. The average extension of your fingers controls both loudness and brightness. When tracking drops out, the instrument eases back to its keyboard sound. Camera frames stay on your device. Conductor never requests microphone access.
- **[Ribbons](src/ui/ribbons.ts)** — A WebGPU shader bends one ribbon toward each fingertip. Finger extension changes its brightness, and opening a finger sends a pulse along its ribbon.

## Development

`npm run check` checks formatting, lint, unit tests, types and the production build. `npm run build` writes the static site to `dist/`.

To test the production build in Chromium on a WebGPU-capable machine, install the headless browser once and run the browser test.

```sh
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright-core install chromium --only-shell
npm run test:browser
```

The test plays a chord with computer keys, checks stereo playback without MIDI, and runs the hand tracker on Chromium’s test camera. After inference it supplies open and closed poses to verify the change in audio level and checks that Esc releases the camera.

## Credits

Conductor shares its synthesis engine and hand tracker with [Finger Orchestra](https://github.com/saiashirwad/finger-orchestra/tree/55e88ac). The [tone calibration](src/audio/radiation.ts) uses harmonic measurements from 114 sustained notes in [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0). All notes are synthesized during playback.
