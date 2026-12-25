# Music Video Skill

Create an original DJ-style neon music video entirely from code. [Tone.js](https://tonejs.github.io/) composes the song, and TypeScript with Canvas 2D draws audio-reactive visuals.

## Features

- Original 128 BPM track in A minor, with no audio samples
- Circular spectrum, waveform rings, particles, hexagon tunnel and neon grid
- Visuals that react to the kick and frequency bands
- MP4 output at 1280×720, 30 fps, about 62 seconds

## Requirements

- Node.js 22 or newer
- pnpm
- FFmpeg

## Quick start

Run these inside the `scripts/` folder:

```bash
pnpm install
pnpm exec playwright install chromium
pnpm render
```

If pnpm reports ignored build scripts, run `pnpm approve-builds` and allow `esbuild`.

The video is saved to `out/result-music.mp4`. A full render clears the `out/` folder first.

## Project structure

| File | Purpose |
| --- | --- |
| `src/music.ts` | Tempo, chords, melody, instruments and arrangement |
| `src/visual.ts` | Audio analysis and frame drawing |
| `render.ts` | Headless rendering and FFmpeg encoding |

## Customization

- **Title:** change `TITLE` in `src/visual.ts`.
- **Song:** edit `CHORDS`, `HOOK` and `BPM` in `src/music.ts`.
- **Colors:** edit `PALETTES` in `src/visual.ts`.

Section timings are written as bar numbers in both source files, so change them together.

## Rendering in parts

Start with an empty `out/` folder, render each range, then join them:

```bash
pnpm exec tsx render.ts 0 900
pnpm exec tsx render.ts 900 1860
pnpm exec tsx render.ts mux
```

To preview a short section, run `pnpm exec tsx render.ts 750 810`.