# AI Humanizer Studio — V1.0

A local-first, static browser audio workstation for full-mix and multistem humanization, mixing, analysis and WAV rendering.

## Included
- Full-mix processing (first imported file is the selected full mix).
- Multistem mixing with per-track gain, pan, mute and solo.
- Waveform preview, playback and seeking.
- High-pass filtering, tape-style soft saturation, envelope transient shaping, wow/flutter-style resampling, optional noise and mid/side width.
- BS.1770-inspired K-weighted integrated loudness estimate with block gating.
- Loudness target gain constrained by a 4x linear-interpolation peak estimate.
- Stereo or mono output; 16-bit, 24-bit PCM and 32-bit float WAV.
- Optional TPDF dither for integer PCM exports.
- All processing runs in the browser. No upload endpoint or analytics are included.

## GitHub Pages deployment
1. Create a public or private GitHub repository named `ai-humanizer-studio`.
2. Upload `index.html`, `styles.css`, `app.js`, `README.md`, and `.nojekyll` to the repository root.
3. Go to **Settings → Pages**.
4. Choose **Deploy from a branch**, select `main` and `/(root)`, then Save.
5. Wait for the deployment. Typical URL: `https://YOUR-USERNAME.github.io/ai-humanizer-studio/`.

## Important technical limitations
This is a self-contained browser V1.0, not a certified mastering suite or a reverse-engineering of another vendor's proprietary software.

- The K-weighting/loudness routine is a BS.1770-inspired approximation. It has not been validated against the full EBU test-vector suite, all channel layouts, or a certified meter. Do not treat its reading as delivery compliance.
- The true-peak detector uses 4x linear interpolation, not a standards-grade oversampled reconstruction filter. The ceiling control is conservative but is not a guaranteed true-peak limiter.
- Loudness normalization applies static gain and limits it by the estimated peak. It does not use lookahead limiting or loudness-range control.
- The tape stage is a simple interpolated tanh waveshaper, not a physical tape model. The transient shaper is a single-band envelope process. Wow/flutter is an effect approximation, not measured tape transport behavior.
- Full Mix mode uses the first imported file. Multistem mode sums active stems, with pan and gain. All stems must have the same sample rate; stems are assumed to start at time zero and share a common timeline.
- Browser decoding support varies. FLAC/M4A decoding depends on browser and operating-system codecs. Long multitrack sessions may exceed memory limits.
- 32-bit float WAV export is uncompressed float PCM. Integer exports support optional TPDF dither.
- No AI provenance, watermark, C2PA metadata, or detection evasion is attempted. DSP processing cannot prove human authorship or guarantee platform/distributor classification.
- Keep source backups and audition at matched loudness. Verify final deliverables with trusted metering and monitoring.

## Browser support
Recent desktop Chrome, Edge and Firefox are recommended. Safari support depends on Web Audio codec capabilities and memory.

## License
No third-party source code is bundled. Add a license file before public redistribution.
\n\n## V1.1 update\n\n- Added a transparent Natural Sound Score based on dynamics, peak headroom, stereo integrity, and loudness balance.\n- The score is an engineering heuristic, not an AI detector or authorship estimate.\n- Updated the repository link in the header.\n
## V1.2 scoring correction

- Replaced fixed-target crest scoring with broad dynamics guardrails.
- True-peak headroom no longer rewards very low peaks as inherently better.
- Stereo score measures mono-fold compatibility and does not reward correlation near +1 as a proxy for width.
- Loudness is reported in LUFS; scoring uses broad overload guardrails rather than rewarding a fixed streaming target.
- Score remains a heuristic mix-health indicator, not a measure of human authorship, musicality, or vocal expression.

## V1.3 — Quality diagnostics and provenance
- Replaced the single broad score with four weighted heuristic dimensions: audio quality (35%), naturalness proxies (30%), production balance (20%), and technical integrity (15%).
- Added sampled short-term RMS variation, crest factor, transient peak/RMS proxy, spectral brightness estimate, stereo side-energy and correlation, clipping estimate, loudness and peak measurements.
- Added a local production-provenance checklist and downloadable JSON report.
- The app does not remove AI provenance signals, attempt to bypass ARCcloud or other screening, or certify human authorship. The report is a record of user attestations and measured audio properties only.
- Browser-side spectral and loudness estimates are approximations. Scores are diagnostic heuristics, not objective measures of musicality or naturalness; always listen critically and verify masters with trusted meters.

## V1.4 — Adaptive quality-first DSP
- Added source-aware conservative scaling for micro-dynamics and saturation.
- Improved harmonic coloration using four interpolation points per sample.
- Reduced the transient enhancement ceiling to limit brittle attacks.
- Reduced wow/flutter depth and made it zero by default in the reset preset.
- Reduced analog-noise amplitude; noise remains off by default.
- Avoids a default 20 Hz high-pass pass; filtering is applied only when the cutoff is raised above 20 Hz.
- Constrains stereo width adjustment to a conservative 75–120% range.
- Removed the distribution documentation/provenance checklist UI as requested.
- This release is designed for sound quality. It does not attempt to bypass AI screening or disguise AI-generated content.
