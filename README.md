# AI Humanizer Studio V1.0

Independent browser-based stereo mastering application. Built as a GitHub Pages static site with a custom JavaScript DSP engine. Audio is decoded and processed locally in the browser; there is no upload endpoint or backend.

## Run locally
Open `index.html` in a modern browser, or serve the folder over HTTP:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy to GitHub Pages
1. Create a GitHub repository (for example `ai-humanizer-studio`).
2. Upload `index.html`, `styles.css`, and `app.js` to the repository root.
3. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`.
4. Wait for the Pages deployment and open the published URL.

No build step, npm install, API key, or server is required.

## V1.0 features
- WAV/audio file import and browser-local decoding.
- Basic peak, RMS, stereo-correlation and brightness analysis.
- Hybrid workflow: adaptive starting settings plus editable controls.
- Broad 3-band EQ, low/high stereo management, width, transient punch, high-band softening/de-essing, modulated short-delay comb coloration, harmonic exciter, saturation/warmth, optional tape hiss, fades, output trim and selectable nonlinear output character.
- Original/processed playback comparison.
- Offline render to WAV PCM 16-bit, PCM 24-bit, or 32-bit float.

## Processing notes and limitations
- This is an independent implementation inspired by general mastering concepts documented in Humanizer Mastering 1.2.3. It does not copy or use that application's code, binaries, presets, or proprietary implementation.
- The adaptive analyzer uses conservative heuristics; it is not a trained AI model.
- “De-chirp” is a restrained modulated short-delay comb coloration effect, not source separation or semantic artifact detection.
- “Mono low” and “mono high” are simplified frequency-dependent stereo-width controls, not perfect linear-phase crossovers.
- The peak display and limiter/soft-clipping stage are sample-peak oriented. This release does not include oversampled true-peak limiting or standards-certified LUFS measurement.
- Browser memory and processing speed depend on the device and file length. For large files, use shorter sections or a desktop browser.
- Processing cannot change the underlying performance or guarantee any result from AI-detection systems. Always compare at matched loudness and retain the original source.

## Browser support
Modern Chromium, Firefox and Safari with Web Audio API support. A secure context or localhost is recommended.

## Project layout
- `index.html` — application interface
- `styles.css` — responsive visual design
- `app.js` — analysis, DSP, playback and WAV export
