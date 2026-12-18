# Conductor

Play notes on a MIDI or computer keyboard and shape the sound with your left hand. Five ribbons follow your fingertips. [TypeGPU](https://typegpu.xyz/) runs both the orchestral synthesizer and the visualization on the GPU.

This standalone reconstruction of the [original demo](https://conductor.texoport.in) combines the recovered ribbon shader with the audio engine and hand tracker from [Finger Orchestra](https://github.com/saiashirwad/finger-orchestra/tree/55e88ac).

## Play

1. Click the page to enable audio. Hold **Z + C + B** for a C major chord or play your MIDI keyboard. **Esc** releases held notes and stops the camera.
2. Turn on the camera and raise your left hand. Move it up for louder notes, sideways for vibrato, and open your fingers for a brighter sound. Lift your hand and bring it down quickly for an accent.
3. Open the sliders beside the camera to remap gestures or save a preset in your browser. **Demo** restores the four mappings above. Its vibrato range is 24–100% with 232% sensitivity and 146 ms smoothing.

[MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) tracks your left hand locally in a Web Worker. Camera frames stay on your device. The app never requests microphone access.

## How the sound works

The [orchestra model](src/orchestra.ts) supports eight simultaneous notes. Each note can drive four simulated players in each of twelve sections. Each player excites up to 32 resonances, for **12,288 vibration modes** at full polyphony. The model uses simplified bow, air jet, reed and lip motion. Pitch and player motion are prescribed.

The GPU [mixes the voices and simulates room reflections](src/stereo.ts) at 48 kHz. [Web Audio](src/playback.ts) schedules the result in blocks of 512 samples per channel, about 10.7 ms each.

The [tone calibration](src/radiation.ts) uses harmonic measurements from 114 sustained notes in [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0). The instrument synthesizes every note without playing back recordings.

## Run locally

Use Node.js 24 or later and a browser with WebGPU enabled.

```sh
npm ci
npm run dev
```

Open the URL Vite prints, usually [localhost:5196](http://localhost:5196). Use localhost or HTTPS for camera access.

- `npm run check` runs formatting checks, lint, tests, TypeScript and the production build.
- `npm run build` writes the static site to `dist/`.
