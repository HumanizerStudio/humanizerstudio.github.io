# AI Humanizer Studio V1.0.1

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

## V1.0.1 improvements
- Fixed asynchronous WAV import by awaiting `File.arrayBuffer()` before decoding.
- Fixed pause/resume and original/processed audition switching.
- FFT-based spectral analysis using an 8192-point Hann-windowed excerpt.
- Spectral centroid, high-band energy ratio, spectral flatness, sample peak, estimated 4× true peak, RMS and stereo correlation.
- Conservative adaptive settings driven by spectral and stereo measurements.
- 4× cubic inter-sample peak reconstruction, linked-stereo lookahead peak detection, 5 ms lookahead, 80 ms release and adjustable output ceiling.
- Mono/stereo input validation; multichannel sources must be downmixed to stereo before import.
- Offline render to WAV PCM 16-bit, PCM 24-bit, or 32-bit float.
- Included dependency-free Node.js DSP smoke tests.

## V1.0 features retained
- Broad 3-band EQ, low/high stereo management, width, transient punch, high-band softening/de-essing, modulated short-delay comb coloration, harmonic exciter, saturation/warmth, optional tape hiss, fades, output trim and selectable nonlinear output character.
- Original/processed playback comparison.
- Waveform overview and local processing.

## DSP and measurement notes
- The adaptive analyzer uses deterministic DSP heuristics; it is not a trained AI model.
- The FFT analyzer examines an 8192-sample centered mono excerpt with a Hann window. For very short clips, the excerpt is zero-padded.
- The displayed true-peak figure is a 4× cubic-interpolation estimate, not a standards-certified ITU-R BS.1770 meter.
- The limiter uses the same 4× inter-sample reconstruction estimate, linked stereo peak detection, a 5 ms lookahead window and an 80 ms release. It is not a substitute for a validated commercial true-peak limiter in broadcast or compliance-critical delivery.
- “De-chirp” is a restrained modulated short-delay comb coloration effect, not source separation or semantic artifact detection.
- “Mono low” and “mono high” are simplified frequency-dependent stereo-width controls, not perfect linear-phase crossovers.
- Loudness normalization and standards-certified LUFS measurement are not included in V1.0.1.
- Processing cannot change the underlying performance or guarantee any result from AI-detection systems. Always audition at matched loudness and retain the original source.

## Validation
Run:

```bash
node tests/dsp-smoke-test.js
```

The tests use synthetic stereo WAV-like buffers (sine, transient and silence) to verify analyzer output, spectral centroid behavior and limiter ceiling behavior. They do not replace listening tests on real AI-generated program material.

## Browser support
Modern Chromium, Firefox and Safari with Web Audio API support. A secure context or localhost is recommended.

## Project layout
- `index.html` — application interface
- `styles.css` — responsive visual design
- `app.js` — analysis, DSP, playback and WAV export
- `tests/dsp-smoke-test.js` — dependency-free DSP smoke tests
