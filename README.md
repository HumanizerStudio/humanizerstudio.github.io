# AI Humanizer Studio V1.1

A static, GitHub Pages-ready audio refinement application. Processing runs locally in the browser; there is no upload endpoint, API key, npm dependency, or server-side audio processing.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` and import a mono or stereo audio file. For best compatibility, use WAV. Browser memory is the main limit for long/high-resolution files.

## Deploy to GitHub Pages

1. Extract this ZIP.
2. Upload the contents of `AI-Humanizer-Studio-V1.1/` to the repository root (keep `index.html`, `styles.css`, `dsp.js`, and `app.js` together).
3. In GitHub, open **Settings → Pages** and deploy from `main` / root.
4. Open the Pages URL after deployment completes. On iPhone, tap the full audio import panel and choose a local audio file from Files, iCloud Drive, or On My iPhone. If an iCloud file is not selectable, download it in Files first. The import field accepts WAV, MP3, M4A, AAC, FLAC, and AIFF; actual decoding depends on iOS Safari codec support.

## Signal flow

1. **AI Artifact Reduction** — STFT spectral attenuation using an adaptive per-bin low-percentile floor, narrow-bin outlier attenuation, transient envelope smoothing, and conservative stereo-side correction.
2. **AI Humanization** — low-level envelope-dependent gain shaping, low-order nonlinear harmonic enrichment, tape-like saturation, and restrained mid/side depth adjustment.
3. **Six-stage ballad mastering** — high-pass and broad tonal EQ, high-band de-essing, linked opto-style glue compression, saturation, mid/side width with low-frequency side control, and linked peak limiting.

## Important limitations

- This is an independent deterministic DSP engine with heuristic adaptation, not a trained AI restoration model.
- Spectral reduction is a conservative single-mix STFT process. It can reduce some steady/noise-like residue and narrow spectral spikes, but it cannot reliably identify every musical source or reconstruct missing stems.
- Chirp handling is narrow-bin spectral outlier attenuation, not semantic detection or source separation.
- Phase/stereo correction is a mid/side adjustment; it cannot repair all phase cancellation or restore an unknown original stereo image.
- Dynamic breathing does not alter the underlying performance or create new human timing/pitch variation.
- The final limiter is a lightweight linked peak controller, not a certified true-peak limiter. The displayed gain reduction is approximate.
- Integrated LUFS is not measured or normalized. The ballad target is a suggested delivery goal (about −11 to −10 LUFS integrated with a −1 dBTP ceiling); verify it with a calibrated loudness/true-peak meter before release.
- Always compare original and processed audio at matched loudness. Heavy processing can create artifacts or reduce fidelity.

## Tests

Requires Node.js 18+:

```bash
node tests/dsp-smoke-test.js
```

The smoke test exercises analysis, processing, stereo output, and silence handling with synthetic buffers. It is not a substitute for listening tests on real program material.

## Files

- `index.html` — UI and controls
- `styles.css` — responsive dark interface
- `dsp.js` — independent DSP algorithms
- `app.js` — file import, adaptive settings, playback, rendering, and WAV export
- `tests/dsp-smoke-test.js` — dependency-free smoke tests
