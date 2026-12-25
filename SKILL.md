---
name: zayora-music-video
description: Create original DJ-style neon music videos (MP4) with code, using Tone.js for the song and TypeScript with Canvas 2D for audio-reactive visuals. Use this whenever the user asks for a music video, music visualizer, DJ or EDM visual, or a Zayora Music release, even if they do not mention Tone.js.
compatibility: Node.js 22+, FFmpeg, Playwright Chromium
---

# Zayora Music Video

Produces a video with an original song and original visuals. No samples or existing artwork, so keep it that way: a reference video sets the mood only.

## Workflow

1. Settle the visual style, genre, length and title. Ask one short question only if the style is unclear. A video link usually cannot be watched, so ask for screenshots or a description.
2. Copy `scripts/` to a working folder, then run `npm install` and `npx playwright install chromium`.
3. Compose in `src/music.ts`, then adapt `src/visual.ts`.
4. Test a short range first (`npx tsx render.ts 750 810`) and look at a frame. Additive glow easily blows out to white.
5. Run `npm run render`. The result is `out/zayora-music.mp4`.
6. Check a few frames and the duration. Say that you could not listen to the audio.

## Files

- `src/music.ts`: tempo, chords, melody, instruments, arrangement, and `KICKS` for visual sync.
- `src/visual.ts`: offline audio analysis, then one deterministic frame per call. `TITLE` holds the on-screen name.
- `render.ts`: bundles the code, renders in headless Chromium, encodes and muxes with FFmpeg.

## Default look and song

128 BPM, A minor, 32 bars (about 62 s), 1280x720 at 30 fps: intro, build-up, drop, break, second drop, fade out. Circular spectrum, waveform rings, particles, hexagon tunnel and perspective grid. Section palettes are in `PALETTES`.

## Things that matter

- Section timings are bar numbers used in both source files (kicks, palettes, flashes, title). Change them together.
- Keep frames a function of time (no unseeded randomness), so ranges can be rendered separately.
- If rendering would exceed a command time limit, render ranges (`npx tsx render.ts 0 900`, then `900 1860`) into an empty `out/`, then `npx tsx render.ts mux`.
- The mux step lowers audio by 1.5 dB because the raw mix peaks at 0 dBFS.
